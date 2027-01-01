"use client";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { useLab } from "./lab";
import { Export, Table, save, type Meta } from "./ui";
import type { ECharts } from "echarts/core";
type Point = [string | number, number, number?];
type Props = {
  meta: Meta;
  x: string;
  y: string;
  points: Point[];
  kind?: "bar" | "line" | "scatter" | "heatmap";
  categories?: string[];
  labels?: string[];
  unit?: string;
};
export default function Chart({
  meta,
  x,
  y,
  points,
  kind = "bar",
  categories,
  labels,
  unit,
}: Props) {
  const ref = useRef<HTMLDivElement>(null),
    chart = useRef<ECharts | null>(null);
  const { prefs } = useLab(),
    reduce = useReducedMotion();
  const [ready, setReady] = useState(false),
    [failed, fail] = useState(false);
  const data = JSON.stringify({ points, categories, labels });
  useEffect(() => {
    let gone = false;
    const node = ref.current!;
    let observer: ResizeObserver;
    Promise.all([
      import("echarts/core"),
      import("echarts/charts"),
      import("echarts/components"),
      import("echarts/renderers"),
    ])
      .then(([ec, c, f, r]) => {
        if (gone) return;
        ec.use([
          c.BarChart,
          c.HeatmapChart,
          c.LineChart,
          c.ScatterChart,
          f.GridComponent,
          f.TooltipComponent,
          f.VisualMapComponent,
          f.DataZoomComponent,
          r.SVGRenderer,
        ]);
        const instance = ec.init(node, undefined, { renderer: "svg" });
        chart.current = instance;
        observer = new ResizeObserver(() => instance.resize());
        observer.observe(node);
        setReady(true);
      })
      .catch(() => {
        if (!gone) fail(true);
      });
    return () => {
      gone = true;
      observer?.disconnect();
      chart.current?.dispose();
      chart.current = null;
    };
  }, []);
  useEffect(() => {
    if (!ready || !chart.current) return;
    const {
      points: p,
      labels: l,
      categories: cats,
    } = JSON.parse(data) as Props;
    const heat = kind === "heatmap",
      numeric = kind === "scatter" || kind === "line",
      zoom = p.length > 60 && !heat;
    const values = p.map((row) => row[2] ?? row[1]);
    const min = Math.min(...values),
      max = Math.max(...values);
    chart.current.setOption(
      {
        animation: !(reduce || prefs.reduced || prefs.economy || heat),
        animationDuration: 240,
        animationDurationUpdate: 180,
        grid: {
          left: 55,
          right: 22,
          top: 36,
          bottom: heat ? 92 : zoom ? 82 : 64,
        },
        textStyle: {
          color: "#344238",
          fontFamily: "Inter Variable, sans-serif",
        },
        tooltip: { trigger: "item", confine: true, renderMode: "richText" },
        xAxis: {
          type: numeric ? "value" : "category",
          data: numeric ? undefined : (cats ?? p.map((row) => row[0])),
          axisLabel: { hideOverlap: true, rotate: !numeric && !heat ? 22 : 0 },
          name: x,
          nameLocation: "middle",
          nameGap: heat ? 31 : 45,
        },
        yAxis: {
          type: heat ? "category" : "value",
          data: l,
          name: y,
          nameGap: 16,
          nameLocation: "end",
          nameTextStyle: { align: "left" },
          splitLine: { lineStyle: { color: "#e7ebe5" } },
        },
        visualMap: heat
          ? {
              min,
              max: max === min ? max + 1 : max,
              orient: "horizontal",
              left: "center",
              bottom: 2,
              itemWidth: 10,
              itemHeight: 104,
              text: [unit ?? "high", "low"],
              precision: 1,
              inRange: { color: ["#eff8d8", "#b1df53", "#207e6f", "#17294e"] },
            }
          : undefined,
        dataZoom: zoom ? [{ type: "slider", height: 16, bottom: 0 }] : [],
        series: [
          {
            type: kind,
            name: unit || y,
            data: heat || numeric ? p : p.map((row) => row[1]),
            symbolSize: kind === "line" ? 3 : 11,
            barMaxWidth: 48,
            itemStyle: heat
              ? undefined
              : { color: "#3151bc", borderRadius: [5, 5, 0, 0] },
            label: {
              show: heat && p.length < 8,
              color: "#fff",
              backgroundColor: "#18221b",
              padding: 4,
            },
          },
        ],
      },
      true,
    );
  }, [ready, data, x, y, kind, unit, prefs.reduced, prefs.economy, reduce]);
  const headers = [x, y, ...(categories ? [unit || "Value"] : [])];
  const rows = points.map(([a, b, v]) =>
    categories ? [categories[Number(a)], labels?.[b], v] : [a, b],
  );
  return (
    <section className="stack">
      <h3>{meta.title}</h3>
      <div
        ref={ref}
        style={{ height: 260, minWidth: 0 }}
        role="img"
        aria-label={meta.title + " — numeric values in the table below"}
      />
      {failed && <p>Chart unavailable. Use the table.</p>}
      <small>
        {meta.origin} · {meta.identity} · n = {meta.n} · {meta.units}
      </small>
      <div className="between">
        <Export
          meta={meta}
          data={{ headers, rows }}
          csv={rows.map((r) =>
            Object.fromEntries(headers.map((k, i) => [k, r[i]])),
          )}
        />
        {ready && (
          <button
            onClick={() => {
              if (chart.current)
                save(meta, chart.current.renderToSVGString(), "svg");
            }}
          >
            Save SVG
          </button>
        )}
      </div>
      <details>
        <summary>Data table · {rows.length} rows</summary>
        <Table label={meta.title} headers={headers} rows={rows} />
      </details>
    </section>
  );
}
