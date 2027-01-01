# NeuroMove interface system

The base layer lives in `apps/web/app/nm.css`. The introduction uses its own responsive SVG in `app/overview`. Shared controls and exports are in `components/studio/ui.tsx`. The eight custom workspace marks and compact mobile menu live in AppShell. Universal stop, camera and movement actions retain familiar iconography and text.

| Role | Value | Use |
| --- | --- | --- |
| Volt Lime | #C8F55A | Selected workspace, highlights and directional badge |
| Introduction | #DFFF76 → #A5E51C | Decorative signal ribbon and ambient light |
| Porcelain / White | #F6F8F2 / #FFFFFF | Page, plots and control surfaces |
| Forest Ink | #18221B | Headings, buttons and dark text |
| Signal Blue / Soft Iris | #4263EB / #C9B9F4 | Signal and comparison accents with darker readable labels |
| Stop | #AE2231 | Immediate emergency action with white text |
| Warning | #704200 on #FFF0CB | Holds, abstentions and unavailable prerequisites |
| Research / verified | #483688 on #F0EBFF / #105733 on #E2F4E7 | Experimental status and verified observations |
| Neutral | #39473D on #EDF0EB | Availability and units |

Use Manrope for display headings, Inter for interactable text and IBM Plex Mono for measurements. The workspace heading scales from 30 to 50 px, the desktop introduction from 54 to 106 px, body text is 14 px and scientific annotations start at 12 px. Preserve explicit units and tabular alignment. Use sentence case. Portrait phone layouts stack controls and tables have their own keyboard focus and horizontal scrolling. Active workspaces have a textual accessible name and aria-current.

The expanded rail is 214 px and becomes a 78 px icon rail below 1151 px. At 760 px or narrower a fixed bottom navigation opens a native, focus-restoring menu for all eight destinations. Keep emergency stop, connection and mode in the top dock. Disable actions when prerequisites fail and explain the condition in the same section. Never use color alone as evidence of authorization.

Only the overview has an ongoing decorative gradient. Motion handles navigation and calibration transitions. CSS handles workspace entry, rail resizing, notices and static control feedback. ECharts transitions respect the system preference, reduced-motion and economy settings. The renderer uses demand invalidation, a bounded pixel ratio and instant camera changes when motion is reduced. The safety latch bypasses decorative transitions. Tables, the 2D map and numeric readouts provide alternatives to plots and WebGL.

The ribbon is an illustration. Actual sample views identify their origin and use channel names, seconds and µV. Blue denotes trajectory and dashed orange denotes range. Use the core decision label and virtual clock when interpreting any movement.
