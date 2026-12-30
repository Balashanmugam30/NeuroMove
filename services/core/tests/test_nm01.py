"""Safety acceptance and provenance regression suite for the virtual lab."""

import json
import os
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from starlette.websockets import WebSocketDisconnect

from neuromove.api import lab
from neuromove.api.app import app
from neuromove.database.connection import DatabaseManager
from neuromove.datasets.models import DatasetCacheStatus, Origin
from neuromove.datasets.provider import PhysioNetEEGBCIProvider
from neuromove.datasets.service import DatasetService
from neuromove.datasets.storage import DatasetStorage
from neuromove.foundation import artifacts
from neuromove.foundation.corpus import CACHE, REPORT, Trial, split
from neuromove.foundation.signal import Calibration, Confirmation, Window, bandpass, inspect
from neuromove.hardware_hil.serial_adapter import SerialEsp32Adapter
from neuromove.simulation.lab import Action, Command, Config, Session


def start(mode="synthetic", scene="arena"):
    s = Session("demo", Config(mode=mode, scene=scene, seed=42))
    s.apply(Action(op="start"))
    return s


def command(s, sequence=1, **updates):
    values = {
        "session": s.id,
        "mode": s.config.mode,
        "source": "manual",
        "sequence": sequence,
        "created_ms": s.now,
        "ttl_ms": 1000,
        "movement": "forward",
        "power": 1.0,
    }
    return Action(op="command", command=Command(**{**values, **updates}))


def step(s, n=1):
    return s.apply(Action(op="step", ticks=n))


EXPECTED = [
    "forward displacement",
    "authentic model scores",
    "explicit synthetic abstention",
    "confidence rejection",
    "flatline rejected",
    "calibration rejected",
    "model unavailable",
    "stale rejected",
    "packet loss rejected",
    "disconnect cancels",
    "heartbeat timeout",
    "obstacle stops",
    "unknown sensor stops",
    "estop blocks",
    "release stays stopped",
    "duplicate blocked",
    "expired blocked",
    "out of order blocked",
    "physical blocked",
    "physical blocked",
    "identical replay",
    "boundary collision",
    "interrupted",
    "safe reconnect",
    "concurrent halt dominates",
    "invalid sensor",
    "delay interlock",
    "clipping rejected",
    "missing channel",
    "noisy window",
    "delayed sample",
    "unstable",
    "collision",
]
AUTH = {2, 4, 6, 7, 32}


