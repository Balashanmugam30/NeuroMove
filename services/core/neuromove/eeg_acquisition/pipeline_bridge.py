"""Legacy acquisition has no compatible deployment. Never dispatch an override."""

import hashlib
import logging
import uuid
from datetime import UTC, datetime
from time import perf_counter_ns

import numpy as np

from neuromove.domain.enums import SafetyDecision
from neuromove.eeg_acquisition.models import (
    EegLiveInferenceSummary,
)

from ..foundation.signal import inspect

logger = logging.getLogger(__name__)


class LiveNeurophysiologyBridge:
    """Report quality for the synthetic acquisition interface."""

    def __init__(self):
        self._inference_count = 0

    def process_window(
        self,
        data_uv: np.ndarray,
        channel_names: list[str],
        sampling_rate: int = 250,
        session_id: str = "sess_live_01",
        subject_id: str = "sub-01",
        model_version_id: str | None = None,
        calibration_ready: bool = False,
        override_intent: str | None = None,
        force_low_confidence: bool = False,
    ) -> EegLiveInferenceSummary:
        started = perf_counter_ns()
        self._inference_count += 1
        quality = inspect(data_uv, sampling_rate)
        if (
            data_uv.ndim != 2
            or len(channel_names) != len(data_uv)
            or not {"C3", "Cz", "C4"}.issubset(channel_names)
        ):
            quality.issues.append("channel_mismatch")
        reason = "model_unavailable"
        if quality.issues:
            reason = "signal_quality"
        if override_intent:
            reason = "override_denied"
        if force_low_confidence:
            reason = "injected_low_confidence"
        digest = hashlib.sha256(
            data_uv.tobytes() + repr((channel_names, sampling_rate, session_id, reason)).encode()
        ).hexdigest()
        return EegLiveInferenceSummary(
            inference_id=uuid.uuid4().hex,
            timestamp=datetime.now(UTC).isoformat(),
            predicted_class="ABSTAIN",
            predicted_probability=None,
            calibrated_confidence=None,
            confidence_policy="UNAVAILABLE",
            temporal_confirmation_state="NO_EVIDENCE",
            intent_state="IDLE",
            safety_decision=SafetyDecision.HELD if force_low_confidence else SafetyDecision.DENIED,
            will_transmit=False,
            transport_status="NOT_TRANSMITTED",
            lineage_hash=digest,
            reason=reason,
            quality=quality.issues,
            provenance="SYNTHETIC_TEST_DATA",
            processing_ms=(perf_counter_ns() - started) / 1e6,
        )
