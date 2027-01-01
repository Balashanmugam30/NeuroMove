# NM-01 repository audit

Baseline main f85c4c6104937a8286d026b889bf467225cf4bc9 · 710 tracked files. The inspection covered application and test code, nested instructions, ignored local caches, developer scripts, manifests, CI and prior release evidence. Search terms included TODO, FIXME, NotImplementedError, placeholder, mock, random, synthetic, fallback, hard-coded metrics, readiness, serialization, authorization, timers, queues and exception handling. Findings below distinguish unsupported claims from intentional fixtures. See [baseline record](../reports/NM-01/baseline/initial.md).

## Architecture

- pnpm workspaces and Turbo coordinate apps/web (Next.js App Router, React, TypeScript and Tailwind) with packages/contracts (Zod), ui and config. The API client and realtime provider bridge HTTP/WebSockets. No shell replacement.
- services/core/neuromove contains FastAPI, Pydantic schemas, REST and WebSocket routers, transport registry, SQLite initialization and local data storage. WebSocket streams include live, eeg, robot, safety, resilience, transport, hardware, eeg/acquisition, research, sensors, product and stream. Sessions and scientific metadata use local files and SQLite. See [API inventory](API_CONTRACTS.md).
- The legacy chain spans datasets, eeg_acquisition, preprocessing, epoching, features, decoding, experiments, calibration, confidence, intent, safety, simulation, multimodal_sensors, transport_protocol, hardware_hil and research_analytics. NumPy, SciPy, MNE and scikit-learn remain the numerical stack. NM-01 introduces a constrained evidence path through foundation, simulation/lab.py, safety/virtual.py and api/lab.py. Torch, MOABB and pyRiemann are optional benchmark dependencies.
- Python regression tests live under services/core/tests and tests/unit, Vitest under apps/web/tests, Chromium smoke under apps/web/e2e. Root scripts expose uv and Turbo commands. The GitHub Actions workflow covers main pushes and pull requests targeting main. The task uses local processes only. No hosting or deployment changes.

## Defects and disposition

