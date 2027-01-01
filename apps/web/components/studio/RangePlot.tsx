"use client";
import { useRef, useEffect } from "react";
import uPlot from "uplot";
import type { Snapshot } from "./lab";
export function RangePlot({ history }: { history: Snapshot[] }) {
  const root = useRef<HTMLDivElement>(null),
    plot = useRef<uPlot | null>(null);
  useEffect(() => {
    const node = root.current!;
    const u = new uPlot(
      {
        width: node.clientWidth,
        height: 145,
        scales: { x: { time: false } },
        series: [
          { label: "Event" },
          {
            label: "Virtual distance (m)",
            stroke: "#2057ac",
            spanGaps: false,
            width: 2,
          },
        ],
        axes: [{ size: 30 }, { size: 50 }],
      },
      [[], []],
      node,
    );
    plot.current = u;
    const obs = new ResizeObserver(() =>
      u.setSize({ width: node.clientWidth, height: 145 }),
    );
    obs.observe(node);
    return () => {
      obs.disconnect();
      u.destroy();
      plot.current = null;
    };
  }, []);
  useEffect(() => {
    plot.current?.setData([
      history.map((f) => f.sequence),
      history.map((f) => f.sensors.distance_m),
    ]);
  }, [history]);
  return (
    <div
      ref={root}
      role="img"
      aria-label="Virtual distance in metres by event cursor"
      style={{ minWidth: 0, overflow: "hidden" }}
    />
  );
}
