# NM-02 release readiness

**CONDITIONAL_PASS · CONDITIONAL_NM03_READINESS**
Reviewed 2 January 2027 on Windows. The accepted scope is a single-operator, loopback-only research demonstration and review of virtual behavior. NM-03 has not started. No public deployment, merge, device connection, motor operation or clinical use is approved.

[Implementation report](../report.md) · [Reproduction](NM02_TOOLCHAIN.md) · [Safety and API contracts](API_CONTRACTS.md) · [Simulation architecture](SIMULATION_ARCHITECTURE.md) · [Evidence directory](../reports/NM-02)

## What can be reviewed

1. Use the local services and one API worker. Keep the browser on the same machine. The caller can control virtual sessions and has access to local journals. Any process on this machine may be able to reach the API.
2. Follow the nine-step tour. Start with synthetic inspection and a virtual session, check manual movement, inject a fault and use emergency stop. Verify the latch and explicitly release it. Releasing the latch does not restore a movement request.
3. Review the saved journal and the replay comparison. Export before removing any evidence. An explicit phrase and the unchanged last sequence are required. A logical row limit prevents unbounded ordinary writes. Disk space, backups and private data remain the operator’s responsibility.
4. Use public recordings only where local hashes and matching projection artifacts are present. A fresh checkout lacks these caches. Retain the matching engine, source and projection revisions for reproducibility. A held-out experimental metric does not confer deployment eligibility.

## Conditions for another review

| Area | Evidence and remaining decision |
| --- | --- |
| Performance | Reproduce the [browser measurements](../reports/NM-02/performance) on a representative GPU and unloaded laptop. Require stable route scores of 95 desktop and 90 mobile, CLS ≤0.1 and about 60 active frames/s. Software orbit measured 43.94 draws/s. Check repeated starts, stops, navigation, scene switching, server RSS and browser heap on the final revision. |
| Accessibility | The [automated scans](../reports/NM-02/accessibility) and tested keyboard flows passed. Check screen-reader interpretation of the tables, live safety status, keyboard-only work and actual touch ergonomics with people who use these tools. |
| Science | Preserve eligible split boundaries, report coverage and denominators, and independently review subject-specific calibration and abstention. Continuous idle, asynchronous intent, individual adaptation and live generalization remain unvalidated. |
| Security | Monitor Pillow fixes and repeat the core and optional CPU audits on upgrade. Keep untrusted models, uploaded imagery and arbitrary paths outside the running service. Revisit origin policy and authentication before any change to the single-user trust boundary. |
| Simulation | Only the core can accept virtual motion. Replay is a reconstruction from decisions and actions. The planar engine, sensor noise and advisory Rapier overlap check have no validated physical accuracy. Test independently before extrapolating to equipment. |
| Hardware | Require a separate decision before NM-03. Hardware availability, consent, supervised acquisition, electrical isolation, independent stops and firmware watchdogs have no evidence here. Physical output remains disabled. |

Retain [NM-01 history](../reports/NM-01/report.md) alongside this review. The [branch workflow](../.github/workflows/ci.yml) checks lint, formatting, Python, TypeScript, Vitest and the production build. The developer-machine measurements, local data-dependent tests and interactive browser checks are separate from hosted CI.
