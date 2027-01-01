"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, MotionConfig } from "framer-motion";
import {
  Box,
  PanelLeft,
  OctagonX,
  Menu,
  X,
  BookOpen,
  ChevronRight,
} from "lucide-react";
import { QueryProvider } from "../providers/QueryProvider";
import dynamic from "next/dynamic";

import { LabProvider, useLab } from "../studio/lab";
const ResearchProviders = dynamic(
  () => import("../providers/ResearchProviders"),
);
const areas = [
  [
    "Overview",
    "/overview",
    "M3 3h7v7H3zM14 3h7v4h-7zM3 14h7v7H3zM14 11h7v10h-7z",
  ],
  ["Live Studio", "/live", "M1 12h4l3-8 4 16 3-12 3 4h5"],
  [
    "Calibration",
    "/calibration",
    "M12 2v5m0 10v5M2 12h5m10 0h5M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M11 12h2",
  ],
  [
    "Model Lab",
    "/models",
    "m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5",
  ],
  [
    "Safety",
    "/safety",
    "M12 2 3.5 5v6q0 7 8.5 11 8.5-4 8.5-11V5zM8 12l3 3 5-6",
  ],
  [
    "Devices",
    "/devices",
    "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3",
  ],
  ["Sessions", "/sessions", "M3 4v5h5M3 9a9 9 0 1 1 0 6M12 7v5l3 2"],
  [
    "Settings",
    "/settings",
    "M3 7h4m6 0h8M3 17h9m6 0h3M7 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M12 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  ],
];
const secondary: Record<string, string>[] = [
  {
    "/overview": "Overview",
    "/demo": "Guided tour",
    "/demo/examples": "Examples",
  },
  {
    "/live": "Signal overview",
    "/eeg": "Waveform Studio",
    "/robot": "Simulation Lab",
    "/live/scenarios": "Scenario console",
    "/eeg/analysis": "EEG Lab",
    "/eeg/live": "Acquisition",
  },
  {
    "/calibration": "Readiness",
    "/calibration/practice": "Practice",
    "/adaptation": "Adaptation",
  },
  {
    "/models": "Model Arena",
    "/research/datasets": "Public datasets",
    "/eeg/preprocessing": "Preprocessing & DSP",
    "/eeg/features": "Features",
    "/models/registry": "Registry",
    "/models/classical": "Classical",
    "/models/lab": "Experiments",
    "/research": "Research",
    "/results": "Results",
  },
  {
    "/safety": "Decision path",
    "/safety/policies": "Policies",
    "/intent": "Intent",
    "/confidence": "Confidence",
    "/resilience": "Resilience",
  },
  {
    "/devices": "Readiness",
    "/hardware": "Hardware",
    "/transport": "Transport",
    "/sensors": "Sensors",
  },
  { "/sessions": "Replay Studio", "/sessions/archive": "Journal tools" },
  {
    "/settings": "Preferences",
    "/system": "System diagnostics",
    "/docs": "Field guide",
    "/docs/reference": "Reference",
  },
];
const tour = [
  ["/overview", "Read the evidence and software status before starting."],
  ["/live", "Choose a source. Synthetic diagnostics work without a recording."],
  [
    "/eeg?source=public",
    "Inspect S001 R04 if cached. Otherwise select the oscillator.",
  ],
  ["/models", "Compare the baseline and models on a single split."],
  [
    "/robot",
    "Choose authentic replay if B01 is cached, or synthetic. Create and start a session.",
  ],
  ["/robot", "Press Forward once and watch the accepted pose and expiry."],
  [
    "/robot",
    "Run trial 0. Inspect the reason for abstention. A synthetic result is diagnostic only.",
  ],
  ["/robot", "Use Emergency stop. Check the latch and end the session."],
  [
    "/sessions",
    "Open the saved run. Scrub through safety events and export the trace.",
  ],
];
function Mark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" width="36" height="36">
      <rect width="40" height="40" rx="12" fill="#18221B" />
      <path
        d="M6 22h5l4-12 6 20 4-17 3 9h6"
        stroke="#C8F55A"
        strokeWidth="3.6"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
function Shell({ children }: { children: ReactNode }) {
  const path = usePathname(),
    router = useRouter(),
    dialog = useRef<HTMLDialogElement>(null);
  const index = Math.max(
    0,
    secondary.findIndex((s) => path in s),
  );
  const legacy =
    path !== "/" &&
    !areas.some((a) => a[1] === path) &&
    !["/eeg", "/robot", "/demo", "/docs", "/results"].includes(path);
  const {
    state: s,
    connection,
    act,
    online,
    blocked,
    error,
    setError,
    prefs,
  } = useLab();
  const [collapsed, toggle] = useState(false),
    [step, go] = useState(-1);
  useEffect(() => {
    if (dialog.current?.open) dialog.current.close();
    if (path === "/demo") go(0);
  }, [path]);
  function move(n: number) {
    if (n >= tour.length || n < 0) {
      go(-1);
      return;
    }
    go(n);
    router.push(tour[n][0]);
  }
  function nav(i: number, rail = false) {
    const [name, url, d] = areas[i];
    return (
      <Link
        prefetch={false}
        key={name}
        href={url}
        aria-current={index === i ? "page" : undefined}
        aria-label={name}
        title={name}
        onClick={() => dialog.current?.close()}
      >
        {rail && index === i && (
          <motion.span className="indicator" layoutId="workspace" />
        )}
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <path d={d} />
        </svg>
        <span>{name}</span>
      </Link>
    );
  }
  return (
    <MotionConfig
      reducedMotion={prefs.reduced ? "always" : "user"}
      transition={{ type: "spring", stiffness: 380, damping: 35 }}
    >
      <div
        className={
          "nm" +
          (collapsed ? " slim" : "") +
          (prefs.contrast ? " contrast" : "") +
          (prefs.reduced ? " still" : "")
        }
      >
        <a className="skip" href="#workspace">
          Skip to workspace
        </a>
        <aside className="rail">
          <Link
            prefetch={false}
            className="brand"
            href="/"
            aria-label="NeuroMove home"
          >
            <Mark />
            <span>NeuroMove</span>
          </Link>
          <nav aria-label="Workspaces">{areas.map((_, i) => nav(i, true))}</nav>
          <div className="tail">
            <Link prefetch={false} href="/docs" aria-label="Field guide">
              <BookOpen size={19} />
              <span>Field guide</span>
            </Link>
            <Link prefetch={false} href="/demo" aria-label="Guided tour">
              <Box size={19} />
              <span>Guided tour</span>
            </Link>
          </div>
        </aside>
        <div className="surface">
          <header className="dock">
            <div className="top">
              <button
                className="collapse"
                aria-label="Toggle sidebar"
                aria-expanded={!collapsed}
                onClick={() => toggle(!collapsed)}
              >
                <PanelLeft size={19} />
              </button>
              <Link
                prefetch={false}
                className="mobilebrand"
                aria-label="NeuroMove home"
                href="/"
              >
                <Mark />
              </Link>
              <span className="crumb">
                {areas[index][0]}
                {index !== 0 && path !== areas[index][1] && (
                  <>
                    {" "}
                    <ChevronRight size={14} /> {secondary[index][path]}
                  </>
                )}
              </span>
              <span className="spacer" />
              <span className="mode">
                <i className={online ? "ok" : ""} />
                {online
                  ? s?.config.mode === "replay"
                    ? "EEG replay"
                    : "Simulation"
                  : "Core offline"}
              </span>
              <Link
                prefetch={false}
                href="/robot"
                className="btn dark"
                aria-label="Simulation Lab"
              >
                <Box size={17} />
                <span>Simulation Lab</span>
              </Link>
              {s && (
                <button
                  className="panic"
                  onClick={() => act("estop")}
                  aria-label="Emergency stop"
                  title="Emergency stop (Escape)"
                >
                  <OctagonX size={18} />
                  <span>{s.latched ? "Latched" : "Emergency stop"}</span>
                </button>
              )}
            </div>
            {s && (
              <div
                className={
                  "statusbar " +
                  (blocked || s.latched || connection !== "Streaming"
                    ? "alert"
                    : "")
                }
                role="status"
              >
                <strong>
                  {s.latched
                    ? "Emergency stop latched"
                    : blocked
                      ? "Global hold"
                      : connection !== "Streaming"
                        ? "State unconfirmed"
                        : s.decision?.reason.replaceAll("_", " ") || "Idle"}
                </strong>{" "}
                · {s.phase} · {connection} · virtual only
              </div>
            )}
          </header>
          <main id="workspace" tabIndex={-1}>
            {error && (
              <div className="notice alert" role="alert">
                {error}
                <button aria-label="Dismiss error" onClick={() => setError("")}>
                  <X size={16} />
                </button>
              </div>
            )}
            {step >= 0 && (
              <div className="notice tour">
                <div>
                  <b>Guided tour · {step + 1} / 9</b>
                  <p>{tour[step][1]}</p>
                </div>
                <div className="tools">
                  {step > 0 && (
                    <button onClick={() => move(step - 1)}>Back</button>
                  )}
                  <button className="ink" onClick={() => move(step + 1)}>
                    {step === 8 ? "Finish" : "Next"}
                  </button>
                  <button aria-label="Exit tour" onClick={() => go(-1)}>
                    <X size={16} />
                  </button>
                </div>
              </div>
            )}
            {(index !== 0 || legacy) && (
              <nav className="subnav" aria-label="Workspace tools">
                {Object.entries(secondary[index]).map(([url, name]) => (
                  <Link
                    prefetch={false}
                    key={url}
                    aria-current={path === url ? "page" : undefined}
                    href={url}
                  >
                    {name}
                  </Link>
                ))}
              </nav>
            )}
            <div key={path} className={legacy ? "legacy" : "studio"}>
              {legacy ? (
                <ResearchProviders>
                  <p className="notice">
                    Research tools · Demonstration telemetry is scripted.
                    Physical output disabled.
                  </p>
                  {children}
                  <nav className="subnav" aria-label="Related research">
                    {[
                      "/eeg/analysis",
                      "/system",
                      "/research/datasets",
                      "/eeg/preprocessing",
                    ]
                      .filter((v) => !secondary[index][v])
                      .map((v) => (
                        <Link prefetch={false} key={v} href={v}>
                          {secondary.find((s) => s[v])?.[v]}
                        </Link>
                      ))}
                  </nav>
                </ResearchProviders>
              ) : (
                children
              )}
            </div>
          </main>
        </div>
        <nav className="thumb" aria-label="Mobile workspaces">
          {[0, 1, 4, 6].map((i) => nav(i))}
          <button onClick={() => dialog.current?.showModal()}>
            <Menu size={19} />
            More
          </button>
        </nav>
        <dialog ref={dialog} aria-label="All workspaces">
          <button
            onClick={() => dialog.current?.close()}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
          <nav>
            {areas.map((_, i) => nav(i))}
            <Link prefetch={false} href="/docs">
              Field guide
            </Link>
            <Link prefetch={false} href="/demo">
              Guided tour
            </Link>
          </nav>
        </dialog>
      </div>
    </MotionConfig>
  );
}
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <LabProvider>
        <Shell>{children}</Shell>
      </LabProvider>
    </QueryProvider>
  );
}
