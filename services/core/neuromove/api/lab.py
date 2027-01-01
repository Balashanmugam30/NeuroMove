"""Loopback only. Persist replay inputs and decisions, never live commands on restart."""

import asyncio
import json
import threading
from contextlib import closing
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query, WebSocket, WebSocketDisconnect
from pydantic import BaseModel

from ..database.connection import default_db_manager
from ..foundation.registry import Subject, benchmark, load_projection
from ..foundation.signal import Inference
from ..safety.virtual import Decision, Mode, Strict
from ..simulation.lab import Action, Config, Session
from .studio import studio_router

router = APIRouter(prefix="/api/lab", tags=["Virtual laboratory"])
router.include_router(studio_router)
JOURNAL_LIMIT = 250_000
lock = threading.RLock()
sessions: dict[str, Session] = {}


class Snapshot(BaseModel):
    engine: str
    session: str
    sequence: int
    config: Config
    phase: str
    time_ms: int
    pose: dict[str, float]
    world: dict
    collision: bool
    decision: Decision | None
    latched: bool
    faults: list[str]
    controller: dict
    sensors: dict
    inference: Inference | None
    physical_enabled: bool


class Event(BaseModel):
    type: str
    version: int
    time_ms: int
    session: str
    sequence: int
    provenance: str
    payload: dict


def record(s: Session, a: Action | None):
    with closing(default_db_manager.get_connection()) as db, db:
        db.execute(
            "INSERT INTO lab_log(session,seq,config,action,decision,phase,clock_ms) VALUES (?,?,?,?,?,?,?)",
            (
                s.id,
                s.serial,
                s.config.model_dump_json() if a is None else None,
                a.model_dump_json() if a else None,
                s.decision.model_dump_json() if s.decision else None,
                s.phase,
                s.now,
            ),
        )


def get(session: str) -> Session:
    if session not in sessions:
        raise HTTPException(
            404, "No active session. Start a new simulation or replay the saved history."
        )
    return sessions[session]


@router.get("/evidence")
def evidence() -> dict[str, Any]:
    try:
        return benchmark()
    except (ValueError, OSError) as exc:
        raise HTTPException(409, "Unverified benchmark") from exc


@router.get("/models/{subject}")
def status(subject: Subject) -> dict[str, Any]:
    try:
        model = load_projection(subject)
    except (ValueError, OSError) as exc:
        raise HTTPException(409, "Unverified model or calibration") from exc
    return {
        "available": model is not None,
        "deployment": False,
        "model": model["id"] if model else None,
        "calibration": model["calibration"] if model else {"state": "NOT_STARTED"},
    }


@router.post("/sessions", response_model=Snapshot)
def create(config: Config):
    if config.mode not in (Mode.SYNTHETIC, Mode.REPLAY):
        raise HTTPException(403, "Physical operation unavailable")
    with lock:
        with closing(default_db_manager.get_connection()) as db:
            if db.execute("SELECT count(*) FROM lab_log").fetchone()[0] >= JOURNAL_LIMIT:
                raise HTTPException(409, "Journal limit reached. Export and review local history.")
        if len(sessions) >= 32:
            retired = next(
                (
                    key
                    for key, s in sessions.items()
                    if s.phase in ("interrupted", "stopped", "created")
                ),
                None,
            )
            if not retired:
                raise HTTPException(409, "Stop an active simulation first")
            sessions.pop(retired)
        session = Session(uuid4().hex, config)
        record(session, None)
        sessions[session.id] = session
        return session.state()


@router.get("/sessions")
def recent(limit: int = Query(100, ge=1, le=500), offset: int = Query(0, ge=0)) -> list[dict]:
    with closing(default_db_manager.get_connection()) as db:
        rows = db.execute(
            """SELECT l.session,l.seq,l.phase,l.clock_ms,l.created_at,c.config
           FROM lab_log l JOIN lab_log c ON c.session=l.session AND c.seq=1
           WHERE l.seq=(SELECT max(seq) FROM lab_log WHERE session=l.session)
           ORDER BY l.rowid DESC LIMIT ? OFFSET ?""",
            (limit, offset),
        )
        return [
            {**dict(r), "config": json.loads(r["config"]), "active": r["session"] in sessions}
            for r in rows
        ]


