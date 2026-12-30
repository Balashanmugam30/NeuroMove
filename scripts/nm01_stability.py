"""Bounded clock and telemetry exercise. Run with python -m scripts.nm01_stability."""

import json
import time
import tracemalloc
from pathlib import Path

from neuromove.simulation.lab import Action, Command, Config, Mode, Session


def main():
    s = Session("stability", Config(seed=42))
    s.apply(Action(op="start"))
    step = Action(op="step", ticks=10)
    tracemalloc.start()
    start = time.perf_counter()
    samples = []
    messages = 0
    for block in range(9000):
        if block % 10 == 0:
            s.apply(
                Action(
                    op="command",
                    command=Command(
                        session=s.id,
                        mode=Mode.SYNTHETIC,
                        source="manual",
                        sequence=block + 1,
                        created_ms=s.now,
                        ttl_ms=500,
                        movement="left",
                        power=0.5,
                    ),
                )
            )
        if block % 500 == 21:
            s.apply(Action(op="inject", fault="sensor_invalid"))
            s.apply(Action(op="clear", fault="sensor_invalid"))
        state = s.apply(step)
        json.dumps(state, allow_nan=False)
        messages += 1
        if block % 10 >= 2:
            assert not s.controller.current and s.body.omega == 0
        if (block + 1) % 300 == 0:
            memory, peak = tracemalloc.get_traced_memory()
            samples.append(
                {"sim_s": s.now / 1000, "heap_bytes": memory, "peak": peak, "queue": len(s.events)}
            )
    s.apply(Action(op="stop"))
    assert s.now == 1800000 and not s.controller.connected and not s.controller.current
    dest = Path("reports/NM-01/simulation")
    dest.mkdir(parents=True, exist_ok=True)
    (dest / "stability.json").write_text(
        json.dumps(
            {
                "real_seconds": time.perf_counter() - start,
                "seed": 42,
                "steps": 90000,
                "serialized": messages,
                "phase": s.phase,
                "samples": samples,
            },
            indent=2,
        )
        + "\n"
    )


if __name__ == "__main__":
    main()
