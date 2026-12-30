"""Run with python -m neuromove.foundation.benchmark [--smoke]."""

import argparse
import io
import json
import platform
import sys
from importlib.metadata import version
from time import perf_counter

import joblib
import mne
import numpy as np
import torch
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    confusion_matrix,
    f1_score,
    precision_recall_fscore_support,
)

from .candidates import EPOCHS, PATIENCE, SEED, candidates, run_fit, scores
from .corpus import CACHE, REPORT, REVISION, bnci, digest, physio, split
from .signal import (
    BANDS,
    CHANNELS,
    LABELS,
    THRESHOLD,
    Calibration,
    Confirmation,
    Origin,
    Window,
    bandpass,
    infer,
    inspect,
)


def metrics(y, pred):
    precision, recall, _, _ = precision_recall_fscore_support(
        y, pred, labels=[0, 1], zero_division=0
    )
    return {
        "n": len(y),
        "accuracy": accuracy_score(y, pred),
        "balanced_accuracy": balanced_accuracy_score(y, pred),
        "macro_f1": f1_score(y, pred, average="macro"),
        "precision": precision.tolist(),
        "recall": recall.tolist(),
        "confusion": confusion_matrix(y, pred, labels=[0, 1]).tolist(),
    }


def reliability(y, p):
    bins = []
    error = 0.0
    for k in range(5):
        mask = np.minimum((p * 5).astype(int), 4) == k
        if mask.any():
            actual = float(y[mask].mean())
            estimate = float(p[mask].mean())
            error += mask.mean() * abs(actual - estimate)
            bins.append([k, int(mask.sum()), estimate, actual])
    return {"brier": float(np.mean((y - p) ** 2)), "ece": float(error), "bins": bins}


def evaluate(groups, study, subject, rate, idle, smoke, out):
    model_dir = CACHE / ("nm01-smoke" if smoke else "nm01-models")
    model_dir.mkdir(exist_ok=True)

    def arrays(part):
        trials = groups[part]
        return np.stack([t.data for t in trials]), np.array([t.label for t in trials])

    x, y = arrays("train")
    val, truth = arrays("stop")
    cx, cy = arrays("calibrate")
    test, ty = arrays("test")
    if any(set(a) != {0, 1} for a in (y, truth, cy, ty)):
        raise ValueError("Both classes required in each partition")
    identity = study + "-" + subject
    out["splits"][identity] = {k: [t.id for t in v] for k, v in groups.items()}
    for name, model in candidates(rate, smoke).items():
        uid = identity + "-" + name
        cal = Calibration(
            participant=subject,
            session=identity,
            device="Graz" if rate == 250 else "PhysioNet",
            model=uid,
            rate=rate,
            state="COLLECTING",
        )
        if not cal.validate_trials(y, len(groups["excluded"])):
            raise ValueError(cal.state)
        elapsed = run_fit(model, x, y, val, truth)
        cal.state = "EVALUATING"
        sigmoid = LogisticRegression(random_state=SEED).fit(scores(model, cx)[:, None], cy)
        cal.slope = float(sigmoid.coef_[0, 0])
        cal.intercept = float(sigmoid.intercept_[0])
        cal.brier = float(
            np.mean((sigmoid.predict_proba(scores(model, val)[:, None])[:, 1] - truth) ** 2)
        )
        if study == "cross_session" and name == "csp_lda" and not smoke:
            cal.state = "READY_FOR_REPLAY"
        else:
            cal.state = "EXPIRED"
        start = perf_counter()
        raw = scores(model, test)
        p = sigmoid.predict_proba(raw[:, None])[:, 1]
        duration = perf_counter() - start
        pred = (raw > 0).astype(int)
        accept = np.maximum(p, 1 - p) >= THRESHOLD
        by_group = {}
        for key in sorted({(t.subject, t.session) for t in groups["test"]}):
            mask = np.array([(t.subject, t.session) == key for t in groups["test"]])
            by_group[f"{key[0]}.{key[1]}"] = metrics(ty[mask], pred[mask])
        # Size of the local research checkpoint. No application load path.
        buf = io.BytesIO()
        joblib.dump((model, sigmoid), buf)
        checkpoint = model_dir / (uid + ".joblib")
        checkpoint.write_bytes(buf.getvalue())
        row = dict(
            id=uid,
            protocol=study,
            participant=subject,
            rate=rate,
            model=name,
            version="1",
            provenance=Origin.PUBLIC,
            train_s=elapsed,
            inference_batch_s=duration,
            inference_ms=duration * 1000 / len(ty),
            size=checkpoint.stat().st_size,
            sha256=digest(checkpoint),
            best_epoch=getattr(model, "best_epoch", None),
            calibration=cal.model_dump(),
            status="experimental",
            deployment=False,
            **metrics(ty, pred),
            **reliability(ty, p),
            coverage=float(accept.mean()),
            accepted_accuracy=accuracy_score(ty[accept], p[accept] >= 0.5)
            if accept.any()
            else None,
            by_group=by_group,
        )
        if idle:
            total = hits = confirmed = bad = 0
            for rest in idle.values():
                last = -1
                for window, prob in zip(
                    rest, sigmoid.predict_proba(scores(model, rest)[:, None])[:, 1], strict=True
                ):
                    total += 1
                    if inspect(window, rate).issues:
                        bad += 1
                        last = -1
                    elif max(prob, 1 - prob) >= THRESHOLD:
                        hits += 1
                        confirmed += int(last == int(prob >= 0.5))
                        last = int(prob >= 0.5)
                    else:
                        last = -1
            row["idle"] = {
                "seconds": total * 2,
                "rejected_quality": bad,
                "above_threshold": hits,
                "confirmed_windows": confirmed,
                "confirmed_per_min": confirmed * 30 / total,
            }
        if name == "csp_lda":
            # A portable JSON projection instead of loading executable model objects.
            artifact = {
                "id": uid,
                "filters": model[1].filters_[:3].tolist(),
                "coef": model[2].coef_[0].tolist(),
                "bias": float(model[2].intercept_[0]),
                "calibration": cal.model_dump(),
            }
            portable = (
                np.log(((model[1].filters_[:3] @ bandpass(test, rate)) ** 2).mean(axis=-1))
                @ artifact["coef"]
                + artifact["bias"]
            )
            np.testing.assert_allclose(raw, portable, atol=1e-7)
            if cal.state == "READY_FOR_REPLAY":
                path = model_dir / (uid + ".json")
                path.write_text(json.dumps(artifact, allow_nan=False))
                row["portable_sha256"] = digest(path)
                w = Window(
                    stream=identity,
                    sequence=0,
                    end_ms=2000,
                    rate=rate,
                    channels=list(CHANNELS),
                    units="uV",
                    samples=test[0].tolist(),
                    missing=0,
                    connected=True,
                    provenance=Origin.PUBLIC,
                )
                result = infer(w, 2000, Confirmation(), artifact, subject, "Graz")
                assert result.probability_right is not None
                np.testing.assert_allclose(result.probability_right, p[0], atol=1e-7)
        out["results"].append(row)
        print(uid, len(ty), round(row["balanced_accuracy"], 4), flush=True)


