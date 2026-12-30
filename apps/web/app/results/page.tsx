"use client";

import React, { useEffect, useState } from "react";
import { z } from "zod";
import { useMode } from "@/components/providers/ModeProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionCard } from "@/components/ui/SectionCard";

const url =
  (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000") +
  "/api/lab/evidence";
const evidence = z.object({
  smoke: z.literal(false),
  results: z
    .array(
      z.object({
        id: z.string(),
        protocol: z.string(),
        participant: z.string(),
        model: z.string(),
        n: z.number().positive(),
        balanced_accuracy: z.number(),
        macro_f1: z.number(),
        brier: z.number(),
        coverage: z.number(),
        inference_ms: z.number(),
        confusion: z.array(z.array(z.number())),
        deployment: z.literal(false),
        provenance: z.literal("AUTHENTIC_PUBLIC_DATASET"),
      }),
    )
    .nonempty(),
});
type Evidence = z.infer<typeof evidence>;
const pct = (x: number) => (100 * x).toFixed(1) + "%";

export default function ResultsPage() {
  const { operatingMode } = useMode();
  const [data, setData] = useState<Evidence | null>(null);
  const [failed, setFailed] = useState(false);
  const [protocol, setProtocol] = useState("cross_session");
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal, cache: "no-store" })
      .then((r) => r.json())
      .then((body) => setData(evidence.parse(body)))
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);
  return (
    <div className="space-y-6">
      <PageHeader
        category="Research & Evidence"
        title="Benchmark results"
        mode={operatingMode}
        description="Experimental left and right motor imagery on verified public recordings. Physical deployment is disabled."
      />
      <SectionCard
        title={
          protocol === "across_runs"
            ? "PhysioNet EEGMMIDB · 160 Hz"
            : "BCI Competition IV 2b · 250 Hz"
        }
        description="Compare models within the same evaluation protocol. Coverage is the share of trials reaching 75% confidence before temporal confirmation."
      >
        {data ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <label className="text-sm">
                Evaluation
                <select
                  aria-label="Evaluation"
                  className="ml-2 border rounded p-2"
                  value={protocol}
                  onChange={(e) => setProtocol(e.target.value)}
                >
                  <option value="cross_session">Cross-session</option>
                  <option value="within_session">Within-session</option>
                  <option value="cross_subject">Cross-subject</option>
                  <option value="across_runs">Across runs</option>
                </select>
              </label>
              <a
                className="text-blue-700 underline text-sm"
                href={url}
                target="_blank"
                rel="noreferrer"
              >
                Open benchmark JSON
              </a>
            </div>
            <div
              className="overflow-x-auto"
              tabIndex={0}
              role="region"
              aria-label="Measured results"
            >
              <table className="text-sm text-left w-full whitespace-nowrap">
                <thead>
                  <tr>
                    {[
                      "Participant",
                      "Model",
                      "Trials",
                      "Balanced accuracy",
                      "Macro F1",
                      "Brier",
                      "Coverage",
                      "Batch ms / trial",
                      "Confusion matrix",
                    ].map((h) => (
                      <th key={h} scope="col" className="p-2">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.results
                    .filter((row) => row.protocol === protocol)
                    .map((row) => (
                      <tr key={row.id} className="border-t font-mono text-xs">
                        {[
                          row.participant,
                          row.model,
                          row.n,
                          pct(row.balanced_accuracy),
                          row.macro_f1.toFixed(3),
                          row.brier.toFixed(3),
                          pct(row.coverage),
                          row.inference_ms.toFixed(3),
                          JSON.stringify(row.confusion),
                        ].map((v, i) => (
                          <td key={i} className="p-2">
                            {v}
                          </td>
                        ))}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-slate-700">
              Rows show true left and right classes. Columns show predictions in
              the same order. The dummy model predicts the training majority.
              Small samples limit generalization.
            </p>
          </>
        ) : (
          <p role="status">
            {failed
              ? "Benchmark unavailable. Check the local service and benchmark file."
              : "Loading measured results…"}
          </p>
        )}
      </SectionCard>
    </div>
  );
}
