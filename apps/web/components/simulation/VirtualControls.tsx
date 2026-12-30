"use client";

import React, { useState } from "react";
import { z } from "zod";
import { SectionCard } from "@/components/ui/SectionCard";

const base =
  (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000") +
  "/api/lab/sessions";
const stateSchema = z.object({
  session: z.string(),
  time_ms: z.number(),
  phase: z.string(),
  latched: z.boolean(),
  physical_enabled: z.literal(false),
  pose: z.object({ x: z.number(), y: z.number(), yaw: z.number() }),
  config: z.object({ mode: z.string() }),
  controller: z.object({ last_sequence: z.number() }),
  decision: z.object({ reason: z.string() }).nullable(),
  inference: z
    .object({
      predicted: z.string().nullable(),
      reason: z.string(),
      confidence: z.number().nullable(),
    })
    .nullable(),
});
type State = z.infer<typeof stateSchema>;
const style =
  "text-xs font-semibold px-3 py-2 border rounded-lg disabled:opacity-50 hover:bg-slate-100 focus-visible:outline-blue-700";

export function VirtualControls() {
  const [s, set] = useState<State | null>(null);
  const [scene, setScene] = useState("arena");
  const [mode, setMode] = useState("synthetic");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [replayed, setReplayed] = useState(false);
  async function act(op: string, movement?: string) {
    setBusy(true);
    setError("");
    setReplayed(false);
    async function send(path: string, body?: unknown) {
      const r = await fetch(
        base + path,
        body
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : { cache: "no-store" },
      );
      if (!r.ok)
        throw new Error(
          r.status === 409
            ? "Check the session state and verified local replay files."
            : "Virtual session unavailable. Check the local service.",
        );
      return stateSchema.parse(await r.json());
    }
    try {
      if (op === "new") {
        const created = await send("", { scene, mode, seed: 42 });
        set(await send("/" + created.session, { op: "start" }));
      } else if (s) {
        const path = "/" + s.session;
        if (op === "replay") {
          const past = await send(path + "/replay");
          const matches =
            JSON.stringify(past.pose) === JSON.stringify(s.pose) &&
            past.time_ms === s.time_ms;
          setReplayed(matches);
          if (!matches)
            setError("Replay differs from the current pose or clock.");
          return;
        }
        const command = movement
          ? {
              session: s.session,
              mode: s.config.mode,
              source: "manual",
              sequence: s.controller.last_sequence + 1,
              created_ms: s.time_ms,
              ttl_ms: 400,
              movement,
              power: 0.75,
            }
          : undefined;
        const next = await send(path, { op, command, ticks: 20 });
        set(next);
        if (command) set(await send(path, { op: "step", ticks: 20 }));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }
  const active = s?.phase === "running";
  return (
    <SectionCard
      title="Virtual drive"
      description="Commands run on a fixed simulation clock. Manual controls are independent of EEG classification."
    >
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Environment"
          className={style}
          disabled={active}
          value={scene}
          onChange={(e) => setScene(e.target.value)}
        >
          {["arena", "corridor", "indoor", "safety"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label="Signal source"
          className={style}
          disabled={active}
          value={mode}
          onChange={(e) => setMode(e.target.value)}
        >
          <option value="synthetic">Synthetic test</option>
          <option value="replay">Public replay · B01</option>
        </select>
        <button
          className={style}
          disabled={busy || active}
          onClick={() => act("new")}
        >
          Start simulation
        </button>
        {["forward", "reverse", "left", "right"].map((m) => (
          <button
            key={m}
            className={style}
            disabled={!active || s?.latched || busy}
            onClick={() => act("command", m)}
          >
            {m}
          </button>
        ))}
        <button
          className={style}
          disabled={!active || busy || s?.latched}
          onClick={() => act("signal")}
        >
          Inspect EEG
        </button>
        <button
          className={style}
          disabled={!active || busy}
          onClick={() => act("step")}
        >
          Step 400 ms
        </button>
        <button
          className={style + " text-red-800 border-red-600"}
          disabled={!active || busy}
          onClick={() => act(s?.latched ? "release" : "estop")}
        >
          {s?.latched ? "Reset emergency stop" : "Emergency stop"}
        </button>
        <button
          className={style}
          disabled={!active || busy}
          onClick={() => act("stop")}
        >
          End simulation
        </button>
        <button
          className={style}
          disabled={!s || busy}
          onClick={() => act("replay")}
        >
          Verify replay
        </button>
      </div>
      <div role="status" className="mt-3 text-sm font-mono">
        {s ? (
          <>
            {s.phase} · {s.time_ms} ms · x {s.pose.x.toFixed(3)} m · y{" "}
            {s.pose.y.toFixed(3)} m · yaw {s.pose.yaw.toFixed(2)} rad ·{" "}
            {s.decision?.reason}
            {s.inference && (
              <p>
                {s.inference.predicted ?? "Abstain"} · {s.inference.reason}{" "}
                {s.inference.confidence !== null &&
                  Math.round(100 * s.inference.confidence) + "%"}
              </p>
            )}
            {replayed && <p>Replay pose and clock match.</p>}
          </>
        ) : (
          "No virtual session"
        )}
        {error && (
          <p role="alert" className="text-red-800">
            {error}
          </p>
        )}
      </div>
    </SectionCard>
  );
}
