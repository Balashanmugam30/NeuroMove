"""Authoritative virtual session. One input at a time, time advances only on step."""

import threading
from collections import deque
from dataclasses import asdict
from typing import Literal

import numpy as np
from pydantic import Field, model_validator

from ..foundation.registry import Subject, load_projection, replay
from ..foundation.signal import CHANNELS, Confirmation, Inference, Origin, Window, infer
from ..safety.virtual import Command, Decision, Mode, Strict, arbitrate
from .world import DT_MS, Body, Config, World

Fault = Literal[
    "noise",
    "flatline",
    "clipping",
    "missing_channels",
    "packet_loss",
    "delayed_samples",
    "stale",
    "low_confidence",
    "unstable",
    "model_unavailable",
    "invalid_calibration",
    "disconnect",
    "heartbeat",
    "delayed_ack",
    "duplicate",
    "out_of_order",
    "expired",
    "obstacle",
    "sensor_unavailable",
    "sensor_invalid",
    "collision",
    "estop",
    "restart",
]


class Action(Strict):
    op: Literal[
        "start",
        "pause",
        "resume",
        "step",
        "stop",
        "reset",
        "command",
        "inject",
        "clear",
        "estop",
        "release",
        "signal",
        "disconnect",
        "reconnect",
    ]
    command: Command | None = None
    fault: Fault | None = None
    ticks: int = Field(default=1, ge=1, le=500, strict=True)
    participant: Subject = "B01"
    trial: int = Field(default=0, ge=0, lt=160, strict=True)

    @model_validator(mode="after")
    def check(self):
        if (self.command is not None) != (self.op == "command") or (self.fault is not None) != (
            self.op in ("inject", "clear")
        ):
            raise ValueError("Operation does not match payload")
        return self


class VirtualController:
    def __init__(self):
        self.connected = False
        self.heartbeat_ms = 0
        self.last_sequence = 0
        self.ack_ms: int | None = None
        self.current: Command | None = None

    def cancel(self, body: Body):
        self.current = None
        self.ack_ms = None
        body.stop()

    def execute(self, now: int, body: Body):
        cmd = self.current
        if cmd is None or self.ack_ms is None or now < self.ack_ms:
            return
        v, w = {
            "forward": (0.4, 0.0),
            "reverse": (-0.25, 0.0),
            "left": (0.0, 1.8),
            "right": (0.0, -1.8),
            "stop": (0.0, 0.0),
        }[cmd.movement]
        body.v, body.omega = v * cmd.power, w * cmd.power


