"use client";
import { useState } from "react";
import { Chart } from "@/components/studio/charts";
import {
  Head,
  Panel,
  Export,
  Flag,
  Pick,
  Stats,
  Table,
  Pending,
  pct,
  num,
  words,
  Jump,
} from "@/components/studio/ui";
import { useData } from "@/components/studio/lab";
import {
  names,
  benchmark,
  splitOf,
  type Evidence,
} from "@/components/studio/evidence";
const metrics = {
  balanced_accuracy: "Balanced accuracy",
  macro_f1: "Macro F1",
  brier: "Brier score",
  ece: "Calibration error",
  coverage: "Confidence coverage",
  inference_ms: "Inference latency",
  train_s: "Training time",
  size: "Model size",
};
export default function Arena() {
  const q = useData<Evidence>("evidence");
  const [key, set] = useState("cross_session-B01"),
    [id, choose] = useState("csp_lda"),
    [metric, compare] = useState("balanced_accuracy");
  const d = q.data,
    rows = d?.results.filter((r) => splitOf(r) === key);
  const r = rows?.find((r) => r.model === id);
  if (!r || !d || !rows)
    return (
      <Pending error={q.error}>
        {d ? "Benchmark unavailable" : undefined}
      </Pending>
    );
  const meta = benchmark(r, "Model comparison");
  const m = metric as keyof typeof metrics;
  const unit =
    (
      { inference_ms: "ms / trial", train_s: "s", size: "bytes" } as Record<
        string,
        string
      >
    )[m] || "fraction";
  const focus = {
    ...meta,
    model: names[r.model] + " v" + r.version,
    identity: r.id,
  };
  const scores = rows.map((v) => [names[v.model], v[m]] as [string, number]);
  const groups = Object.entries(r.by_group);
  return (
    <>
      <Head
        title="Model Arena"
        sub="Compare experimental models within one held-out partition."
      >
        <Export
          meta={meta}
          data={{ ...d, results: rows, splits: { [key]: d.splits[key] } }}
          csv={rows}
        />
      </Head>
      <Panel
        title={meta.version}
        aside={<Flag tone="iris">Research only</Flag>}
      >
        <div className="tools">
          <Pick
            label="Protocol and participant"
            value={key}
            options={Object.fromEntries(
              Object.keys(d.splits).map((k) => [k, k.replaceAll("_", " ")]),
            )}
            onChange={set}
          />
          <Pick
            label="Measure"
            value={metric}
            options={metrics}
            onChange={compare}
          />
          <Pick
            label="Inspect model"
            value={id}
            options={names}
            onChange={choose}
          />
        </div>
        <p>
          {r.n < 100 ? "Small partition. Estimates may be unstable. " : ""}
          {r.n} test trials · {r.rate} Hz · {d.channels.join(" / ")}. Protocols
          use different participants or sessions. Compare within this split
          only.
        </p>
        <div className="split" key={key}>
          <Chart
            meta={{ ...meta, title: metrics[m], units: unit }}
            points={scores}
            x="Model"
            y={unit}
          />
          <div className="stack">
            <h3>
              {names[id]} · v{r.version}
            </h3>
            <Stats
              rows={{
                Status: r.status,
                "Test trials": r.n,
                "Balanced accuracy": pct(r.balanced_accuracy),
                "Macro F1": num(r.macro_f1),
                Brier: num(r.brier),
                ECE: num(r.ece),
                Coverage: pct(r.coverage),
                "Accepted accuracy": pct(r.accepted_accuracy),
                Calibration: words(r.calibration.state),
                "Physical use": "Disabled",
              }}
            />
            <p>
              {!r.coverage
                ? "No predictions cleared the confidence threshold. Accepted accuracy is undefined."
                : "Coverage uses the " +
                  pct(d.threshold) +
                  " confidence threshold before temporal or safety checks."}
            </p>
            <Jump href="/calibration">Review replay eligibility</Jump>
          </div>
        </div>
        <Table
          label="Held-out metrics"
          headers={[
            "Model",
            "Trials",
            "Bal. acc.",
            "Macro F1",
            "Brier",
            "ECE",
            "Coverage",
            "Accepted acc.",
            "ms / trial",
            "Train (s)",
            "Bytes",
            "Status",
          ]}
          rows={rows.map((v) => [
            <button
              key={v.id}
              aria-pressed={v === r}
              onClick={() => choose(v.model)}
            >
              {names[v.model]}
            </button>,
            v.n,
            pct(v.balanced_accuracy),
            num(v.macro_f1),
            num(v.brier),
            num(v.ece),
            pct(v.coverage),
            pct(v.accepted_accuracy),
            num(v.inference_ms, 5),
            num(v.train_s),
            v.size,
            v.status,
          ])}
        />
      </Panel>
      <div className="cols">
        <Panel title={names[id]}>
          <Chart
            meta={{ ...focus, title: "Confusion matrix", units: "trials" }}
            x="Predicted"
            y="True class"
            kind="heatmap"
            categories={["Left", "Right"]}
            labels={["Left", "Right"]}
            unit="trials"
            points={r.confusion.flatMap((row, i) =>
              row.map((count, j) => [j, i, count] as [number, number, number]),
            )}
          />
        </Panel>
        <Panel title="Confidence">
          <Chart
            meta={{
              ...focus,
              title: "Reliability by populated bin",
              units: "fraction",
            }}
            x="Mean P(right)"
            y="Right fraction"
            kind="scatter"
            points={r.bins.map((b) => [b[2], b[3]])}
          />
          <small>
            Bin sizes · {r.bins.map((b) => b[1]).join(", ")}. ROC and
            precision–recall curves require per-trial scores absent from this
            report.
          </small>
        </Panel>
      </div>
      <div className="cols">
        <Panel title="Held-out groups">
          <Chart
            meta={{
              ...focus,
              title: "Balanced accuracy by group",
              units: "fraction",
            }}
            x="Subject / recording"
            y="Fraction"
            points={groups.map(([k, v]) => [k, v.balanced_accuracy])}
          />
          <small>{groups.map(([k, v]) => k + " · n=" + v.n).join(" / ")}</small>
        </Panel>
        <Panel
          title="Provenance"
          aside={
            <Export
              meta={{ ...focus, title: "Experiment provenance" }}
              data={{
                result: r,
                files: d.files,
                split: d.splits[key],
                filter: d.filter,
                revision: d.revision,
              }}
            />
          }
        >
          <Stats
            rows={{
              Dataset: meta.version,
              Split: key,
              Version: r.version,
              Model: r.model,
              Seed: d.seed,
            }}
          />
          <p>
            See the exact split, exclusions, calibration, artifact hash and
            preprocessing configuration below. Test trials never establish
            physical control readiness.
          </p>
          <details>
            <summary>Experiment record</summary>
            <pre>
              {JSON.stringify(
                {
                  result: r,
                  split: d.splits[key],
                  files: d.files,
                  filter: d.filter,
                  revision: d.revision,
                },
                null,
                2,
              )}
            </pre>
          </details>
        </Panel>
      </div>
    </>
  );
}
