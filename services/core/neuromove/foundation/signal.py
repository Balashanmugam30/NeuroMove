"""Causal, channel-explicit processing shared by experiments and virtual replay."""

from __future__ import annotations

from dataclasses import dataclass
from time import perf_counter_ns
from typing import Literal

import numpy as np
from pydantic import BaseModel, ConfigDict, Field, model_validator
from scipy.signal import butter, sosfilt
from scipy.special import expit

from ..datasets.models import Origin

CHANNELS = ("C3", "Cz", "C4")
LABELS = ("LEFT_IMAGERY", "RIGHT_IMAGERY")
BANDS = ((8, 30), (8, 12), (12, 18), (18, 24), (24, 30))
WINDOW_S = 2
THRESHOLD = 0.75


class Window(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    stream: str = Field(min_length=1, max_length=96)
    sequence: int = Field(ge=0)
    end_ms: int = Field(ge=0)
    rate: int = Field(ge=80, le=1024)
    channels: list[str] = Field(min_length=1, max_length=64)
    units: Literal["uV"]
    samples: list[list[float]] = Field(min_length=1, max_length=64)
    missing: int = Field(ge=0)
    connected: bool
    provenance: Origin

    @model_validator(mode="after")
    def dimensions(self):
        if (
            len(self.channels) != len(set(self.channels))
            or len(self.samples) != len(self.channels)
            or any(len(row) != self.rate * WINDOW_S for row in self.samples)
        ):
            raise ValueError("Expected one two-second row per distinct channel")
        return self


class Quality(BaseModel):
    issues: list[str]
    peak_uv: float | None = None
    line_fraction: float | None = None


def inspect(x: np.ndarray, rate: int) -> Quality:
    if x.ndim != 2 or not x.size or not np.isfinite(x).all() or np.abs(x).max() > 1e7 or rate < 80:
        return Quality(issues=["invalid"])
    issues = []
    peak = float(np.abs(x).max())
    if np.ptp(x, axis=-1).min() < 0.5:
        issues.append("flatline")
    if peak > 150:
        issues.append("amplitude")
    if peak >= 500 or (np.abs(x) == peak).mean(axis=-1).max() > 0.05:
        issues.append("possible_clipping")
    if x.shape[1] < 2:
        return Quality(issues=["short"])
    if np.abs(np.diff(x)).max() > 90:
        issues.append("possible_motion")
    power = np.abs(np.fft.rfft(x - x.mean(axis=-1, keepdims=True))) ** 2
    hz = np.fft.rfftfreq(x.shape[1], 1 / rate)
    total = power.sum(axis=-1).clip(1e-12)
    line = float((power[:, (abs(hz - 50) <= 1) | (abs(hz - 60) <= 1)].sum(axis=-1) / total).max())
    if line > 0.35:
        issues.append("line_noise")
    if (power[:, hz > 35].sum(axis=-1) / total).max() > 0.6:
        issues.append("high_frequency_noise")
    return Quality(issues=issues, peak_uv=peak, line_fraction=line)


def bandpass(x: np.ndarray, rate: int, band: tuple[int, int] = (8, 30)) -> np.ndarray:
    # Reset causal state at each non-overlapping window, remove initial DC step.
    sos = butter(4, band, btype="bandpass", fs=rate, output="sos")
    return sosfilt(sos, x - x[..., :1], axis=-1)


class Calibration(BaseModel):
    participant: str
    session: str
    model: str
    rate: int
    device: str
    channels: tuple[str, ...] = CHANNELS
    version: str = "1"
    state: Literal[
        "NOT_STARTED",
        "COLLECTING",
        "VALIDATING",
        "TRAINING",
        "EVALUATING",
        "READY_FOR_REPLAY",
        "INSUFFICIENT_DATA",
        "FAILED",
        "EXPIRED",
    ] = "NOT_STARTED"
    counts: tuple[int, int] = (0, 0)
    rejected: int = 0
    slope: float = 0
    intercept: float = 0
    brier: float | None = None

    def validate_trials(self, y: np.ndarray, rejected: int) -> bool:
        if self.state != "COLLECTING":
            raise ValueError("Unexpected calibration state")
        self.state = "VALIDATING"
        self.rejected = rejected
        self.counts = (int((y == 0).sum()), int((y == 1).sum()))
        if min(self.counts) < 5:
            self.state = "INSUFFICIENT_DATA"
            return False
        self.state = "TRAINING"
        return True

    def compatible(self, model: str, participant: str, device: str, w: Window) -> bool:
        return (
            self.state == "READY_FOR_REPLAY"
            and self.brier is not None
            and min(self.counts) >= 5
            and (self.model, self.version, self.participant, self.device, self.rate, self.channels)
            == (model, "1", participant, device, w.rate, tuple(w.channels))
            and w.provenance == Origin.PUBLIC
        )


class Inference(BaseModel):
    window: str
    model: str | None
    version: str = "1"
    labels: tuple[str, ...] = LABELS
    quality: Quality
    provenance: Origin
    calibrated: bool = False
    raw_score: float | None = None
    probability_right: float | None = None
    confidence: float | None = None
    predicted: str | None = None
    intention: str | None = None
    proposed: Literal["left", "right"] | None = None
    abstain: bool = True
    reason: str
    accumulation_ms: int = WINDOW_S * 1000
    preprocessing_ms: float | None = None
    inference_ms: float | None = None
    decision_ms: float | None = None


@dataclass
class Confirmation:
    required: int = 2
    max_gap_ms: int = 2200
    previous: str | None = None
    end: int = -1
    count: int = 0
    sequence: int = -1
    stream: str = ""

    def reset(self):
        self.count = 0
        self.previous = None

    def observe(self, w: Window, label: str) -> bool:
        if (
            self.previous != label
            or not 0 < w.end_ms - self.end <= self.max_gap_ms
            or w.sequence != self.sequence + 1
            or w.stream != self.stream
        ):
            self.reset()
        self.previous, self.end, self.stream, self.sequence = label, w.end_ms, w.stream, w.sequence
        self.count += 1
        return self.count >= self.required


def infer(
    w: Window,
    now_ms: int,
    history: Confirmation,
    artifact: dict | None = None,
    participant: str = "",
    device: str = "",
    faults: tuple[str, ...] = (),
) -> Inference:
    x = np.asarray(w.samples)
    quality = inspect(x, w.rate)
    model = artifact["id"] if artifact and "model_unavailable" not in faults else None
    out = Inference(
        window=f"{w.stream}/{w.sequence}",
        model=model,
        quality=quality,
        provenance=w.provenance,
        reason="model_unavailable",
    )

    def reject(reason: str):
        history.reset()
        out.reason = reason
        return out

    if not w.connected or w.missing:
        return reject("packet_loss")
    if not 0 <= now_ms - w.end_ms <= 250:
        return reject("stale")
    if tuple(w.channels) != CHANNELS:
        return reject("channels")
    if quality.issues:
        return reject("signal_quality")
    if not artifact or model is None:
        return reject("model_unavailable")
    c = Calibration.model_validate(artifact["calibration"])
    if not c.compatible(model, participant, device, w) or "invalid_calibration" in faults:
        return reject("invalid_calibration")
    out.calibrated = True
    start = perf_counter_ns()
    filtered = bandpass(x, w.rate)
    out.preprocessing_ms = (perf_counter_ns() - start) / 1e6
    start = perf_counter_ns()
    projected = np.asarray(artifact["filters"]) @ filtered
    logpower = np.log(np.square(projected).mean(axis=-1).clip(1e-20))
    score = float(logpower @ artifact["coef"] + artifact["bias"])
    if not np.isfinite(score):
        return reject("invalid_output")
    out.raw_score = score
    p = float(expit(score * c.slope + c.intercept))
    out.inference_ms = (perf_counter_ns() - start) / 1e6
    start = perf_counter_ns()
    out.probability_right = p
    out.confidence = max(p, 1 - p)
    out.predicted = LABELS[int(p >= 0.5)]
    if "unstable" in faults:
        reject("unstable")
    elif out.confidence < THRESHOLD or "low_confidence" in faults:
        reject("low_confidence")
    elif not history.observe(w, out.predicted):
        out.reason = "pending_confirmation"
    else:
        out.intention = out.predicted
        out.proposed = "left" if p < 0.5 else "right"
        out.abstain = False
        out.reason = "confirmed"
    out.decision_ms = (perf_counter_ns() - start) / 1e6
    return out
