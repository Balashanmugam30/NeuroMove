# NeuroMove 2.0 · NM-02 implementation report

**CONDITIONAL_PASS · 2 January 2027 · virtual research only**
[Readiness decision](docs/NM02_RELEASE_READINESS.md) · [Checkpoint evidence](#checkpoint-register) · [Prior NM-01 report](reports/NM-01/report.md) · [Evidence files](reports/NM-02)

## 1. Executive summary

Eight workspaces now share a local scientific interface. A user can inspect labeled EEG, compare models within one evaluation split, run a virtual session, introduce faults, stop it and verify replay. The browser renders the core’s accepted state. No motor-control path was added. The local suites, interactive checks and both independent 30-minute streams completed. Software rendering missed the target for active frame rate. Performance measurements vary by load, and independent hardware and scientific validation remain outside this release.

## 2. Initial branch and commit

Started with a clean, remotely matched `feat/nm01-scientific-foundation` at `1f039fc5a7505b74c063aef7a940a82eb8dd2e3a`. Created `feat/nm02-product-transformation` at that commit. Preserved [historical evidence](reports/NM-01) and moved the historical report there with relative links adjusted. The [baseline crawl](reports/NM-02/baseline/routes.json) covers 27 routes. Six [before images](reports/NM-02/baseline) record the prior layout. The [migration map](docs/NM02_UI_AUDIT.md) traces the original tools to their new destinations.

## 3. Toolchain and skills

[Software versions, discovery and reproduction commands](docs/NM02_TOOLCHAIN.md) document the Next.js 15.5.29, React 19, FastAPI, uv and pnpm workflow. Local checks used Windows, Node 22 and Python 3.13.6. Design, anti-slop, frontend, accessibility, performance, security, Playwright and evidence guidance informed the work. Local Playwright used its own Chromium DevTools Protocol connection for repeatable measurements with an isolated profile. No external design import was necessary.

## 4. NM-01 handoff corrections

| Issue | Change and evidence |
| --- | --- |
| Branch verification | Narrow push trigger for this branch alongside existing main and PR checks. [CI evidence](reports/NM-02/ci) |
| Dependency risk | Migrated schema and test tooling and updated locked transitive dependencies. Section 16 records one remaining Python advisory. |
| Contrast and hierarchy | Repaired headings, labels, focus, switch names, colors, live status, keyboard tables and mobile navigation. See section 13. |
| Competing robot data | Removed scripted control and initialized battery from the primary lab. Older exercises carry a demonstration notice. Only an advancing snapshot for the attached session with physical output disabled can update the current pose. |
| Endurance | Independent backend and browser wall-clock runs completed. The server recovered a stale cursor and both runs reproduced the final state. Section 14 separates durations and limits. |
| Mobile load | Retested cold and warm profiles, removed cross-workspace speculative fetches, split ECharts rendering from its accessible data and stabilized the stopped session. |
| Retention | Added counts, export, logical admission limits and confirmation for one inactive journal. [Recovery evidence](reports/NM-02/tests/recovery.json) covers a disposable journal. No periodic purge. |

## 5. Design system

[Volt Lime tokens and interaction rules](docs/DESIGN_SYSTEM.md) pair lime selection and a signal ribbon with porcelain surfaces, dark forest text, blue traces and a reserved red stop control. The ribbon is illustrative. Manrope establishes hierarchy, Inter is used for controls and IBM Plex Mono aligns measurements. CSS, Framer Motion, chart animation and camera updates share the reduced-motion and economy controls where applicable. Stop feedback is immediate. The workspace marks, illustrations and procedural robot are original work.

## 6. Navigation architecture

The extended rail groups eight destinations, collapses to icons and becomes thumb navigation with a native menu on phones. The top dock exposes the current mode and stop action across workspaces. The lab at `/robot`, tour, field guide and historical tools remain directly addressable. A persistent provider preserves the attached session across routes. The active session ID is tab-local. Settings are browser-local. On a gap the monitor requests current state without reissuing a motion.

## 7. Eight-workspace implementation

Each row links to a desktop capture. [Phone captures and lab views](reports/NM-02/screenshots) accompany the same routes.

| Workspace | Delivered workflow and boundaries |
| --- | --- |
| [Overview](reports/NM-02/screenshots/overview-1440.jpg) | Health, recent research, evidence and model comparisons with entry points to inspect signals, simulate or take the tour. |
| [Live Studio](reports/NM-02/screenshots/live-1440.jpg) | Source and trial selection, playback, signal quality, preprocessing, spectrum, time-frequency view and access to the virtual lab and inference trace. Physical acquisition is unavailable. |
| [Calibration](reports/NM-02/screenshots/calibration-1440.jpg) | Participant, compatible projection, calibration lifecycle, confidence and readiness. Synthetic demonstration and unavailable live acquisition are explicit. No personal fitting claim. |
| [Model Lab](reports/NM-02/screenshots/models-1440.jpg) | Model Arena, within-split comparisons, confusion totals, reliability, coverage, timing, size, group metrics and provenance. |
| [Safety](reports/NM-02/screenshots/safety-1440.jpg) | Global and session status, cause of holds, decision path, scenario evidence and emergency latch handling. |
| [Devices](reports/NM-02/screenshots/devices-1440.jpg) | NPG Lite and ESP32 readiness, virtual range and telemetry. No fabricated connection or physical battery. |
| [Sessions](reports/NM-02/screenshots/sessions-1440.jpg) | Search and filtering, metadata, replay verification, synchronized 3D and sensor review, event markers, speed, seeking, export and deliberate removal. |
| [Settings](reports/NM-02/screenshots/settings-1440.jpg) | Contrast, reduced motion, economy, map preference, time window, local service and storage information, guide and tour. |

## 8. Scientific visualization

uPlot 1.6.32 provides the time-series canvas and range display. Samples use source rate and offset, separate C3/Cz/C4 channels and µV units. Inspecting another band changes the display analysis only. The API bounds seeded synthetic and EEGMMIDB slices to 24 s and returns two consecutive 2 s windows for an eligible Graz trial. Quality flags and labels accompany the waveforms.

Apache ECharts 6.1.0 uses a lazy SVG engine for spectra, band sums, STFT, model metrics, confusion matrices, populated confidence bins and group comparisons. Numeric tables remain accessible without the engine. Available aggregate scores cannot justify reconstructing ROC or precision-recall curves. Unsupported metrics are left unavailable. [Fresh verification](reports/NM-02/research/verified.json) checked hashes for 26 public source files, six disjoint partitions, all 36 result and confusion totals and three portable projections. This is an integrity check of the NM-01 results. No retraining or independent replication was performed.

## 9. 3D assets and licensing

[License inventory](docs/ASSET_LICENSES.md) and [hash manifest](reports/NM-02/assets/manifest.json) identify the authors, source files, permissions, modifications and runtime geometry. The indoor room loads Eric Chadwick / Wayfair’s GlamVelvetSofa under CC BY 4.0 (102,904 bytes) and Sheen Chair under CC0 (778,916 bytes). The [indoor test](reports/NM-02/3d/indoor.json) recorded HTTP 200 for both. Local repacking retained geometry, removed textures and replaced materials. The evaluated toy car had baked wheels and was excluded. The differential-drive body, independent wheels, caster, sensor pair, surfaces, barriers and other rooms are procedural. No remote model fetch is required at runtime.

## 10. Simulation Lab

Three.js 0.188.0, React Three Fiber 9.8.2 and Drei 10.7.9 draw accepted movement, wheel angles, trajectory and simulated range. React Three Rapier 2.2.0 with Rapier compat 0.19.2 tests the current footprint. Physics is paused in the browser. The [core](docs/SIMULATION_ARCHITECTURE.md) owns 20 ms integration, collision rejection, command expiry, acknowledgment, heartbeat, faults and the latch. Overlap of the accepted footprint can be clear after rejection of an attempted movement.

[Open Test Arena](reports/NM-02/3d/arena.jpg), [Corridor](reports/NM-02/3d/corridor.jpg), [Indoor Environment](reports/NM-02/3d/indoor.jpg) and [Safety Testing Arena](reports/NM-02/3d/safety.jpg) rendered in Chromium. The [scene records](reports/NM-02/3d) show 0.1216 m of measured advance and 3.4743 rad on both wheels in each case. Tests checked the server pose, cameras, fault handling, blocked movement, latch, reset and exact terminal replay. Orbit, Follow, Top and Cinematic views plus a keyboard-selectable overhead map support inspection. Simulation time advances through actions. Review speed traverses journal actions.

## 11. Safety and provenance preservation

The [contract](docs/API_CONTRACTS.md) separates simulated telemetry, synthetic signal diagnostics and public EEG. The UI cannot grant physical permission or bypass a core decision. In the authentic B01 trial 0 check the model abstained with `low_confidence` and produced no movement. The virtual experiment does not establish spontaneous idle detection. A global hold, latch or unconfirmed connection disables motion. Escape and emergency stop latch immediately. Release requires confirmation and leaves no pending movement.

The core keeps 256 events per ring and sends up to 32 per batch with a timeout. The UI bounds history to 256 snapshots and the event view to 128 items. The application limits new journal admission at 250,000 rows, ordinary activity near 20,000 actions per run and in-memory sessions to 32. Deletion verifies the exact phrase, session, inactive status and unchanged final sequence in a transaction. The lab journal contains no raw EEG and removal leaves source recordings intact.

## 12. Research exports

[Export evidence](reports/NM-02/tests/research.json) verifies 3,840 sample rows, a 40-trial comparison and embedded SVG metadata. JSON preserves nested evidence, CSV repeats metadata and quotes formula-like cells, and ECharts produces local SVG. Metadata records title, date, source, version, method, identity, model, units, denominator and limitations. Exports include quality, calibration, scenarios, decisions and the journal. The [recovery test](reports/NM-02/tests/recovery.json) exported 135 rows before confirming removal in the test database. No hosted converter, PNG or PDF exporter was added.

## 13. Accessibility verification

The [summary](reports/NM-02/tests/ui-summary.json) records 99 Chromium checks of 11 routes at nine viewport configurations, 46 checks of 23 nested tools and 44 Firefox/WebKit checks of the 11 primary paths at two sizes. The viewport set spans 360–1920 px plus 844 × 390 landscape. Across 189 visits there were no recorded document overflows, uncaught page errors or failed responses. The [axe records](reports/NM-02/accessibility) cover 22 primary and 46 nested route scans plus active simulation, replay and dialog states. These 71 scans contain zero violations. Four additional [final-state checks](reports/NM-02/accessibility/final-states.json) at 390 and 1440 px covered the loaded model charts and stopped simulation while scrolling in both directions. They recorded zero violations, zero overflow, no page errors and all eight tested motion and session controls disabled at stop. The combined total is 75 scans. The browser tests also cover keyboard navigation, dialog focus, reduced motion, Escape, WebGL failure and an accessible map. The automated results apply only to the states exercised. Full assistive-technology testing is outstanding.

## 14. Performance verification

### Production navigation

Lighthouse 13.9.1 used Chromium on Windows with the desktop preset and the default simulated mobile profile against the loopback production build. Each cold browser launch was followed by a warm navigation with storage reset disabled. These are lab metrics. No field INP was measured. The first eight rows are [final-build paired runs](reports/NM-02/performance/final-overview-models.json). Subsequent rows retain the [first Overview measurements](reports/NM-02/performance/pre-icon-overview.json), [loaded-host Overview measurements](reports/NM-02/performance/lighthouse-overview.json) and [original Model Lab measurements](reports/NM-02/performance/lighthouse-models.json). Each cell reports the median, with the performance range in parentheses. LCP, total blocking time and main-thread work use ms. Network sizes are decimal kB.

| Route and profile | n | Performance | LCP | CLS | TBT | Main | kB | Requests |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| overview desktop cold | 2 | 100 (100-100) | 251 | 0.0050 | 14 | 462 | 415.5 | 23 |
| overview desktop warm | 2 | 100 (100-100) | 221 | 0.0030 | 0 | 380 | 121.7 | 22 |
| overview mobile cold | 2 | 79.5 (77-82) | 909 | 0.0032 | 947 | 2171 | 415.5 | 23 |
| overview mobile warm | 2 | 99 (98-100) | 687 | 0.0042 | 103 | 1106 | 121.7 | 22 |
| models desktop cold | 2 | 99 (99-99) | 989 | 0.0001 | 24 | 512 | 639.6 | 23 |
| models desktop warm | 2 | 100 (100-100) | 443 | 0.0001 | 43 | 531 | 120.1 | 22 |
| models mobile cold | 2 | 69.5 (69-70) | 5148 | 0.0001 | 466 | 1970 | 639.6 | 23 |
| models mobile warm | 2 | 85.5 (85-86) | 1833 | 0.0003 | 570 | 2291 | 120.1 | 22 |
| First overview desktop cold | 3 | 100 (99-100) | 255 | 0.0031 | 32 | 674 | 516.7 | 46 |
| First overview desktop warm | 3 | 100 (100-100) | 228 | 0.0030 | 0 | 456 | 144.6 | 45 |
| First overview mobile cold | 3 | 90 (83-97) | 912 | 0.0043 | 399 | 2236 | 505.1 | 42 |
| First overview mobile warm | 3 | 99 (95-99) | 705 | 0.0042 | 116 | 1680 | 138.7 | 41 |
| Loaded overview desktop cold | 3 | 68 (66-69) | 402 | 0.0010 | 1118 | 2189 | 520.3 | 47 |
| Loaded overview desktop warm | 3 | 100 (100-100) | 233 | 0.0017 | 2 | 577 | 144.8 | 46 |
| Loaded overview mobile cold | 3 | 68 (67-69) | 964 | 0.0017 | 3830 | 6429 | 508.5 | 43 |
| Loaded overview mobile warm | 3 | 94 (94-96) | 652 | 0.0042 | 285 | 2124 | 138.8 | 42 |
| Earlier models desktop cold | 1 | 83 (83-83) | 1238 | 0.0002 | 332 | 1358 | 876.1 | 43 |
| Earlier models desktop warm | 1 | 92 (92-92) | 486 | 0.1742 | 55 | 794 | 132.8 | 42 |
| Earlier models mobile cold | 1 | 55 (55-55) | 4262 | 0.1113 | 1727 | 4271 | 864.4 | 39 |
| Earlier models mobile warm | 1 | 86 (86-86) | 1799 | 0.1113 | 405 | 2264 | 126.8 | 38 |

All 16 final audits scored 100 for accessibility and best practices. Maximum final CLS was 0.00505. First-batch best practices were 96 cold and 100 warm with a missing icon, corrected by a local SVG. The loaded batch overlapped other host work and one cache-clear timeout. These conditions make comparisons indicative only. The final pairs ran serially after browser testing.

Desktop results met 95. Mobile cold loads missed 90 and Model Lab also missed 90 warm. Overview cold mobile blocking was 947 ms despite LCP of 909 ms. Model Lab’s 5,148 ms cold mobile LCP includes data-dependent content, chart code and a longer loading chain. Lighthouse flagged unused JavaScript, render blocking and dependency chains. These lab observations do not isolate a single cause. Desktop cold Overview requests fell from 47 to 23 with route prefetch disabled. Selective chart imports reduced Model Lab cold desktop transfer from 876 to 640 kB. Reserving the chart frame and rendering its data before the engine removed the earlier large shifts. Further mobile work should profile hydration and defer below-fold chart initialization with table access intact.

### Renderer and streaming

[Chromium CDP](reports/NM-02/performance/cdp.json) on SwiftShader measured **43.94 active draws/s** while orbiting against a target of approximately 60. Cold and warm navigation, resize at 390, 844 and 1360 px, freeze/thaw, motion preference changes, map switching and navigation were sampled. No uncaught errors, failed requests, WebSocket errors or overflow were recorded in this trace. The worst observed long task was 361 ms. ReadPixels stalls, a Three.Clock deprecation and a Rapier initialization warning remain. The canvas count returned to zero after changing to the map and leaving. Software rasterization and synchronous main-thread work limit interpretation. A headless run cannot certify performance on a physical GPU.

| Test | Wall time | What was observed |
| --- | ---: | --- |
| [Dedicated core and socket](reports/NM-02/simulation/backend.json) | 1,800.081 s | 89,630 ticks, 1,792,600 ms virtual time, 8,974 frames, reconnect, stale-cursor snapshot and exact final replay. [Server RSS](reports/NM-02/simulation/server.jsonl) 258.3 → 274.4 MB. |
| [NM-02 production browser](reports/NM-02/simulation/renderer.json) | 1,801.860 s | 8,845 step requests of ten ticks plus other actions, 11,068 ordered events, two connections, zero gaps, successful emergency latch and exact replay. Final server and browser cursor both 11,068. |
| [Intermediate stop check](reports/NM-02/simulation/intermediate-stop/renderer.json) | 25.971 s | Form moved below the viewport. Terminal layout shift improved to 0.1296, still above target. |
| [Final stop check](reports/NM-02/simulation/stop-check/renderer.json) | 25.994 s | Controls remain visible and disabled at stop. Telemetry stays in position. CLS 0.0658, 158 events, two connections, zero gaps, zero reported errors and exact replay. |

The full browser run used a disposable local database, 1080 × 810 economy rendering and timed command pulses from the harness. [Browser samples](reports/NM-02/simulation/renderer.jsonl) show 14.46 MB JS heap at start, a 42.17 MB sampled peak, 14.90 MB at stop and 1.10 MB after navigation and forced GC. Maximum sampled outbound buffered data was four bytes and the cursor trailed by up to three events. These are sampled proxies. Internal OS queue depth was unavailable. The median sampled draw rate was 5.95/s under demand-driven updates at roughly five step requests/s. There were 9,166 observed long tasks. [API memory](reports/NM-02/simulation/core-final.jsonl) rose from 198.3 MB to 322.4 MB at the last sample (1,780.82 s), peaking at 331.5 MB. A single run does not establish a long-term memory bound.

An [interrupted attempt](reports/NM-02/simulation/partial-renderer.jsonl) ended at 1,385.87 s and is excluded from the two completed runs. During the complete browser run CLS was 0.0165 before the stop transition and reached 0.4158 on stop. The last in-app sample had zero errors. The final error list includes a localStorage exception from the test initialization script on navigation to about:blank. Restricting that script to HTTP fixed the harness. The short stop checks above cover subsequent changes. The 30-minute test predates the final layout and chart optimizations.

## 15. Browser and end-to-end tests

[Sanitized command results](reports/NM-02/tests/gates.txt) record 703 local Python passes with 102 warnings, Ruff checks and 437 formatted files, TypeScript and lint success, 206 Vitest passes in 29 files, and a production build generating 41 of 41 pages. Twelve lint warnings remain, primarily unused bindings and hook dependencies. Python includes preprocessing warnings. The Vitest output included React act warnings. The calibration API fixture now provides a temporary service and test participant so it no longer depends on persistent local data.

Nine Chromium tests passed on the initial and final application builds. [Studio tests](apps/web/e2e/studio.spec.ts) cover all four scenes, pose assertions, authentic abstention, collisions and faults, stop, confirmation, termination, replay, unavailable sources, real WebGL absence, downloads, a deliberately dropped event, stale snapshot, recovery, disposable retention, tour and preference persistence. Firefox and WebKit cover the viewport smoke matrix. The detailed 3D flows ran on Chromium. A final build initially misidentified ECharts’ use function as a React hook. An explicit registration alias corrected this without weakening lint.

## 16. Security and dependencies

Compared the [prior package findings](reports/NM-01/security/advisories.json) against the frozen locks, [JavaScript and core results](reports/NM-02/security/audit.json) and [optional CPU research resolution](reports/NM-02/security/research.json). Each row groups advisories sharing a dependency chain. Full and production pnpm audits returned zero findings at every reported severity.

| NM-01 entries | Path and exposure | Result |
| --- | --- | --- |
| Vitest (1), mocker (2), Tinypool (2 critical) | Development runner, mocks and workers | Moved Vitest and mocker to 4.1.12 with Vite 7.3.8. Tinypool left the graph. Two test workers limit resource pressure. |
| Zod (1 high) | Direct app and shared validation, including collections | Migrated to 4.6.7 with explicit keyed records and sparse enum maps. Type, contract and browser checks passed. |
| semver (2) | Babel, ESLint, TypeScript tooling and Sharp dependency paths | Narrow patch overrides for 6.3.2 and 7.8.6. No user-supplied version ranges required. |
| Selector parser (2), minimatch (2), parse5 (1) | Tailwind/PostCSS, typescript-estree globs and jsdom parsing | 6.1.6, 11.0.25 and 8.1.1 respectively. Updated jsdom to 29.1.1. Verified lint, DOM tests and production CSS build. |
| certifi (2), urllib3 (3) | HTTPX, httpcore and Requests trust and HTTP dependencies | Locked certifi 2026.11.20 and urllib3 2.8.1. |
| Pillow (43 historical entries) | Matplotlib image dependency | 12.3.0 → 13.0.0. One advisory remains on the new version. |

pip-audit reported [GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9) in Pillow 13.0.0 with no listed fixed version. The 60-package core/dev audit and 90-package optional resolution each found this one issue. The latter covered pinned Windows packages including MOABB, pyRiemann and Torch via a resolved requirements list. It did not execute training. Exposure appears limited in this app. There is no image upload or use of ImageMath on user inputs in the lab. Avoid untrusted TIFF and expression processing, monitor a fixed build and reassess before adding image import.

The app binds to loopback by default. The lab checks origin, validates typed commands and prevents a remote model filename or physical mode. Portable projections are data. Only trusted artifacts belong in any older tooling that can deserialize models. This is a single-user service without account isolation. The staged review included credential-pattern checks and excluded local recordings, fitted model binaries, caches and databases. Audits are point-in-time checks.


## 17. GitHub CI

The workflow runs on pushes to `feat/nm02-product-transformation`. The [implementation run](https://github.com/Balashanmugam30/NeuroMove/actions/runs/53190132521) at `1ed474c68d39c0fd1c4f99fbfb271e376bf7ae6c` and [final application run](https://github.com/Balashanmugam30/NeuroMove/actions/runs/53191636228) at `5f4ae368cc685eb5e1a7dcac4ddd262925327d3d` succeeded for Python and frontend. Both commit IDs matched the remote branch when pushed. [Hosted results](reports/NM-02/ci/tests.txt) show 698 Python passes, 5 skips, 102 warnings and 206 Vitest passes. The [five scenarios](services/core/tests/test_nm01.py) S02, S04, S06, S07 and S32 require the B01 projection excluded from Git. They ran in the local suite. The workflow does not run browser diagnostics or endurance tests. The separate report commit can be identified from the [branch history](https://github.com/Balashanmugam30/NeuroMove/commits/feat/nm02-product-transformation). No merge or deployment was performed.

## 18. Remaining limitations

- **Design and accessibility.** The cinematic overview of larger worlds makes the scale-accurate robot small. Follow or orbit zoom gives a closer view. Some transitions use simple state changes. Automated testing cannot verify a complete screen-reader experience.
- **Software.** Mobile performance remains below target in several profiles. Legacy lint and test warnings remain. The server uses one local worker. Journal limits address row growth, while retention and backups require an operator.
- **Science.** Local evidence is required for authentic replay. Small partitions, recording-specific calibration and unvalidated idle detection limit interpretation. There is no claim of live user intent, clinical accuracy or deployment eligibility.
- **Security.** The Pillow finding has no listed fix. Loopback access assumes a trusted local operator. No shared service is approved.
- **Simulation.** Software rendering missed 60 active frames/s. Browser endurance predates the final layout fix. Repeat on hardware before drawing conclusions about GPU stability or memory over multiple long sessions. No independent physical trajectory, validated stopping distance, slip or sensor model exists.
- **Hardware.** NPG Lite acquisition, ESP32 telemetry and motor actuation were neither enabled nor tested.

## 19. NM-03 handoff

**CONDITIONAL_NM03_READINESS.** Use the [release checklist](docs/NM02_RELEASE_READINESS.md) and [roadmap](docs/NEUROMOVE_2_ROADMAP.md) for review. Recheck mobile loading, representative GPU performance, final-build endurance, accessibility and the dependency risk before proceeding. Any acquisition, participant work or physical integration requires its own approval and evidence. NM-03 has not started.

## 20. Final acceptance verdict

**CONDITIONAL_PASS.** All eight workspaces and four virtual environments were exercised. Desktop and automated accessibility targets passed on representative routes. Mobile and representative graphics targets remain open. The implementation is suitable for local research review within the recorded limits. The following register includes the individual findings and fixes.

## Checkpoint register

Paths below are relative to `apps/web/` for UI files, `services/core/` for Python files and `reports/NM-02/` for evidence. Shared references are the [test log](reports/NM-02/tests/gates.txt), [route summary](reports/NM-02/tests/ui-summary.json), [browser test source](apps/web/e2e/studio.spec.ts) and [revision comparison](https://github.com/Balashanmugam30/NeuroMove/compare/1f039fc5a7505b74c063aef7a940a82eb8dd2e3a...feat/nm02-product-transformation). A pass covers only the stated scope. Conditional items have residual limits.

| Checkpoint | Status | Function and principal changes | Tests and evidence | Finding, correction and residual blocker |
| --- | --- | --- | --- | --- |
| NM-02A | Pass | Discovery, docs/NM02_TOOLCHAIN.md, package.json, lockfiles | Frozen install, tool inventory and base check, §§2–3 | Existing app and API reused. No missing required tool. |
| NM-02B | Pass | Migration map, docs/NM02_UI_AUDIT.md | baseline/routes.json and six images | Crowded navigation and competing telemetry identified. Mapped old paths. |
| NM-02C | Conditional | .github/workflows/ci.yml, pnpm-workspace.yaml, uv.lock, api/lab.py, simulation/lab.py, app/robot | ci, security, simulation, tests/recovery.json | Fixed branch checks, telemetry, retention and contrast. Mobile cost and Pillow remain. |
| NM-02D | Pass | Volt Lime, app/nm.css, app/layout.tsx, app/icon.svg | screenshots, accessibility/matrix.json | Repaired contrast and supplied missing icon. No open token defect found. |
| NM-02E | Conditional | Reduced motion, app/nm.css, AppShell.tsx, Space.tsx, Chart.tsx | Keyboard test and performance/cdp.json | Freeze and resume passed. Frame target and full transition review remain open. |
| NM-02F | Pass | Eight groups and mobile menu, components/layout/AppShell.tsx | tests/ui-summary.json, accessibility/dialog.json | Flat primary list replaced. Historical tools still reachable. |
| NM-02G | Pass | Real counts, status and recent runs, app/overview | screenshots/overview-1440.jpg, performance/final-overview-models.json | Deferred speculative fetches. Mobile gate tracked under W. |
| NM-02H | Pass | Signal inspection, app/live, Scope.tsx, api/studio.py | Research E2E, tests/research.json | Missing inputs show availability. Live hardware excluded. |
| NM-02I | Pass | Analytics, Chart.tsx, chart-engine.ts, charts.ts | Three SVG views and export, accessibility/final-states.json | Chart insertion shift fixed. Unsupported curves omitted. |
| NM-02J | Pass | app/calibration and practice, calibration test fixture | Readiness test, screenshots/calibration-390.jpg | Test storage isolated. Replay status only. |
| NM-02K | Pass | app/models, components/studio/evidence.ts | research/verified.json and model E2E | Kept comparisons split-specific. No deployment ranking. |
| NM-02L | Pass | scripts/nm02_assets.py, public/lab, docs/ASSET_LICENSES.md | assets/manifest.json, 3d/indoor.json | Baked wheels unsuitable. Used procedural robot and licensed interior assets. |
| NM-02M | Pass | Interactive cameras, components/studio/Space.tsx and Viewer.tsx | 3d images, camera and fallback E2E, performance/cdp.json | No WebGL uses a map. Frame rate addressed separately in W. |
| NM-02N | Pass | Four core-derived worlds, Space.tsx | 3d/arena, corridor, indoor and safety JSON and JPEG | Verified four loads and motion. No physical scale validation. |
| NM-02O | Pass | Authoritative core and advisory Rapier overlap, simulation/lab.py, Space.tsx | tests/test_nm02.py and scene JSON | Browser cannot commit pose. Accepted footprint and rejected contact distinguished. |
| NM-02P | Pass | Virtual controls, app/robot, components/studio/lab.tsx | Scene tests, simulation/stop-check, accessibility/final-states.json | Stopped controls disabled, telemetry stabilized. No automatic resume. |
| NM-02Q | Pass | app/safety and Trace.tsx | Scenario tests, B01 abstention and latch E2E | Two-step release leaves no command. No physical authority. |
| NM-02R | Pass | app/devices and RangePlot.tsx | screenshots/devices-390.jpg and matrix | Separate illustrations and instrument readings. Hardware unavailable. |
| NM-02S | Pass | Replay and retention, app/sessions, api/lab.py | tests/recovery.json, accessibility/replay.json | Recovered dropped event from snapshot. Confirmed deletion limited to disposable data. |
| NM-02T | Pass | Metadata exports, components/studio/ui.tsx, Chart.tsx, Scope.tsx | tests/research.json and tests/nm02.test.tsx | CSV formula guard and SVG metadata verified. Supported formats in §12. |
| NM-02U | Pass | app/settings, app/demo, app/docs, AppShell.tsx | Tour and preference persistence E2E | Guided path and local settings verified. Physical step unavailable by design. |
| NM-02V | Pass | Focus, contrast and responsive updates, app/nm.css and nested pages | accessibility and tests/ui-summary.json | Corrected legacy hierarchy and plot overflow. Manual assistive-technology testing remains. |
| NM-02W | Conditional | Deferred links and chart engine, stabilized app/robot, scripts/nm02_lighthouse.mjs | All performance runs and renderer samples, §14 | Final CLS meets target. Mobile cold load and 43.94 active draws/s miss goals. |
| NM-02X | Pass | scripts/nm02_*, e2e/studio.spec.ts, tests/test_nm02.py | tests, simulation, research, security, §§13–16 | Retained interrupted evidence. Completed both wall-clock runs. Final fixes got targeted retests. |
| NM-02Y | Conditional | Final visual, scientific and safety review across workspaces | screenshots, 3d, research, accessibility, final Playwright run | Software functional within virtual scope. Performance and independent validation limits remain. |
| NM-02Z | Pass | Root report, docs/NM02_RELEASE_READINESS.md, archived NM-01, branch workflow | ci/implementation.json, ci/performance.json, ci/tests.txt | Branch triggers active, both code runs green. No merge, deployment or NM-03 work. |
