"""Regression coverage for journal review, deletion, provenance and replay isolation."""

from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from neuromove.api import lab
from neuromove.api.app import app
from neuromove.database.connection import DatabaseManager


@pytest.fixture
def client(tmp_path, monkeypatch):
    db = DatabaseManager(f"sqlite:///{tmp_path / 'lab.db'}")
    db.initialize_db()
    monkeypatch.setattr(lab, "default_db_manager", db)
    monkeypatch.setattr(lab, "sessions", {})
    return TestClient(app)


url = "/api/lab/sessions"


@pytest.mark.parametrize("scene", ["arena", "corridor", "indoor", "safety"])
def test_sync(client, scene):
    run = client.post(url, json={"scene": scene}).json()
    path = url + "/" + run["session"]
    assert client.get(url).json()[0]["config"] == run["config"]
    with client.websocket_connect(path + "/events?after=1") as ws:
        first = client.post(path, json={"op": "start"}).json()
        assert ws.receive_json()["type"] == "safety"
        state = ws.receive_json()
        assert state["payload"]["snapshot"] == first
    for op in ("signal", "estop", "release", "stop"):
        final = client.post(path, json={"op": op}).json()
    timeline = client.get(path + "/timeline").json()
    assert timeline["verified"]
    assert timeline["frames"][3]["latched"]
    assert not timeline["frames"][4]["latched"]
    assert timeline["frames"][2]["inference"]["abstain"]
    assert timeline["final"]["pose"] == final["pose"]
    assert not timeline["final"]["physical_enabled"]
    assert len(client.get(path + "/journal").json()["records"]) == 6


def test_confirm_on_unchanged_inactive_session(client):
    first = client.post(url, json={}).json()["session"]
    second = client.post(url, json={}).json()["session"]
    path = url + "/" + first
    body = {"confirmation": "DELETE " + first, "last_sequence": 1}
    assert client.post(path + "/erase", json=body).status_code == 409
    final = client.post(path, json={"op": "stop"}).json()
    assert client.post(path + "/erase", json=body).status_code == 409
    body["last_sequence"] = final["sequence"]
    assert client.post(path + "/erase", json={**body, "confirmation": first}).status_code == 422
    assert client.post(path + "/erase", json=body).json()["rows_removed"] == 2
    assert client.get(path + "/journal").status_code == 404
    assert client.get(url).json()[0]["session"] == second
    assert client.get("/api/lab/retention").json()["rows"] == 1


def test_limits_and_drift(client, monkeypatch):
    monkeypatch.setattr(lab, "JOURNAL_LIMIT", 1)
    sid = client.post(url, json={}).json()["session"]
    assert client.post(url, json={}).status_code == 409
    with closing(lab.default_db_manager.get_connection()) as db, db:
        db.execute("UPDATE lab_log SET clock_ms=1 WHERE session=?", (sid,))
    assert client.get(url + "/" + sid + "/timeline").status_code == 409
    assert client.get(url + "/" + sid + "/journal").status_code == 200


def test_signal_and_missing_file(client, monkeypatch):
    path = "/api/lab/signals/"
    data = client.get(path + "synthetic").json()
    assert data["origin"] == "SYNTHETIC_TEST_DATA"
    assert data["quality"][4]["issues"]
    assert data["samples"] == len(data["filtered"][0]) == 6000
    assert data["frequency"][10] == 10
    assert client.get(path + "synthetic?low=20&high=11").status_code == 422
    assert client.get(path + "public?recording=unknown").status_code == 422

    def missing(*args):
        raise ValueError

    monkeypatch.setattr("neuromove.api.studio.replay", missing)
    assert client.get(path + "graz").status_code == 409
    assert client.get("/api/lab/scenarios").json()[0]["id"] == "S01"
