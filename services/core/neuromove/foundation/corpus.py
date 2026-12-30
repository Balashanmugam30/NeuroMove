"""Verified public inputs. No paths or labels supplied by the browser."""

import hashlib
import json
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from tempfile import TemporaryDirectory

import httpx
import numpy as np
from scipy.io import loadmat

from ..datasets.models import Origin
from ..datasets.provider import PhysioNetEEGBCIProvider
from ..datasets.storage import default_storage
from .signal import CHANNELS, LABELS, inspect

REVISION = "9cb977507faaecfb2bbfe5a6b52ee3f829fe54ea"
MIRROR = f"https://huggingface.co/datasets/EEGDash/eeg-mi-datasets/resolve/{REVISION}/BNCI2014_004/MNE-bnci-data/~bci/database/004-2014/"
HASHES = json.loads(Path(__file__).with_name("bnci.json").read_text())
CACHE = default_storage.cache_dir
REPORT = Path(__file__).resolve().parents[4] / "reports/NM-01/scientific"


@dataclass
class Trial:
    id: str
    subject: str
    session: int
    label: int
    data: np.ndarray
    excluded: bool


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def acquire(name: str) -> Path:
    expected = HASHES[name]
    path = default_storage.resolve_safe_path("bnci004/" + name)
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        with TemporaryDirectory(dir=path.parent) as tmp:
            candidate = Path(tmp) / name
            with (
                httpx.Client(
                    transport=httpx.HTTPTransport(retries=2), timeout=60, follow_redirects=True
                ) as client,
                client.stream("GET", MIRROR + name) as res,
            ):
                res.raise_for_status()
                with candidate.open("wb") as f:
                    for chunk in res.iter_bytes():
                        f.write(chunk)
                        if f.tell() > 50_000_000:
                            raise ValueError("Unexpected file size")
            if digest(candidate) != expected:
                raise ValueError("BNCI mirror checksum mismatch")
            candidate.rename(path)
    if digest(path) != expected:
        raise ValueError("BNCI cache checksum mismatch")
    return path


def metadata(path: Path, url: str, subject: str, rate: int, license_name: str) -> dict:
    return {
        "file": path.name,
        "sha256": digest(path),
        "url": url,
        "subject": subject,
        "cached_at": datetime.fromtimestamp(path.stat().st_mtime, UTC).isoformat(),
        "license": license_name,
        "rate": rate,
        "units": "uV",
        "selected_channels": CHANNELS,
        "provenance": Origin.PUBLIC,
        "integrity": "SHA256_MATCH",
    }


def bnci(subject: str, part: str, manifest: list) -> list[Trial]:
    # MOABB 1.7.2 conversion fixes MATLAB's 1-based event indexes and scales uV to V.
    from moabb.datasets.bnci.base import _convert_mi

    name = subject + part + ".mat"
    path = acquire(name)
    raws, _ = _convert_mi(str(path), [*CHANNELS, "EOG1", "EOG2", "EOG3"], ["eeg"] * 3 + ["eog"] * 3)
    sessions = loadmat(path, simplify_cells=True)["data"]
    if len(raws) != (3 if part == "T" else 2):
        raise ValueError("Session count mismatch")
    manifest.append(metadata(path, MIRROR + name, subject, 250, "CC BY-ND 4.0"))
    trials = []
    for i, (raw, session) in enumerate(
        zip(raws, sessions, strict=True), start=1 if part == "T" else 4
    ):
        if list(session["classes"]) != ["left hand", "right hand"] or raw.info["sfreq"] != 250:
            raise ValueError("Unexpected Graz layout")
        data = raw.get_data(picks=list(CHANNELS), units="uV")
        markers = raw.get_data(picks=["STI"])[0]
        for j, (start, label, bad) in enumerate(
            zip(session["trial"], session["y"], session["artifacts"], strict=True)
        ):
            onset = int(start) - 1
            if markers[onset] != label or label not in (1, 2):
                raise ValueError("Unexpected trial")
            # 1 to 3 seconds after cue on both protocols.
            x = data[:, onset + 1000 : onset + 1500].copy()
            if x.shape != (3, 500):
                raise ValueError("Truncated trial")
            trials.append(
                Trial(
                    f"{subject}.{i}.{j}",
                    subject,
                    i,
                    int(label) - 1,
                    x,
                    bool(bad or inspect(x, 250).issues),
                )
            )
    return trials


def physio(manifest: list):
    provider = PhysioNetEEGBCIProvider()
    trials = []
    rest = {}
    for i in range(1, 6):
        subject = f"S{i:03d}"
        for rec in provider.download([subject], ["R01", "R04", "R08", "R12"]):
            raw = provider.get_raw_mne(rec.recording_id)
            data = raw.get_data(picks=list(CHANNELS), units="uV")
            path = CACHE / rec.file_reference
            manifest.append(
                metadata(
                    path,
                    f"https://physionet.org/files/eegmmidb/1.0.0/{subject}/{path.name}",
                    subject,
                    160,
                    "ODC-By 1.0",
                )
            )
            if rec.run_id == "R01":
                rest[subject] = np.array(
                    [data[:, k : k + 320] for k in range(0, data.shape[1] - 319, 320)]
                )
                continue
            for e in rec.events:
                if e.neuromove_event_type not in LABELS:
                    continue
                start = e.onset_samples + 160
                x = data[:, start : start + 320].copy()
                if x.shape != (3, 320) or e.duration_seconds < 3:
                    raise ValueError("Short PhysioNet trial")
                trials.append(
                    Trial(
                        e.event_id,
                        subject,
                        int(rec.run_id[1:]),
                        LABELS.index(e.neuromove_event_type),
                        x,
                        bool(inspect(x, 160).issues),
                    )
                )
    return trials, rest


def split(trials: list[Trial], protocol: str, participant: str = ""):
    groups: dict[str, list[Trial]] = {
        k: [] for k in ("train", "stop", "calibrate", "test", "excluded")
    }
    for t in trials:
        if participant and t.subject != participant:
            continue
        if protocol == "cross_session":
            part = (
                "train"
                if t.session <= 2
                else ("stop" if int(t.id.split(".")[-1]) < 80 else "calibrate")
                if t.session == 3
                else "test"
            )
        elif protocol == "within_session":
            if t.session != 1:
                continue
            j = int(t.id.split(".")[-1])
            part = "train" if j < 66 else "stop" if j < 80 else "calibrate" if j < 100 else "test"
        elif protocol == "cross_subject":
            if t.session > 3:
                continue
            part = (
                "test"
                if t.subject == "B03"
                else "train"
                if t.subject == "B01"
                else "stop"
                if t.session == 1
                else "calibrate"
            )
        elif protocol == "across_runs":
            part = (
                "train"
                if t.session == 4
                else ("stop" if t.subject in ("S001", "S002") else "calibrate")
                if t.session == 8
                else "test"
            )
        else:
            raise ValueError("Unknown protocol")
        groups["excluded" if t.excluded else part].append(t)
    ids = [t.id for g in groups.values() for t in g]
    if len(set(ids)) != len(ids):
        raise ValueError("Duplicate trial in split")
    return groups
