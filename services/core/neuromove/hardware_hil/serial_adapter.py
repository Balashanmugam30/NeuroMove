"""Physical Serial Transport Adapter for ESP32 Hardware-in-the-Loop endpoints.

Reserved protocol boundary. No ports are opened.
Strictly non-actuating; enforces HIL-only verification boundaries.
"""

from __future__ import annotations

import logging
from typing import Any

from neuromove.transport_protocol.ack import create_nack
from neuromove.transport_protocol.adapters import TransportAdapter
from neuromove.transport_protocol.models import (
    CommandNack,
    DeviceCapability,
    DeviceIdentity,
    TransportConnectionState,
)

logger = logging.getLogger(__name__)


class SerialEsp32Adapter(TransportAdapter):
    """TransportAdapter implementation over physical serial communication ports.

    Unavailable until independently verified in NM-03.
    """

    def __init__(
        self,
        port: str,
        baud_rate: int = 115200,
        read_timeout_s: float = 0.5,
        write_timeout_s: float = 0.5,
    ) -> None:
        self.port = port
        self.baud_rate = baud_rate
        self.read_timeout_s = read_timeout_s
        self.write_timeout_s = write_timeout_s
        self._serial_handle: Any = None
        self._is_connected = False
        self._boot_id: str = "boot_hw_unknown"
        self._session_id: str | None = None
        self._protocol_version = "1.0"
        self._firmware_version = "unavailable"

    def connect(self) -> bool:
        return False

    def disconnect(self) -> None:
        self._is_connected = False

    def negotiate(self, client_version: str, session_id: str) -> tuple[bool, str, str]:
        return False, "", "Physical ESP32 negotiation unavailable in NM-01"

    def send_frame(self, frame_bytes: bytes) -> CommandNack:
        return create_nack(
            message_id="physical_disabled",
            sequence_number=0,
            error_code="UNSUPPORTED",
            reason="NM-01 has no physical transport",
            retryable=False,
        )

    def ping(self) -> float:
        raise ConnectionError("Physical RTT unavailable")

    def health(self) -> TransportConnectionState:
        return TransportConnectionState.DISCONNECTED

    def capabilities(self) -> list[DeviceCapability]:
        return []

    def identity(self) -> DeviceIdentity:
        """Return physical device descriptor."""
        return DeviceIdentity(
            device_id=f"esp32_hw_{self.port.replace('/', '_').replace(':', '_')}",
            device_type="ESP32_PHYSICAL_HIL",
            firmware_version=self._firmware_version,
            protocol_version=self._protocol_version,
            capabilities=self.capabilities(),
            boot_id=self._boot_id,
            session_id=self._session_id,
        )

    def close(self) -> None:
        """Cleanly release serial resources."""
        self.disconnect()
