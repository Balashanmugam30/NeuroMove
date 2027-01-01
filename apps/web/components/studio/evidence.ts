import type { Calibration } from "./lab";
import type { Meta } from "./ui";
export const names: Record<string, string> = {
  dummy: "Dummy",
  csp_lda: "CSP + LDA",
  csp_svm: "CSP + SVM",
  fbcsp: "FBCSP",
  riemann: "Riemannian",
  eegnet: "EEGNet",
};
export type Result = {
  id: string;
  protocol: string;
  participant: string;
  rate: number;
  model: string;
  version: string;
  provenance: string;
  train_s: number;
  inference_ms: number;
  size: number;
  calibration: Calibration;
  status: string;
  n: number;
  accuracy: number;
  balanced_accuracy: number;
  macro_f1: number;
  confusion: number[][];
  brier: number;
  ece: number;
  bins: number[][];
  coverage: number;
  accepted_accuracy: number | null;
  by_group: Record<string, { n: number; balanced_accuracy: number }>;
};
export type Evidence = {
  splits: Record<string, unknown>;
  results: Result[];
  files: unknown;
  filter: string;
  channels: string[];
  seed: number;
  threshold: number;
  revision: string;
};
export const splitOf = (r: Result) => r.protocol + "-" + r.participant;
export function benchmark(r: Result, title: string): Meta {
  return {
    title,
    origin: r.provenance,
    version: r.rate === 250 ? "BNCI 004-2014" : "EEGMMIDB 1.0.0",
    method: r.protocol,
    identity: splitOf(r),
    model: "NM-01 v" + r.version,
    units: "fractions, s, ms, bytes",
    n: r.n,
    limitations:
      "Experimental held-out trials. No deployment eligibility. No ranking across splits.",
  };
}
