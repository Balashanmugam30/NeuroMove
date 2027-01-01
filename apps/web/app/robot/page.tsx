"use client";
import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  RotateCcw,
  RotateCw,
  Pause,
  Play,
} from "lucide-react";
import {
  useLab,
  useData,
  scenes,
  type Scene,
  type Config,
  type Model,
} from "@/components/studio/lab";
import {
  Head,
  Pick,
  Jump,
  Panel,
  Flag,
  Subject,
  words,
  Export,
  simulation,
} from "@/components/studio/ui";
import {
  DecisionView,
  Log,
  Telemetry,
  InferenceView,
} from "@/components/studio/Trace";
import Viewer from "@/components/studio/Viewer";
import { RangePlot } from "@/components/studio/RangePlot";
const faults = [
  "obstacle",
  "sensor_unavailable",
  "sensor_invalid",
  "collision",
  "noise",
  "flatline",
  "clipping",
  "missing_channels",
  "packet_loss",
  "delayed_samples",
  "stale",
  "low_confidence",
  "unstable",
  "model_unavailable",
  "invalid_calibration",
  "disconnect",
  "heartbeat",
  "delayed_ack",
  "duplicate",
  "out_of_order",
  "expired",
  "estop",
  "restart",
];
export default function Lab() {
  const {
    state: s,
    act,
    busy,
    history,
    events,
    online,
    blocked,
    connection,
    refresh,
  } = useLab();
  const [scene, pick] = useState<Scene>("arena"),
    [mode, choose] = useState<Config["mode"]>("synthetic");
  const [participant, who] = useState("B01"),
    [trial, set] = useState(0),
    [fault, select] = useState("obstacle"),
    [ticks, step] = useState("1"),
    [confirm, arm] = useState(false);
  const model = useData<Model>("models/" + participant);
  const active = s && s.phase !== "stopped",
    running = s?.phase === "running";
  const hold = blocked || connection !== "Streaming" || s?.latched;
  const stop = !!hold || busy || !running;
  const start =
    s?.phase === "paused"
      ? "resume"
      : s?.phase === "interrupted"
        ? "reconnect"
        : "start";
  const replay = active ? s.config.mode === "replay" : mode === "replay";
  return (
    <>
      <Head
        title="Simulation Lab"
        sub="Differential drive · 20 ms virtual steps · physical output disabled"
      >
        <Jump href="/safety">Safety trace</Jump>
        <Jump href="/sessions">Replay Studio</Jump>
      </Head>
      {s && (
        <>
          <div className="split">
            <Panel
              title={scenes[s.config.scene]}
              aside={
                <Flag>
                  {s.config.mode} · {connection}
                </Flag>
              }
            >
              <Viewer
                key={s.session}
                s={s}
                trail={history.map((f) => f.pose)}
              />
              <div className="tools">
                {active &&
                  (running ? (
                    <button onClick={() => act("pause")}>
                      <Pause size={16} />
                      Pause
                    </button>
                  ) : (
                    <button
                      className="ink"
                      disabled={busy || !!hold}
                      onClick={() => act(start)}
                    >
                      <Play size={16} />
                      {start === "start"
                        ? "Start"
                        : start === "resume"
                          ? "Resume"
                          : "Reconnect"}
                    </button>
                  ))}
                {active && (
                  <>
                    <Pick
                      label="Ticks per step"
                      value={ticks}
                      onChange={step}
                      options={["1", "5", "10", "50"]}
                    />
                    <button
                      disabled={stop}
                      onClick={() => act("step", { ticks: +ticks })}
                    >
                      Step {+ticks * 20} ms
                    </button>
                    <button disabled={busy} onClick={() => act("reset")}>
                      Reset pose
                    </button>
                    <button onClick={() => act("stop")}>End session</button>
                  </>
                )}
                <Jump href={"/sessions?id=" + s.session}>Replay session</Jump>
              </div>
              <small>
                {active
                  ? "Start or resume before stepping. Reset clears faults and returns to spawn without releasing the latch."
                  : "Session ended. Create a new run to move."}{" "}
                The clock advances only on server actions.
              </small>
            </Panel>
            <div className="stack">
              <Panel title="Safety decision">
                <DecisionView s={s} />
                {s.latched &&
                  (confirm ? (
                    <div className="tools">
                      <button
                        disabled={blocked}
                        onClick={() => {
                          arm(false);
                          act("release");
                        }}
                      >
                        Confirm release
                      </button>
                      <button onClick={() => arm(false)}>Cancel</button>
                    </div>
                  ) : (
                    <button onClick={() => arm(true)}>
                      Reset emergency latch
                    </button>
                  ))}
                {blocked && (
                  <p>
                    Global hold or core offline. Check Safety before continuing.
                  </p>
                )}
                {connection !== "Streaming" && (
                  <button onClick={refresh}>Recover snapshot</button>
                )}
              </Panel>
              {active && (
                <Panel title="Manual movement" aside={<Flag>Virtual</Flag>}>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(2,1fr)",
                      gap: 8,
                    }}
                  >
                    {[
                      ["forward", ArrowUp],
                      ["reverse", ArrowDown],
                      ["left", RotateCcw],
                      ["right", RotateCw],
                    ].map(([name, C]) => {
                      const Icon = C as typeof ArrowUp;
                      return (
                        <button
                          key={String(name)}
                          disabled={stop}
                          onClick={() => act("command", { movement: name })}
                        >
                          <Icon size={16} />
                          {String(name)[0].toUpperCase() +
                            String(name).slice(1)}
                        </button>
                      );
                    })}
                  </div>
                  <p>
                    {stop
                      ? busy
                        ? "Waiting for a confirmed state."
                        : "Requires a running, connected session with the latch released."
                      : "One press requests up to 400 ms at 80% power. The core can block or interrupt movement."}
                  </p>
                </Panel>
              )}
            </div>
          </div>
        </>
      )}
      {!active && (
        <Panel
          title="Create a virtual session"
          aside={<Flag tone="iris">Software only</Flag>}
        >
          <div className="tools">
            <Pick
              label="Environment"
              value={scene}
              options={scenes}
              onChange={(v) => pick(v as Scene)}
            />
            <Pick
              label="Mode"
              value={mode}
              options={{
                synthetic: "Synthetic diagnostics",
                replay: "Authentic EEG replay",
              }}
              onChange={(v) => choose(v as Config["mode"])}
            />
            <button
              className="ink"
              disabled={busy || !online}
              onClick={() => {
                arm(false);
                act("create", { scene, mode, seed: 42 });
              }}
            >
              Create session
            </button>
          </div>
          <p>
            {!online
              ? "Connect to the local core to create a session. "
              : replay
                ? "Requires a verified Graz evaluation file and matching CSP + LDA projection. Manual motion is separate."
                : "Synthetic signals test the interface. Manual controls move the virtual robot."}
          </p>
          <div className="grid-auto">
            {Object.entries(scenes).map(([k, v], i) => (
              <button
                key={k}
                aria-pressed={k === scene}
                className={k === scene ? "volt" : ""}
                style={{
                  display: "grid",
                  padding: "18px",
                  justifyItems: "center",
                }}
                onClick={() => pick(k as Scene)}
              >
                <svg viewBox="0 0 180 84" width="160" aria-hidden="true">
                  <g fill="#f8fbf4" stroke="#254032" strokeWidth="2">
                    <path
                      d={i === 1 ? "M6 22h168v40H6z" : "M15 6h150v72H15z"}
                    />
                    <path strokeDasharray="3 4" d="M30 42h122" />
                    <circle cx="60" cy="42" r="10" fill="#18221b" />
                    <path d="m56 38 9 4-9 4z" stroke="#c8f55a" />
                    <path
                      d={
                        [
                          "M20 24V11h14M147 73h13V59",
                          "M150 22h8v40h-8z",
                          "M96 31h7v31h-7zM30 20h40v5H30zM129 6h7v31h-7z",
                          "M106 21h10v42h-10z",
                        ][i]
                      }
                      fill={i === 3 ? "#fbb355" : "#718b77"}
                    />
                  </g>
                </svg>
                {v}
              </button>
            ))}
          </div>
        </Panel>
      )}
      {s && (
        <>
          <Panel
            title="Virtual sensor telemetry"
            aside={<Flag>{s.sensors.provenance}</Flag>}
          >
            <Telemetry s={s} />
            <RangePlot history={history} />
          </Panel>
          {active && (
            <div className="cols">
              <Panel
                title={
                  replay ? "EEG replay inference" : "Synthetic signal check"
                }
              >
                <div className="tools">
                  {replay && (
                    <>
                      <Subject value={participant} onChange={who} />
                      <label>
                        Trial (0–159)
                        <input
                          type="number"
                          min={0}
                          max={159}
                          value={trial}
                          onChange={(e) => set(+e.target.value)}
                        />
                      </label>
                    </>
                  )}
                  <button
                    className="ink"
                    disabled={
                      stop ||
                      trial < 0 ||
                      trial > 159 ||
                      !Number.isInteger(trial)
                    }
                    onClick={() => act("signal", { participant, trial })}
                  >
                    {replay ? "Run EEG trial" : "Run diagnostic"}
                  </button>
                </div>
                <p>
                  {replay
                    ? (model.data?.available
                        ? "Fitted projection present. "
                        : "Projection unavailable. ") +
                      "A verified trial is required. "
                    : "No neural authorization. "}
                  Two 2 s windows advance virtual time. Requires a running
                  session.
                </p>
                <InferenceView i={s.inference} />
              </Panel>
              <Panel title="Fault injection">
                <div className="tools">
                  <Pick
                    label="Test condition"
                    options={Object.fromEntries(
                      faults.map((f) => [f, words(f)]),
                    )}
                    value={fault}
                    onChange={select}
                  />
                  <button
                    disabled={busy}
                    onClick={() => act("inject", { fault })}
                  >
                    Inject fault
                  </button>
                </div>
                <p>
                  Tests are virtual. Disconnect and restart interrupt the
                  controller. Reconnect explicitly. Collision requires a pose
                  reset.
                </p>
                {s.faults.map((f) => (
                  <button
                    key={f}
                    disabled={busy}
                    onClick={() => act("clear", { fault: f })}
                  >
                    Clear {words(f)}
                  </button>
                ))}
              </Panel>
            </div>
          )}
          <Panel
            title="Event timeline"
            aside={
              <Export
                meta={simulation("Session snapshot", s.session, 1)}
                data={s}
              />
            }
          >
            <small>
              Last 128 non-state events · {s.session} · use Replay Studio for
              full journal and verification.
            </small>
            <Log events={events} id={s.session} />
          </Panel>
        </>
      )}
    </>
  );
}
