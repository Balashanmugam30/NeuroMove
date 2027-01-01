# Interface audit and migration map

The [pre-change crawl](../reports/NM-02/baseline/routes.json) and six viewport images under `reports/NM-02/baseline` capture the verified NM-01 build. The flat sidebar exposed 27 paths, the robot page mixed two telemetry systems, research interfaces repeated small low-contrast labels, and historical pages frequently jumped directly from a page title to level-three sections. The new shell separates eight workspaces, a focused virtual lab, the local journal and nested research tools.

| Primary destination | Historical paths, retained destinations and nested tools |
| --- | --- |
| Overview | `/` and `/overview` share the overview. `/demo` opens the guided tour. Previous examples moved to `/demo/examples`. |
| Live Studio | `/live` and `/eeg` share the signal inspector. The previous console and analysis are retained at `/live/scenarios` and `/eeg/analysis`. `/eeg/live` remains the acquisition exercise. `/robot` is the authoritative Simulation Lab. |
| Calibration | `/calibration` inspects readiness. `/calibration/practice` retains cue practice. `/adaptation` remains the offline exercise. |
| Model Lab | `/models` and `/results` open Model Arena. The former classifier controls are under `/models/registry`. Keep `/research/datasets`, `/eeg/preprocessing`, `/eeg/features`, `/models/classical`, `/models/lab` and `/research`. |
| Safety | `/safety` shows current decisions and scenario evidence. Global policy tools are at `/safety/policies`. Keep `/intent`, `/confidence` and `/resilience`. |
| Devices | `/devices` is the new readiness view. `/hardware`, `/transport` and `/sensors` remain software exercises. |
| Sessions | `/sessions` opens Replay Studio. `/sessions/archive` retains journal tools. |
| Settings | `/settings` stores local preferences and links to `/system` and `/docs`. Older reference material remains at `/docs/reference`. |

The established paths remain routable. Device and calibration exercises are separately labeled. The simulation page has a single controller. Authenticated public EEG, synthetic data and simulated telemetry use separate labels. The overview lists evidence counts and actual model availability with no generated activity. The session list shows real records, and research tables include denominators and units.

## Review evidence

- [Chromium workspace matrix](../reports/NM-02/accessibility/matrix.json) covers 360, 390, 430, 768, 1024, 1280, 1440 and 1920 px plus 844 × 390 landscape. See [desktop overview](../reports/NM-02/screenshots/overview-1440.jpg), [mobile signals](../reports/NM-02/screenshots/live-390.jpg) and [3D scenes](../reports/NM-02/3d).
- [Legacy views](../reports/NM-02/accessibility/legacy.json) received grouped headings, label and switch names, keyboard-scrollable tables, stronger text colors and specific inactive-state corrections. The old twin identifies its scripted battery.
- [Firefox and WebKit](../reports/NM-02/accessibility/cross.json) cover representative desktop and mobile routes. Resize checks compare document scroll width to the actual client width. The 6 px WebKit scrollbar and transient plot resizing are accounted for. The plot container clips transient SVG drawing outside its bounds while keeping the data table accessible.
- [Interaction checks](../apps/web/e2e/studio.spec.ts) exercise emergency stop, dialogs, keyboard focus, reduced motion, a true WebGL failure, verification, downloads and browser recovery. Automated audits cannot establish full screen-reader or keyboard usability.