@pytest.mark.parametrize(
    "i", range(1, len(EXPECTED) + 1), ids=[f"S{i:02d}" for i in range(1, len(EXPECTED) + 1)]
)
def test_scenarios(i):
    if i in AUTH and not (CACHE / "nm01-models/cross_session-B01-csp_lda.json").exists():
        pytest.skip("Run the authentic benchmark to provision the local projection")
    s = start("replay" if i in AUTH | {20} else "synthetic")
    signals = {
        4: ("low_confidence", "low_confidence"),
        5: ("flatline", "signal_quality"),
        6: ("invalid_calibration", "invalid_calibration"),
        7: ("model_unavailable", "model_unavailable"),
        8: ("stale", "stale"),
        9: ("packet_loss", "packet_loss"),
        28: ("clipping", "signal_quality"),
        29: ("missing_channels", "channels"),
        30: ("noise", "signal_quality"),
        31: ("delayed_samples", "stale"),
        32: ("unstable", "unstable"),
    }
    if i in signals or i in (2, 3):
        if i in signals:
            s.apply(Action(op="inject", fault=signals[i][0]))
        r = s.apply(Action(op="signal"))["inference"]
        if i == 2:
            assert (
                r["provenance"] == Origin.PUBLIC and r["calibrated"] and r["raw_score"] is not None
            )
            assert 0 <= r["probability_right"] <= 1
        elif i == 3:
            assert (
                r["provenance"] == Origin.SYNTHETIC
                and r["abstain"]
                and r["probability_right"] is None
            )
        else:
            assert r["abstain"] and r["reason"] == signals[i][1] and s.controller.current is None
    elif i == 1:
        s.apply(command(s))
        assert step(s, 10)["pose"]["x"] == pytest.approx(0.08)
        assert s.body.left_rad == s.body.right_rad > 0
    elif i in (10, 23, 24):
        s.apply(command(s))
        step(s)
        s.apply(Action(op="inject", fault="restart" if i == 23 else "disconnect"))
        assert not s.controller.connected and not s.controller.current and s.phase == "interrupted"
        if i == 24:
            s.apply(Action(op="reconnect"))
            assert step(s)["pose"]["v"] == 0
    elif i in (11, 12, 13, 26, 27, 33):
        fault = {
            11: "heartbeat",
            12: "obstacle",
            13: "sensor_unavailable",
            26: "sensor_invalid",
            27: "delayed_ack",
            33: "collision",
        }[i]
        s.apply(command(s))
        s.apply(Action(op="inject", fault=fault))
        step(s, 12)
        assert s.body.v == 0 and not s.controller.current
        if i == 11:
            assert s.decision.reason == "heartbeat_timeout"
    elif i in (14, 15):
        s.apply(command(s))
        s.apply(Action(op="estop"))
        s.apply(command(s, 2))
        assert s.latched and s.decision.authorized is None and not s.controller.current
        if i == 15:
            s.apply(Action(op="release"))
            assert not s.latched and step(s)["pose"]["x"] == 0
    elif i in (16, 17, 18):
        s.apply(command(s, 2))
        step(s, 10)
        s.apply(command(s, {16: 2, 17: 3, 18: 1}[i], created_ms=0, ttl_ms=100))
        assert (
            s.decision.reason == {16: "duplicate", 17: "expired_or_future", 18: "out_of_order"}[i]
            and not s.controller.current
        )
    elif i in (19, 20):
        s.apply(command(s, source="physical"))
        assert not s.decision.physical and s.decision.reason == "physical_disabled"
        s.apply(command(s, 2, mode="physical"))
        assert s.decision.authorized is None
    elif i == 21:
        other = start()
        for a in (
            command(s, movement="right"),
            Action(op="step", ticks=22),
            command(s, 2, created_ms=440),
            Action(op="step", ticks=8),
        ):
            assert s.apply(a) == other.apply(a)
        assert list(s.events) == list(other.events) and s.body.y < 0
    elif i == 22:
        for seq in range(1, 10):
            s.apply(command(s, seq, movement="reverse"))
            step(s, 50)
            if s.collision:
                break
        assert s.collision and s.body.x > -1.9 and s.body.v == 0
    elif i == 25:
        with ThreadPoolExecutor(2) as pool:
            list(pool.map(s.apply, [command(s), Action(op="estop")]))
        assert s.latched and not s.controller.current and step(s)["pose"]["x"] == 0
    else:
        raise AssertionError("Uncovered scenario")
    if os.environ.get("NM01_CAPTURE") == "1":
        path = REPORT.parent / "simulation/scenarios.jsonl"
        path.parent.mkdir(exist_ok=True, parents=True)
        state = s.state()
        row = {
            "id": f"S{i:02d}",
            "expected": EXPECTED[i - 1],
            "observed": {
                k: state[k] for k in ("pose", "latched", "phase", "collision", "inference")
            },
            "config": state["config"],
            "elapsed_ms": s.now,
            "trace": list(s.events)[-2:],
            "decision": state["decision"],
            "result": "PASS",
            "failure": None,
        }
        with path.open("w" if i == 1 else "a", encoding="utf8") as f:
            f.write(json.dumps(row, separators=(",", ":")) + "\n")


def test_default_sequence_and_bounds():
    s = Session("demo", Config())
    s.apply(command(s))
    assert not s.controller.current
    s.apply(Action(op="start"))
    for seq, kwargs in enumerate(
        ({"source": "neural"}, {"session": "someone_else"}, {"created_ms": 10}), start=2
    ):
        s.apply(command(s, seq, **kwargs))
        assert not s.controller.current
    for bad in (
        {"power": float("nan")},
        {"power": 2},
        {"authorized": True},
        {"movement": "fly"},
        {"sequence": 0},
    ):
        with pytest.raises(ValidationError):
            Command.model_validate({**command(s).command.model_dump(), **bad})
    for mode in ("observe", "physical"):
        with pytest.raises(ValueError):
            start(mode)
    s.apply(command(s, 9, ttl_ms=100))
    step(s, 5)
    assert s.decision.reason == "expired" and s.body.v == 0
    for _ in range(270):
        step(s)
    assert len(s.events) == 256


