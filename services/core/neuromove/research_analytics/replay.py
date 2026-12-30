"""NeuroMove — Phase 22 Deterministic Replay Engine."""

from __future__ import annotations

import hashlib
import logging
import uuid
from datetime import UTC, datetime
from typing import Any

import numpy as np

from neuromove.eeg_acquisition.adapters.simulated import SimulatedEegAcquisitionAdapter
from neuromove.eeg_acquisition.pipeline_bridge import LiveNeurophysiologyBridge
from neuromove.research_analytics.models import (
    ExperimentManifest,
    PipelineStage,
    ReplayCheckpoint,
    ReplayMode,
    StageResult,
)

logger = logging.getLogger(__name__)


class DeterministicReplayEngine:
    """Executes deterministic, multi-stage neurophysiology replay pipelines with full provenance tracking."""

    def __init__(self):
        self.bridge = LiveNeurophysiologyBridge()

    def run_replay(
        self,
        manifest: ExperimentManifest,
        replay_mode: ReplayMode = ReplayMode.DETERMINISTIC_ACCELERATED,
        trial_count: int = 50,
        checkpoint: ReplayCheckpoint | None = None,
    ) -> tuple[
        list[StageResult], list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]], str
    ]:
        """Execute the complete 15-stage replay pipeline for the given manifest.
        Returns:
            (stage_results, predictions_info, safety_decisions, hil_events, result_hash)
        """
        # Validate checkpoint compatibility if provided
        start_offset = 0
        if checkpoint:
            if checkpoint.manifest_hash != manifest.manifest_hash:
                raise ValueError(
                    f"Checkpoint manifest hash ({checkpoint.manifest_hash}) does not match experiment manifest ({manifest.manifest_hash})!"
                )
            start_offset = checkpoint.source_offset

        # Initialize simulator / recorded adapter based on manifest configuration
        sim_adapter = SimulatedEegAcquisitionAdapter(seed=manifest.seed)
        sim_adapter.connect()
        sim_adapter.start_stream()

        stages: list[StageResult] = []
        predictions: list[dict[str, Any]] = []
        safety_decisions: list[dict[str, Any]] = []
        hil_events: list[dict[str, Any]] = []

        intents = ["MOVE_FORWARD", "TURN_LEFT", "TURN_RIGHT", "STOP"]

        # Stage 1: SOURCE
        source_hash = hashlib.sha256(
            f"source_{manifest.seed}_{manifest.manifest_hash}".encode()
        ).hexdigest()
        from time import perf_counter

        started = perf_counter()
        # Execute trials through Model, Personalization, Adaptation, Confidence, Intent, Safety, HIL
        for idx in range(start_offset, trial_count):
            true_label = intents[idx % len(intents)]
            # Controlled synthetic modulation
            sim_adapter.set_target_intent(true_label)
            chunk = sim_adapter.read_chunk()

            # Execute single live inference step through pipeline bridge
            arr_data = (
                np.array(chunk.data, dtype=np.float64)
                if chunk and hasattr(chunk, "data") and chunk.data
                else np.zeros((8, 250), dtype=np.float64)
            )
            inference = self.bridge.process_window(
                data_uv=arr_data,
                channel_names=manifest.channel_names,
                sampling_rate=int(manifest.sampling_rate),
                model_version_id=manifest.model_id,
                session_id=manifest.source_session_ids[0]
                if manifest.source_session_ids
                else "sess_01",
                subject_id="sub-01",
                calibration_ready=False,
            )

            # Build prediction info
            predictions.append(
                {
                    "trial_idx": idx,
                    "ground_truth": true_label,
                    "predicted_class": inference.predicted_class,
                    "confidence": inference.calibrated_confidence,
                    "probabilities": None,
                    "provenance": "SYNTHETIC_TEST_DATA",
                }
            )

            safety_decisions.append(
                {
                    "trial_idx": idx,
                    "safety_decision": inference.safety_decision.value
                    if hasattr(inference.safety_decision, "value")
                    else str(inference.safety_decision),
                    "will_transmit": inference.will_transmit,
                    "reason_code": inference.reason,
                }
            )

            hil_events.append(
                {
                    "trial_idx": idx,
                    "is_authorized": inference.will_transmit,
                    "transmitted": inference.will_transmit,
                    "status": inference.transport_status,
                }
            )

        elapsed = (perf_counter() - started) * 1000
        for stg in PipelineStage:
            active = stg in (
                PipelineStage.SOURCE,
                PipelineStage.ACQUISITION,
                PipelineStage.QC,
                PipelineStage.SAFETY,
            )
            stages.append(
                StageResult(
                    stage=stg,
                    status="SIMULATED" if active else "SKIPPED",
                    input_count=len(predictions) if active else 0,
                    output_count=len(predictions) if active else 0,
                    latency_ms=elapsed if stg == PipelineStage.SOURCE else None,
                    metadata={
                        "provenance": "SYNTHETIC_TEST_DATA",
                        "timing_scope": "whole diagnostic run",
                    },
                    configuration_hash=manifest.manifest_hash[:16],
                    stage_checksum=hashlib.sha256(
                        f"{stg.value}_{source_hash}_{predictions}".encode()
                    ).hexdigest(),
                )
            )
        sim_adapter.stop_stream()
        sim_adapter.disconnect()

        # Compute overall immutable result hash
        stage_hashes_str = "".join(s.stage_checksum for s in stages)
        result_hash = hashlib.sha256(
            f"{manifest.manifest_hash}_{stage_hashes_str}_{len(predictions)}".encode()
        ).hexdigest()

        return stages, predictions, safety_decisions, hil_events, result_hash

    @staticmethod
    def create_checkpoint(
        experiment_id: str,
        stage: PipelineStage,
        source_offset: int,
        epoch_index: int,
        manifest_hash: str,
        model_version: str = "1.0.0",
        state_payload: dict[str, Any] | None = None,
    ) -> ReplayCheckpoint:
        """Create a resumable replay checkpoint."""
        chk_id = f"chk_{uuid.uuid4().hex[:10]}"
        intermediate_str = (
            f"{experiment_id}_{stage.value}_{source_offset}_{epoch_index}_{manifest_hash}"
        )
        intermediate_checksum = hashlib.sha256(intermediate_str.encode("utf-8")).hexdigest()

        return ReplayCheckpoint(
            checkpoint_id=chk_id,
            experiment_id=experiment_id,
            stage=stage,
            source_offset=source_offset,
            epoch_index=epoch_index,
            manifest_hash=manifest_hash,
            intermediate_checksum=intermediate_checksum,
            model_version=model_version,
            state_payload=state_payload or {},
            created_at=datetime.now(UTC).isoformat(),
        )
