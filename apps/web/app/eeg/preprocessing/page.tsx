"use client";

import React, { useState, useEffect } from "react";
import {
  PreprocessingConfig,
  PreprocessingPreview,
  PreprocessingRequest,
  PreprocessingResult,
  PreprocessingSignalResponse,
  PreprocessingManifest,
  EEGSourceKind,
} from "@neuromove/contracts";
import {
  previewPreprocessingPipeline,
  runPreprocessingPipeline,
  fetchPreprocessingSignal,
  fetchPreprocessingManifest,
} from "@/lib/api-client";
import { PipelineConfigurator } from "@/components/preprocessing/PipelineConfigurator";
import { SignalComparisonPanel } from "@/components/preprocessing/SignalComparisonPanel";
import { StageAuditCard } from "@/components/preprocessing/StageAuditCard";
import {
  Cpu,
  Play,
  RotateCw,
} from "lucide-react";


const FALLBACK_DEFAULT_CONFIG: PreprocessingConfig = {
  pipeline_version: "EEG_PREPROCESSING_V1",
  reference_type: "average",
  reference_channels: [],
  highpass_hz: 0.5,
  lowpass_hz: 40.0,
  notch: { enabled: false, frequencies_hz: [50.0], notch_width_hz: 2.0 },
  resample: { enabled: false, target_hz: null, anti_aliasing: true },
  bad_channels: [],
  artifact_method: "NONE",
  ica_config: {
    enabled: false,
    n_components: 15,
    method: "fastica",
    random_state: 42,
    fit_channels: [],
    excluded_components: [],
  },
};

export default function PreprocessingWorkspacePage() {
  const [sourceKind, setSourceKind] = useState<EEGSourceKind>("SYNTHETIC");
  const selectedRecordingId = "rec_eegbci_S001_R04";
  const [config, setConfig] = useState<PreprocessingConfig>(FALLBACK_DEFAULT_CONFIG);
  const [preview, setPreview] = useState<PreprocessingPreview | null>(null);
  const [result, setResult] = useState<PreprocessingResult | null>(null);
  const [rawSignal,setRawSignal] = useState<PreprocessingSignalResponse | null>(null);
  const [procSignal, setProcSignal] = useState<PreprocessingSignalResponse | null>(null);
  const [manifest, setManifest] = useState<PreprocessingManifest | null>(null);
  const [selectedChannel, setSelectedChannel] = useState<string>("C3");

  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [activeStep, setActiveStep] = useState<string | null>(null);

  const [error,setError]=useState("");
  // Load initial preview when config or source changes
  useEffect(() => {
    setResult(null);setProcSignal(null);setRawSignal(null);setManifest(null);setError("");
    const updatePreview = async () => {
      try {
        const req: PreprocessingRequest = {
          source_kind: sourceKind,
          recording_id: sourceKind === "RECORDED" ? selectedRecordingId : undefined,
          config,
        };
        const prev = await previewPreprocessingPipeline(req);
        setPreview(prev);
      } catch {
        setPreview(null);setError("Source unavailable or configuration invalid.");
      }
    };
    updatePreview();
  }, [sourceKind, selectedRecordingId, config]);

  const handleRunPipeline = async () => {
    setIsRunning(true);
    setActiveStep("VALIDATING");

    try {
      const req: PreprocessingRequest = {
        source_kind: sourceKind,
        recording_id: sourceKind === "RECORDED" ? selectedRecordingId : undefined,
        config,
      };

      const res = await runPreprocessingPipeline(req);
      setResult(res);

      const [procSig, man,raw] = await Promise.all([
        fetchPreprocessingSignal(res.result_id, ["C3", "Cz", "C4"], 0.0, 2.0),
        fetchPreprocessingManifest(res.result_id),
        fetchPreprocessingSignal(res.result_id,["C3","Cz","C4"],0,2,true),
      ]);
      setProcSignal(procSig);setRawSignal(raw);setError("");
      setManifest(man);
    } catch {
      setResult(null);setError("Processing failed. Verify the source and settings.");
    } finally {
      setIsRunning(false);
      setActiveStep(null);
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-300">
      {/* 1. Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
              BCI PREPROCESSING
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
              EEG_PREPROCESSING_V1
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            EEG Preprocessing & DSP Pipeline
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-3xl">
            Configurable, zero-phase filtering, spatial re-referencing, line-noise notch, and
            reproducible artifact conditioning workspace.
          </p>
        </div>

        {/* Source Selection Toggle */}
        <div className="flex items-center gap-3 bg-white p-2 rounded-xl border border-slate-200 shadow-sm shrink-0">
          <button
            type="button"
            onClick={() => setSourceKind("SYNTHETIC")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              sourceKind === "SYNTHETIC"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            Synthetic Sim (250 Hz)
          </button>
          <button
            type="button"
            onClick={() => setSourceKind("RECORDED")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              sourceKind === "RECORDED"
                ? "bg-blue-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            PhysioNet EEGBCI (160 Hz)
          </button>
        </div>
      </div>
      <h2 className="section-name">Filter configuration and processing stages</h2>

      {/* 2. Pipeline Execution Banner */}
      <div className="flex flex-col sm:flex-row items-center justify-between p-5 bg-white rounded-2xl border border-slate-200 shadow-sm gap-4">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900 tracking-wide">
              {sourceKind === "SYNTHETIC" ? "SYNTHETIC SIMULATION SOURCE" : "RECORDED PUBLIC DATASET SOURCE"}
            </div>
            <div className="text-xs text-slate-500 font-mono mt-0.5">
              Input: {sourceKind === "SYNTHETIC" ? "250 Hz · 4 ch" : "160 Hz · 64 ch"} → Target:{" "}
              {config.highpass_hz}–{config.lowpass_hz} Hz · Ref: {config.reference_type}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={isRunning}
          onClick={handleRunPipeline}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
        >
          {isRunning ? (
            <>
              <RotateCw className="w-4 h-4 animate-spin" />
              <span>Running {activeStep}...</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-white" />
              <span>Run Preprocessing Pipeline</span>
            </>
          )}
        </button>
      </div>

      {/* 3. Pipeline Configurator */}
      <PipelineConfigurator
        config={config}
        preview={preview}
        onChange={setConfig}
        disabled={isRunning}
      />

      {/* 4. RAW vs PROCESSED Dual Comparison View */}
      {result && (
        <SignalComparisonPanel
          result={result}
          rawSignal={rawSignal}
          procSignal={procSignal}
          selectedChannel={selectedChannel}
          onSelectChannel={setSelectedChannel}
        />
      )}

      {!result && <p role="status">Pipeline Execution Stage Audit · {error || "Run the pipeline to view measured stages."}</p>}
      {/* 5. Stage Audit Trail & Export Manifest */}
      {result && (
        <StageAuditCard
          audits={result.stage_audit}
          manifest={manifest}
          pipelineVersion={result.pipeline_version}
        />
      )}
    </div>
  );
}