def test_motion_and_safety_arena():
    s = start(scene="safety")
    s.apply(command(s))
    step(s, 50)
    assert s.decision.reason == "obstacle" and 0 < s.body.x < 0.35
    s.apply(Action(op="pause"))
    with pytest.raises(ValueError):
        step(s)
    s.apply(Action(op="resume"))
    assert step(s)["pose"]["v"] == 0
    s.apply(Action(op="estop"))
    s.apply(Action(op="reset"))
    assert s.latched
    adapter = SerialEsp32Adapter("unavailable")
    assert not adapter.connect() and not adapter.capabilities()
    with pytest.raises(ConnectionError):
        adapter.ping()
    assert adapter.send_frame(b"blocked").error_code == "UNSUPPORTED"


def test_dataset_integrity(tmp_path, monkeypatch):
    store = DatasetStorage(tmp_path)
    p = PhysioNetEEGBCIProvider()

    def offline(*args, **kwargs):
        raise OSError("offline")

    monkeypatch.setattr("mne.datasets.eegbci.load_data", offline)
    with pytest.raises(RuntimeError, match="S001_R04"):
        p.download(storage=store)
    rid = "rec_eegbci_S001_R04"
    assert p.verify(rid, store) == DatasetCacheStatus.MISSING
    with pytest.raises(ValueError):
        p.load_signal(rid, storage=store)
    path = store.resolve_safe_path("physionet-eegbci/S001/S001R04.edf")
    path.write_bytes(b"EDF_FIXTURE_HEADER_PLACEHOLDER")
    assert p.verify(rid, store) == DatasetCacheStatus.CORRUPT
    report = DatasetService(storage=store).get_manifest(p.DATASET_ID)
    assert report.checksums[0].verification_status == "CORRUPT"
    assert report.recordings[0].provenance == Origin.UNKNOWN
    with pytest.raises(ValueError):
        p.download(storage=store)
    with pytest.raises(ValueError):
        p.verify("rec_eegbci_../_R04", store)
    monkeypatch.setattr(p, "hashes", lambda: {})
    with pytest.raises(ValueError):
        p.verify(rid, store)
    p.VERSION = "2"
    with pytest.raises(ValueError):
        p.verify(rid, store)


def test_quality_calibration_and_continuity():
    x = np.random.default_rng(123).normal(size=(3, 500))
    y = x.copy()
    y[:, 250:] = 200
    np.testing.assert_array_equal(bandpass(x, 250)[:, :250], bandpass(y, 250)[:, :250])
    assert inspect(np.full_like(x, np.nan), 250).issues
    assert "line_noise" in inspect(np.sin(np.arange(500)[None] * 2 * np.pi * 50 / 250), 250).issues
    c = Calibration(
        participant="p", session="s", model="m", rate=250, device="d", state="COLLECTING"
    )
    assert not c.validate_trials(np.zeros(20), 0)
    assert c.state == "INSUFFICIENT_DATA"
    w = Window(
        stream="abc",
        sequence=1,
        end_ms=2000,
        channels=["C3", "Cz", "C4"],
        rate=250,
        units="uV",
        samples=x.tolist(),
        missing=0,
        connected=True,
        provenance=Origin.SYNTHETIC,
    )
    with pytest.raises(ValidationError):
        Window.model_validate({**w.model_dump(), "units": "unknown"})
    h = Confirmation()
    assert not h.observe(w, "left")
    assert h.observe(w.model_copy(update={"sequence": 2, "end_ms": 4000}), "left")
    assert not h.observe(w.model_copy(update={"sequence": 3, "end_ms": 8000}), "left")
    assert not h.observe(w, "right")


def test_security_and_split(tmp_path):
    p = tmp_path / "legacy.joblib"
    p.write_bytes(b"unknown")
    with pytest.raises(ValueError):
        artifacts.load(p)
    trial = Trial("B01.1.0", "B01", 1, 0, np.zeros((3, 500)), False)
    with pytest.raises(ValueError):
        split([trial, trial], "within_session")


