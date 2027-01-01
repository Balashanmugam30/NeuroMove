"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Chart } from "@/components/studio/charts";
import {
  scenes,
  useData,
  useLab,
  request,
  type Snapshot,
  type Sample,
  type Row,
} from "@/components/studio/lab";
import {
  Head,
  Pick,
  Panel,
  Jump,
  Table,
  Flag,
  Pending,
  simulation,
  Export,
  save,
  words,
} from "@/components/studio/ui";
import {
  DecisionView,
  Log,
  Telemetry,
  InferenceView,
} from "@/components/studio/Trace";
import Viewer from "@/components/studio/Viewer";
type Frame = Omit<
  Snapshot,
  "session" | "world" | "config" | "physical_enabled"
> & { events: Sample[]; op: string };
type Timeline = { final: Snapshot; verified: boolean; frames: Frame[] };
function Replay({ id }: { id: string }) {
  const q = useData<Timeline>("sessions/" + id + "/timeline");
  const [pos, seek] = useState(0),
    [playing, play] = useState(false),
    [speed, set] = useState("1");
  const data = q.data,
    n = data?.frames.length || 0;
  useEffect(() => {
    if (!playing) return;
    if (pos >= n - 1) {
      play(false);
      return;
    }
    const id = setTimeout(() => seek((p) => p + 1), 500 / Number(speed));
    return () => clearTimeout(id);
  }, [pos, playing, n, speed]);
  if (!data)
    return (
      <Panel title="Replay verification">
        <Pending error={q.error} />
        <p>
          Reconstruction needs the original engine, model and referenced
          recordings. The operation journal remains exportable from the session
          list.
        </p>
      </Panel>
    );
  const f = data.frames[Math.min(pos, n - 1)],
    s = { ...data.final, ...f };
  const meta = simulation("Verified session timeline", id, n);
  const events = data.frames.flatMap((row) => row.events);
  const faults = events.filter(
    (e) =>
      e.type === "fault" ||
      (e.type === "safety" && e.payload.state === "BLOCKED"),
  );
  const reasons = [
    ...new Set(faults.map((e) => String(e.payload.reason || e.payload.fault))),
  ];
  return (
    <>
      <Panel
        title="Replay Studio"
        aside={
          <Flag tone="good">
            {data.verified ? "Journal verified" : "Unverified"} · final cursor{" "}
            {data.final.sequence}
          </Flag>
        }
      >
        <p>
          {id} · {scenes[s.config.scene]} · {s.config.mode} · seed{" "}
          {s.config.seed} · range {s.config.range_m} m · noise ±
          {s.config.noise_m} m · delay {s.config.delay_ms} ms
        </p>
        <div className="split">
          <Viewer
            s={s}
            review
            trail={data.frames
              .slice(Math.max(0, pos - 255), pos + 1)
              .map((r) => r.pose)}
          />
          <div className="stack">
            <h3>
              {f.op} · {s.time_ms} ms
            </h3>
            <DecisionView s={s} />
            <Telemetry s={s} />
            <InferenceView i={s.inference} />
          </div>
        </div>
        <label>
          Operation {pos + 1} / {n} · {s.phase}
          <input
            type="range"
            min={0}
            max={n - 1}
            value={pos}
            onChange={(e) => {
              play(false);
              seek(+e.target.value);
            }}
          />
        </label>
        <div className="tools">
          <button
            className="ink"
            onClick={() => {
              if (pos >= n - 1) seek(0);
              play(!playing);
            }}
          >
            {playing ? "Pause replay" : "Play replay"}
          </button>
          <button
            disabled={!pos}
            onClick={() => {
              play(false);
              seek(pos - 1);
            }}
          >
            Previous
          </button>
          <button
            disabled={pos >= n - 1}
            onClick={() => {
              play(false);
              seek(pos + 1);
            }}
          >
            Next event
          </button>
          <button
            onClick={() => {
              play(false);
              seek(n - 1);
            }}
          >
            Final state
          </button>
          <Pick
            label="Review speed"
            value={speed}
            options={{
              "0.5": "1 action/s",
              "1": "2 actions/s",
              "2": "4 actions/s",
            }}
            onChange={set}
          />
          <button
            onClick={() => {
              play(false);
              seek(0);
              q.refetch();
            }}
          >
            Reverify
          </button>
        </div>
        <p>
          Review speed controls actions per second. The displayed clock is
          virtual. Verification compares the journal cursor, phase, decision and
          clock. Poses are reconstructed. Raw EEG and original runtime timings
          are absent.
        </p>
        <Export meta={meta} data={data} csv={data.frames} />
        <Log id={id} events={f.events} />
      </Panel>
      <div className="cols">
        <Panel title="Research timeline">
          <Chart
            meta={{
              ...meta,
              title: "Virtual progress",
              units: "event sequence, ms",
            }}
            kind="line"
            x="Event sequence"
            y="Virtual ms"
            points={data.frames.map((e) => [e.sequence, e.time_ms])}
          />
        </Panel>
        <Panel title="Faults and rejections">
          {reasons.length ? (
            <Chart
              x="Reason"
              y="Events"
              meta={{
                ...meta,
                n: faults.length,
                title: "Recorded reasons",
                units: "events",
              }}
              points={reasons.map((k) => [
                k,
                faults.filter(
                  (e) => (e.payload.reason || e.payload.fault) === k,
                ).length,
              ])}
            />
          ) : (
            <Pending>
              No injected fault or blocked decision in this journal.
            </Pending>
          )}
        </Panel>
      </div>
      <Panel title="Event markers">
        <Table
          label="Replay markers"
          headers={["Action", "ms", "Operation", "Decision", "Events"]}
          rows={data.frames.map((e, j) => [
            <button
              key={j}
              onClick={() => {
                play(false);
                seek(j);
                document.getElementById("review")?.scrollIntoView();
              }}
            >
              View {j + 1}
            </button>,
            e.time_ms,
            e.op,
            e.decision?.reason,
            e.events.map((v) => v.type).join(" • "),
          ])}
        />
      </Panel>
    </>
  );
}
export default function Sessions() {
  const [offset, page] = useState(0),
    [search, find] = useState(""),
    [mode, filter] = useState("all"),
    [id, select] = useState(""),
    [remove, review] = useState<Row>(),
    [typed, type] = useState("");
  const list = useData<Row[]>("sessions?limit=50&offset=" + offset),
    retention = useData<{
      rows: number;
      sessions: number;
      soft_limit: number;
      session_limit: number;
    }>("retention");
  const client = useQueryClient();
  const { state, act, setError } = useLab(),
    router = useRouter();
  useEffect(() => {
    const key = new URLSearchParams(location.search).get("id");
    if (key && /^[a-f0-9]{32}$/.test(key)) select(key);
  }, []);
  const rows = list.data?.filter(
    (r) =>
      (mode === "all" || mode === r.config.mode) &&
      (r.session + " " + scenes[r.config.scene] + " " + r.phase)
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  async function erase() {
    if (!remove) return;
    try {
      await request("sessions/" + remove.session + "/erase", {
        confirmation: typed,
        last_sequence: remove.seq,
      });
      if (id === remove.session) select("");
      client.removeQueries({
        queryKey: ["studio", "sessions/" + remove.session + "/timeline"],
      });
      review(undefined);
      type("");
      list.refetch();
      retention.refetch();
    } catch (e) {
      setError(String(e));
    }
  }
  return (
    <>
      <Head
        title="Sessions"
        sub="Search local journals and reconstruct the decisions behind movement."
      >
        <Jump href="/robot" primary>
          Simulation Lab
        </Jump>
      </Head>
      <Panel
        title="Local history"
        aside={
          <button
            onClick={() => {
              list.refetch();
              retention.refetch();
            }}
          >
            Refresh
          </button>
        }
      >
        <div className="tools">
          <label>
            Search this page
            <input
              type="search"
              placeholder="Session, scene or phase"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <Pick
            label="Source"
            value={mode}
            options={{
              all: "All sources",
              replay: "EEG replay",
              synthetic: "Synthetic",
            }}
            onChange={filter}
          />
        </div>
        {rows?.length ? (
          <Table
            label="Session journals"
            headers={[
              "Session",
              "Last change (UTC)",
              "Environment",
              "Source",
              "Phase",
              "Clock (ms)",
              "Review",
              "Export",
              "Retention",
            ]}
            rows={rows.map((r) => [
              <button
                key={r.session}
                title={r.session}
                onClick={() => select(r.session)}
              >
                Open {r.session.slice(0, 8)}
              </button>,
              r.created_at,
              scenes[r.config.scene],
              r.config.mode,
              words(r.phase),
              r.clock_ms,
              r.active &&
              r.phase !== "stopped" &&
              (!state ||
                state.phase === "stopped" ||
                state.session === r.session) ? (
                <button
                  key="attach"
                  onClick={async () => {
                    if (await act("attach", { id: r.session }))
                      router.push("/robot");
                  }}
                >
                  Continue
                </button>
              ) : (
                "Replay only"
              ),
              <button
                key="export"
                onClick={async () => {
                  try {
                    const journal = await request<{ records: unknown[] }>(
                      "sessions/" + r.session + "/journal",
                    );
                    save(
                      simulation(
                        "Operation journal",
                        r.session,
                        journal.records.length,
                      ),
                      journal,
                    );
                  } catch (e) {
                    setError(String(e));
                  }
                }}
              >
                Journal JSON
              </button>,
              (!r.active || r.phase === "stopped") &&
              state?.session !== r.session ? (
                <button
                  key="delete"
                  onClick={() => {
                    review(r);
                    type("");
                  }}
                >
                  Review removal
                </button>
              ) : (
                "Attached"
              ),
            ])}
          />
        ) : (
          <Pending error={list.error}>
            {list.data
              ? "No matching sessions. Create a run in Simulation Lab."
              : undefined}
          </Pending>
        )}
        <div className="tools">
          <button disabled={!offset} onClick={() => page(offset - 50)}>
            Previous page
          </button>
          <button
            disabled={list.data?.length !== 50}
            onClick={() => page(offset + 50)}
          >
            Next page
          </button>
        </div>
        {retention.data && (
          <p>
            {retention.data.sessions} journals · {retention.data.rows} /{" "}
            {retention.data.soft_limit} action rows. New sessions pause at the
            soft limit. Review inactive records manually. No automatic deletion.
          </p>
        )}
        {remove && (
          <div className="stack">
            <strong>
              Remove {remove.session} and its actions through event {remove.seq}
              ?
            </strong>
            <p>
              Export Journal JSON first. This permanently removes this local
              simulation only. Recordings and models remain intact.
            </p>
            <label>
              Type DELETE {remove.session}
              <input value={typed} onChange={(e) => type(e.target.value)} />
            </label>
            <div className="tools">
              <button
                className="panic"
                disabled={typed !== "DELETE " + remove.session}
                onClick={erase}
              >
                Permanently remove
              </button>
              <button onClick={() => review(undefined)}>Cancel</button>
            </div>
          </div>
        )}
      </Panel>
      <div id="review" style={{ scrollMarginTop: 122 }} />
      {id && <Replay key={id} id={id} />}
    </>
  );
}
