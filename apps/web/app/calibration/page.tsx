"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { useData, type Model } from "@/components/studio/lab";
import {
  Panel,
  Flag,
  Head,
  Subject,
  Jump,
  Pending,
  Stats,
  num,
  pct,
  Export,
  words,
  Pick,
} from "@/components/studio/ui";
import type { Signal } from "@/components/studio/Scope";
export default function Calibration() {
  const [id, who] = useState("B01"),
    [raw, score] = useState(0),
    [mode, choose] = useState("auth");
  const q = useData<Model>("models/" + id);
  const model = q.data,
    c = model?.calibration;
  const signal = useData<Signal>(
    mode === "auth"
      ? "signals/graz?subject=" + id
      : mode === "demo"
        ? "signals/synthetic"
        : "",
  );
  const p =
    c?.slope == null
      ? null
      : 1 / (1 + Math.exp(-(raw * c.slope + c.intercept!)));
  const issues = signal.data?.quality.flatMap((q) => q.issues);
  return (
    <>
      <Head
        title="Calibration"
        sub="Inspect participant-specific fits. This workstation cannot train on live personal EEG."
      />
      <Panel
        title="Replay readiness"
        aside={<Flag tone="iris">Experimental · deployment disabled</Flag>}
      >
        <div className="tools">
          <Pick
            label="Mode"
            value={mode}
            options={{
              auth: "Authentic replay calibration",
              demo: "Synthetic interface demonstration",
              live: "Live acquisition · unavailable",
            }}
            onChange={choose}
          />
          {mode === "auth" && (
            <>
              <Subject value={id} onChange={who} />
              <label>
                Compatible model
                <select value="csp" onChange={() => {}}>
                  <option value="csp">CSP + LDA · v1</option>
                  <option disabled>Others · evidence only</option>
                </select>
              </label>
            </>
          )}
        </div>
        {mode === "live" ? (
          <p>No physical stream. Live calibration is unavailable.</p>
        ) : (
          <>
            <div className="grid-auto">
              <div className="stack">
                <h3>01 · Source check</h3>
                <p>
                  {signal.data
                    ? signal.data.id
                    : signal.error?.message || "Checking trial 0…"}
                </p>
              </div>
              <div className="stack">
                <h3>02 · Window quality</h3>
                <p>
                  {issues
                    ? issues.join(", ") || "All complete windows passed checks"
                    : "No verified samples"}
                </p>
              </div>
              <div className="stack">
                <h3>03 · Compatibility</h3>
                <p>
                  {mode === "demo"
                    ? "Synthetic data cannot qualify"
                    : c
                      ? words(c.state)
                      : "Unknown"}
                </p>
              </div>
            </div>
            <p>
              Graz session 4 uses two adjacent 2 s windows per trial, sampled at
              250 Hz on C3, Cz and C4. Both windows must pass quality,
              probability and temporal gates. Only replay-compatible artifacts
              are considered.
            </p>
            <Jump
              href={mode === "auth" ? "/eeg?source=graz&subject=" + id : "/eeg"}
            >
              Inspect samples
            </Jump>
          </>
        )}
      </Panel>
      {mode === "auth" &&
        (c && model ? (
          <motion.div
            key={id}
            initial={{ y: 5 }}
            animate={{ y: 0 }}
            className="cols"
          >
            <Panel
              title="Recorded lifecycle"
              aside={
                <Flag tone={c.state === "READY_FOR_REPLAY" ? "good" : "warn"}>
                  {words(c.state)}
                </Flag>
              }
            >
              <p>
                Collection → validation → fitting → held-out calibration →
                replay eligibility
              </p>
              <Stats
                rows={{
                  Projection: model.model || "Unavailable",
                  "Left trials": c.counts?.[0],
                  "Right trials": c.counts?.[1],
                  Rejected: c.rejected,
                  "Calibration Brier": num(c.brier),
                  Deployment: "Disabled",
                }}
              />
              <p>
                Eligibility requires at least five usable trials per class, the
                correct device profile and a verified model hash. An eligible
                fit alone cannot authorize a command.
              </p>
              <Export
                meta={{
                  title: "Calibration metrics",
                  origin: "Public EEG",
                  version: "BNCI 004-2014",
                  method: "Cross-session calibration",
                  identity: id,
                  model: model.model || "Unavailable",
                  units: "counts, probability, Brier",
                  n: c.counts?.reduce((a, b) => a + b, 0) || 0,
                  limitations: "Replay only. Trial quality checked separately.",
                }}
                data={model}
              />
              <Jump href="/robot">Open Simulation Lab</Jump>
            </Panel>
            <Panel title="Probability calibration">
              <p>
                Explore how a hypothetical raw score maps through this fitted
                sigmoid. This is an illustration, independent of live inference.
              </p>
              {p == null ? (
                <p>Fitted slope and intercept unavailable.</p>
              ) : (
                <>
                  <label>
                    Raw score · {num(raw, 2)}
                    <input
                      type="range"
                      min={-5}
                      max={5}
                      step={0.01}
                      value={raw}
                      onChange={(e) => score(+e.target.value)}
                    />
                  </label>
                  <Stats
                    rows={{
                      Slope: num(c.slope),
                      Intercept: num(c.intercept),
                      "P(right)": pct(p),
                      Confidence: pct(Math.max(p, 1 - p)),
                    }}
                  />
                  <meter
                    min="0"
                    max="1"
                    low={0.75}
                    optimum={1}
                    value={Math.max(p, 1 - p)}
                    aria-label="Confidence"
                    style={{ width: "100%" }}
                  />
                  <p>
                    {Math.max(p, 1 - p) < 0.75
                      ? "Below 75% · abstain."
                      : "75% gate reached. Temporal confirmation and safety still required."}
                  </p>
                </>
              )}
            </Panel>
          </motion.div>
        ) : (
          <Pending error={q.error} />
        ))}
    </>
  );
}