def test_api_and_recovery(tmp_path, monkeypatch):
    db = DatabaseManager(f"sqlite:///{tmp_path / 'lab.db'}")
    db.initialize_db()
    db.initialize_db()
    monkeypatch.setattr(lab, "default_db_manager", db)
    client = TestClient(app)
    url = "/api/lab/sessions"
    assert client.post(url, json={"mode": "physical"}).status_code == 403
    assert client.post(url, json={}, headers={"Origin": "https://example.com"}).status_code == 403
    for route in ("/api/transport/commands/send", "/api/hardware/hil/run"):
        assert client.post(route, json={"decision": "AUTHORIZED"}).status_code == 403
    session = client.post(url, json={}).json()["session"]
    endpoint = f"{url}/{session}"
    assert client.post(endpoint, json={"op": "command", "authorized": True}).status_code == 422
    with client.websocket_connect(endpoint + "/events") as ws:
        assert ws.receive_json()["type"] == "created"
        assert client.post(endpoint, json={"op": "estop"}).json()["latched"]
        event = ws.receive_json()
        assert event["payload"]["reason"] == "estop"
        assert ws.receive_json()["sequence"] == 3
        ws.send_text("bad")
        with pytest.raises(WebSocketDisconnect):
            ws.receive_json()
    with client.websocket_connect(endpoint + "/events?after=2") as ws:
        assert ws.receive_json()["sequence"] == 3
    expected = client.get(endpoint).json()
    lab.shutdown()
    assert client.get(endpoint).status_code == 404
    assert client.get(endpoint + "/replay").json() == expected
    assert not client.get(url).json()[0]["active"]


def test_emergency_journal_failure(monkeypatch):
    active = {key: Session(key, Config()) for key in ("one", "two")}
    monkeypatch.setattr(lab, "sessions", active.copy())
    for s in active.values():
        s.apply(Action(op="start"))
        s.apply(command(s))
        step(s)
        assert s.body.v > 0

    def fail_first(s, a):
        assert all(
            item.latched and item.controller.current is None and item.body.v == 0
            for item in active.values()
        )
        if s.id == "one":
            raise OSError("full disk")

    monkeypatch.setattr(lab, "record", fail_first)
    with pytest.raises(lab.HTTPException) as error:
        lab.halt_all()
    assert error.value.status_code == 503
    assert list(lab.sessions) == ["two"]


def test_rejected_transition_journal(tmp_path, monkeypatch):
    db = DatabaseManager(f"sqlite:///{tmp_path / 'lab.db'}")
    db.initialize_db()
    monkeypatch.setattr(lab, "default_db_manager", db)
    monkeypatch.setattr(lab, "sessions", {})
    session = lab.create(Config())["session"]
    s = lab.get(session)
    lab.apply(s, Action(op="start"))
    lab.apply(s, command(s))
    with pytest.raises(lab.HTTPException):
        lab.apply(s, Action(op="resume"))
    assert s.phase == "interrupted"
    assert s.controller.current is None and lab.playback(session) == s.state()


def test_altered_replay_never_inherits_public_provenance(monkeypatch):
    monkeypatch.setattr("neuromove.simulation.lab.replay", lambda *_: np.zeros((3, 500)))
    monkeypatch.setattr("neuromove.simulation.lab.load_projection", lambda *_: None)
    s = start("replay")
    s.apply(Action(op="inject", fault="noise"))
    result = s.apply(Action(op="signal"))
    assert result["inference"]["provenance"] == Origin.SYNTHETIC
    assert result["inference"]["abstain"]
    assert not s.controller.current


def test_cue_practice_rejects_non_simulated_sources():
    from neuromove.calibration.models import StartCalibrationSessionRequest
    from neuromove.calibration.service import CalibrationService

    for mode in ("REPLAY", "LIVE"):
        request = StartCalibrationSessionRequest(
            subject_id="demo", profile_id="demo", source_mode=mode
        )
        with pytest.raises(ValueError, match="synthetic simulation only"):
            CalibrationService().start_session(request)
