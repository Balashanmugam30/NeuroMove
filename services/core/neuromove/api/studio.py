"""Local-only sources for the research workspaces. No actuation or file uploads."""

import json
from typing import Literal

import numpy as np
from fastapi import APIRouter, HTTPException, Query
from scipy.signal import stft, welch

from ..datasets.provider import PhysioNetEEGBCIProvider
from ..foundation.corpus import REPORT
from ..foundation.registry import Subject, replay
from ..foundation.signal import CHANNELS, Origin, bandpass, inspect

studio_router = APIRouter()


@studio_router.get("/scenarios")
def scenarios() -> list[dict]:
    file = REPORT.parent / "simulation/scenarios.jsonl"
    if not file.is_file():
        raise HTTPException(404, "Scenario evidence unavailable")
    return [json.loads(line) for line in file.read_text().splitlines() if line.strip()]


@studio_router.get("/signals/{source}")
def signals(
    source: Literal["synthetic", "public", "graz"],
    subject: Subject = "B01",
    trial: int = Query(0, ge=0, lt=160),
    recording: str = Query(
        "rec_eegbci_S001_R04", pattern="^rec_eegbci_S[0-9]{3}_R(0[1-9]|1[0-4])$"
    ),
    offset: int = Query(0, ge=0, le=300),
    low: int = Query(8, ge=1, le=29),
    high: int = Query(30, ge=10, le=60),
):
    if low >= high:
        raise HTTPException(422, "High cutoff must exceed low cutoff")
    markers = []
    rate = 250
    total = 24.0
    start = 0
    if source == "public":
        p = PhysioNetEEGBCIProvider()
        try:
            raw = p.get_raw_mne(recording)
        except (ValueError, OSError, KeyError) as exc:
            raise HTTPException(409, "Verify this recording in Public datasets first") from exc
        rate = int(raw.info["sfreq"])
        total = raw.n_times / rate
        start = offset
        if total - start < 2:
            raise HTTPException(422, "Insufficient recording remaining")
        x = raw.get_data(
            picks=list(CHANNELS),
            start=start * rate,
            stop=min((start + 24) * rate, raw.n_times),
            units="uV",
        )
        task = p.RUN_TASKS[int(recording[-2:])]
        for a in raw.annotations:
            code = str(a["description"])
            if a["onset"] + a["duration"] > start and a["onset"] < start + 24:
                markers.append(
                    {
                        "time": float(a["onset"]),
                        "label": "REST" if code == "T0" else task.get(code.lower(), "UNMAPPED"),
                    }
                )
        identity = recording
        version = "EEGMMIDB 1.0.0"
    elif source == "graz":
        try:
            x = np.hstack([replay(subject, trial, h) for h in range(2)])
        except (ValueError, OSError, IndexError) as exc:
            raise HTTPException(409, "Matching Graz session 4 trial unavailable locally") from exc
        total = 4.0
        identity = f"{subject} / session 4 / trial {trial}"
        version = "BNCI 004-2014"
        markers = [{"time": 0, "label": "Cue"}, {"time": 2, "label": "Window 2"}]
    else:
        # A diagnostic oscillator with seeded noise, never a substitute for a public file.
        rng = np.random.default_rng(422)
        t = np.arange(rate * 24) / rate
        x = np.array(
            [
                rng.normal(0, 3, t.size)
                + 9 * np.sin(2 * np.pi * (9 + i) * t + i)
                + 4 * np.sin(2 * np.pi * 19 * t)
                for i in range(3)
            ]
        )
        x[2, 2400:2410] += 180
        markers = [{"time": 9.6, "label": "Test artifact"}]
        identity = "Diagnostic oscillator / seed 422"
        version = "Synthetic v1"
    quality = []
    for sample in range(0, x.shape[1] - 2 * rate + 1, 2 * rate):
        w = x[:, sample : sample + 2 * rate]
        quality.append({"time": start + sample / rate, **inspect(w, rate).model_dump()})
    filtered = bandpass(x, rate, (low, high))
    f, power = welch(x, rate, nperseg=rate, axis=-1)
    freq, times, bins = stft(
        x, rate, nperseg=rate, noverlap=rate * 3 // 4, axis=-1, boundary=None, padded=False
    )
    return {
        "id": identity,
        "version": version,
        "origin": Origin.SYNTHETIC if source == "synthetic" else Origin.PUBLIC,
        "rate": rate,
        "units": "µV",
        "total": total,
        "channels": CHANNELS,
        "start": start,
        "samples": x.shape[1],
        "raw": x.round(6).tolist(),
        "filtered": filtered.round(6).tolist(),
        "quality": quality,
        "markers": markers,
        "method": f"Butterworth order 4 · causal SOS · {low}–{high} Hz · state reset at slice start",
        "frequency": f[:46].tolist(),
        "psd": power[:, :46].tolist(),
        "bands": [
            {"range": f"{a}–{b} Hz", "power": power[:, a:b].sum(axis=1).tolist()}
            for a, b in [(1, 4), (4, 8), (8, 13), (13, 30), (30, 46)]
        ],
        "times": (times + start).round(4).tolist(),
        "spectrum": (10 * np.log10(np.maximum(abs(bins[:, :46, :]) ** 2, 1e-12))).round(3).tolist(),
    }