@router.get("/retention")
def retention():
    with closing(default_db_manager.get_connection()) as db:
        rows, count = db.execute("SELECT count(*),count(DISTINCT session) FROM lab_log").fetchone()
    return {"rows": rows, "sessions": count, "soft_limit": JOURNAL_LIMIT, "session_limit": 20000}


class EraseRequest(Strict):
    confirmation: str
    last_sequence: int


@router.post("/sessions/{session}/erase")
def erase(session: str, data: EraseRequest):
    if data.confirmation != "DELETE " + session:
        raise HTTPException(422, "Confirm the exact session identifier")
    with lock, closing(default_db_manager.get_connection()) as db, db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute(
            "SELECT phase,seq FROM lab_log WHERE session=? ORDER BY seq DESC LIMIT 1", (session,)
        ).fetchone()
        if (
            not row
            or row["seq"] != data.last_sequence
            or (session in sessions and row["phase"] != "stopped")
        ):
            raise HTTPException(
                409, "Only unchanged, inactive history or stopped sessions may be removed"
            )
        count = db.execute("DELETE FROM lab_log WHERE session=?", (session,)).rowcount
        sessions.pop(session, None)
    return {"session": session, "rows_removed": count}


@router.get("/sessions/{session}", response_model=Snapshot)
def read(session: str):
    with lock:
        return get(session).state()


@router.get("/sessions/{session}/events", response_model=list[Event])
def events(session: str, after: int = Query(0, ge=0)):
    with lock:
        return [e for e in get(session).events if e["sequence"] > after]


def persist_or_retire(s: Session, a: Action):
    try:
        record(s, a)
    except Exception:
        s.halt("journal_failure")
        sessions.pop(s.id, None)
        raise


def apply(s: Session, a: Action):
    try:
        result = s.apply(a)
    except (ValueError, OSError) as exc:
        # Journal a safe transition so a rejected request cannot revive motion on replay.
        interrupt = Action(op="disconnect")
        s.apply(interrupt)
        persist_or_retire(s, interrupt)
        raise HTTPException(409, "Invalid transition or verified replay data unavailable") from exc
    except Exception:
        s.halt("internal_error")
        sessions.pop(s.id, None)
        raise
    persist_or_retire(s, a)
    return result


def halt_all():
    # Cancel every active command before attempting any disk I/O.
    with lock:
        action = Action(op="estop")
        active = list(sessions.values())
        for s in active:
            s.apply(action)
        failed = False
        for s in active:
            try:
                persist_or_retire(s, action)
            except Exception:
                failed = True
        if failed:
            raise HTTPException(503, "Stopped all sessions, emergency journal incomplete")


def shutdown():
    with lock:
        for s in sessions.values():
            s.apply(Action(op="disconnect"))
        sessions.clear()


@router.post("/sessions/{session}", response_model=Snapshot)
def control(session: str, action: Action):
    from ..safety.service import default_safety_service

    with lock:
        s = get(session)
        if action.op not in ("estop", "stop", "disconnect") and s.serial >= 19_995:
            with closing(default_db_manager.get_connection()) as db:
                n = db.execute(
                    "SELECT count(*) FROM lab_log WHERE session=?", (session,)
                ).fetchone()[0]
            if n >= 19_995:
                if s.phase != "stopped":
                    apply(s, Action(op="stop"))
                raise HTTPException(409, "Session journal full. Review or export this run.")
        if action.op in ("start", "resume", "step", "reconnect", "release", "signal", "command"):
            snap = default_safety_service.get_current_snapshot()
            if (
                snap.emergency_stop
                or snap.lockout
                or snap.operator_hold
                or snap.current_state in ("EMERGENCY_STOP", "LOCKED_OUT", "RESET_PENDING")
            ):
                return apply(s, Action(op="estop"))
        return apply(s, action)


