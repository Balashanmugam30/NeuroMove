"""Legacy joblib pipelines are trusted only when fitted by this process."""

import hashlib
import io
import re
from pathlib import Path

import joblib

_fitted: dict[Path, bytes] = {}


def save(pipeline, path: Path) -> None:
    if not re.fullmatch(r"[\w.-]+\.joblib", path.name) or path.is_symlink():
        raise ValueError("Invalid model path")
    buf = io.BytesIO()
    joblib.dump(pipeline, buf, compress=3)
    data = buf.getvalue()
    path.write_bytes(data)
    _fitted[path.resolve()] = hashlib.sha256(data).digest()


def load(path: Path):
    expected = _fitted.get(path.resolve())
    if not expected:
        raise ValueError("Untrusted legacy artifact. Refit locally before use")
    data = path.read_bytes()
    if expected != hashlib.sha256(data).digest():
        raise ValueError("Model integrity check failed")
    return joblib.load(io.BytesIO(data))
