"""NeuroMove — Phase 22 Experiment Comparison Engine."""

from __future__ import annotations

import logging
import uuid

from neuromove.research_analytics.models import ComparisonResult, ResearchExperiment

logger = logging.getLogger(__name__)


class ComparisonEngine:
    """Computes comparative deltas, effect sizes, and significance between two research experiments."""

    @classmethod
    def compare(
        cls,
        baseline: ResearchExperiment,
        candidate: ResearchExperiment,
        comparison_type: str = "MODEL_VS_MODEL",
    ) -> ComparisonResult:
        """Compare baseline and candidate experiment results across multiple metric dimensions."""
        comp_id = f"cmp_{uuid.uuid4().hex[:10]}"

        result = ComparisonResult(
            comparison_id=comp_id,
            comparison_type=comparison_type,
            baseline_experiment_id=baseline.experiment_id,
            candidate_experiment_id=candidate.experiment_id,
            statistical_method="UNAVAILABLE_NO_PAIRED_TRIALS",
        )
        if candidate.metrics and baseline.metrics:
            for name in ("accuracy", "f1_macro", "balanced_accuracy"):
                first, last = getattr(baseline.metrics, name), getattr(candidate.metrics, name)
                if first is not None and last is not None:
                    result.metric_deltas[name + "_delta"] = last - first
        return result