def journal(session: str):
    with closing(default_db_manager.get_connection()) as db:
        rows = db.execute(
            """SELECT config,action,seq,decision,phase,clock_ms,created_at
                           FROM lab_log WHERE session=? ORDER BY seq LIMIT 20002""",
            (session,),
        ).fetchall()
    if not rows:
        raise HTTPException(404, "Unknown simulation")
    if len(rows) > 20001:
        raise HTTPException(413, "Replay exceeds 20000 operations")
    return rows


@router.get("/sessions/{session}/journal")
def export_journal(session: str):
    return {
        "session": session,
        "engine": "1",
        "provenance": "SIMULATED_TELEMETRY",
        "records": [
            {
                k: (json.loads(v) if v and k in ("config", "action", "decision") else v)
                for k, v in dict(row).items()
            }
            for row in journal(session)
        ],
    }


def reconstruct(session: str, history: bool = False):
    rows = journal(session)
    s = Session(session, Config.model_validate_json(rows[0]["config"]))
    frames = []
    for index, row in enumerate(rows):
        before = s.serial if index else 0
        action = None
        if index:
            try:
                action = Action.model_validate_json(row["action"])
                s.apply(action)
            except (OSError, ValueError) as exc:
                raise HTTPException(409, "Replay dependency unavailable") from exc
        if (
            s.serial != row["seq"]
            or s.now != row["clock_ms"]
            or s.phase != row["phase"]
            or (s.decision.model_dump_json() if s.decision else None) != row["decision"]
        ):
            raise HTTPException(409, "Replay diverged")
        if history:
            state = s.state()
            frames.append(
                {
                    "sequence": s.serial,
                    "time_ms": s.now,
                    "phase": s.phase,
                    "pose": state["pose"],
                    "controller": state["controller"],
                    "decision": state["decision"],
                    "inference": state["inference"],
                    "sensors": state["sensors"],
                    "latched": s.latched,
                    "faults": state["faults"],
                    "collision": s.collision,
                    "op": action.op if action else "created",
                    "events": [
                        e for e in s.events if e["sequence"] > before and e["type"] != "state"
                    ],
                }
            )
    return {"final": s.state(), "frames": frames, "verified": True}


@router.get("/sessions/{session}/timeline")
def timeline(session: str):
    return reconstruct(session, True)


@router.get("/sessions/{session}/replay", response_model=Snapshot)
def playback(session: str):
    return reconstruct(session)["final"]


@router.websocket("/sessions/{session}/events")
async def subscribe(ws: WebSocket, session: str, after: int = 0):
    import re

    origin = ws.headers.get("origin")
    if origin and not re.fullmatch(r"https?://(localhost|127\.0\.0\.1)(:[0-9]+)?", origin):
        await ws.close(code=1008)
        return
    await ws.accept()
    if session not in sessions or after < 0 or after > sessions[session].serial:
        await ws.close(code=1008)
        return
    try:
        while True:
            with lock:
                if session not in sessions:
                    break
                s = get(session)
                if after < s.events[0]["sequence"] - 1:
                    await_resync = True
                    packet = {
                        "type": "snapshot",
                        "version": 1,
                        "session": session,
                        "time_ms": s.now,
                        "sequence": s.serial,
                        "provenance": "SIMULATED_TELEMETRY",
                        "payload": s.state(),
                    }
                else:
                    await_resync = False
                    batch = [e for e in s.events if e["sequence"] > after][:32]
            for message in [packet] if await_resync else batch:
                await asyncio.wait_for(ws.send_json(message), 2)
                after = message["sequence"]
            try:
                msg = await asyncio.wait_for(ws.receive(), 0.1)
                if msg["type"] == "websocket.disconnect":
                    return
                if msg.get("text") != "ping":
                    await ws.close(code=1008)
                    return
                await ws.send_json({"type": "pong", "sequence": after})
            except TimeoutError:
                pass
    except (WebSocketDisconnect, TimeoutError, RuntimeError):
        return
