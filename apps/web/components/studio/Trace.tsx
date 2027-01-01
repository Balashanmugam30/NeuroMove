"use client";
import { memo } from "react";
import { useLab, type Snapshot, type Sample, type Inference } from "./lab";
import {
  Stats,
  Flag,
  Panel,
  Pending,
  Table,
  Jump,
  num,
  pct,
  Export,
  simulation,
  words,
} from "./ui";
export function InferenceView({ i }: { i: Inference | null }) {
  return i ? (
    <>
      <Flag tone={i.abstain ? "warn" : "iris"}>
        {i.abstain ? "Abstained" : "Proposed " + i.proposed} · {words(i.reason)}
      </Flag>
      <Stats
        rows={{
          Origin: words(i.provenance),
          Prediction: i.predicted,
          Model: i.model,
          "Raw score": num(i.raw_score),
          Calibrated: i.calibrated ? "Yes" : "No",
          Confidence: pct(i.confidence),
          Quality: i.quality.issues.join(", ") || "Clear",
          "Window ID": i.window,
        }}
      />
      {i.provenance === "AUTHENTIC_PUBLIC_DATASET" && (
        <Jump
          href={
            "/eeg?source=graz&subject=" +
            i.window.split("/")[1] +
            "&trial=" +
            i.window.split("/")[3]
          }
        >
          Inspect original EEG trial
        </Jump>
      )}
    </>
  ) : (
    <p>No inference recorded yet.</p>
  );
}
export function Telemetry({ s }: { s: Snapshot }) {
  const { pose: p, sensors: sensor, controller: c } = s;
  return (
    <Stats
      rows={{
        "Virtual time": s.time_ms + " ms",
        "Position (m)": num(p.x) + ", " + num(p.y),
        "Heading (rad)": num(p.yaw),
        "Speed (m/s)": num(p.v),
        "Turn (rad/s)": num(p.omega),
        "Range (m)": sensor.valid ? num(sensor.distance_m) : "Invalid",
        Controller: c.connected ? "Connected" : "Offline",
        Command: c.command
          ? c.command.source + " · " + c.command.movement
          : "Idle",
        Acknowledged: c.acknowledged ? "Yes" : "No",
        "Heartbeat (ms)": c.heartbeat_ms,
        Collision: s.collision ? "Blocked" : "Clear",
        "Event cursor": s.sequence,
      }}
    />
  );
}
export function DecisionView({ s }: { s: Snapshot }) {
  const d = s.decision;
  return (
    <>
      <Flag
        tone={
          s.latched || s.collision
            ? "alert"
            : s.controller.command
              ? "good"
              : "warn"
        }
      >
        {s.latched ? "STOP LATCHED" : d?.state || "IDLE"} ·{" "}
        {words(d?.reason || "no request")}
      </Flag>
      <Stats
        rows={{
          Requested: d?.requested,
          Granted: d?.authorized,
          "Expiry (ms)": d?.expires_ms,
          Faults: s.faults.join(", ") || "None",
        }}
      />
      {d && (
        <small>
          Trace {d.trace} · {d.time_ms} ms
        </small>
      )}
    </>
  );
}
export const Log = memo(function Log({
  events,
  id,
}: {
  events: Sample[];
  id: string;
}) {
  return events.length ? (
    <>
      <Table
        label="Event history"
        headers={["Seq", "ms", "Type", "Observation", "Origin"]}
        rows={events
          .slice()
          .reverse()
          .map((e) => [
            e.sequence,
            e.time_ms,
            e.type,
            <details key={e.sequence}>
              <summary>
                {String(e.payload.reason || e.payload.fault || e.type)}
              </summary>
              <pre>{JSON.stringify(e.payload, null, 2)}</pre>
            </details>,
            e.provenance,
          ])}
      />
      <Export
        meta={simulation("Safety and inference events", id, events.length)}
        data={events}
        csv={events}
      />
    </>
  ) : (
    <p>No events in this view.</p>
  );
});
export function Trace() {
  const { state: s, events } = useLab();
  return (
    <Panel
      title="Inference trace"
      aside={<Jump href="/robot">Simulation Lab</Jump>}
    >
      {s ? (
        <>
          <p>
            Attached session · {s.session}. Independent of the waveform
            inspector.
          </p>
          <InferenceView i={s.inference} />
          <Telemetry s={s} />
          <Log
            events={events.filter((e) => e.type === "inference")}
            id={s.session}
          />
        </>
      ) : (
        <Pending>
          Open a simulation session to see inference and virtual telemetry.
        </Pending>
      )}
    </Panel>
  );
}
