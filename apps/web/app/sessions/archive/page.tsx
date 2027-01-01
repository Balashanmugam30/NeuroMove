"use client";

import React, { useEffect, useState } from "react";
import { z } from "zod";
import { useMode } from "@/components/providers/ModeProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";
import { DataTable, Column } from "@/components/ui/DataTable";

const endpoint =
  (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000") +
  "/api/lab/sessions";
const row = z.object({
  session: z.string().regex(/^[a-f0-9]{32}$/),
  seq: z.number().int().positive(),
  phase: z.string(),
  clock_ms: z.number().nonnegative(),
  active: z.boolean(),
});
type Session = z.infer<typeof row>;

const columns: Column<Session>[] = [
  { key: "session", header: "Virtual session" },
  { key: "phase", header: "Last saved phase" },
  { key: "clock_ms", header: "Simulated time (ms)" },
  { key: "seq", header: "Last event" },
  {
    key: "active",
    header: "Memory",
    render: (s) => (s.active ? "Loaded" : "History only"),
  },
  {
    key: "replay",
    header: "Review",
    render: (s) => (
      <a
        className="text-blue-700 underline"
        href={endpoint + "/" + s.session + "/replay"}
        target="_blank"
        rel="noreferrer"
      >
        Replay JSON
      </a>
    ),
  },
];

export default function SessionsPage() {
  const { operatingMode } = useMode();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal, cache: "no-store" })
      .then((response) => response.json())
      .then((data) => setSessions(row.array().parse(data)))
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);
  return (
    <div className="space-y-6 font-sans">
      <PageHeader
        category="Research & Evidence"
        title="Experiment Sessions & Audit Protocol"
        description="Local virtual sessions. Replay reconstructs the final state without resuming commands."
        mode={operatingMode}
      />
      <h2 className="section-name">Journal records</h2>
      <SectionCard
        title="Session History Audit Log"
        description="Up to 100 recent sessions. Public EEG replay requires the original verified local recording and projection."
      >
        <DataTable
          columns={columns}
          data={sessions}
          keyExtractor={(s) => s.session}
          loading={loading}
          emptyTitle={
            failed ? "History unavailable" : "No virtual sessions yet"
          }
          emptyDescription={
            failed
              ? "Check the local service and refresh."
              : "Start a session in Virtual drive."
          }
        />
        {!loading && !failed && (
          <a
            href={endpoint}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-block text-sm text-blue-700 underline"
          >
            Open session list as JSON
          </a>
        )}
      </SectionCard>
    </div>
  );
}
