"""Dataset provider abstraction and PhysioNet EEGBCI integration."""

import logging
import re
import shutil
from abc import ABC, abstractmethod
from datetime import UTC, datetime
from functools import lru_cache
from importlib.metadata import version
from importlib.resources import files
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Any

import numpy as np

from .models import (
    DatasetCacheStatus,
    DatasetDefinition,
    DatasetEvent,
    DatasetRecording,
    DatasetSubject,
    EventMappingStatus,
    Origin,
)
from .storage import DatasetStorage, default_storage

logger = logging.getLogger("neuromove.datasets.provider")


class DatasetProvider(ABC):
    """Abstract dataset provider interface for research EEG datasets."""

    @abstractmethod
    def get_definition(self) -> DatasetDefinition:
        """Return canonical dataset definition and metadata."""
        ...

    @abstractmethod
    def list_subjects(self) -> list[DatasetSubject]:
        """List all available subjects in this dataset."""
        ...

    @abstractmethod
    def list_recordings(
        self, subject_id: str | None = None, storage: DatasetStorage | None = None
    ) -> list[DatasetRecording]:
        """List recording metadata for all or specific subjects."""
        ...

    @abstractmethod
    def download(
        self,
        subject_ids: list[str] | None = None,
        run_ids: list[str] | None = None,
        storage: DatasetStorage | None = None,
    ) -> list[DatasetRecording]:
        """Download requested subjects/runs into managed cache."""
        ...

    @abstractmethod
    def verify(
        self, recording_id: str, storage: DatasetStorage | None = None
    ) -> DatasetCacheStatus:
        """Verify checksum integrity of a cached recording."""
        ...

    @abstractmethod
    def load_signal(
        self,
        recording_id: str,
        channels: list[str] | None = None,
        start_sec: float = 0.0,
        duration_sec: float | None = None,
        storage: DatasetStorage | None = None,
    ) -> dict[str, Any]:
        """Load scientific time-series signal array and metadata."""
        ...


