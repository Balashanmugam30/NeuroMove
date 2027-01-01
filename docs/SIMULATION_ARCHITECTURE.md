# Simulation architecture · engine 1

The HTTP worker owns each in-memory Session. A locked action changes one session at a time. The renderer sends bounded requests. There is no wall-clock integration thread. The legacy scenario dashboard is a separate scripted educational simulator. Use the virtual lab contract for future motion.

### World definition

- Right-handed planar metres. World +X is the initial heading, +Y is left, +Z up. Positive yaw is counterclockwise in radians. Spawn is (0, 0, 0). Bounds and obstacles are [minX, minY, maxX, maxY]. Geometry version 1 defines arena, corridor, indoor and safety scenes in simulation/world.py.
- Each physics step advances 20 ms. The body uses midpoint heading for translation and integrates angular velocity directly. Power scales forward 0.4 m/s, reverse −0.25 m/s or yaw ±1.8 rad/s. Wheel angles integrate (v ± ω × axle/2) × dt / wheel radius. Axle is 0.16 m, wheel radius 0.035 m and circular footprint radius 0.10 m. These are virtual parameters.
- Before committing a pose, test bounds and distance from the candidate centre to the nearest point on every rectangular obstacle. Contact cancels movement and records collision. The front sensor casts from the leading edge along local +X. Seed and virtual time determine bounded uniform range noise. An invalid measurement is null. Range defaults to 2 m and noise amplitude to 2 mm. No mass, slip, inertia, electrical model, validated stopping distance or physical sensor error distribution is implied.

### Timing and replay

Start, resume and reconnect establish a connected, stationary virtual controller. Commands are discrete, optionally delayed until acknowledgment (default 20 ms), TTL bounded and checked at every tick. The automatic virtual heartbeat is suppressed by the heartbeat fault, which trips after more than 200 ms. Signal inspection holds the body still and advances the clock by two 2-second observations. Simulation time is monotonic within a session. Reset restores spawn and clears ordinary faults without rewinding time, reusing sequence numbers or clearing a stop latch. Stop terminates the current run. A new seed or scene requires a new session.

An input journal holds initial configuration and accepted actions, safety decisions and resulting event cursors. Re-execution uses a new isolated body. Reject divergence in cursor or serialized decision. Matching state tests check exact same-runtime outcomes, and the movement test uses numerical approximation at 0.08 m. Across runtimes compare SI fields to 1e-9 for regression triage. Host processing durations are deliberately excluded from deterministic event comparisons. The server does not promise bitwise parity across platforms, changed datasets or engine versions. Preserve version 1 code with the journal for repeatability. No pending command is restored on service restart.

### Observation and rendering

Use [API contracts](API_CONTRACTS.md) for new sessions. Read geometry and pose from the snapshot, then consume ordered event deltas. In a Y-up Three.js scene map (x,y,z) to (x,z,−y), align the asset's forward vector with +X, rotate around +Y by yaw, offset wheel centres by ±axle/2 along local left and apply signed wheel angles. Transform the local ray by the same body transform. Clip it using valid distance. Use the backend obstacle rectangles and footprint, and the collision event for attempted contact. Cameras have no effect on world coordinates.

Interpolate only between accepted poses. Stop interpolation immediately on latch, safety block, disconnect, gap or scene reset. Reload a snapshot before resuming. Never extrapolate through a stop or submit rendered transforms as authoritative commands. Use Rapier for visualization or comparison behind a separate validation gate. A future physics replacement requires versioned replay parity tests.

### Fault coverage

[Scenario traces](../reports/NM-01/simulation/scenarios.jsonl) show the expected and observed state, virtual duration, seed, decision and event tail. Tests cover S01–S33 including real scoring and abstention, bad samples, timing faults, duplicate and expired commands, concurrent faults, loss of acknowledgment, collision, emergency reset and disconnect. A delayed-ack fault conservatively interlocks. Configured delay models actual simulated acknowledgment timing. Replay of a concurrency test requires the observed serialized order.

[Accelerated test](../reports/NM-01/simulation/stability.json) uses scripts/nm01_stability.py. [Loopback test](../reports/NM-01/simulation/stream.json) uses scripts/nm01_stream.py with a dedicated API and SQLite file. The latter times an actual socket, resumes by sequence and verifies snapshot recovery. These exercises do not establish physical timing or a continuous 30-minute browser session.

## NM-02 viewer and replay

The React controller consumes only `/api/lab` session responses and the sequenced event socket. Global safety status can inhibit requests. The scenario console is separately labelled and uses its own providers. No scripted robot data enters Simulation Lab.

Server (x,y) becomes Three.js (x,0,−y). A positive yaw rotates about the visual Y axis. Wheel angle is applied around the axle with opposite sign for the visual Z axis. A 100 mm ring marks the authoritative footprint. Indoor plinths exactly fill the server rectangles. Licensed furniture fits inside them. Grid lines and perimeter trim convey scale. Orbit, follow, overhead and cinematic cameras share a demand-rendered canvas. A map and numeric telemetry are available with or without WebGL.

Only newer snapshots for the attached ID can advance the view. During a valid command, display interpolation converges toward the latest confirmed pose. A stop, lost link, latch, replay or reduced-motion preference snaps to the confirmed state. There is no client physics clock. WebSocket gaps force a reconnect at the last cursor and snapshot recovery. A lost in-flight command prompts an explicit controller disconnect on recovery. The event deque on the server holds 256 entries. The browser bounds recent non-state events at 128 and snapshots at 256.

Physics is paused. Rapier tests the accepted sphere footprint against cuboids built from server bounds and obstacles. A mismatch is displayed and has no authority. This check covers current overlap only. Backend rejection of a proposed pose before contact can leave a clear accepted footprint alongside a collision event.

Review speed advances a selectable number of journal operations per second. Re-execution checks cursor, phase, clock and serialized decision. Original sample bytes, inference timings and an independent stored physical trajectory are unavailable. See [the latest measurement report](../report.md) for real wall-clock and rendered evidence.