Paths below relative to services/core/neuromove unless prefixed with apps. Line numbers refer to the initial commit. Test names identify focused evidence in services/core/tests and [the verification matrix](../reports/NM-01/report.md#12-verification-matrix).

| ID | Level | Original behavior and cause | Correction and remaining limit | Regression evidence |
|---|---|---|---|---|
| D01 | P0 | datasets/provider.py 448–498 wrote generated files after transfer failure. Recorded identity survived a failed download. | Require external checksum, metadata and real EDF reads. Isolate legacy entries via historical_dataset_review. | test_nm01 offline/corrupt cases, test_dataset_ingestion |
| D02 | P0 | eeg_acquisition/pipeline_bridge.py 48–87 mapped user overrides or fixtures to fixed confidence. | Deny overrides. Return unavailable probabilities and abstain. Verified projection in foundation/signal.py handles genuine replay. | test_eeg_acquisition, S02–S09 |
| D03 | P0 | hardware_hil/serial_adapter.py 68–96 and 149 onward claimed handshake or timing without sufficient proof. Physical EEG read_chunk at adapters/physical.py 111–165 returned no samples. | Refuse physical connect, negotiation, ping and acquisition. Keep test adapters explicit. | test_nm01 motion and safety arena, hardware and acquisition suites |
| D04 | P0 | api/router.py 2282 and 2560 accepted command-like client payloads outside the authoritative boundary. | Reject legacy dispatch with 403. Server derives virtual authority and emergency interlocks. | test_api_and_recovery, S14–S20, journal failure |
| D05 | P0 | Calibration demos seeded participants at calibration/service.py 88. Personalization could generate data at 219. Multimodal fit metric was constant at multimodal_sensors/calibration.py 67. | Remove seeds and fit claim, reject practice as replay/live, bind real replay readiness to measured artifacts. | calibration suite, unsupported cue practice, S06 |
| D06 | P0 | research_analytics/replay.py 215 and comparison.py 24–67 generated prediction distributions, fallback metrics and paired observations. | Null unavailable evidence. Suppress unsupported significance. Constrain exercises to synthetic origin and identify illustrative sweeps. | test_research_analytics, measured Results browser flow |
| D07 | P0 | decoding/storage.py 100 and parallel joblib readers trusted persisted executable objects. | Verify exact bytes previously fitted by this process. Old pipelines need refitting. Public runtime accepts bounded verified JSON only. | test_security_and_split, decoding and experiment tests |
| D08 | P1 | apps/web/app/eeg/page.tsx and EEG canvas fallback could display generated traces for a recording. Results and session views included static scores and counts. | Read the verified signal, measured benchmark and SQLite summaries. Provide empty states. | workflow.json, dataset and replay tests |
| D09 | P1 | No coherent fixed-clock command lifecycle, reconnect cursor or replayable decision journal for the new lab. | Virtual controller, geometry, event ring, transaction log and replay checks. Disk quota remains owner managed. | S01–S33, migration and API recovery, stream.json |
| D10 | P1 | Baseline calibration request failed and hardware/acquisition clients bound to the wrong port. | Empty profiles are valid. Honor configured local origin. | baseline/visits.json versus browser/final.json |
| D11 | P1 | Original JS lock included critical advisories including Next.js. | Patch Next.js and reviewed same-major transitive versions. Remaining test tooling advisories require separate upgrades. | security/advisories.json, frozen install and browser rerun |
| D12 | P2 | Dataset filters lacked accessible names. The warning depended on successful asynchronous catalog loading. | Explicit names, direct link, persistent leakage warning. Other contrast and heading issues remain. | axe, e2e/smoke.spec.ts |
| D13 | P2 | Simulated movement detection observed one horizontal component, making a fault recovery case intermittent. | Compute horizontal magnitude in multimodal simulation. | test_multimodal_sensors scenario J |
| D14 | P3 | Legacy visual density, headings and inconsistent supporting text. | Defer visual redesign to owner-approved NM-02. | browser and performance evidence |

## Route and migration inventory

All 27 page files are retained. Status describes scope inferred from code and targeted execution. Browser coverage is recorded separately.

| Current route | Capability and state | NM-02 workspace |
|---|---|---|
| / | Functional entry | Overview |
| /overview | Partial system summary and navigation | Overview |
| /demo | Simulation-only walkthrough | Overview |
| /docs | Partial research guidance | Settings |
| /system | Partial service diagnostics | Settings |
| /live | Scripted command dashboard | Live Studio |
| /eeg | Verified public playback and synthetic oscilloscope | Live Studio |
| /eeg/live | Simulation-only acquisition. Physical stream unavailable | Live Studio |
| /eeg/preprocessing | Offline processing and stage audit | Live Studio |
| /robot | Virtual drive, replay and simulation-only legacy telemetry | Live Studio → Simulation Lab |
| /calibration | Synthetic cue practice. Personal live calibration unavailable | Calibration |
| /adaptation | Simulated adaptation policies | Calibration |
| /research/datasets | Public EEG catalog, integrity, recording navigation | Model Lab |
| /eeg/features | Partial epoch and feature exploration | Model Lab |
| /models | Legacy classical decoder entry | Model Lab |
| /models/classical | Offline CSP and decoder experiments | Model Lab |
| /models/lab | Partial experiment and model registry | Model Lab |
| /research | Synthetic replay and illustrative robustness exercises | Model Lab |
| /results | Functional public benchmark comparison and JSON export | Model Lab → Model Arena |
| /confidence | Scripted confidence policies | Safety |
| /intent | Scripted temporal intent tests | Safety |
| /safety | Software arbitration and emergency UI | Safety |
| /resilience | Simulation-only fault scenarios | Safety |
| /hardware | Simulated diagnostics. Legacy command dispatch disabled | Devices |
| /transport | Simulated protocol and link tests | Devices |
| /sensors | Simulated multimodal inputs | Devices |
| /sessions | Local virtual journal list and replay JSON | Sessions |

Deprecated command paths have no physical fallback. Three-dimensional rendering, unified session playback and real devices are planned only. Keep old paths or supply explicit migration redirects during a separately approved redesign.
