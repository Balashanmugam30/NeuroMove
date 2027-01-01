"use client";
import { useLab, scenes } from "@/components/studio/lab";
import {
  Head,
  Panel,
  Flag,
  Jump,
  Stats,
  num,
  words,
} from "@/components/studio/ui";
import { Chart } from "@/components/studio/charts";
import { simulation } from "@/components/studio/ui";
function Device({ type }: { type: number }) {
  return (
    <svg aria-hidden="true" width="100%" height="135" viewBox="0 0 240 150">
      <defs>
        <pattern
          id={"dot" + type}
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="5" cy="5" r="1" fill="#d3ddcb" />
        </pattern>
      </defs>
      <rect width="240" height="150" fill={"url(#dot" + type + ")"} />
      <g
        transform="rotate(-10 120 75)"
        stroke="#1b3023"
        strokeWidth="2.6"
        fill="#f6f8f2"
      >
        {type === 0 ? (
          <>
            <path
              d="M51 91a69 69 0 1 1 138 0h-13a56 56 0 1 0-112 0z"
              fill="#c8f55a"
            />
            {[45, 175].map((x) => (
              <rect
                key={x}
                x={x}
                y="76"
                width="21"
                height="39"
                rx="8"
                fill="#27382b"
              />
            ))}
            <path d="M69 75Q119 8 171 75M119 35v49" fill="none" />
            <circle cx="119" cy="84" r="7" fill="#c8f55a" />
          </>
        ) : (
          <>
            <rect
              x="48"
              y="31"
              width="144"
              height="88"
              rx="10"
              fill="#324b3a"
            />
            {Array.from({ length: 11 }, (_, i) => (
              <path
                d={"M" + (60 + i * 12) + " 27v12m0 72v12"}
                stroke="#92bb56"
                strokeWidth={5}
                key={i}
              />
            ))}
            {type === 1 ? (
              <>
                <rect x="64" y="47" width="66" height="56" rx="4" />
                <path
                  d="M141 93V54h9v39h9V54h9v39"
                  fill="none"
                  stroke="#c8f55a"
                />
              </>
            ) : (
              [86, 154].map((x) => (
                <g key={x}>
                  <circle cx={x} cy="75" r="29" />
                  <circle cx={x} cy="75" r="20" fill="#c8f55a" />
                </g>
              ))
            )}
          </>
        )}
      </g>
    </svg>
  );
}
export default function Devices() {
  const { state: s, history, connection } = useLab();
  const reads = history
    .filter((f) => f.sensors.valid)
    .map((f) => f.sensors.distance_m!);
  return (
    <>
      <Head
        title="Device readiness"
        sub="Virtual instruments and recording sources are listed separately from planned hardware."
      />
      <div className="thirds">
        {["NPG Lite", "ESP32", "Virtual ultrasonic"].map((title, i) => (
          <Panel
            key={title}
            title={title}
            aside={
              <Flag tone={i === 2 && s?.sensors.valid ? "good" : ""}>
                {i !== 2
                  ? "Unavailable"
                  : s
                    ? s.sensors.valid
                      ? "Simulated"
                      : "Invalid"
                    : "No session"}
              </Flag>
            }
          >
            <Device type={i} />
            <p>
              {
                [
                  "No physical acquisition. Future work needs channel mapping, timing and signal verification.",
                  "Physical control disabled. A bench protocol, disconnection tests and independent stop validation are required.",
                  s
                    ? "Simulated distance · " +
                      num(s.sensors.distance_m) +
                      " m. One front-facing ray."
                    : "Open a virtual scene for range measurements.",
                ][i]
              }
            </p>
          </Panel>
        ))}
      </div>
      <Panel
        title="Virtual instruments"
        aside={<Jump href="/robot">Simulation Lab</Jump>}
      >
        <Stats
          rows={{
            "Virtual controller": s?.controller.connected
              ? "Connected"
              : "Disconnected",
            "Event stream": connection,
            "Virtual IMU": s ? num(s.sensors.yaw_rad) + " rad" : "Unavailable",
            "Recording source": s?.inference
              ? words(s.inference.provenance)
              : "None",
            Scene: s ? scenes[s.config.scene] : "None",
          }}
        />
        <p>
          Illustrations are conceptual. Position, heading and range come from
          the virtual world. No physical battery, radio signal or live EEG
          measurements are available.
        </p>
      </Panel>
      {s && reads.length > 0 && (
        <Panel title="Sampled telemetry">
          <Chart
            x="Statistic"
            y="Distance (m)"
            points={[
              ["Min", Math.min(...reads)],
              ["Mean", reads.reduce((a, b) => a + b, 0) / reads.length],
              ["Max", Math.max(...reads)],
            ]}
            meta={simulation(
              "Valid range observations",
              s.session,
              reads.length,
            )}
          />
          <small>
            Unweighted summary of up to 256 received states. Invalid readings
            excluded.
          </small>
        </Panel>
      )}
    </>
  );
}
