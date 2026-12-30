# NM-01 baseline · 29 December 2026

Clean main and origin/main f85c4c6104937a8286d026b889bf467225cf4bc9, 710 tracked files. git fetch origin and git ls-remote --heads origin showed main only. gh run view 37934986602 returned completed/success for this SHA. Historical docs/FINAL_RELEASE_READINESS.md reports 651 Python and 201 web tests. Existing ignored database, cached EDFs, NPY, epochs, experiments and calibration state were left in place. No nested AGENTS or contribution guide found. Read global instructions, README, architecture development principles, dataset provenance and CI workflow.

Baseline tests run in a temporary git archive of HEAD with pnpm install --frozen-lockfile --prefer-offline and uv sync --frozen --extra dev. Existing ports 3000/8000 in use. Verification ports 3101 and 8101.

Initial ledger A PASS, B PASS, C IN_PROGRESS, D–O PENDING. See report.md for closing ledger.