class Session:
    def __init__(self, session: str, config: Config):
        self.id = session
        self.config = config
        self.world = World(config)
        self.lock = threading.RLock()
        self.history = Confirmation()
        self.events: deque[dict] = deque(maxlen=256)
        self.serial = 0
        self.now = 0
        self.phase = "created"
        self.body = Body()
        self.controller = VirtualController()
        self.faults: set[str] = set()
        self.latched = False
        self.collision = False
        self.decision: Decision | None = None
        self.inference: Inference | None = None
        self.event("created", config.model_dump(mode="json"))

    def event(self, kind: str, payload: dict, origin: Origin = Origin.VIRTUAL):
        self.serial += 1
        self.events.append(
            {
                "type": kind,
                "version": 1,
                "time_ms": self.now,
                "session": self.id,
                "sequence": self.serial,
                "provenance": origin.value,
                "payload": payload,
            }
        )

    def halt(self, reason: str):
        self.controller.cancel(self.body)
        self.history.reset()
        self.decision = Decision(
            trace=f"{self.id}:{self.serial + 1}",
            time_ms=self.now,
            reason=reason,
            state="ESTOP" if self.latched else "STOPPED",
        )
        self.event("safety", self.decision.model_dump())

    def distance(self):
        if self.faults.intersection({"sensor_invalid", "sensor_unavailable"}):
            return None
        return 0.0 if "obstacle" in self.faults else self.world.distance(self.body, self.now)

    def interlock(self):
        if self.latched:
            return "estop"
        if self.phase != "running":
            return "not_running"
        if not self.controller.connected or "disconnect" in self.faults:
            return "disconnect"
        if self.now - self.controller.heartbeat_ms > 200:
            return "heartbeat_timeout"
        if self.collision:
            return "collision"
        distance = self.distance()
        if distance is None:
            return "sensor_invalid"
        if distance < 0.08:
            return "obstacle"
        if self.faults - {"heartbeat"}:
            return sorted(self.faults - {"heartbeat"})[0]
        return None

    def propose(self, cmd: Command, evidence: Inference | None = None):
        c = self.controller
        decision = arbitrate(
            cmd,
            session=self.id,
            mode=self.config.mode,
            now=self.now,
            sequence=c.last_sequence,
            trace=f"{self.id}:{self.serial + 1}",
            interlock=self.interlock(),
            evidence=evidence,
        )
        c.cancel(self.body)
        if cmd.session == self.id and cmd.mode == self.config.mode:
            c.last_sequence = max(cmd.sequence, c.last_sequence)
        if self.latched:
            decision.state = "ESTOP"
        if decision.authorized and cmd.movement != "stop":
            c.current = cmd
            c.ack_ms = self.now + self.config.delay_ms
        self.decision = decision
        self.event("safety", decision.model_dump())

    def tick(self):
        self.now += DT_MS
        c = self.controller
        if c.connected and "heartbeat" not in self.faults:
            c.heartbeat_ms = self.now
        if c.current:
            cmd = c.current
            reason = self.interlock()
            if self.now >= cmd.created_ms + cmd.ttl_ms:
                reason = "expired"
            if reason:
                self.halt(reason)
                return
            c.execute(self.now, self.body)
            x, y, _ = self.body.next_pose()
            if self.world.collision(x, y):
                self.collision = True
                self.event("collision", {"x": x, "y": y})
                self.halt("collision")
                return
            self.body.integrate()

    def process(self, action: Action):
        self.inference = None
        auth = self.config.mode == Mode.REPLAY
        if self.phase != "running" or self.config.mode not in (Mode.REPLAY, Mode.SYNTHETIC):
            self.halt("unavailable")
            return
        windows = [replay(action.participant, action.trial, h) for h in range(2)] if auth else []
        self.halt("observing")
        rng = np.random.default_rng(self.config.seed + self.serial)
        model = load_projection(action.participant) if auth else None
        modified = self.faults.intersection({"noise", "flatline", "clipping", "missing_channels"})
        origin = Origin.PUBLIC if auth and not modified else Origin.SYNTHETIC
        stream = f"{self.id}/{action.participant}/4/{action.trial}"
        for half in range(2):
            x = (
                windows[half]
                if auth
                else rng.normal(0, 3, (3, 500)) + 10 * np.sin(np.arange(500) * 2 * np.pi / 25)
            )
            if "noise" in self.faults:
                x += rng.normal(0, 300, x.shape)
            if "flatline" in self.faults:
                x[0] = 0
            if "clipping" in self.faults:
                x[1, 20:80] = 600
            if "missing_channels" in self.faults:
                x = x[:2]
            self.now += 2000
            if self.controller.connected and "heartbeat" not in self.faults:
                self.controller.heartbeat_ms = self.now
            latency = 500 if self.faults.intersection({"stale", "delayed_samples"}) else 0
            w = Window(
                stream=stream,
                sequence=half,
                end_ms=self.now - latency,
                rate=250,
                channels=list(CHANNELS[: len(x)]),
                samples=x.tolist(),
                units="uV",
                connected=self.controller.connected,
                missing=int("packet_loss" in self.faults),
                provenance=origin,
            )
            self.inference = infer(
                w, self.now, self.history, model, action.participant, "Graz", tuple(self.faults)
            )
            info = self.inference.model_dump(
                mode="json", exclude={"preprocessing_ms", "inference_ms", "decision_ms"}
            )
            self.event("quality", info["quality"], origin)
            self.event("inference", info, origin)
        if self.inference and self.inference.proposed:
            self.propose(
                Command(
                    session=self.id,
                    mode=self.config.mode,
                    source="neural",
                    sequence=self.controller.last_sequence + 1,
                    created_ms=self.now,
                    ttl_ms=300,
                    movement=self.inference.proposed,
                    power=0.5,
                ),
                self.inference,
            )
        elif self.inference:
            self.halt(self.inference.reason)

    def apply(self, a: Action) -> dict:
        with self.lock:
            op = a.op
            c = self.controller
            if op == "estop" or (op == "inject" and a.fault == "estop"):
                self.latched = True
                self.halt("estop")
            elif op == "release":
                if self.latched:
                    self.latched = False
                    self.halt("reset_no_resume")
            elif op in ("disconnect", "stop", "pause", "reset") or (
                op == "inject" and a.fault in ("disconnect", "restart")
            ):
                if op == "pause" and self.phase != "running":
                    raise ValueError("Not running")
                if op == "reset":
                    self.body = Body()
                    self.collision = False
                    self.faults.clear()
                    self.inference = None
                self.phase = {"pause": "paused", "reset": "created", "stop": "stopped"}.get(
                    op, "interrupted"
                )
                c.connected = False
                self.halt(a.fault or op)
            elif op in ("start", "resume", "reconnect"):
                if self.phase != {
                    "start": "created",
                    "resume": "paused",
                    "reconnect": "interrupted",
                }[op] or self.config.mode not in (Mode.SYNTHETIC, Mode.REPLAY):
                    raise ValueError("Unsupported transition")
                self.phase = "running"
                c.connected = True
                c.heartbeat_ms = self.now
                self.halt("started_idle")
            elif op == "step":
                if self.phase != "running":
                    raise ValueError("Not running")
                for _ in range(a.ticks):
                    self.tick()
            elif op == "command" and a.command:
                self.propose(a.command)
            elif op == "signal":
                self.process(a)
            elif op == "inject" and a.fault:
                self.faults.add(a.fault)
                if a.fault == "collision":
                    self.collision = True
                if a.fault != "heartbeat":
                    self.halt(a.fault)
                self.event("fault", {"fault": a.fault})
            elif op == "clear" and a.fault:
                self.faults.discard(a.fault)
                self.halt("cleared_idle")
            self.event(
                "state",
                {
                    "op": op,
                    "phase": self.phase,
                    "pose": asdict(self.body),
                    "latched": self.latched,
                    "snapshot": {**self.state(), "sequence": self.serial + 1},
                },
            )
            return self.state()

    def state(self):
        c = self.controller
        return {
            "engine": "1",
            "session": self.id,
            "sequence": self.serial,
            "phase": self.phase,
            "config": self.config.model_dump(mode="json"),
            "time_ms": self.now,
            "pose": asdict(self.body),
            "world": self.world.geometry(),
            "collision": self.collision,
            "decision": self.decision.model_dump() if self.decision else None,
            "latched": self.latched,
            "faults": sorted(self.faults),
            "controller": {
                "connected": c.connected,
                "last_sequence": c.last_sequence,
                "heartbeat_ms": c.heartbeat_ms,
                "ack_due_ms": c.ack_ms,
                "acknowledged": c.ack_ms is not None and self.now >= c.ack_ms,
                "command": c.current.model_dump(mode="json") if c.current else None,
            },
            "sensors": {
                "distance_m": self.distance(),
                "valid": self.distance() is not None,
                "yaw_rad": self.body.yaw,
                "provenance": Origin.VIRTUAL,
            },
            "inference": self.inference.model_dump(mode="json") if self.inference else None,
            "physical_enabled": False,
        }
