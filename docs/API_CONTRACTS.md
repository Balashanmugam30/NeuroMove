# API contracts · NM-01 and NM-02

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

Event fields are type, version, session, sequence, time_ms, provenance and payload. Types include created, state, fault, collision, quality, inference, safety and snapshot. A state delta gives op, phase, pose, latch and a full payload.snapshot at the enclosing event sequence. Read the snapshot for complete sensor and controller telemetry. Calibration availability is read separately on demand. There is no raw-sample streaming on this socket. A cursor behind the 256-event ring receives a snapshot. Resume at the highest processed sequence and ignore duplicates. Batches are limited to 32 events with a two-second send timeout. The optional text ping returns a small pong with cursor. Other input, unknown sessions or invalid cursors close the socket. Monitor closure stops delivery. Explicit controller disconnect cancels motion.

Status codes include 403 for denied modes or remote origins, 404 for unknown sessions, 409 for invalid transitions, full active capacity, missing replay inputs or divergent journal, 413 beyond 20,000 actions and 422 for schema violations. Invalid transitions interrupt the controller. After service restart start a new session. Never automatically retry a movement on reconnect.


## Research views

All routes below use the `/api/lab` prefix. Source selection is an enum. There are no arbitrary client filenames, file uploads or physical output routes.

| GET | Response |
| --- | --- |
| `/signals/synthetic` | 24 s seeded three-channel signal at 250 Hz, with a labelled diagnostic artifact |
| `/signals/public?recording=rec_eegbci_S001_R04&offset=0` | Verified EEGMMIDB 1.0.0 data at 160 Hz, up to 24 s per slice. Offset is a whole number of seconds. |
| `/signals/graz?subject=B01&trial=0` | Two consecutive 2 s evaluation windows, 250 Hz, session 4. Subjects B01–B03, trial index 0–159. Marked artifacts and unverified data are unavailable. |
| `/scenarios` | Committed NM-01 scenario evidence |
| `/sessions?offset=0&limit=100` | Newest activity first, up to 500 rows per page. Active indicates in-memory availability. Clock and sequence refer to the last record. |
| `/sessions/{id}/journal` | Local input, decision and timing records, including config on the initial row. |
| `/sessions/{id}/timeline` | Reconstructed action frames, events, final snapshot and verification. A failed reconstruction does not prevent journal export. |
| `/retention` | Global row and session counts, soft admission limit and per-run limit. |

All signal routes return identity, version, origin, sample count, C3/Cz/C4 raw and processed arrays in µV, annotations, two-second quality flags, PSD, band sums and STFT. Sample time is start + index / rate. Inspection cutoffs `low` and `high` default to 8 and 30 Hz. Only the display pipeline changes. Invalid configuration returns 422, unavailable verified input returns 409.

## Local retention and compatibility

The existing migration 019 lab_log stores no raw EEG. At most 32 sessions remain in memory. The 250,000-row admission limit blocks new journals until reviewed. The controller stops ordinary actions near 20,000 rows per session, reserving space for safety operations. Replay rejects histories larger than 20,001 rows. These are logical limits, independent of physical SQLite file size. No scheduled pruning occurs.

Export first. `POST /api/lab/sessions/{id}/erase` takes `{"confirmation":"DELETE <full id>","last_sequence":123}`. A write transaction checks the exact ID, unchanged sequence and inactive or stopped status. An incorrect phrase yields 422. A changed, active or missing journal yields 409. Only that session’s lab_log records are removed. This cannot recover disk backups or delete recordings and projections. Preserve source hashes, projections and engine revision for replay. Use one local worker.
