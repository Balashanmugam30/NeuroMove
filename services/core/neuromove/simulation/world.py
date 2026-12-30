"""Fixed-step SI world. This module has no physical adapter imports."""

import math
import random
from dataclasses import dataclass
from typing import Literal

from pydantic import Field

from ..safety.virtual import Mode, Strict

SCENES = {
    "arena": ((-2.0, -2.0, 2.0, 2.0), []),
    "corridor": ((-1.0, -0.45, 4.0, 0.45), [(3.0, -0.45, 3.2, 0.45)]),
    "indoor": (
        (-2.0, -2.0, 3.0, 2.0),
        [(0.8, -1.0, 1.0, 0.2), (-1.0, 0.7, 0.7, 0.9), (1.8, 0.4, 2.0, 2.0)],
    ),
    "safety": ((-0.5, -0.5, 1.0, 0.5), [(0.45, -0.3, 0.55, 0.3)]),
}
DT_MS = 20
RADIUS = 0.10
AXLE = 0.16
WHEEL_RADIUS = 0.035


class Config(Strict):
    scene: Literal["arena", "corridor", "indoor", "safety"] = "arena"
    mode: Mode = Mode.SYNTHETIC
    seed: int = Field(default=42, ge=0, le=2**31 - 1, strict=True)
    range_m: float = Field(default=2.0, ge=0.25, le=5.0)
    noise_m: float = Field(default=0.002, ge=0, le=0.02)
    delay_ms: int = Field(default=20, ge=0, le=200, strict=True)


@dataclass
class Body:
    x: float = 0.0
    y: float = 0.0
    yaw: float = 0.0
    v: float = 0.0
    omega: float = 0.0
    left_rad: float = 0.0
    right_rad: float = 0.0

    def stop(self):
        self.v = self.omega = 0.0

    def next_pose(self):
        dt = DT_MS / 1000
        mid = self.yaw + self.omega * dt / 2
        return (
            self.x + self.v * dt * math.cos(mid),
            self.y + self.v * dt * math.sin(mid),
            self.yaw + self.omega * dt,
        )

    def integrate(self):
        self.x, self.y, self.yaw = self.next_pose()
        self.left_rad += (self.v - self.omega * AXLE / 2) * DT_MS / 1000 / WHEEL_RADIUS
        self.right_rad += (self.v + self.omega * AXLE / 2) * DT_MS / 1000 / WHEEL_RADIUS


class World:
    def __init__(self, config: Config):
        self.config = config
        self.bounds, self.boxes = SCENES[config.scene]

    def geometry(self):
        return {
            "version": 1,
            "bounds": self.bounds,
            "obstacles": self.boxes,
            "spawn": (0, 0, 0),
            "radius_m": RADIUS,
            "axle_m": AXLE,
            "wheel_radius_m": WHEEL_RADIUS,
            "ray_origin_m": (RADIUS, 0),
            "ray_direction": (1, 0),
        }

    def collision(self, x: float, y: float) -> bool:
        a, b, c, d = self.bounds
        if not a + RADIUS < x < c - RADIUS or not b + RADIUS < y < d - RADIUS:
            return True
        return any(
            math.hypot(max(a - x, 0, x - c), max(b - y, 0, y - d)) <= RADIUS
            for a, b, c, d in self.boxes
        )

    def distance(self, body: Body, tick: int) -> float:
        # Ray versus axis-aligned rectangle edges, including the outside walls.
        dx, dy = math.cos(body.yaw), math.sin(body.yaw)
        distances = [self.config.range_m + RADIUS]
        for a, b, c, d in [self.bounds, *self.boxes]:
            if abs(dx) > 1e-10:
                for edge in (a, c):
                    t = (edge - body.x) / dx
                    if t >= 0 and b <= body.y + t * dy <= d:
                        distances.append(t)
            if abs(dy) > 1e-10:
                for edge in (b, d):
                    t = (edge - body.y) / dy
                    if t >= 0 and a <= body.x + t * dx <= c:
                        distances.append(t)
        noise = self.config.noise_m * random.Random((self.config.seed << 32) + tick).uniform(-1, 1)
        return min(self.config.range_m, max(0.0, min(distances) - RADIUS + noise))
