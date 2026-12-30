# Software safety case · NM-01

Scope is a local, single-operator research simulator for an unmanned miniature robot. There is no authorization to operate hardware, transport a person or make clinical decisions. A software stop is not a physical safety system.

## Authority

| Mode | Permitted behavior | Boundary |
|---|---|---|
| synthetic | Manual virtual commands, test data and fault injection | No neural authority or physical sink |
| replay | Verified public signal and participant-specific probability mapping, manual virtual controls | Server-generated neural proposals restricted to confirmed left/right turns in the virtual world |
| observe | Reserved for future live observation | Unavailable, no live-motion contract |
| physical | Reserved for a supervised prototype | Unavailable, rejected by the lab and physical adapters |

For virtual movement, safety/virtual.py is the sole arbiter. A prediction, intent, proposal, authorization and execution are distinct. A matching session, mode, strictly increasing sequence, bounded power, valid creation time and unexpired TTL are mandatory. Manual forward, reverse, left, right and stop are simulation inputs. Supplying neural or physical as the source cannot create evidence. The backend alone checks the projection, calibration, quality and temporal result. A safety interlock can still deny a confirmed proposal. The execution record is the acknowledged controller and integrated pose, never the model output alone.

Each proposal replaces or cancels any prior command. The controller checks latches, phase, connectivity, heartbeat age, collision, sensor availability and clearance while stepping. Risky transitions cancel motion and clear confirmation history. Unknown ranges, injected faults, a front reading below 0.08 m and contact fail closed. The forward ray is a simple simulated input. Geometry also checks the whole footprint during reverse movement. Commands expire in simulated time, including during delayed execution. A session with no steps cannot move. A monitor losing its connection is distinct from controller disconnect. No physical watchdog timing is inferred.

Both global emergency routes latch all loaded sessions. All virtual controllers stop before session journal writes, and a failed journal retires the affected session. A global stop, lockout or hold also blocks future execution through the action endpoint. A session latch survives reset. Release leaves zero velocity, no pending command and no automatic restart. An interrupted session must reconnect and receive fresh input. A restart loads no controller memory. Historical replay reconstructs an isolated object and never dispatches movement. A platform crash can leave a last saved phase of running, which is why history reports loaded status independently.

The historical safety, transport, HIL and live scenario screens are virtual exercises. Old client-supplied command authorization endpoints return 403. The serial and physical EEG adapters report unavailability. Synthetic measurements, illustrative ablations, virtual acknowledgments and exercise readiness cannot confer real authority. Local host/origin restrictions are not user authentication. Do not expose this service on a network or rely on the application for safety against hostile local processes.

## Evidence

[Scenario observations](../reports/NM-01/simulation/scenarios.jsonl) and [regression tests](../services/core/tests/test_nm01.py) cover S01–S33. S02–S09 and S28–S32 cover signal and model failure. S10–S15 and S23–S27 cover disconnection, watchdog, obstacles, stop/reset, interruption and concurrency. S16–S20 cover ordering, expiry and forbidden physical proposals. S21–S22 cover determinism and boundary contact. S33 covers collision. Additional tests exercise invalid fields, forged authorization, global journal failure, safe rejection replay, altered signal origin, unsupported calibration modes, serial unavailability and restart. Cache-dependent tests skip on a checkout lacking the benchmark projection. They ran with public dependencies present for this report.

## Future ESP32 contract · design only

Before any future enabling step, require an independently reviewed fail-safe controller with outputs disabled on boot. Negotiate protocol major/minor, capabilities, bounds and a new connection/session identity. Incompatible peers remain stopped. Exchange monotonic numbered heartbeats, state, controller clock, sensor validity and age, range units, fault codes, watchdog and latched emergency state. Commands require a unique sequence, session, creation time, finite TTL and bounded movement. Reject unknown, stale, duplicate and reordered commands without re-execution. Acknowledgments echo identity, sequence, command and actual acceptance or rejection reason. Receipt alone cannot confirm execution. Report effective motion separately.

Define physical heartbeat, TTL, acknowledgment deadline, communication integrity and stopping-distance limits from independent engineering validation. Missing acknowledgments, stale or invalid sensors, link loss, processor reset and software failure must independently inhibit motion. Require a hardware emergency stop and controller watchdog independent of the browser and host. A reset requires deliberate supervised action, a new handshake and fresh authorization. No firmware, electrical design, wiring, physical tests or certification are delivered here.