def main(smoke=False):
    mne.set_log_level("ERROR")
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    np.random.seed(SEED)
    started = perf_counter()
    files: list[dict] = []
    out = {
        "smoke": smoke,
        "seed": SEED,
        "platform": platform.platform(),
        "python": sys.version.split()[0],
        "cpu": platform.processor(),
        "threads": 1,
        "packages": {
            k: version(k)
            for k in ["mne", "scipy", "scikit-learn", "numpy", "pyriemann", "torch", "moabb"]
        },
        "bands": BANDS,
        "channels": CHANNELS,
        "labels": LABELS,
        "seconds": 2,
        "overlap": 0,
        "threshold": THRESHOLD,
        "filter": "causal Butterworth order 4 SOS, initial sample removed, original reference; EEGNet broadband train z-score",
        "epochs": 2 if smoke else EPOCHS,
        "patience": PATIENCE,
        "revision": REVISION,
        "files": files,
        "splits": {},
        "results": [],
    }
    trials = []
    for subject in ["B01"] if smoke else ["B01", "B02", "B03"]:
        for part in ["T"] if smoke else ["T", "E"]:
            trials += bnci(subject, part, files)
        if not smoke:
            evaluate(
                split(trials, "cross_session", subject),
                "cross_session",
                subject,
                250,
                {},
                smoke,
                out,
            )
    evaluate(split(trials, "within_session", "B01"), "within_session", "B01", 250, {}, smoke, out)
    if not smoke:
        evaluate(split(trials, "cross_subject"), "cross_subject", "held-B03", 250, {}, smoke, out)
        trials, idle = physio(files)
        evaluate(split(trials, "across_runs"), "across_runs", "S001-S005", 160, idle, smoke, out)
    out["elapsed_s"] = perf_counter() - started
    REPORT.mkdir(parents=True, exist_ok=True)
    (REPORT / ("smoke.json" if smoke else "benchmark.json")).write_text(
        json.dumps(out, allow_nan=False, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--smoke", action="store_true")
    main(parser.parse_args().smoke)
