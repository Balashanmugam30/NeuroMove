"use client";

import React, { useState, useEffect } from "react";
import { useMode } from "@/components/providers/ModeProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import { Notice } from "@/components/ui/Notice";
import {
  AblationRun,
  ResearchExperiment,
  RobustnessRun,
} from "@neuromove/contracts";
import {
  fetchResearchExperiments,
  createResearchExperiment,
  sealResearchExperiment,
  runResearchExperiment,
  runResearchAblation,
  runResearchRobustness,
  checkResearchReproducibility,
  exportResearchArtifact,
  runResearchScenario,
} from "@/lib/api-client";
import {
  ManifestInspector,
  ReplayStageTimeline,
  ScientificMetricsPanel,
  LatencyPercentileChart,
  AblationSweepWorkspace,
  RobustnessStressTest,
  ReproducibilityAuditPanel,
  GoldenScenariosRunner,
  ArtifactExportHub,
} from "@/components/research";
import {
  Play,
  Shield,
  Plus,
  Layers,
  Sparkles,
  RefreshCw,
  GitFork,
  Activity,
  CheckCircle2,
} from "lucide-react";

export default function ResearchLabPage() {
  const { operatingMode } = useMode();

  const [experiments, setExperiments] = useState<ResearchExperiment[]>([]);
  const [selectedExperiment, setSelectedExperiment] = useState<ResearchExperiment | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRunningReplay, setIsRunningReplay] = useState(false);
  const [isSealing, setIsSealing] = useState(false);
  const [isAblating, setIsAblating] = useState(false);
  const [isSweeping, setIsSweeping] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [trialCount, setTrialCount] = useState<number>(30);
  const [activeTab, setActiveTab] = useState<"REPLAY" | "ABLATION" | "ROBUSTNESS" | "AUDIT" | "SCENARIOS" | "EXPORTS">("REPLAY");

  const [ablationHistory, setAblationHistory] = useState<AblationRun[]>([]);
  const [sweepResults, setSweepResults] = useState<RobustnessRun[]>([]);

  // Load experiments on mount
  useEffect(() => {
    loadExperiments();
  }, []);

  const loadExperiments = async () => {
    setIsLoading(true);
    try {
      const data = await fetchResearchExperiments();
      setExperiments(data);
      if (data.length > 0) {
        setSelectedExperiment(data[0]);
      }
    } catch {
      setExperiments([]);setSelectedExperiment(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateExperiment = async () => {
    try {
      const exp = await createResearchExperiment({
        title: `Research Study ${experiments.length + 1}`,
        description: "Synthetic diagnostic replay",
        analysis_type: "BENCHMARK",
        seed: 42,
      });
      setExperiments((prev) => [exp, ...prev]);
      setSelectedExperiment(exp);
    } catch {
      // Offline fallback
    }
  };

  const handleSeal = async () => {
    if (!selectedExperiment) return;
    setIsSealing(true);
    try {
      const sealed = await sealResearchExperiment(selectedExperiment.experiment_id);
      setSelectedExperiment(sealed);
      setExperiments((prev) => prev.map((e) => (e.experiment_id === sealed.experiment_id ? sealed : e)));
    } catch {
      // Handle error
    } finally {
      setIsSealing(false);
    }
  };

  const handleRunReplay = async () => {
    if (!selectedExperiment) return;
    setIsRunningReplay(true);
    try {
      const updated = await runResearchExperiment(selectedExperiment.experiment_id, trialCount);
      setSelectedExperiment(updated);
      setExperiments((prev) => prev.map((e) => (e.experiment_id === updated.experiment_id ? updated : e)));
    } catch {
      // Fallback
    } finally {
      setIsRunningReplay(false);
    }
  };

  const handleRunAblation = async (ablationType: string, delta: Record<string, any>) => {
    if (!selectedExperiment) return;
    setIsAblating(true);
    try {
      const { child_experiment, ablation_record } = await runResearchAblation(
        selectedExperiment.experiment_id,
        ablationType,
        delta
      );
      setAblationHistory((prev) => [ablation_record, ...prev]);
      setExperiments((prev) => [child_experiment, ...prev]);
      setSelectedExperiment(child_experiment);
    } catch {
      // Fallback
    } finally {
      setIsAblating(false);
    }
  };

  const handleRunRobustness = async (pType: string, levels: number[]) => {
    if (!selectedExperiment) return;
    setIsSweeping(true);
    try {
      const results = await runResearchRobustness(selectedExperiment.experiment_id, pType, levels);
      setSweepResults(results);
    } catch {
      // Fallback
    } finally {
      setIsSweeping(false);
    }
  };

  const handleRunAudit = async () => {
    if (!selectedExperiment) return;
    setIsAuditing(true);
    try {
      const audit = await checkResearchReproducibility(selectedExperiment.experiment_id);
      setSelectedExperiment((prev) => (prev ? { ...prev, reproducibility: audit } : prev));
    } catch {
      // Fallback
    } finally {
      setIsAuditing(false);
    }
  };

  const handleExport = async (artType: string) => {
    if (!selectedExperiment) throw new Error("No experiment selected");
    return await exportResearchArtifact(selectedExperiment.experiment_id, artType);
  };

  const handleScenario = async (scId: string) => {
    return await runResearchScenario(scId);
  };

  return (
    <div className="space-y-6 font-sans">
      <PageHeader
        category="Research & Evidence"
        title="Synthetic research lab"
        description="Ablation and robustness values are illustrative simulations. See Benchmark results for measured public EEG evaluations."
        mode={operatingMode}
      />
      <h2 className="section-name">Experiment controls and provenance</h2>

      {/* Strict Non-Actuation Notice */}
      <Notice variant="success">
        <div className="flex items-center gap-2 font-semibold">
          <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Strict Non-Actuation Guarantee Enforced:</span>
        </div>
        <div className="text-xs text-slate-300 mt-1">
          Research replay and analytics operates strictly in an observational evaluation boundary. Downstream HIL dispatches exclusively to the Phase 20 ESP32 virtual emulator. Zero physical motors, relays, or PWM lines are energized.
        </div>
      </Notice>

      {/* Experiment Control Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs uppercase font-bold text-slate-500 font-mono">Select Experiment:</label>
          {isLoading ? (
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" /> Loading...
            </div>
          ) : (
            <select aria-label="Select experiment"
              value={selectedExperiment?.experiment_id || ""}
              onChange={(e) => {
                const exp = experiments.find((x) => x.experiment_id === e.target.value);
                if (exp) setSelectedExperiment(exp);
              }}
              className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:ring-1 focus:ring-blue-500 font-sans"
            >
              {experiments.map((e) => (
                <option key={e.experiment_id} value={e.experiment_id}>
                  {e.title} ({e.experiment_id.slice(0, 12)}...)
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleCreateExperiment}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-300 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            New Experiment
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-3xs uppercase font-bold text-slate-500 font-mono">Trials:</span>
            <input aria-label="Trials"
              type="number"
              min={10}
              max={100}
              value={trialCount}
              onChange={(e) => setTrialCount(Number(e.target.value))}
              className="w-16 bg-slate-50 border border-slate-300 rounded px-2 py-1 text-xs text-slate-900 font-mono text-center"
            />
          </div>

          <button
            type="button"
            onClick={handleRunReplay}
            disabled={isRunningReplay || !selectedExperiment}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-2xs disabled:opacity-50"
          >
            <Play className={`w-3.5 h-3.5 ${isRunningReplay ? "animate-spin" : ""}`} />
            {isRunningReplay ? "Replaying Stages..." : "Run Replay Benchmark"}
          </button>
        </div>
      </div>

      {/* Manifest & Provenance Header */}
      {selectedExperiment && (
        <ManifestInspector
          experiment={selectedExperiment}
          onSeal={handleSeal}
          isSealing={isSealing}
        />
      )}

      {/* Tab Navigation */}
      <div className="border-b border-slate-200 flex space-x-2 overflow-x-auto pb-1">
        {[
          { id: "REPLAY", label: "Replay & Metrics", icon: Layers },
          { id: "ABLATION", label: "Ablation Studies", icon: GitFork },
          { id: "ROBUSTNESS", label: "Robustness Sweeps", icon: Activity },
          { id: "AUDIT", label: "Reproducibility Audit", icon: CheckCircle2 },
          { id: "SCENARIOS", label: "12 Golden Scenarios", icon: Sparkles },
          { id: "EXPORTS", label: "Artifacts & Exports", icon: RefreshCw },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              type="button"
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap ${
                isActive
                  ? "border-blue-600 text-blue-600 bg-blue-50/50"
                  : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Contents */}
      {activeTab === "REPLAY" && selectedExperiment && (
        <div className="space-y-6">
          <ReplayStageTimeline stages={selectedExperiment.stages} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ScientificMetricsPanel metrics={selectedExperiment.metrics} />
            <LatencyPercentileChart latency={selectedExperiment.latency_analytics} />
          </div>
        </div>
      )}

      {activeTab === "ABLATION" && selectedExperiment && (
        <AblationSweepWorkspace
          experiment={selectedExperiment}
          onRunAblation={handleRunAblation}
          isAblating={isAblating}
          ablationHistory={ablationHistory}
        />
      )}

      {activeTab === "ROBUSTNESS" && (
        <RobustnessStressTest
          onRunSweep={handleRunRobustness}
          isSweeping={isSweeping}
          sweepResults={sweepResults}
        />
      )}

      {activeTab === "AUDIT" && selectedExperiment && (
        <ReproducibilityAuditPanel
          audit={selectedExperiment.reproducibility}
          onRunAudit={handleRunAudit}
          isAuditing={isAuditing}
        />
      )}

      {activeTab === "SCENARIOS" && (
        <GoldenScenariosRunner onRunScenario={handleScenario} />
      )}

      {activeTab === "EXPORTS" && selectedExperiment && (
        <ArtifactExportHub
          experimentId={selectedExperiment.experiment_id}
          onExport={handleExport}
        />
      )}
    </div>
  );
}
