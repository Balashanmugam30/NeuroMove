# API contracts · NM-01

Use one local Uvicorn worker. Defaults are http://127.0.0.1:8000 and the web client on port 3000. Set NEXT_PUBLIC_API_URL at build time for another local API port. Bind on loopback. The backend allows browser origins on localhost and 127.0.0.1. TrustedHost also accepts testserver for tests. There is no account isolation, token-based authorization or remote-service security promise. Treat the host and all local processes as trusted. See /openapi.json for generated HTTP schemas and [safety boundaries](SAFETY_CASE.md).

## Public data and research

- GET /api/datasets lists providers. Append /physionet-eegbci and /subjects, /recordings, /manifest or /quality-report as appropriate. POST /download accepts subject_ids and run_ids arrays. POST /verify checks cached data. Failure to download can return 502. Invalid or unverified data is rejected. Only VERIFIED recordings offer EEG playback.
- GET /api/datasets/physionet-eegbci/recordings/rec_eegbci_S001_R04 returns raw event codes, onsets, durations, mapping status, sampling and origin. Append /signal and request channels, start_sec and duration_sec. Use timestamps in seconds and the named channel vectors in µV for uPlot. Preserve gaps, units, origin and annotation mapping. GET /api/eeg/preprocessing/results/{result_id}/signal supports original=true for pre-transform inspection.
- GET /api/lab/evidence reads the measured benchmark JSON for Model Arena, ECharts and research export. Missing file yields an empty result with reason. Reject smoke reports, incompatible labels/channels and non-public or deployment-enabled rows. Join results to splits by protocol and participant. Rows include n, accuracy, balanced_accuracy, macro_f1, confusion[truth][prediction], by_group, bins, ECE, Brier, training seconds, mean batch ms/trial, confidence coverage, optional idle measurements and local artifact digests. Preserve missing values and group denominators. Keep the entire manifest with exports.
- GET /api/lab/models/{subject} accepts B01–B03. Inspect available, model, calibration.state and deployment. A missing local model is unavailable even if results exist. GET /api/calibration/profiles may return an empty list. The legacy calibration exercise is restricted to simulation. Its local READY flags cannot enable the public registry or hardware.
- Existing /ws/stream and /ws/eeg/acquisition remain legacy sample/diagnostic transports. Their simulations have no live inference capability. Use bounded sample buffers, display missing data explicitly and discard stale channel configurations. Inference probability and timing can be null. /api/transport/commands/send and /api/hardware/hil/run reject client authority with 403. Serial and acquisition capabilities remain unavailable. No new device, firmware or public listener is required.

## Virtual lab v1

| Method and resource under /api/lab | Semantics |
|---|---|
| POST /sessions | Create a stationary session from Config. Example body below. |
| GET /sessions | Last 100 journal summaries with session, seq, phase, clock_ms and active (loaded in memory) |
| GET /sessions/{id} | Current authoritative Snapshot |
| POST /sessions/{id} | Submit one Action, receive current Snapshot including safety outcome |
| GET /sessions/{id}/events?after=0 | Retained events after a cursor. Detect gaps using sequence. |
| WS /sessions/{id}/events?after=0 | Read-only, ordered events, gap recovery and optional ping |
| GET /sessions/{id}/replay | Rebuild and verify from the local journal without registering a controller |

```json
{"scene":"arena","mode":"synthetic","seed":42,"range_m":2,"noise_m":0.002,"delay_ms":20}
```

Scenes are arena, corridor, indoor and safety. Modes are synthetic and replay. Use the returned session ID in the path and command. Each of the following lines is a separate request body. Substitute the actual ID, next sequence and current virtual time.

```json
{"op":"start"}
{"op":"command","command":{"session":"SESSION_ID","source":"manual","mode":"synthetic","sequence":1,"created_ms":0,"ttl_ms":400,"movement":"forward","power":0.75}}
{"op":"step","ticks":20}
{"op":"inject","fault":"sensor_invalid"}
{"op":"clear","fault":"sensor_invalid"}
{"op":"signal","participant":"B01","trial":0}
{"op":"estop"}
{"op":"release"}
{"op":"stop"}
```

Other operations are pause, resume, reset, disconnect and reconnect. One step request accepts 1–500 ticks. The safety command contract requires sequence 1 through 2³¹−1, TTL 20–1000 ms, finite power in (0,1] and movement forward, reverse, left, right or stop. Session and sequence form the command ID. The server adds authorization and a trace. Extra action/command keys are rejected. A successful HTTP response can contain BLOCKED or ESTOP. Inspect decision.authorized, reason, expires_ms, controller.command and acknowledged separately. Physical enablement is always false.

Snapshot exposes engine, sequence, session, config, phase, time_ms, pose, world, sensors, controller, latched, collision, faults, decision and optional inference. See [world and timing](SIMULATION_ARCHITECTURE.md). Signal inspection uses two windows of session 4 from a verified B01–B03 trial, or an explicitly synthetic diagnostic. Inference includes window ID, model version, origin, quality, raw margin, nullable calibrated probability and confidence, prediction, intention, proposal, abstain, reason and software durations.

Event fields are type, version, session, sequence, time_ms, provenance and payload. Types include created, state, fault, collision, quality, inference, safety and snapshot. A state delta gives op, phase, pose and latch. Read the snapshot for complete sensor and controller telemetry. Calibration availability is read separately on demand. There is no raw-sample streaming on this socket. A cursor behind the 256-event ring receives a snapshot. Resume at the highest processed sequence and ignore duplicates. Batches are limited to 32 events with a two-second send timeout. The optional text ping returns a small pong with cursor. Other input, unknown sessions or invalid cursors close the socket. Monitor closure stops delivery. Explicit controller disconnect cancels motion.

Status codes include 403 for denied modes or remote origins, 404 for unknown sessions, 409 for invalid transitions, full active capacity, missing replay inputs or divergent journal, 413 beyond 20,000 actions and 422 for schema violations. Invalid transitions interrupt the controller. After service restart start a new session. Never automatically retry a movement on reconnect.

## Local retention and compatibility

Migration 019 adds lab_log and historical_dataset_review. Rows keep configuration, action, decision, phase, clock, sequence and timestamp. Raw EEG is excluded. At most 32 sessions are loaded. Created, stopped or interrupted entries can be evicted. History is local and unbounded on disk until explicitly managed. There is no automatic deletion or new destructive endpoint. Back up and review related files and journal rows before an owner-approved deletion. Research files and legacy SQLite records have separate lifecycles. Historical models requiring process trust must be refitted. Preserve the engine revision, evidence JSON, original dataset hashes and local projection for Session Replay Studio. Replay verifies decisions and sequence, with pose and timing comparison available to clients. Treat an unavailable dependency as an incomplete replay.
