# NeuroMove 2.0 roadmap

NM-01 provides public-data research, abstention, virtual controls, event replay and evidence. Independent review and explicit owner approval precede the next phase. See [route inventory](NM01_REPOSITORY_AUDIT.md) and [data contracts](API_CONTRACTS.md).

## NM-02 implementation

The eight-workspace implementation and measured qualifications are in [the report](../report.md) and [release review](NM02_RELEASE_READINESS.md). NM-03 remains unstarted. No merge, deployment or physical authority follows from this review.

## Approved NM-02 requirements

Use eight workspaces in this order. Overview summarizes provenance and availability. Live Studio includes a directly accessible Simulation Lab and signal monitoring. Calibration shows evidence and compatibility. Model Lab includes Model Arena and measured comparisons. Safety shows reasons and latches. Devices distinguishes virtual sources from physical availability. Sessions includes Session Replay Studio and research exports. Settings includes connection and accessibility preferences.

| Token | Color |
|---|---|
| Volt Lime | #C8F55A |
| Gradient | #DFFF76 → #A5E51C |
| Porcelain | #F6F8F2 |
| White | #FFFFFF |
| Forest Ink | #18221B |
| Signal Blue | #4263EB |
| Soft Iris | #C9B9F4 |

Use Manrope headings, Inter interface text and IBM Plex Mono for measurements. Give safety independent accessible semantic colors, text and keyboard controls. Develop original product-specific icons, illustrations and interactions, modern animated gradients, purposeful background imagery and custom transitions with reduced motion support. Keep scientific workspaces porcelain and white. Support small screens and keyboard operation throughout.

Plan uPlot for streaming samples and Apache ECharts for scientific analytics. Use Three.js, React Three Fiber, Drei and Rapier for the four interactive environments. Respect authoritative poses and safety decisions in [the simulation contract](SIMULATION_ARCHITECTURE.md). Reconcile physics differences explicitly before adopting any new engine.

### Asset sourcing

Prefer suitable existing free optimized GLB/glTF. Investigate [Sketchfab](https://sketchfab.com/), [Poly Haven](https://polyhaven.com/), [Kenney](https://kenney.nl/assets), [Quaternius](https://quaternius.com/), [ambientCG](https://ambientcg.com/), [CGTrader](https://www.cgtrader.com/) and [Khronos samples](https://github.com/KhronosGroup/glTF-Sample-Assets). For each asset verify individual license and redistribution rights, record original URL, creator and attribution, then package locally where permitted. Avoid unlicensed content, unnecessary polygons and runtime external dependencies. Use original procedural objects only where suitable assets are unavailable. Illustrations carry no manufacturing dimensions or CAD requirements. No assets selected in NM-01.

### Targets for future verification

Standard routes should reach Lighthouse performance 95 desktop and 90 mobile, accessibility 100 and CLS ≤0.1. Measure approximately 60 FPS on the development laptop and at least 30 continuous minutes of simulation with streaming. Recheck responsive tables, contrast, labels, focus, resource cleanup and rendering stalls.

## NM-03 supervised hardware work

Verify actual NPG Lite hardware, acquisition and personal recordings with consent. Evaluate classification with motors disabled. Independently validate ESP32 firmware, watchdogs, emergency stops and electrical behavior under supervision before considering unmanned miniature-robot integration. Collect actual hardware measurements at that time. NM-01 grants no physical authority.
