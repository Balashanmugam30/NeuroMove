"""Read-only registry and replay adapter. Never loads pickle or accepts client paths."""

import json
from functools import lru_cache
from typing import Literal

import numpy as np
from scipy.io import loadmat

from .corpus import CACHE, HASHES, REPORT, digest
from .signal import CHANNELS, LABELS, Calibration, Origin

Subject = Literal["B01", "B02", "B03"]


def benchmark() -> dict:
    path = REPORT / "benchmark.json"
    if not path.is_file():
        return {"results": [], "reason": "benchmark_unavailable"}
    doc = json.loads(path.read_text())
    if (
        doc["smoke"]
        or doc["labels"] != list(LABELS)
        or doc["channels"] != list(CHANNELS)
        or any(item["provenance"] != Origin.PUBLIC or item["deployment"] for item in doc["results"])
    ):
        raise ValueError("Incompatible evidence")
    return doc


def load_projection(subject: Subject):
    if subject not in ("B01", "B02", "B03"):
        raise ValueError("Unknown participant")
    uid = f"cross_session-{subject}-csp_lda"
    path = CACHE / "nm01-models" / (uid + ".json")
    row = next((r for r in benchmark()["results"] if r["id"] == uid), None)
    if not row or not path.is_file():
        return None
    if path.stat().st_size > 16384 or digest(path) != row["portable_sha256"]:
        raise ValueError("Projection integrity failure")
    artifact = json.loads(path.read_text())
    if artifact["id"] != uid or artifact["calibration"] != row["calibration"]:
        raise ValueError("Calibration mismatch")
    Calibration.model_validate(artifact["calibration"])
    return artifact


@lru_cache(maxsize=1)
def _recording(path, modified: int):
    return loadmat(path, simplify_cells=True)["data"]


def replay(subject: Subject, trial: int, half: int) -> np.ndarray:
    name = subject + "E.mat"
    if name not in HASHES or half not in (0, 1) or not 0 <= trial < 160:
        raise ValueError("Unsupported trial")
    path = CACHE / "bnci004" / name
    if not path.is_file() or digest(path) != HASHES[name]:
        raise ValueError("Verified evaluation recording required")
    session = _recording(path, path.stat().st_mtime_ns)[0]
    if session["artifacts"][trial] or session["fs"] != 250:
        raise ValueError("Marked artifact or invalid rate")
    onset = int(session["trial"][trial]) - 1 + (3 + 2 * half) * 250
    return session["X"][onset : onset + 500, :3].T.copy()
