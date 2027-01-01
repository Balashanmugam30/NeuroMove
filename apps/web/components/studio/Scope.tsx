"use client";
import { useEffect, useRef, useState } from "react";
import uPlot from "uplot";
import { useLab, type Quality } from "./lab";
import { Export, Pick, num, pct, Table, type Meta } from "./ui";
export type Signal = {
  id: string;
  version: string;
  origin: string;
  channels: string[];
  units: string;
  rate: number;
  total: number;
  start: number;
  samples: number;
  raw: number[][];
  filtered: number[][];
  quality: (Quality & { time: number })[];
  markers: { time: number; label: string }[];
  method: string;
  frequency: number[];
  psd: number[][];
  bands: { range: string; power: number[] }[];
  times: number[];
  spectrum: number[][][];
};
const colors = ["#146342", "#2d4dc4", "#704297"];
export function signalMeta(d: Signal): Meta {
  return {
    title: "EEG samples",
    origin: d.origin,
    version: d.version,
    method: d.method,
    identity: d.id,
    model: "No classifier",
    units: "s, µV, Hz",
    n: d.samples,
    limitations:
      "Three selected channels only. Slice-local filtering. No live acquisition.",
  };
}
export function Scope({ d }: { d: Signal }) {
  const { prefs } = useLab();
  const [windowSize, size] = useState(prefs.seconds),
    [playing, play] = useState(false),
    [position, seek] = useState(0);
  const [visible, toggle] = useState([true, true, true]),
    [view, show] = useState("raw");
  const plot = useRef<HTMLDivElement>(null),
    readout = useRef<HTMLOutputElement>(null),
    instance = useRef<uPlot | null>(null);
  const span = Math.min(windowSize, d.samples / d.rate),
    end = Math.max(0, d.samples / d.rate - span);
  const from = Math.min(position, end);
  useEffect(() => {
    const node = plot.current!;
    const max = Math.max(
      10,
      Math.ceil(
        Math.max(
          ...d.raw.flat().map(Math.abs),
          ...d.filtered.flat().map(Math.abs),
        ) / 10,
      ) * 10,
    );
    const lanes = visible.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
    const streams = lanes.flatMap((channel, lane) =>
      (view === "both" ? ["raw", "filtered"] : [view]).map((k) => ({
        lane,
        channel,
        processed: k === "filtered",
        data: (k === "filtered" ? d.filtered : d.raw)[channel],
      })),
    );
    const times = Array.from(
      { length: d.samples },
      (_, i) => d.start + i / d.rate,
    );
    const height = lanes.length * 115 + 60;
    const u = new uPlot(
      {
        width: Math.max(node.clientWidth, 200),
        height,
        legend: { show: false },
        cursor: { drag: { x: false, y: false } },
        scales: {
          x: { time: false },
          y: { range: [-lanes.length + 0.5, 0.5] },
        },
        axes: [
          {
            label: "Recording time (s)",
            stroke: "#3d4c41",
            size: 33,
            grid: { stroke: "#e8ece6" },
          },
          {
            size: 32,
            stroke: "#334139",
            splits: () => lanes.map((_, i) => -i).reverse(),
            values: (_, values) => values.map((v) => d.channels[lanes[-v]]),
            grid: { stroke: "#c6cfc7" },
          },
        ],
        series: [
          {},
          ...streams.map((s) => ({
            label: d.channels[s.channel] + (s.processed ? " filtered" : " raw"),
            stroke:
              s.processed && view === "both" ? "#18221b" : colors[s.channel],
            dash: s.processed && view === "both" ? [6, 3] : [],
            width: 1.15,
            spanGaps: false,
            points: { show: false },
          })),
        ],
        hooks: {
          setCursor: [
            (chart) => {
              const i = chart.cursor.idx;
              if (i == null || !readout.current) return;
              readout.current.textContent =
                num(times[i], 5) +
                " s · " +
                streams
                  .map(
                    (s) =>
                      d.channels[s.channel] +
                      (s.processed ? " filtered " : " raw ") +
                      num(s.data[i], 2) +
                      " µV",
                  )
                  .join(" · ");
            },
          ],
          drawAxes: [
            (chart) => {
              const { ctx, bbox } = chart;
              ctx.save();
              ctx.beginPath();
              ctx.rect(bbox.left, bbox.top, bbox.width, bbox.height);
              ctx.clip();
              for (const w of d.quality) {
                if (w.issues.length) {
                  ctx.fillStyle = "#ffbc452e";
                  ctx.fillRect(
                    chart.valToPos(w.time, "x", true),
                    bbox.top,
                    chart.valToPos(w.time + 2, "x", true) -
                      chart.valToPos(w.time, "x", true),
                    bbox.height,
                  );
                }
              }
              for (const m of d.markers) {
                ctx.fillStyle = "#913d14";
                ctx.fillRect(
                  chart.valToPos(m.time, "x", true),
                  bbox.top,
                  2,
                  bbox.height,
                );
              }
              ctx.restore();
            },
          ],
        },
      },
      [
        times,
        ...streams.map((s) =>
          s.data.map((v) =>
            Number.isFinite(v) ? v / (2.2 * max) - s.lane : null,
          ),
        ),
      ],
      node,
    );
    instance.current = u;
    const obs = new ResizeObserver(() =>
      u.setSize({ width: Math.max(node.clientWidth, 200), height }),
    );
    obs.observe(node);
    return () => {
      obs.disconnect();
      u.destroy();
      instance.current = null;
    };
  }, [d, visible, view]);
  useEffect(() => {
    instance.current?.setScale("x", {
      min: d.start + from,
      max: d.start + from + span,
    });
  }, [d, view, visible, from, span]);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      if (!document.hidden) seek((t) => Math.min(t + 0.1, end));
    }, 100);
    return () => clearInterval(id);
  }, [playing, end]);
  useEffect(() => {
    if (position >= end) play(false);
  }, [position, end]);
  const meta = signalMeta(d);
  return (
    <>
      <div className="tools">
        <Pick
          label="Signal"
          value={view}
          options={{
            raw: "Original",
            filtered: "Processed",
            both: "Overlay both",
          }}
          onChange={show}
        />
        <Pick
          label="Window (s)"
          value={String(windowSize)}
          options={["1", "2", "4", "8", "12"]}
          onChange={(v) => {
            size(+v);
            seek(0);
          }}
        />
        {d.channels.map((c, i) => (
          <label key={c} className="check" style={{ color: colors[i] }}>
            <input
              type="checkbox"
              checked={visible[i]}
              disabled={visible[i] && visible.filter(Boolean).length === 1}
              onChange={() => toggle(visible.map((v, j) => (j === i ? !v : v)))}
            />
            {c}
          </label>
        ))}
      </div>
      <div
        ref={plot}
        role="img"
        aria-label="Stacked EEG traces over seconds. Sample values follow."
        style={{ minWidth: 0, overflow: "hidden" }}
      />
      <output className="number" ref={readout}>
        Point to inspect samples in µV
      </output>
      <small>
        Lane centre = 0 µV. Half-height = ±
        {num(
          Math.ceil(
            Math.max(
              10,
              ...d.raw.flat().map(Math.abs),
              ...d.filtered.flat().map(Math.abs),
            ) / 10,
          ) * 11,
          0,
        )}{" "}
        µV. Vertical lines mark cues. Amber spans flag quality issues. Gaps
        remain open.{" "}
        {view === "both" ? "Dashed lines show processed traces." : ""}
      </small>
      <div className="tools">
        <button
          className="ink"
          disabled={!end}
          onClick={() => {
            if (from >= end) seek(0);
            play(!playing);
          }}
        >
          {playing ? "Pause replay" : "Play replay"}
        </button>
        <label style={{ flex: 1, minWidth: 130 }}>
          Pan · {num(d.start + from, 2)}–{num(d.start + from + span, 2)} s
          <input
            type="range"
            min={0}
            max={end}
            value={from}
            step={0.01}
            onChange={(e) => {
              play(false);
              seek(+e.target.value);
            }}
          />
        </label>
        {!end && <small>Choose a shorter window to play.</small>}
      </div>
      <div className="between">
        <small>
          {d.markers
            .map((m) => num(m.time, 2) + " s · " + m.label)
            .join(" / ") || "No annotations in slice"}
        </small>
        <button
          onClick={() => {
            const rows = Array.from({ length: d.samples }, (_, i) =>
              Object.fromEntries([
                ["time_s", d.start + i / d.rate],
                ...d.channels.flatMap((c, j) => [
                  [c + "_uV", d.raw[j][i]],
                  [c + "_filtered_uV", d.filtered[j][i]],
                ]),
              ]),
            );
            import("./ui").then((u) => u.save(meta, rows, "csv"));
          }}
        >
          Export samples CSV
        </button>
      </div>
      <details>
        <summary>Sample table · first 100 visible points</summary>
        <Table
          headers={[
            "Time (s)",
            ...d.channels.flatMap((c) => [c + " (µV)", c + " filtered"]),
          ]}
          label="EEG samples"
          rows={Array.from(
            { length: Math.min(100, d.samples - Math.floor(from * d.rate)) },
            (_, j) => {
              const i = Math.floor(from * d.rate) + j;
              return [
                num(d.start + i / d.rate, 5),
                ...d.channels.flatMap((_, c) => [
                  d.raw[c][i],
                  d.filtered[c][i],
                ]),
              ];
            },
          )}
        />
      </details>
    </>
  );
}
export function QualityView({ d }: { d: Signal }) {
  const meta = {
    ...signalMeta(d),
    title: "Quality windows",
    method: "NM-01 raw 2 s diagnostics",
    n: d.quality.length,
  };
  return (
    <>
      <Table
        label="Signal quality"
        headers={["Start (s)", "Peak (µV)", "Line power", "Quality flags"]}
        rows={d.quality.map((q) => [
          q.time,
          num(q.peak_uv, 1),
          pct(q.line_fraction),
          q.issues.join(", ") || "Clear",
        ])}
      />
      <Export meta={meta} data={d.quality} csv={d.quality} />
    </>
  );
}
