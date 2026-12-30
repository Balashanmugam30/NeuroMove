"use client";

import React from "react";
import { EegLiveInferenceSummary } from "@neuromove/contracts";
import {
  Workflow,
  ShieldCheck,
  Cpu,
  BrainCircuit,
  Sliders,
  Gauge,
  Play,
  Layers,
} from "lucide-react";

interface LivePipelineInspectorProps {
  inferenceSummary: EegLiveInferenceSummary | null;
  onRunInference: (intent?: string) => void;
  isLoading?: boolean;
}

export const LivePipelineInspector: React.FC<LivePipelineInspectorProps> = ({
  inferenceSummary,
  onRunInference,
  isLoading = false,
}) => {
  const predictedClass = inferenceSummary?.predicted_class ?? "IDLE";
  const confidence = inferenceSummary?.calibrated_confidence;
  const safetyDecision = inferenceSummary?.safety_decision ?? "UNSPECIFIED";
  const transportStatus = inferenceSummary?.transport_status ?? "IDLE";
  const willTransmit = inferenceSummary?.will_transmit ?? false;
  const lineageHash = inferenceSummary?.lineage_hash ?? "N/A";


  const stages = [
    { name: "1. EEG Acq", icon: Layers, status: "Synthetic", sub: "8-Ch @ 250Hz" },
    { name: "2. DSP Filter", icon: Sliders, status: "Not run", sub: "8-30Hz Bandpass" },
    { name: "3. Epoching", icon: Layers, status: "Not run", sub: "1000ms Window" },
    { name: "4. CSP / Features", icon: BrainCircuit, status: "Not run", sub: "Mu/Beta ERD" },
    { name: "5. Model Lab", icon: BrainCircuit, status: predictedClass, sub: confidence == null ? "No model" : Math.round(confidence*100)+"%" },
    { name: "6. Confidence", icon: Gauge, status: confidence == null ? "Unavailable" : confidence >= 0.7 ? "Passed" : "Low", sub: "Temporal Gated" },
    {
      name: "7. Safety Auth",
      icon: ShieldCheck,
      status: safetyDecision,
      sub: willTransmit ? "Transmitted" : "Blocked",
    },
    {
      name: "8. ESP32 HIL",
      icon: Cpu,
      status: transportStatus,
      sub: willTransmit ? "Virtual Endpoint" : "0 Frames",
    },
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Workflow className="w-5 h-5 text-blue-600" />
            End-to-End Live Neurophysiology Pipeline Lineage
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Signal quality inspection only. No movement is transmitted.
          </p>
        </div>

        <button type="button" disabled={isLoading} className="text-sm font-semibold text-blue-800 border rounded-lg p-2" onClick={()=>onRunInference()}>
          <Play className="inline w-4 h-4" /> Check window
        </button>
      </div>
      {/* Pipeline Stage Cards Flow */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 relative">
        {stages.map((stg) => {
          const Icon = stg.icon;
          const isSafetyAuthorized = stg.status === "AUTHORIZED" || stg.status === "COMMAND_ACCEPTED";
          return (
            <div
              key={stg.name}
              className={`p-3 rounded-lg border text-center space-y-1.5 transition-all ${
                isSafetyAuthorized
                  ? "bg-emerald-50/40 border-emerald-200"
                  : "bg-slate-50 border-slate-200"
              }`}
            >
              <div className="mx-auto w-7 h-7 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-700 shadow-xs">
                <Icon className="w-3.5 h-3.5" />
              </div>
              <p className="text-[11px] font-bold text-slate-900 truncate">{stg.name}</p>
              <p
                className={`text-[10px] font-semibold truncate ${
                  stg.status === "AUTHORIZED" || stg.status === "COMMAND_ACCEPTED"
                    ? "text-emerald-700"
                    : stg.status === "DENIED" || stg.status === "HELD"
                    ? "text-amber-700"
                    : "text-blue-700"
                }`}
              >
                {stg.status}
              </p>
              <p className="text-[9px] text-slate-400 truncate">{stg.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Latency & Lineage Summary Box */}
      {inferenceSummary && (
        <div className="bg-slate-900 text-slate-200 rounded-lg p-4 font-mono text-xs space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <span className="text-slate-400">Lineage Proof Hash:</span>
            <span className="text-teal-400 truncate">{lineageHash}</span>
          </div>

          <p>{inferenceSummary.reason} · {inferenceSummary.processing_ms == null ? "Timing unavailable" : inferenceSummary.processing_ms.toFixed(2)+" ms software processing"}</p>
        </div>
      )}
    </div>
  );
};