class PhysioNetEEGBCIProvider(DatasetProvider):
    """Provider for PhysioNet EEG Motor Movement/Imagery Dataset (EEGBCI)."""

    DATASET_ID = "physionet-eegbci"
    VERSION = "1.0.0"
    LOADER_VERSION = "MNE-" + version("mne")
    SCHEMA_VERSION = "EEG_DATASET_INGESTION_V1"

    # Canonical PhysioNet task mapping
    RUN_TASKS: dict[int, dict[str, Any]] = {
        1: {
            "task": "baseline_eyes_open",
            "label": "Baseline (Eyes Open)",
            "type": "REST",
        },
        2: {
            "task": "baseline_eyes_closed",
            "label": "Baseline (Eyes Closed)",
            "type": "REST",
        },
        3: {
            "task": "motor_execution_fists",
            "label": "Motor Execution: Left vs Right Fist",
            "t1": "LEFT_EXECUTION",
            "t2": "RIGHT_EXECUTION",
        },
        4: {
            "task": "motor_imagery_fists",
            "label": "Motor Imagery: Left vs Right Fist",
            "t1": "LEFT_IMAGERY",
            "t2": "RIGHT_IMAGERY",
        },
        5: {
            "task": "motor_execution_feet",
            "label": "Motor Execution: Both Fists vs Both Feet",
            "t1": "BOTH_FISTS_EXECUTION",
            "t2": "FEET_EXECUTION",
        },
        6: {
            "task": "motor_imagery_feet",
            "label": "Motor Imagery: Both Fists vs Both Feet",
            "t1": "BOTH_FISTS_IMAGERY",
            "t2": "FEET_IMAGERY",
        },
        7: {
            "task": "motor_execution_fists",
            "label": "Motor Execution: Left vs Right Fist (Run 2)",
            "t1": "LEFT_EXECUTION",
            "t2": "RIGHT_EXECUTION",
        },
        8: {
            "task": "motor_imagery_fists",
            "label": "Motor Imagery: Left vs Right Fist (Run 2)",
            "t1": "LEFT_IMAGERY",
            "t2": "RIGHT_IMAGERY",
        },
        9: {
            "task": "motor_execution_feet",
            "label": "Motor Execution: Both Fists vs Both Feet (Run 2)",
            "t1": "BOTH_FISTS_EXECUTION",
            "t2": "FEET_EXECUTION",
        },
        10: {
            "task": "motor_imagery_feet",
            "label": "Motor Imagery: Both Fists vs Both Feet (Run 2)",
            "t1": "BOTH_FISTS_IMAGERY",
            "t2": "FEET_IMAGERY",
        },
        11: {
            "task": "motor_execution_fists",
            "label": "Motor Execution: Left vs Right Fist (Run 3)",
            "t1": "LEFT_EXECUTION",
            "t2": "RIGHT_EXECUTION",
        },
        12: {
            "task": "motor_imagery_fists",
            "label": "Motor Imagery: Left vs Right Fist (Run 3)",
            "t1": "LEFT_IMAGERY",
            "t2": "RIGHT_IMAGERY",
        },
        13: {
            "task": "motor_execution_feet",
            "label": "Motor Execution: Both Fists vs Both Feet (Run 3)",
            "t1": "BOTH_FISTS_EXECUTION",
            "t2": "FEET_EXECUTION",
        },
        14: {
            "task": "motor_imagery_feet",
            "label": "Motor Imagery: Both Fists vs Both Feet (Run 3)",
            "t1": "BOTH_FISTS_IMAGERY",
            "t2": "FEET_IMAGERY",
        },
    }

    # 64-electrode channel names in standard 10-10 layout
    STANDARD_64_CHANNELS = [
        "Fc5",
        "Fc3",
        "Fc1",
        "Fcz",
        "Fc2",
        "Fc4",
        "Fc6",
        "C5",
        "C3",
        "C1",
        "Cz",
        "C2",
        "C4",
        "C6",
        "Cp5",
        "Cp3",
        "Cp1",
        "Cpz",
        "Cp2",
        "Cp4",
        "Cp6",
        "Fp1",
        "Fpz",
        "Fp2",
        "Af7",
        "Af3",
        "Afz",
        "Af4",
        "Af8",
        "F7",
        "F5",
        "F3",
        "F1",
        "Fz",
        "F2",
        "F4",
        "F6",
        "F8",
        "Ft7",
        "Ft8",
        "T7",
        "T8",
        "T9",
        "T10",
        "Tp7",
        "Tp8",
        "P7",
        "P5",
        "P3",
        "P1",
        "Pz",
        "P2",
        "P4",
        "P6",
        "P8",
        "Po7",
        "Po3",
        "Poz",
        "Po4",
        "Po8",
        "O1",
        "Oz",
        "O2",
        "Iz",
    ]

    def __init__(self, total_subjects: int = 109) -> None:
        self.total_subjects = total_subjects

    def get_definition(self) -> DatasetDefinition:
        return DatasetDefinition(
            dataset_id=self.DATASET_ID,
            name="PhysioNet EEG Motor Movement/Imagery Dataset",
            version=self.VERSION,
            provider="PhysioNet / MNE-Python",
            source_reference="https://physionet.org/content/eegmmidb/1.0.0/",
            official_reference="Schalk et al. 2004; Goldberger et al. 2000",
            license="Open Data Commons Attribution License v1.0 (ODC-By)",
            description=(
                "64-channel 160 Hz motor execution and motor imagery EEG recordings "
                "from 109 subjects across 14 experimental runs (left/right fist and "
                "both fists/feet imagery/execution)."
            ),
            modality="EEG (64-channel 10-10 montage, 160 Hz)",
            tasks=[
                "baseline_eyes_open",
                "baseline_eyes_closed",
                "motor_execution_fists",
                "motor_imagery_fists",
                "motor_execution_feet",
                "motor_imagery_feet",
            ],
            default_loader="MNE_EEGBCI_EDF_LOADER",
            supported=True,
            schema_version=self.SCHEMA_VERSION,
            subjects_count=self.total_subjects,
            recordings_count=self.total_subjects * 14,
            total_size_bytes=self.total_subjects * 14 * 2_000_000,  # ~3GB total
        )

    def list_subjects(self) -> list[DatasetSubject]:
        subjects: list[DatasetSubject] = []
        for s_idx in range(1, self.total_subjects + 1):
            s_str = f"S{s_idx:03d}"
            subjects.append(
                DatasetSubject(
                    dataset_id=self.DATASET_ID,
                    subject_id=f"public_subject_{s_idx:03d}",
                    source_subject_id=s_str,
                    recording_count=14,
                    runs=list(range(1, 15)),
                    available_tasks=[
                        "baseline_eyes_open",
                        "baseline_eyes_closed",
                        "motor_execution_fists",
                        "motor_imagery_fists",
                        "motor_execution_feet",
                        "motor_imagery_feet",
                    ],
                )
            )
        return subjects

    @staticmethod
    @lru_cache(maxsize=1)
    def hashes() -> dict[str, str]:
        registry = files("mne").joinpath("data/eegbci_checksums.txt").read_text(encoding="utf8")
        return dict(line.split() for line in registry.splitlines() if line.strip())

    def _key(self, recording_id: str) -> str:
        match = re.fullmatch(r"rec_eegbci_(S[0-9]{3})_(R[0-9]{2})", recording_id)
        if not match or self.VERSION != "1.0.0":
            raise ValueError("Unsupported EEGBCI recording or version")
        sub, run = match.groups()
        key = f"{sub}/{sub}{run}.edf"
        if key not in self.hashes() or not re.fullmatch("[a-f0-9]{64}", self.hashes()[key]):
            raise ValueError("No trusted EEGBCI checksum")
        return key

    def verify(
        self, recording_id: str, storage: DatasetStorage | None = None
    ) -> DatasetCacheStatus:
        store = storage or default_storage
        key = self._key(recording_id)
        path = store.resolve_safe_path(f"{self.DATASET_ID}/{key}")
        if not path.is_file():
            return DatasetCacheStatus.MISSING
        if store.calculate_sha256(path) != self.hashes()[key]:
            return DatasetCacheStatus.CORRUPT
        return DatasetCacheStatus.VERIFIED

    def get_raw_mne(self, recording_id: str, storage: DatasetStorage | None = None):
        import mne

        store = storage or default_storage
        key = self._key(recording_id)
        path = store.resolve_safe_path(f"{self.DATASET_ID}/{key}")
        if self.verify(recording_id, store) != DatasetCacheStatus.VERIFIED:
            raise ValueError(f"{recording_id}: download and verify this recording before replay")
        raw = mne.io.read_raw_edf(path, preload=True, verbose=False)
        mne.datasets.eegbci.standardize(raw)
        if (
            raw.info["sfreq"] != 160
            or len(raw.ch_names) != 64
            or not {"C3", "Cz", "C4"}.issubset(raw.ch_names)
        ):
            raise ValueError("Incompatible EEGBCI montage or sampling rate")
        return raw

    def _record(self, idx: int, num: int, store: DatasetStorage) -> DatasetRecording:
        sub, run = f"S{idx:03d}", f"R{num:02d}"
        rid = f"rec_eegbci_{sub}_{run}"
        rel = f"{self.DATASET_ID}/{self._key(rid)}"
        # Keys are registry-validated. Resolve any present file before reading its contents.
        path = store.resolve_safe_path(rel) if (store.cache_dir / rel).is_file() else None
        status = self.verify(rid, store) if path else DatasetCacheStatus.NOT_DOWNLOADED
        task = self.RUN_TASKS[num]
        rec = DatasetRecording(
            recording_id=rid,
            dataset_id=self.DATASET_ID,
            dataset_version=self.VERSION,
            subject_id=f"public_subject_{idx:03d}",
            source_subject_id=sub,
            session_id=f"ses_eegbci_{sub}",
            run_id=run,
            file_reference=rel,
            checksum_sha256=store.calculate_sha256(path) if path else "",
            sample_rate_hz=160,
            channel_count=64,
            channel_names=self.STANDARD_64_CHANNELS,
            duration_seconds=0,
            task=task["task"],
            normalized_task_label=task["label"],
            loader_version=self.LOADER_VERSION,
            cache_status=status,
        )
        if status == DatasetCacheStatus.VERIFIED and path is not None:
            raw = self.get_raw_mne(rid, store)
            rec.provenance = Origin.PUBLIC
            rec.source_kind = "RECORDED"
            rec.units = "uV"
            rec.created_at = datetime.fromtimestamp(path.stat().st_mtime, UTC).isoformat()
            rec.channel_names = raw.ch_names
            rec.duration_seconds = raw.n_times / 160
            for i, a in enumerate(raw.annotations):
                code = str(a["description"])
                label = "REST" if code == "T0" else task.get(code.lower(), "UNMAPPED")
                rec.events.append(
                    DatasetEvent(
                        event_id=f"evt_{rid}_{i}",
                        recording_id=rid,
                        source_event_code=code,
                        source_label=code,
                        neuromove_event_type=label,
                        onset_samples=round(a["onset"] * 160),
                        onset_seconds=a["onset"],
                        duration_seconds=a["duration"],
                        description=label,
                        mapping_status=EventMappingStatus.EXACT
                        if label != "UNMAPPED"
                        else EventMappingStatus.UNMAPPED,
                    )
                )
            rec.event_count = len(rec.events)
        return rec

    def _subject(self, value: str) -> int:
        match = re.fullmatch(r"(?:public_subject_|S)([0-9]{3})", value)
        if not match or not 1 <= int(match[1]) <= self.total_subjects:
            raise ValueError("Unknown EEGBCI subject")
        return int(match[1])

    def list_recordings(
        self, subject_id: str | None = None, storage: DatasetStorage | None = None
    ) -> list[DatasetRecording]:
        indices = (
            [self._subject(subject_id)]
            if subject_id is not None
            else range(1, self.total_subjects + 1)
        )
        return [
            self._record(i, j, storage or default_storage) for i in indices for j in range(1, 15)
        ]

    def download(
        self,
        subject_ids: list[str] | None = None,
        run_ids: list[str] | None = None,
        storage: DatasetStorage | None = None,
    ) -> list[DatasetRecording]:
        import mne.datasets.eegbci as eegbci

        store = storage or default_storage
        records = []
        for sub in subject_ids or ["S001"]:
            idx = self._subject(sub)
            for run in run_ids or ["R04"]:
                rid = f"rec_eegbci_S{idx:03d}_{run}"
                key = self._key(rid)
                path = store.resolve_safe_path(f"{self.DATASET_ID}/{key}")
                if not path.exists():
                    path.parent.mkdir(exist_ok=True, parents=True)
                    try:
                        src = eegbci.load_data(
                            idx,
                            [int(run[1:])],
                            path=str(store.cache_dir),
                            update_path=False,
                            verbose=False,
                        )[0]
                        with TemporaryDirectory(dir=path.parent) as tmp:
                            candidate = Path(tmp) / path.name
                            shutil.copyfile(src, candidate)
                            if store.calculate_sha256(candidate) != self.hashes()[key]:
                                raise ValueError("Upstream checksum mismatch")
                            candidate.rename(path)
                    except Exception as exc:
                        logger.warning("EEGBCI %s acquisition failed: %s", rid, type(exc).__name__)
                        raise RuntimeError(
                            f"{rid} acquisition failed ({type(exc).__name__})"
                        ) from exc
                if self.verify(rid, store) != DatasetCacheStatus.VERIFIED:
                    raise ValueError(f"{rid}: unverified cache preserved, use a clean cache")
                records.append(self._record(idx, int(run[1:]), store))
        return records

    def load_signal(
        self,
        recording_id: str,
        channels: list[str] | None = None,
        start_sec: float = 0,
        duration_sec: float | None = 4,
        storage: DatasetStorage | None = None,
    ) -> dict[str, Any]:
        raw = self.get_raw_mne(recording_id, storage)
        picks = channels if channels is not None else ["C3", "Cz", "C4"]
        if not picks or len(set(picks)) != len(picks) or not set(picks) <= set(raw.ch_names):
            raise ValueError("Unknown or duplicate EEG channels")
        duration = 4 if duration_sec is None else duration_sec
        if not 0 <= start_sec < raw.n_times / 160 or not 0 < duration <= raw.n_times / 160:
            raise ValueError("Invalid signal window")
        start, count = round(start_sec * 160), round(duration * 160)
        if count < 1 or start + count > raw.n_times:
            raise ValueError("Window exceeds recording")
        data = raw.get_data(picks=picks, start=start, stop=start + count, units="uV")
        return {
            "recording_id": recording_id,
            "dataset_id": self.DATASET_ID,
            "subject_id": f"public_subject_{recording_id[-7:-4]}",
            "run_id": recording_id[-3:],
            "sampling_rate_hz": 160,
            "channels": picks,
            "timestamps": (np.arange(start, start + count) / 160).tolist(),
            "signals": dict(zip(picks, data.tolist(), strict=True)),
            "duration_seconds": raw.n_times / 160,
            "total_samples": raw.n_times,
            "window_start_sec": start / 160,
            "window_duration_sec": count / 160,
            "provenance": Origin.PUBLIC,
            "units": "uV",
            "checksum_sha256": self.hashes()[self._key(recording_id)],
        }
