"use client";
import dynamic from "next/dynamic";
import { Component, useState, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { useLab, type Snapshot, type Pose } from "./lab";
import { Flag, Pending } from "./ui";
const Space = dynamic(() => import("./Space"), {
  ssr: false,
  loading: () => <Pending>Loading the 3D renderer…</Pending>,
});
export type View = {
  s: Snapshot;
  trail: Pose[];
  camera: string;
  reset: number;
  reduced: boolean;
  economy: boolean;
  disabled: boolean;
  review: boolean;
};
function Plan({ s, trail }: Pick<View, "s" | "trail">) {
  const [a, b, c, d] = s.world.bounds,
    p = s.pose;
  return (
    <svg
      role="img"
      aria-label="Overhead virtual map with heading, trajectory and range"
      width="100%"
      height="100%"
      viewBox={[a - 0.1, -d - 0.1, c - a + 0.2, d - b + 0.2].join(" ")}
    >
      <rect
        x={a}
        y={-d}
        width={c - a}
        height={d - b}
        fill="#f8faf6"
        stroke="#324832"
        strokeWidth=".018"
      />
      {s.world.obstacles.map(([l, t, r, u], i) => (
        <rect
          key={i}
          x={l}
          y={-u}
          width={r - l}
          height={u - t}
          fill="#677964"
        />
      ))}
      <polyline
        points={trail.map((p) => p.x + "," + -p.y).join(" ")}
        stroke="#3155de"
        strokeWidth=".016"
        fill="none"
      />
      <g
        transform={
          "translate(" +
          p.x +
          " " +
          -p.y +
          ") rotate(" +
          (-p.yaw * 180) / Math.PI +
          ")"
        }
      >
        <circle r={s.world.radius_m} fill={s.latched ? "#ad1522" : "#18221b"} />
        <path d="M-.04 -.05L.07 0 -.04 .05Z" fill="#c8f55a" />
        <path
          d={"M.1 0h" + (s.sensors.distance_m ?? 0)}
          stroke="#d94814"
          strokeWidth=".012"
        />
      </g>
    </svg>
  );
}
class Guard extends Component<
  { children: ReactNode; backup: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <>
        <span role="status">3D unavailable · overhead map</span>
        {this.props.backup}
      </>
    ) : (
      this.props.children
    );
  }
}
export default function Viewer({
  s,
  trail,
  review = false,
}: {
  s: Snapshot;
  trail: Pose[];
  review?: boolean;
}) {
  const { prefs, connection } = useLab(),
    reduce = useReducedMotion();
  const [camera, select] = useState("Orbit"),
    [reset, home] = useState(0),
    [map, flat] = useState(prefs.map);
  const plan = <Plan s={s} trail={trail} />;
  return (
    <div className="stack">
      <div className="segment" aria-label="Camera controls">
        {["Orbit", "Follow", "Top", "Cinematic"].map((k) => (
          <button
            key={k}
            aria-pressed={!map && camera === k}
            onClick={() => {
              flat(false);
              select(k);
            }}
          >
            {k}
          </button>
        ))}
        <button aria-pressed={map} onClick={() => flat(true)}>
          2D map
        </button>
        <button
          onClick={() => {
            flat(false);
            home((n) => n + 1);
          }}
        >
          Reset camera
        </button>
      </div>
      <div
        className="viewport"
        style={{
          position: "relative",
          overflow: "hidden",
          background: "#e5ebdf",
          borderRadius: 16,
          height: "clamp(320px,45vh,650px)",
        }}
      >
        {map ? (
          plan
        ) : (
          <Guard key={reset} backup={plan}>
            <Space
              s={s}
              camera={camera}
              trail={trail}
              review={review}
              disabled={!review && connection !== "Streaming"}
              economy={prefs.economy}
              reset={reset}
              reduced={prefs.reduced || !!reduce}
            />
          </Guard>
        )}
        <div
          style={{
            position: "absolute",
            left: 12,
            top: 12,
            pointerEvents: "none",
          }}
        >
          <Flag tone={s.latched || s.collision ? "alert" : "good"}>
            {review ? "Replay" : "Virtual"} ·{" "}
            {s.latched ? "Stop latched" : s.collision ? "Collision" : s.phase}
          </Flag>
        </div>
      </div>
      <small>
        Drag to orbit and scroll to zoom, or use the camera buttons. Blue marks
        the path. Orange shows simulated range from the front sensor.
        {s.config.scene === "indoor" && (
          <>
            {" "}
            Furniture adapted from{" "}
            <a href="/docs#credits">Wayfair / Eric Chadwick</a>.
          </>
        )}
      </small>
    </div>
  );
}
