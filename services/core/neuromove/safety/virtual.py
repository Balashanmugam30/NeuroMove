"""NM-01 command boundary. Only an in-process virtual controller consumes decisions."""

from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from ..foundation.signal import Inference, Origin


class Mode(StrEnum):
    SYNTHETIC = "synthetic"
    REPLAY = "replay"
    OBSERVE = "observe"
    PHYSICAL = "physical"


Movement = Literal["forward", "reverse", "left", "right", "stop"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False, validate_assignment=True)


class Command(Strict):
    session: str = Field(pattern=r"^[a-zA-Z0-9_-]{1,64}$")
    mode: Mode
    source: Literal["manual", "neural", "physical"]
    sequence: int = Field(ge=1, le=2**31 - 1, strict=True)
    created_ms: int = Field(ge=0, strict=True)
    ttl_ms: int = Field(ge=20, le=1000, strict=True)
    movement: Movement
    power: float = Field(gt=0, le=1, strict=True)


class Decision(Strict):
    trace: str
    time_ms: int
    command_id: str | None = None
    requested: Movement | None = None
    authorized: Movement | None = None
    expires_ms: int | None = None
    reason: str
    state: str
    physical: Literal[False] = False


def arbitrate(
    cmd: Command,
    *,
    session: str,
    mode: Mode,
    now: int,
    sequence: int,
    trace: str,
    interlock: str | None,
    evidence: Inference | None = None,
) -> Decision:
    reason = interlock
    if cmd.session != session or mode != cmd.mode:
        reason = "session_or_mode"
    elif mode not in (Mode.SYNTHETIC, Mode.REPLAY) or cmd.source == "physical":
        reason = "physical_disabled"
    elif cmd.sequence <= sequence:
        reason = "duplicate" if cmd.sequence == sequence else "out_of_order"
    elif not 0 <= now - cmd.created_ms < cmd.ttl_ms:
        reason = "expired_or_future"
    elif cmd.source == "neural":
        if (
            mode != Mode.REPLAY
            or evidence is None
            or evidence.provenance != Origin.PUBLIC
            or not evidence.model
            or not evidence.calibrated
            or evidence.abstain
            or evidence.proposed != cmd.movement
            or cmd.movement not in ("left", "right")
        ):
            reason = "neural_evidence_required"
    return Decision(
        trace=trace,
        time_ms=now,
        command_id=f"{cmd.session}/{cmd.sequence}",
        requested=cmd.movement,
        authorized=cmd.movement if reason is None else None,
        expires_ms=cmd.created_ms + cmd.ttl_ms,
        reason=reason or "authorized_virtual",
        state="BLOCKED" if reason else "VIRTUAL_ONLY",
    )
