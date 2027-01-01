"use client";
import { useState } from "react";
import {
  useLab,
  useData,
  type Decision,
  type Config,
} from "@/components/studio/lab";
import {
  Head,
  Panel,
  Flag,
  Stats,
  Pick,
  Pending,
  Jump,
  Export,
  simulation,
  words,
  num,
} from "@/components/studio/ui";
import { DecisionView, Log } from "@/components/studio/Trace";
type Scenario = {
  id: string;
  result: string;
  config: Config;
  decision: Decision | null;
  elapsed_ms: number;
  expected: string;
};
export default function Safety() {
  const { state: s, blocked, global, events, online } = useLab();
  const q = useData<Scenario[]>("scenarios");
  const [id, select] = useState("S01"),
    row = q.data?.find((r) => r.id === id);
  const [view, filter] = useState("all");
  return (
    <>
      <Head
        title="Safety"
        sub="The local core arbitrates every virtual command. All physical paths are disabled."
      >
        <Jump href="/robot" primary>
          Simulation Lab
        </Jump>
      </Head>
      <div className="cols">
        <Panel
          title="Global safety"
          aside={
            <Flag tone={blocked ? "alert" : "good"}>
              {blocked ? "Hold" : "Monitoring"}
            </Flag>
          }
        >
          {global && online ? (
            <Stats
              rows={{
                State: global.current_state,
                "Emergency stop": global.emergency_stop ? "Latched" : "Clear",
                Lockout: global.lockout ? "Active" : "Clear",
                "Operator hold": global.operator_hold ? "Active" : "Clear",
                Reason: global.primary_reason,
              }}
            />
          ) : (
            <p>State unconfirmed. Movement controls unavailable.</p>
          )}
          <p>
            Use Emergency stop or Escape for the attached session. Confirm a
            latch release in Simulation Lab. A release never restarts movement.
            Global holds apply separately.
          </p>
          <Jump href="/safety/policies">Global policies and reset</Jump>
        </Panel>
        <Panel title="Attached session">
          {s ? (
            <>
              <DecisionView s={s} />
              <p>
                {!s.sensors.valid
                  ? "Invalid distance. Movement blocked."
                  : s.sensors.distance_m! < 0.08
                    ? "Obstacle inside 8 cm. Movement blocked."
                    : "Virtual range " + num(s.sensors.distance_m) + " m"}
              </p>
            </>
          ) : (
            <Pending>No attached session. No motion requested.</Pending>
          )}
        </Panel>
      </div>
      <Panel title="Decision path">
        <div className="grid-auto">
          {[
            ["01 · Evidence", "Verified, compatible EEG and quality checks"],
            ["02 · Prediction", "Fitted CSP + LDA and calibrated probability"],
            [
              "03 · Confirmation",
              "At least 75% confidence in two consecutive windows",
            ],
            [
              "04 · Arbitration",
              "Mode, sequence, expiry, latch and virtual sensors",
            ],
            [
              "05 · Virtual controller",
              "Acknowledgement and a fresh safety check every tick",
            ],
          ].map(([title, desc]) => (
            <div className="stack" key={title}>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          ))}
        </div>
        <p>
          Manual requests enter at arbitration. Synthetic evidence cannot
          authorize neural movement. Stale commands, missing sensors and
          disconnected controllers stop the virtual drive.
        </p>
      </Panel>
      {s && (
        <Panel
          title="Decision trace"
          aside={
            <Pick
              label="Event type"
              options={["all", "safety", "fault", "collision", "inference"]}
              value={view}
              onChange={filter}
            />
          }
        >
          <Log
            events={events.filter((e) => view === "all" || view === e.type)}
            id={s.session}
          />
          <Jump href={"/sessions?id=" + s.session}>
            Review complete history
          </Jump>
        </Panel>
      )}
      <Panel title="Recorded safety scenarios">
        {row && q.data ? (
          <>
            <Pick
              label="NM-01 scenario"
              options={Object.fromEntries(
                q.data.map((r) => [r.id, r.id + " · " + r.expected]),
              )}
              value={id}
              onChange={select}
            />
            <Stats
              rows={{
                Result: row.result,
                Scene: row.config.scene,
                "Virtual duration": row.elapsed_ms + " ms",
                Decision: row.decision ? words(row.decision.reason) : "None",
              }}
            />
            <details>
              <summary>Recorded observations</summary>
              <pre>{JSON.stringify(row, null, 2)}</pre>
            </details>
            <Export
              meta={simulation(
                "Simulation scenarios",
                "NM-01 suite",
                q.data.length,
              )}
              data={q.data}
              csv={q.data}
            />
          </>
        ) : (
          <Pending error={q.error} />
        )}
      </Panel>
    </>
  );
}
