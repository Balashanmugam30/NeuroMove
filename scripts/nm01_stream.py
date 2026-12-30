"""Bounded loopback integration check. Use an isolated database and an idle safety service."""

import argparse
import json
from pathlib import Path
from time import monotonic, sleep

import httpx
from websockets.sync.client import connect


def run(port: int, duration: int):
    host = f"127.0.0.1:{port}"
    with httpx.Client(base_url=f"http://{host}/api/lab/sessions", timeout=30) as client:
        s = (
            client.post(f"http://{host}/api/lab/sessions", json={"seed": 42})
            .raise_for_status()
            .json()
        )
        sid = s["session"]

        def act(op, **args):
            return client.post(sid, json={"op": op, **args}).raise_for_status().json()

        def stream(cursor):
            return connect(
                f"ws://{host}/api/lab/sessions/{sid}/events?after={cursor}",
                max_queue=32,
                open_timeout=20,
            )

        s = act("start")
        assert s["phase"] == "running" and not s["latched"]
        start = monotonic()
        count = 0
        frames = 0
        cursor = 0
        with stream(cursor) as socket:
            while monotonic() - start < duration:
                t = monotonic()
                if count == 0:
                    act(
                        "command",
                        command={
                            "session": sid,
                            "source": "manual",
                            "mode": "synthetic",
                            "sequence": 1,
                            "created_ms": 0,
                            "ttl_ms": 300,
                            "power": 0.5,
                            "movement": "forward",
                        },
                    )
                if count == 2:
                    assert s["decision"]["reason"] == "expired"
                    act("inject", fault="sensor_invalid")
                if count == 3:
                    assert not s["sensors"]["valid"]
                    act("clear", fault="sensor_invalid")
                s = act("step", ticks=10)
                count += 1
                assert s["time_ms"] == count * 200 and not s["physical_enabled"]
                while cursor < s["sequence"]:
                    event = json.loads(socket.recv(timeout=10))
                    assert event["session"] == sid and event["sequence"] == cursor + 1
                    cursor += 1
                    frames += 1
                sleep(max(0, 0.2 - (monotonic() - t)))
        elapsed = monotonic() - start
        s = act("disconnect")
        assert s["pose"]["v"] == 0 and not s["controller"]["connected"]
        with stream(cursor) as socket:
            assert json.loads(socket.recv(timeout=10))["sequence"] == cursor + 1
        with stream(0) as socket:
            first = json.loads(socket.recv(timeout=10))["type"]
            assert first == ("snapshot" if s["sequence"] > 256 else "created")
        s = act("stop")
        past = client.get(sid + "/replay").raise_for_status().json()
        assert past == s and past["phase"] == "stopped"
        return {
            "real_seconds": elapsed,
            "ticks": count * 10,
            "simulation_ms": s["time_ms"],
            "frames": frames,
            "resumed": True,
            "stale_cursor_response": first,
            "exact_final_replay": True,
            "phase": s["phase"],
        }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8101)
    parser.add_argument("--seconds", type=int, default=180)
    args = parser.parse_args()
    if not 5 <= args.seconds <= 1800:
        parser.error("Use 5 to 1800 seconds")
    result = run(args.port, args.seconds)
    path = Path("reports/NM-01/simulation/stream.json")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(result, indent=2) + "\n")
    print(result)
