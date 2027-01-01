# NeuroMove 2.0 · NM-01 implementation report

30 December 2026 · Independent review copy · [Repository](https://github.com/Balashanmugam30/NeuroMove)

## 1. Executive summary

**CONDITIONAL_PASS · CONDITIONAL_NM02_READINESS.** The branch supports measured public EEG research, explicit abstention, server-authorized virtual motion, fault injection and reconstructable session history. The evidence supports a software review. It does not establish reliable continuous control. All models are experimental. Physical acquisition, command dispatch and model deployment remain disabled.

The strongest evidence is the variation between participants. Across held-out sessions the highest balanced accuracies for B01, B02 and B03 were 69.97%, 53.99% and 63.13% with different model families. The highest balanced accuracy on the separate PhysioNet run test came with zero coverage at the experimental confidence threshold. A participant-specific projection is useful for exercising the pipeline. No model was promoted.

Local checks passed for 696 backend tests, 201 frontend tests, 33 included scenarios, one browser smoke test and seven additional browser workflows. Open issues include limited cohorts, rest false activations, historical accessibility debt, dependency advisories and limited real-time endurance evidence. GitHub accepted the feature branch. The configured workflow did not run on its push.

## 2. Initial repository state

Clean main and origin/main pointed to `f85c4c6104937a8286d026b889bf467225cf4bc9`. The remote listed main only. Prior Actions run 37934986602 had succeeded. An initial 710-file repository contained a Next.js/React/TypeScript web app, shared Zod contracts, FastAPI/Pydantic services, a SQLite store, separate simulator, protocol, acquisition, research and calibration subsystems. Prior release notes reported 651 Python and 201 web tests. The isolated baseline actually ran 653 Python tests with 106 warnings, 201 web tests and one smoke test. Existing private data, fitted models, personal databases and historical reports were preserved.

The baseline used a temporary archive at the initial SHA, frozen dependency installs and separate loopback ports. Implementation verification used the same isolated working copy with reviewed changes and the public fixtures. [Initial record](../../reports/NM-01/baseline/initial.md) · [commands](../../reports/NM-01/baseline/commands.jsonl) · [architecture and route inventory](../../docs/NM01_REPOSITORY_AUDIT.md).

## 3. Toolchain and skills

The [toolchain matrix](../../docs/TOOLCHAIN_MATRIX.md) lists discovery, versions, functional checks, skill files and blockers. The execution environment was Windows 11, PowerShell, Python 3.13.6, uv, Node 22, pnpm 10.20, Git and gh. The Playwright, balaxxh-security-review and evidence-reporting skills informed the workflow. Notion guide, memory and available skills were checked. Context7 was used for MNE. The Chrome DevTools MCP profile was busy. Playwright CDP, browser events, axe-core and Lighthouse supplied the actual diagnostics. Docker's daemon was unavailable and unnecessary. The implementation added no hosted inference, firmware or new application service.

## 4. Checkpoint results

Paths under services/core/neuromove are shortened below. Evidence is relative to [reports/NM-01](../../reports/NM-01). The initial ledger in baseline/initial.md is superseded by this closing ledger.

| ID | Objective and implementation | Result | Verification and open boundary |
|---|---|---|---|
| A | Discover tools and record available integrations in docs/TOOLCHAIN_MATRIX.md | PASS | Version probes and functional runs. CDP fallback documented. |
| B | Protect baseline, inspect architecture and map 27 routes in docs/NM01_REPOSITORY_AUDIT.md | PASS | baseline/initial.md, Git history and route inventory. Browser sample covers a subset. |
| C | Reproduce frozen baseline and browser behavior | PASS | baseline/commands.jsonl and visits.json. Three routes showed issues. |
| D | Replace generated public data and review legacy entries in datasets and database/connection.py | PASS | test_dataset_ingestion, test_nm01 and scientific/integrity.json. Old origins stay unverified. |
| E | Process actual windows in foundation/signal.py, remove fake live inference | PASS | S02, quality, causal filtering and parity assertions. Live acquisition remains unavailable. |
| F | Verify BNCI and PhysioNet using foundation/corpus.py | PASS | scientific/benchmark.json, 26 files. Limited cohorts and mirror provenance recorded. |
| G | Run dummy, CSP–LDA, CSP–SVM and filter-bank CSP in foundation/candidates.py | PASS | Identical splits, local checkpoint verification and measured metrics. |
| H | Evaluate OAS covariance, tangent space and logistic classifier | PASS | Six Riemannian rows in scientific/benchmark.json. Idle findings constrain selection. |
| I | Train compact EEGNet and check local model compatibility in foundation/registry.py | PASS | scientific/smoke.json, benchmark.json and integrity.json. No model eligible for deployment. |
| J | Implement replay calibration, confidence and abstention | CONDITIONAL_PASS | Signal and calibration tests, bin counts and R01 screening. No validated asynchronous idle or live readiness. |
| K | Enforce server authorization and physical separation in safety/virtual.py and api/lab.py | PASS | S10–S20, S25 and failure-path tests. Software scope only. |
| L | Add fixed-step world and local replay in simulation/world.py and lab.py | PASS | S01, S21, S22 and simulation/stability.json. Planar approximation. |
| M | Implement virtual controller and faults with services/core/tests/test_nm01.py | PASS | simulation/scenarios.jsonl, 33/33 with verified dependencies. |
| N | Harden API, sockets, history and affected web views | PASS | SQLite 019, simulation/stream.json, browser/workflow.json. Single local operator only. |
| O | Run engineering gates, review dependencies and deliver branch | CONDITIONAL_PASS | testing, performance and security ledgers. Advisories, accessibility and CI coverage remain open. |

## 5. Defect resolution matrix

The [detailed matrix with source locations and tests](../../docs/NM01_REPOSITORY_AUDIT.md#defects-and-disposition) is part of this report. The main causal changes are summarized here.

| ID and level | Original cause and correction | Verification and status |
|---|---|---|
| D01 P0 | Failed downloads generated apparent public files. Validate external digests and real annotations. | Corruption and failure tests passed. Historical files isolated by trust policy. |
| D02–D03 P0 | Overrides, fabricated confidence and unverified hardware responses could imply readiness. Abstain and disable adapters. | S02–S09 and serial tests passed. |
| D04 P0 | Legacy client-controlled dispatch bypassed arbitration. Reject old endpoints and derive decisions server-side. | S14–S20 and API tests passed. |
| D05–D06 P0 | Default profiles, fixed fit values and fabricated paired observations misrepresented evidence. Remove defaults and mark exercises. | Calibration, analytics and browser tests passed. Historical reports retain their original date and limitations. |
| D07 P0 | Legacy serialization trusted on-disk models. Require process-local fit and byte integrity. | Untrusted model rejection passed. Previously saved pipelines need a local refit. |
| D08–D10 P1 | Sample results, invented history, missing deterministic control and broken connections. Bind real evidence, journal sessions and respect configured ports. | Seven workflows passed, prior console issues absent in tested routes. |
| D11 P1 | Vulnerable dependencies in the initial lock. Apply scoped patches, preserve unsupported major upgrades for review. | Improved, still open. Section 14. |
| D12–D14 P2/P3 | Missing filter labels, asynchronous warning, one-axis motion detection and legacy presentation issues. | Functional regressions corrected. Contrast and heading debt deferred. |

## 6. Scientific methodology

[Provenance and attribution](../../docs/DATASET_PROVENANCE.md) and [validation protocol](../../docs/SCIENTIFIC_VALIDATION.md) give exact commands, loader versions, quality rules and eligibility conditions. The primary [Graz 2b task](https://www.bbci.de/competition/iv/desc_2b.pdf) used six T/E MATLAB files for B01–B03 via the pinned [EEGDash distribution](https://huggingface.co/datasets/EEGDash/eeg-mi-datasets/tree/9cb977507faaecfb2bbfe5a6b52ee3f829fe54ea/BNCI2014_004) after a direct transfer stalled. Hashes match mirror objects. No independent primary-host hash comparison was available. The [PhysioNet 1.0.0 cohort](https://physionet.org/content/eegmmidb/1.0.0/) used S001–S005 with eyes-open R01 separate from left/right imagined fist runs R04, R08 and R12. No executed movements, personal recordings or generated trials entered the comparison.

One two-second C3/Cz/C4 window per retained trial, native 250 or 160 Hz, µV, original reference, source artifact flags and fixed signal QC. Classical filtering is causal with trial-local state. EEGNet uses training-only broadband standardization. Six families shared chronological or grouped partitions with independent calibration and test roles. Sessions 1–2 trained the personalized comparison, session 3 supplied stopping and probability mapping, and sessions 4–5 were held out. A separate experiment held out B03. The R12 comparison held out runs within the same participants. The B01 within-session test used only 17 trials. Separate protocols reuse some data and cannot be treated as independent replications. Seed 422 and one Torch thread bounded CPU work.

## 7. Model competition results

The [model cards](../../docs/MODEL_CARDS.md) explain architectures, intended use, limits and selection. Each row is an experimental, deployment-disabled version 1 model. B-prefixed participants and held-B03 identify Graz. S001-S005 identifies PhysioNet. Accuracy, balanced accuracy (BA) and macro F1 use raw decisions. Brier and ECE measure held-out sigmoid probabilities. Coverage uses confidence ≥0.75 before temporal confirmation. Fit seconds exclude loading and separate calibration. Time per trial is batch prediction cost divided by trial count. Epoch denotes best EEGNet epoch. Full confusion matrices, precision, recall, accepted accuracy, reliability bins, group scores, artifact sizes and hashes are in [benchmark.json](../../reports/NM-01/scientific/benchmark.json).

**Main run · 36 evaluations · 54.49 seconds**

| Protocol · cohort · model | n | Accuracy | BA | Macro F1 | Brier | ECE | Coverage | Fit s | ms/trial | Epoch |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| cross_session-B01-dummy | 228 | 0.5219 | 0.5000 | 0.3429 | 0.2504 | 0.0305 | 0.0000 | 0.0138 | 0.0011 | - |
| cross_session-B01-csp_lda | 228 | 0.6754 | 0.6825 | 0.6697 | 0.2420 | 0.2228 | 0.5570 | 0.4689 | 0.0573 | - |
| cross_session-B01-csp_svm | 228 | 0.6842 | 0.6921 | 0.6770 | 0.2310 | 0.1915 | 0.4123 | 0.4756 | 0.0796 | - |
| cross_session-B01-fbcsp | 228 | 0.6579 | 0.6673 | 0.6459 | 0.2291 | 0.1908 | 0.5526 | 1.7320 | 0.1091 | - |
| cross_session-B01-riemann | 228 | 0.6930 | 0.6997 | 0.6883 | 0.2406 | 0.2233 | 0.5833 | 0.0842 | 0.3586 | - |
| cross_session-B01-eegnet | 228 | 0.4781 | 0.4827 | 0.4744 | 0.2505 | 0.0290 | 0.0000 | 2.4147 | 0.6890 | 2 |
| cross_session-B02-dummy | 245 | 0.4980 | 0.5000 | 0.3324 | 0.2503 | 0.0182 | 0.0000 | 0.0003 | 0.0005 | - |
| cross_session-B02-csp_lda | 245 | 0.5184 | 0.5192 | 0.4966 | 0.2470 | 0.0244 | 0.0000 | 0.4116 | 0.0545 | - |
| cross_session-B02-csp_svm | 245 | 0.5224 | 0.5233 | 0.4999 | 0.2466 | 0.0161 | 0.0000 | 0.5170 | 0.0518 | - |
| cross_session-B02-fbcsp | 245 | 0.5388 | 0.5399 | 0.5003 | 0.2556 | 0.0670 | 0.0245 | 1.7337 | 0.1061 | - |
| cross_session-B02-riemann | 245 | 0.5265 | 0.5279 | 0.4684 | 0.2511 | 0.0422 | 0.0163 | 0.1576 | 0.8565 | - |
| cross_session-B02-eegnet | 245 | 0.4939 | 0.4935 | 0.4886 | 0.2503 | 0.0203 | 0.0000 | 2.6171 | 0.5897 | 1 |
| cross_session-B03-dummy | 230 | 0.5304 | 0.5000 | 0.3466 | 0.2536 | 0.0675 | 0.0000 | 0.0003 | 0.0016 | - |
| cross_session-B03-csp_lda | 230 | 0.4870 | 0.4967 | 0.4781 | 0.2654 | 0.0858 | 0.0000 | 0.4403 | 0.0349 | - |
| cross_session-B03-csp_svm | 230 | 0.4826 | 0.4926 | 0.4730 | 0.2591 | 0.0771 | 0.0000 | 0.4237 | 0.0526 | - |
| cross_session-B03-fbcsp | 230 | 0.5174 | 0.5286 | 0.5060 | 0.2734 | 0.1142 | 0.0043 | 1.3081 | 0.2532 | - |
| cross_session-B03-riemann | 230 | 0.4957 | 0.5012 | 0.4938 | 0.2643 | 0.0840 | 0.0000 | 0.1499 | 0.7351 | - |
| cross_session-B03-eegnet | 230 | 0.6348 | 0.6313 | 0.6314 | 0.2347 | 0.1128 | 0.0043 | 8.5383 | 0.8152 | 18 |
| within_session-B01-dummy | 17 | 0.5294 | 0.5000 | 0.3462 | 0.2526 | 0.0589 | 0.0000 | 0.0008 | 0.0064 | - |
| within_session-B01-csp_lda | 17 | 0.8235 | 0.8264 | 0.8235 | 0.1137 | 0.0934 | 0.5294 | 0.1506 | 0.2159 | - |
| within_session-B01-csp_svm | 17 | 0.8235 | 0.8264 | 0.8235 | 0.1261 | 0.1493 | 0.3529 | 0.1346 | 0.1188 | - |
| within_session-B01-fbcsp | 17 | 0.8824 | 0.8889 | 0.8819 | 0.1172 | 0.1564 | 0.7059 | 0.5777 | 0.7029 | - |
| within_session-B01-riemann | 17 | 0.8235 | 0.8264 | 0.8235 | 0.1158 | 0.0873 | 0.5294 | 0.0537 | 0.8481 | - |
| within_session-B01-eegnet | 17 | 0.5882 | 0.5694 | 0.5296 | 0.2568 | 0.0706 | 0.0000 | 2.3192 | 0.5858 | 15 |
| cross_subject-held-B03-dummy | 296 | 0.5068 | 0.5000 | 0.3363 | 0.2500 | 0.0046 | 0.0000 | 0.0003 | 0.0018 | - |
| cross_subject-held-B03-csp_lda | 296 | 0.5574 | 0.5592 | 0.5504 | 0.2882 | 0.2005 | 0.3311 | 0.7665 | 0.0649 | - |
| cross_subject-held-B03-csp_svm | 296 | 0.5608 | 0.5625 | 0.5549 | 0.2833 | 0.1922 | 0.2770 | 0.7998 | 0.0594 | - |
| cross_subject-held-B03-fbcsp | 296 | 0.5709 | 0.5719 | 0.5692 | 0.2624 | 0.1299 | 0.0777 | 2.9817 | 0.2510 | - |
| cross_subject-held-B03-riemann | 296 | 0.5439 | 0.5433 | 0.5427 | 0.2974 | 0.2177 | 0.3953 | 0.3010 | 0.6886 | - |
| cross_subject-held-B03-eegnet | 296 | 0.5507 | 0.5496 | 0.5474 | 0.2500 | 0.0071 | 0.0000 | 5.3091 | 0.8650 | 3 |
| across_runs-S001-S005-dummy | 40 | 0.4500 | 0.5000 | 0.3103 | 0.2478 | 0.0166 | 0.0000 | 0.0010 | 0.0229 | - |
| across_runs-S001-S005-csp_lda | 40 | 0.7500 | 0.7525 | 0.7494 | 0.2124 | 0.1659 | 0.0250 | 0.0817 | 0.0703 | - |
| across_runs-S001-S005-csp_svm | 40 | 0.8000 | 0.8081 | 0.8000 | 0.2292 | 0.0997 | 0.0000 | 0.0833 | 0.0788 | - |
| across_runs-S001-S005-fbcsp | 40 | 0.6250 | 0.6288 | 0.6248 | 0.2301 | 0.0397 | 0.1500 | 0.3558 | 0.4506 | - |
| across_runs-S001-S005-riemann | 40 | 0.7750 | 0.7854 | 0.7749 | 0.2021 | 0.2323 | 0.1250 | 0.0254 | 0.3424 | - |
| across_runs-S001-S005-eegnet | 40 | 0.5000 | 0.5354 | 0.4505 | 0.2481 | 0.0183 | 0.0000 | 0.7851 | 0.4223 | 13 |

The dummy reached 0.5 balanced accuracy in every partition. Riemannian classification led B01 (0.6997), filter-bank CSP led B02 (0.5399) and EEGNet led B03 (0.6313). B03 EEGNet coverage was just 0.0043. Filter-bank CSP reached 0.5719 on held-out B03. CSP–SVM reached 0.8081 on PhysioNet with zero accepted task windows. High rejection and the small cohorts preclude choosing a general winner. No significance test was inferred from summary statistics.

**Smoke run · 6 evaluations · 5.37 seconds**

These earlier checks used two EEGNet epochs and overlap the within-session main experiment. Do not count them as additional validation. [Smoke evidence](../../reports/NM-01/scientific/smoke.json).

| Protocol · cohort · model | n | Accuracy | BA | Macro F1 | Brier | ECE | Coverage | Fit s | ms/trial | Epoch |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| within_session-B01-dummy | 17 | 0.5294 | 0.5000 | 0.3462 | 0.2526 | 0.0589 | 0.0000 | 0.0289 | 0.0351 | - |
| within_session-B01-csp_lda | 17 | 0.8235 | 0.8264 | 0.8235 | 0.1137 | 0.0934 | 0.5294 | 0.1573 | 0.3188 | - |
| within_session-B01-csp_svm | 17 | 0.8235 | 0.8264 | 0.8235 | 0.1261 | 0.1493 | 0.3529 | 0.1437 | 0.2440 | - |
| within_session-B01-fbcsp | 17 | 0.8824 | 0.8889 | 0.8819 | 0.1172 | 0.1564 | 0.7059 | 0.5732 | 0.8135 | - |
| within_session-B01-riemann | 17 | 0.8235 | 0.8264 | 0.8235 | 0.1158 | 0.0873 | 0.5294 | 0.0574 | 0.7085 | - |
| within_session-B01-eegnet | 17 | 0.5294 | 0.5000 | 0.3462 | 0.2523 | 0.0588 | 0.0000 | 0.4066 | 0.8686 | 2 |

## 8. Calibration and abstention

The calibration lifecycle starts at NOT_STARTED. Collection and validation precede fitting and evaluation. Insufficient class counts prevent training. Only compatible cross-session CSP–LDA projections reach READY_FOR_REPLAY. The choice reflects portable parity and inspectability. It establishes no deployment recommendation. Calibration uses a separate sigmoid fit, a fixed exploratory 0.75 gate and two consecutive agreeing nonoverlapping windows. Signal accumulation takes four seconds before a possible 300 ms virtual turn. Low confidence, bad quality, stale samples, packet loss, missing channels, unstable outputs, unavailable artifacts and incompatible calibration prevent proposals. Safety remains a separate gate.

A measured S02 B01 window yielded raw margin 0.2781, calibrated right probability 0.4276 and left confidence 0.5724. It abstained. The final trace records 2.6205 ms preprocessing, 0.1570 ms inference and 0.0198 ms decision for that window. This excludes loading, window accumulation and any physical delay. The simulation's adjacent windows differ from the benchmark's central window, so the table cannot estimate closed-loop command accuracy.

Five minutes of eyes-open rest produced 150 windows, 71 rejected by quality checks. Filter-bank CSP produced one confirmed same-class window and the Riemannian model three, corresponding to 0.2 and 0.6 per minute of total recording. The other models had zero on this short sample. Idle-state validation remains incomplete. Full denominators and threshold semantics appear in [scientific validation](../../docs/SCIENTIFIC_VALIDATION.md).

## 9. Safety validation

[Safety case](../../docs/SAFETY_CASE.md) · [scenario evidence](../../reports/NM-01/simulation/scenarios.jsonl). Only synthetic and verified replay sessions can run virtual motion. Manual controls can test forward, reverse and turns. Neural evidence can propose only left or right. Client-supplied physical authorization cannot pass this boundary. Invalid state, stale or reordered commands, unknown distance, heartbeat loss, disconnect, emergency stop and faults cancel or block execution. Reset leaves no pending movement. The emergency-path disk failure regression confirms that all loaded controllers stop before recording the first decision. Restart restores no active controller.

Automated checks cover these software invariants. Hardware timing, stopping distance, electrical behavior, firmware and independent watchdogs were not verified. The ESP32 contract is future design work only.

## 10. Simulation validation

[Architecture and rendering](../../docs/SIMULATION_ARCHITECTURE.md) specify a 20 ms step, differential-drive wheel integration, bounds and static obstacles, deterministic front distance and yaw, four scenes and a virtual controller. The 33 scenario cases passed with local replay dependencies. Ordered operations reproduce state and safety decisions. A bounded ring holds 256 events.

- [Accelerated run](../../reports/NM-01/simulation/stability.json) completed 90,000 steps, 9,000 serialized snapshots and 1,800 simulated seconds in 5.434 real seconds. Traced heap rose from 273,604 bytes at minute one to 411,981 at minute 30, with peak 418,992 bytes. Queue depth stayed at 256 after filling. The final phase was stopped.
- [Real loopback](../../reports/NM-01/simulation/stream.json) ran 300.17 seconds, delivered 1,507 contiguous frames and advanced 14,960 ticks. Command expiry, sensor fault, disconnect, cursor resume, stale-cursor snapshot and exact final replay passed. Logs also showed the legacy connection registry returning to zero after navigation.
- Real network testing was bounded to five minutes to limit local resource use during concurrent builds. The 30-minute simulation accelerated the clock. A 30-minute wall-clock browser, telemetry and renderer soak remains outstanding. These measurements do not establish absence of long-term memory growth.

## 11. API and persistence

[API contracts](../../docs/API_CONTRACTS.md) document the lab evidence, participant registry, session, action, event, socket and replay routes. They also cover verified dataset downloads, original preprocessing input retrieval and nullable acquisition results. The virtual stream supplies sequence, session, version, time, provenance and payload. Consumers resynchronize with snapshots. Quality, inference, fault and decision events are distinct from legacy synthetic sample streams.

Migration 019 adds lab_log and historical_dataset_review without rewriting previous data. The journal stores replay inputs and decisions, excluding raw signal arrays. History returns up to 100 summaries. Loaded sessions are capped at 32. Replay is limited to 20,000 operations. Local files and journal rows persist until explicitly managed. Historical status may show the last saved phase after shutdown. It conveys no current authority.

## 12. Verification matrix

Each linked ledger records the exact commands, elapsed seconds and exit codes, including unsuccessful attempts. Test rows include passed, failed and skipped counts. A dash indicates a command without test counts. The scientific timers are internal to the programs. Test runner time includes startup.

| Final check | Exit | Seconds | Passed / failed / skipped | Evidence |
|---|---:|---:|---|---|
| Baseline pytest | 0 | 141.07 | 653 / 0 / 0 | [Baseline](../../reports/NM-01/baseline/commands.jsonl) |
| Baseline web tests | 0 | 32.31 | 201 / 0 / 0 | [Baseline](../../reports/NM-01/baseline/commands.jsonl) |
| Smoke and full training | 0 | 5.37 and 54.49 | 6 and 36 measured jobs | [Methods and commands](../../docs/SCIENTIFIC_VALIDATION.md) |
| Local digest, split and count checks | 0 | 1.18 | 26 files, 36 models, 3 projections | [Integrity](../../reports/NM-01/scientific/integrity.json) |
| Ruff lint and format | 0 | 0.28 and 0.21 | — | [Testing](../../reports/NM-01/testing/commands.jsonl) |
| mypy with untyped bodies checked | 0 | 3.86 | 11 targeted files | [Testing](../../reports/NM-01/testing/commands.jsonl) |
| Backend and integration pytest | 0 | 76.36 | 696 / 0 / 0, 102 warnings | [Testing](../../reports/NM-01/testing/commands.jsonl) |
| Simulation scenarios included above | 0 | included | 33 / 0 / 0 | [Traces](../../reports/NM-01/simulation/scenarios.jsonl) |
| Socket test | 0 | 302.13 | Explicit assertions passed | [Commands](../../reports/NM-01/simulation/commands.jsonl) |
| Frozen pnpm install | 0 | 12.44 | — | [Testing](../../reports/NM-01/testing/commands.jsonl) |
| Production build | 0 | 109.80 | — | [Testing](../../reports/NM-01/testing/commands.jsonl) |
| TypeScript and frontend lint | 0 | 32.70 and 19.03 | 12 lint warnings | [Testing](../../reports/NM-01/testing/commands.jsonl) |
| Vitest with two workers | 0 | 132.37 | 201 / 0 / 0 across 28 files | [Testing](../../reports/NM-01/testing/commands.jsonl) |
| Chromium smoke | 0 | 10.91 | 1 / 0 / 0 | [Performance](../../reports/NM-01/performance/commands.jsonl) |
| Interactive workflows | 0 | 5.76 | 7 / 0 / 0 | [Browser](../../reports/NM-01/browser/commands.jsonl) |
| Browser matrix and axe | 0 | 64.50 | 35 visits, findings below | [Visits](../../reports/NM-01/performance/visits.json) |
| Lighthouse mobile and desktop | 0 | 14.66 and 16.90 | — | [Performance](../../reports/NM-01/performance/commands.jsonl) |
| pnpm audit all and production | 1 | 2.66 and 2.07 | Findings below | [Audit commands](../../reports/NM-01/security/commands.jsonl) |
| pip-audit frozen core | 1 | 17.28 | Findings below | [Audit commands](../../reports/NM-01/security/commands.jsonl) |

A final working-tree Ruff run after adding the evidence verifier passed and reported 425 files formatted. The Python type check intentionally targets foundation, virtual safety, lab API and simulation with external imports followed silently and missing dependencies ignored. It is not a repository-wide typing claim. No tests were dropped from the baseline. The public dataset integration fixture needs a verified local S001 R04 or network access. Five authentic scenario tests require the local benchmark projection.

**Correction history.** Four baseline pnpm invocations failed because the initial PowerShell harness split an argument incorrectly. They passed after correcting the harness. Intermediate Python runs exposed stale assertions about generated recordings, fake inference, legacy comparisons and fault behavior. Updated assertions verify explicit failures and abstention. S32 initially reported low confidence before the instability fault, and an invalid WebSocket input test initially read a queued state frame. The fault order and event draining were corrected. Ruff caught an unused iteration key. mypy surfaced Pydantic defaults, movement typing and optional probability handling. The stream client initially hit a redirect on a trailing slash. The first full web test run had two five-second timeouts during resource contention. The bounded two-worker reruns retained test timeouts and passed. The original smoke assertion failed while a warning was hidden during catalog load. The interactive selector check exposed an ambiguous label. The warning is now independent of loading and the evaluation control has an accessible name.

## 13. Browser and performance evidence

The [baseline](../../reports/NM-01/baseline/visits.json) showed calibration and socket errors. The [patched sample](../../reports/NM-01/performance/visits.json) recorded no console errors, runtime exceptions, failed requests, HTTP errors or positive horizontal overflow. Chromium covered 13 routes at 1440 px and Overview, Datasets, Results and Robot at 360, 390, 768 and 1024 px. Firefox and WebKit each covered Overview, Results and Robot at 1024 px. [Interactive checks](../../reports/NM-01/browser/workflow.json) exercised movement, latch/reset, replay, actual B01 abstention, results refresh and filtering, missing evidence, history, empty calibration and a verified EDF navigation and playback flow. No exhaustive browser claim applies to the other routes.

Chromium CDP samples showed approximately 9.6–59.4 MB JS heap and 0.132–0.506 s task duration across navigations. The focused observer reported no long tasks in the saved workflow samples. The evidence does not isolate React rerender counts or establish a steady-state heap. Lighthouse measured blocking time in a separate throttled test. Each score is a single local production measurement on /overview, with concurrent machine load and no field INP measurement.

| Lighthouse 13.9.1 | Performance | Accessibility | Best practices | FCP / LCP ms | CLS | TBT ms |
|---|---:|---:|---:|---:|---:|---:|
| [Mobile baseline](../../reports/NM-01/baseline/lh.json) | 99 | 93 | 96 | 760 / 760 | 0 | 102 |
| [Mobile final](../../reports/NM-01/performance/lh.json) | 93 | 93 | 96 | 774 / 774 | 0 | 330 |
| [Desktop baseline](../../reports/NM-01/baseline/desktop.json) | 100 | 93 | 96 | 215 / 215 | 0 | 0 |
| [Desktop final](../../reports/NM-01/performance/desktop.json) | 100 | 93 | 96 | 227 / 227 | 0 | 5 |

Mobile blocking time increased during this run. Recheck it under controlled load. Axe-core 4.14.1 no longer flagged the two critical missing select names. Contrast findings remain on Overview (69 nodes), Datasets (49), Results (29) and Robot (33), with one heading-order issue on each. No claim of full accessibility conformance is warranted.

## 14. Security and privacy

[Review](../../reports/NM-01/security/review.json) · [package findings and fixes](../../reports/NM-01/security/advisories.json). The initial JavaScript audit reported 42 findings including five critical. Next.js moved from locked 15.5.24 to 15.5.29. Narrow version-specific overrides cover cross-spawn, Vite, ws, two brace-expansion lines, source-map-js and PostCSS. The resolved Sharp patch also changed. The final frozen install, build, type, lint, unit and browser runs used that lock.

The final full pnpm audit reports 13 findings (two critical, two high, nine moderate). Both critical findings are in the development test worker Tinypool. Keep test inputs and worker options trusted. The production subset has a high [Zod collection validation finding](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) and moderate [semver range parsing finding](https://github.com/advisories/GHSA-rfgr-cjwv-66j6). Restrict input size and retain loopback isolation. Zod and Tinypool fixes listed by the scanner cross major versions. Review migration compatibility before changing them.

The frozen core and the separate scientific Python environment both returned 48 findings in certifi (2), Pillow (43) and urllib3 (3). These concern the trust store, image processing and network dependencies. Review pinned upgrades and file parsing exposure before broader use. Some entries have no advertised fixed version. Scanner counts do not prove exploitability or immunity. No offensive testing was performed.

Only expected source, docs, lockfiles, scripts and compact public evidence were staged. The added-line review checked common secret signatures, personal paths and credential URLs. File review excluded raw recordings, checkpoints, databases and keys. Review found no matches. Local processes share trust. User data and the benchmark cache remain outside version control. The verification installs were isolated from the existing project environment. Refresh dependencies using the frozen lock in a clean environment to reproduce the verified build.

## 15. GitHub delivery

- [Balashanmugam30/NeuroMove](https://github.com/Balashanmugam30/NeuroMove) · [feat/nm01-scientific-foundation](https://github.com/Balashanmugam30/NeuroMove/tree/feat/nm01-scientific-foundation).
- Implementation commit [f97758b0abe170a8336e677de02ba9728e1ed4e7](https://github.com/Balashanmugam30/NeuroMove/commit/f97758b0abe170a8336e677de02ba9728e1ed4e7). Normal upstream push succeeded. git ls-remote returned the identical SHA for the branch before the separate report commit.
- gh run list returned no run for this implementation or branch. The configured workflow targets pushes to main and pull requests into main. No PR, force push, merge or deployment occurred. Local verification is the available evidence.
- The final report-delivery SHA is supplied separately to avoid a self-referential commit. No user branch outside the approved target was updated.

## 16. Remaining limitations

| Area | Limitation |
|---|---|
| Scientific | Three Graz and five PhysioNet subjects, one held participant, high rejection in some splits, small validation partitions and unvalidated continuous idle behavior. |
| Software | Single-process session authority, no account security, persistent journal growth, legacy scripted views, nonzero lint warnings and dependency advisories. |
| Simulation | Planar geometry and idealized kinematics, limited real-time endurance and no validated physical sensor or actuator dynamics. |
| Hardware | No NPG Lite acquisition, participant study, firmware, electrical testing or actuation. |
| Environment | CDP fallback, no Docker daemon, no branch-triggered CI and machine-load sensitivity of browser timing. |
| External resources | Direct Graz download stalled. Verified mirror used. Fresh reproduction needs public files, compatible optional packages and trusted local storage. |

## 17. NM-02 handoff

The [API contracts](../../docs/API_CONTRACTS.md) cover uPlot sample vectors and channel metadata, ECharts metrics and calibration bins, Model Arena, safety decisions, device availability, journal replay and research exports. Use the [engine contract](../../docs/SIMULATION_ARCHITECTURE.md) for Three.js poses, wheel transforms, sensor rays, Rapier comparison and gap recovery. Preserve all [27 route mappings](../../docs/NM01_REPOSITORY_AUDIT.md#route-and-migration-inventory) until replacements are accepted. The [locked roadmap](../../docs/NEUROMOVE_2_ROADMAP.md) records the eight workspaces, Volt Lime system, typography, asset licensing policy and performance targets. Prioritize contrast, headings, repeated mobile performance measurements and the long-running stream test. Preserve the distinction between illustrative exercises and measurements in every visualization.

## 18. Final acceptance verdict

**CONDITIONAL_PASS.** Authentic evaluation, fail-closed virtual controls, deterministic replay, local engineering checks and feature-branch publication are evidenced. The open scientific limits, dependency findings, accessibility debt and real-time endurance gap prevent unconditional acceptance.

**CONDITIONAL_NM02_READINESS.** Independent review can begin. Product work requires owner approval after review and must stay simulation-only. No NM-02 or NM-03 work has started.
