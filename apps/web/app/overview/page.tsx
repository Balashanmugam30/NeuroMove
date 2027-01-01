"use client";
import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  Box,
  AudioLines,
  Cpu,
  ShieldCheck,
  Layers,
  History,
} from "lucide-react";
import {
  scenes,
  useLab,
  useData,
  type Model,
  type Row,
} from "@/components/studio/lab";
import { Flag, Jump, Pending, pct } from "@/components/studio/ui";
import { type Evidence, names, splitOf } from "@/components/studio/evidence";
import "./overview.css";
function Ribbon() {
  return (
    <svg
      className="ribbon"
      viewBox="0 0 1200 380"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <pattern id="mesh" patternUnits="userSpaceOnUse" width="25" height="25">
          <circle cx="1" cy="1" r="1" fill="#254709" opacity=".22" />
        </pattern>
        <linearGradient id="wash">
          <stop stopColor="#fff" stopOpacity="0" />
          <stop offset=".55" stopColor="#fff" />
        </linearGradient>
        <mask id="mask">
          <rect width="1200" height="380" fill="url(#wash)" />
        </mask>
      </defs>
      <g mask="url(#mask)">
        <rect width="1200" height="380" fill="url(#mesh)" />
        {Array.from({ length: 57 }, (_, i) => {
          const t = i / 56;
          return (
            <path
              key={i}
              d={`M-30 ${260 + 130 * t} C290 ${510 - 60 * t} 470 ${60 + 400 * t} 634 ${236 + 77 * t} S827 ${-118 + 588 * t} 925 ${102 + 96 * t} S1110 ${392 + 40 * t} 1250 ${35 + 90 * t}`}
              fill="none"
              stroke={i % 8 === 0 ? "#183417" : "#28490e"}
              opacity={0.25 + t * 0.51}
              strokeWidth={i % 8 === 0 ? 1.4 : 0.92}
            />
          );
        })}
        <path
          stroke="#294312"
          opacity=".5"
          strokeDasharray="3 5"
          d="M925 0v380M634 0v380"
        />
        {[
          [925, 102],
          [634, 313],
          [925, 198],
        ].map(([x, y]) => (
          <g key={y}>
            <circle cx={x} cy={y} r="10" fill="#ffffff66" />
            <circle cx={x} cy={y} r="5" fill="#18221b" />
          </g>
        ))}
      </g>
    </svg>
  );
}
export default function Overview() {
  const { state: s, online, blocked, global, connection } = useLab();
  const model = useData<Model>("models/B01"),
    results = useData<Evidence>("evidence"),
    recent = useData<Row[]>("sessions?limit=3", 15000);
  const rows = results.data?.results.filter(
    (r) => splitOf(r) === "cross_session-B01",
  );
  const active = s && s.phase !== "stopped";
  return (
    <>
      <section className="hero">
        <Ribbon />
        <div className="heroBody">
          <div className="eyeline">
            <i /> EEG mobility research
          </div>
          <h1>NeuroMove</h1>
          <p>
            Explore brain signals, compare models and test movement in a virtual
            robot.
          </p>
          <div className="tools">
            <Link prefetch={false} className="btn ink" href="/robot">
              <Box size={18} />
              {active ? "Continue session" : "Start simulation"}
              <ArrowRight size={16} />
            </Link>
            <Link
              prefetch={false}
              href="/eeg?source=public"
              className="btn glass"
            >
              <AudioLines size={18} />
              Open EEG replay
            </Link>
          </div>
        </div>
      </section>
      <div className="readiness">
        {[
          [
            AudioLines,
            "Public evidence",
            rows?.length
              ? results.data!.results.length + " results"
              : results.isError
                ? "Unavailable"
                : "Checking",
            "/models",
          ],
          [
            Layers,
            "Replay model",
            model.data?.available
              ? model.data.calibration.state === "READY_FOR_REPLAY"
                ? "B01 · calibrated"
                : "B01 · fitted"
              : model.isLoading
                ? "Checking"
                : "Unavailable",
            "/calibration",
          ],
          [
            Box,
            "Virtual session",
            active ? s.phase : "No active run",
            "/sessions",
          ],
          [
            ShieldCheck,
            "Safety",
            blocked || s?.latched
              ? "Blocked"
              : s?.controller.command && connection === "Streaming"
                ? "Command active"
                : "No motion request",
            "/safety",
          ],
          [Cpu, "Hardware", "Unavailable", "/devices"],
        ].map(([Icon, k, v, href]) => {
          const I = Icon as typeof Cpu;
          return (
            <Link prefetch={false} key={String(k)} href={String(href)}>
              <I size={18} />
              <span>{String(k)}</span>
              <b>{String(v)}</b>
            </Link>
          );
        })}
      </div>
      <div className="split">
        <section className="panel">
          <header>
            <h2>Model comparison</h2>
            <Jump href="/models">Explore models</Jump>
          </header>
          <p>
            Balanced accuracy · B01 cross-session · {rows?.[0]?.n ?? "—"} test
            trials
          </p>
          {rows?.length ? (
            <div className="bars">
              {rows.map((row) => (
                <div key={row.id}>
                  <span>{names[row.model]}</span>
                  <div>
                    <i style={{ width: pct(row.balanced_accuracy) }} />
                  </div>
                  <span className="number">{pct(row.balanced_accuracy)}</span>
                </div>
              ))}
            </div>
          ) : (
            <Pending error={results.error} />
          )}
          <small>
            BNCI 004-2014 · Held-out sessions 4 and 5 · Experimental
          </small>
        </section>
        <div className="stack">
          <section className="panel">
            <header>
              <h2>System health</h2>
              <Flag tone={online ? "good" : "warn"}>
                {online ? "Core online" : "Offline"}
              </Flag>
            </header>
            <div className="between">
              <span>Safety service</span>
              <span className="number">
                {global?.current_state || "Unknown"}
              </span>
            </div>
            <div className="between">
              <Jump href="/safety">Review safety</Jump>
              <Jump href="/devices">Device readiness</Jump>
            </div>
          </section>
          <section className="panel">
            <header>
              <h2>Recent research</h2>
              <Link prefetch={false} href="/sessions" aria-label="All sessions">
                <History size={20} />
              </Link>
            </header>
            {recent.data?.length ? (
              recent.data.map((r) => (
                <Link
                  prefetch={false}
                  key={r.session}
                  className="between"
                  href={"/sessions?id=" + r.session}
                >
                  <span>
                    {scenes[r.config.scene]} · {r.phase}
                  </span>
                  <small className="number">{r.session.slice(0, 6)}</small>
                </Link>
              ))
            ) : (
              <p>
                {recent.isError
                  ? "Local history unavailable."
                  : "Saved simulations will appear here."}
              </p>
            )}
            <Link prefetch={false} href="/demo" className="jump">
              Take the guided tour <ArrowUpRight size={16} />
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}
