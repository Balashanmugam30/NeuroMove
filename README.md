# NeuroMove 2.0

A local research workstation for motor imagery EEG and virtual mobility. Inspect public recordings, compare six experimental model families, send finite requests to a simulated differential drive and verify journaled decisions. **Physical acquisition, motor output and model deployment are disabled.** This is an experimental system without clinical or closed-loop validation.

[Implementation report](report.md) · [Workspace guide](docs/NM02_UI_AUDIT.md) · [Scientific validation](docs/SCIENTIFIC_VALIDATION.md) · [Simulation](docs/SIMULATION_ARCHITECTURE.md) · [Asset credits](docs/ASSET_LICENSES.md)

## 1. Start here

Run the core and web processes below on loopback. Open the guided tour at `/demo` or the field guide at `/docs`. Leave the local service behind a trusted user boundary. It grants local journal access and has no multi-user authentication.

## 2. Inspect a signal

Live Studio reads three selected channels in microvolts. The seeded oscillator includes a deliberate quality fault. For public EEG, verify S001 R04 in Public datasets or provision the verified BNCI evaluation file. Missing data produces an unavailable state. Model Arena uses the committed NM-01 evidence and works without training artifacts.

## 3. Run a virtual experiment

Open Simulation Lab, choose a scene, create a session and press Start. A forward pulse demonstrates manual control. Use Escape outside dialogs for an emergency stop, then deliberately release the latch. End the session and open Replay Studio. Export the local journal before considering removal.

## 4. Interpret a result

Graz replay uses the verified participant projection, a compatible calibrated model, two quality-checked windows, temporal confirmation and server arbitration. A low-confidence trial can correctly remain stationary. Manual commands and synthetic diagnostics have separate origins. No personal EEG or ESP32 connection is required.

## 5. Repository Structure

```
NeuroMove/
├── apps/
│   └── web/                   # Next.js 15+ App Router Command Center
├── packages/
│   ├── contracts/             # Universal Zod schemas & TypeScript types
│   ├── config/                # Shared ESLint, Tailwind, and TSConfigs
│   └── ui/                    # Reusable design system primitives
├── services/
│   └── core/                  # FastAPI local core & state machine
│       ├── neuromove/
│       │   ├── api/           # HTTP & WebSocket endpoints
│       │   ├── domain/        # Canonical enums & domain models
│       │   ├── events/        # Universal Canonical Event Envelope
│       │   ├── safety/        # Safety State Machine & Arbitrator
│       │   ├── database/      # SQLite lifecycle & persistence
│       │   └── logging/       # Structured JSON logging
│       └── tests/             # Python unit test suite
├── neuromove/                 # Root Python research package
├── data/                      # Raw, cleaned, processed, and export data
├── models/                    # Serialized LDA, SVM, and EEGNet models
├── firmware/                  # ESP32 mobility firmware
├── scripts/                   # Acquisition, training, and export utilities
├── tests/                     # Unit, integration, and replay tests
└── docs/                      # Architecture, safety, and research docs
```

---

## 6. Quick Start & Development Setup

### Prerequisites

- **Node.js** 22.20
- **pnpm** 10.20.0
- **Python**: `3.11+`
- **uv**: `0.5+` (recommended) or `pip`

### 1. Clone & Environment Configuration

```bash
git clone --branch feat/nm02-product-transformation https://github.com/Balashanmugam30/NeuroMove.git
cd NeuroMove

# Copy environment configuration
cp .env.example .env
```

### 2. Install Dependencies

```bash
# Install Node.js monorepo workspace dependencies
pnpm install --frozen-lockfile

# Sync Python environment dependencies
uv sync --frozen --extra dev
```

### 3. Launch Local Control Station & Web Dashboard

```bash
# Terminal 1: Launch Local FastAPI Core (Port 8000)
pnpm dev:core

# Terminal 2: Launch Next.js Web Command Center (Port 3000)
pnpm dev:web
```

Open [http://localhost:3000](http://localhost:3000) to view the NeuroMove Web Command Center.

---

## 7. Verification & Testing Commands

```bash
# Run deterministic simulation CLI
pnpm simulation:run -- --scenario right-turn --seed 42

# Run all Python unit tests & determinism checks
pnpm py:test

# Run Python code quality & lint checks
pnpm py:lint
pnpm py:format

# Run TypeScript typechecks across workspace
pnpm typecheck

# Run Frontend unit tests (Vitest)
pnpm test

# Build production artifacts
pnpm build
```

---

## 8. Roadmap

See the [three-phase roadmap](docs/NEUROMOVE_2_ROADMAP.md). The current implementation ends at NM-02. Further integration requires review and explicit approval.

## 9. License

Code uses the [Apache License, Version 2.0](LICENSE). Bundled furniture has [separate licenses](docs/ASSET_LICENSES.md).
