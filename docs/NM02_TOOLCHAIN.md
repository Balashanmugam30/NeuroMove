# NM-02 tools and verification

## Application

The repository has one Next.js App Router application. The verified base is `1f039fc5a7505b74c063aef7a940a82eb8dd2e3a` on `feat/nm01-scientific-foundation`. Changes stay on `feat/nm02-product-transformation`. The existing FastAPI service remains the only simulator. No database migration or new infrastructure is needed.

Local work used Windows, PowerShell, Node 22, pnpm 10.20.0, uv and a disposable Python 3.13.6 environment. CI uses Python 3.11 and Node 22 with the frozen locks. See `apps/web/package.json`, `pnpm-lock.yaml` and `uv.lock` for the exact graph.

| Purpose | Selection and reason |
| --- | --- |
| UI | Next 15.5.29, React 19, existing Framer Motion, TanStack Query and Lucide. Local Fontsource packages supply Manrope, Inter and IBM Plex Mono. |
| Charting | uPlot 1.6.32 for bounded traces. ECharts 6.1.0 with SVG rendering for discrete scientific views. |
| Rendering | Three 0.188.0, Fiber 9.8.2, Drei 10.7.9, React Three Rapier 2.2.0 and rapier3d-compat 0.19.2. Dynamic loading keeps the 3D renderer off the overview. |
| Validation | Zod 4 for the existing shared contracts. Explicit key schemas and partial enum records preserve sparse maps. New simulation actions pass through the strict FastAPI models. |
| Tests | Vitest 4.1.12, jsdom 29.1.1, Playwright 1.62.1, axe-core 4.14.1, Lighthouse 13.9.1, Chrome DevTools Protocol, pytest, Ruff, pnpm audit and pip-audit. |

## Discovery

Inspected the installed Impeccable, anti-slop-ui, unslop, both frontend-design variants, ui-ux-pro-max, Vercel React best practices, accessibility-engineering, performance-engineering, Playwright, balaxxh-security-review and evidence-reporting instructions. Ponytail was available via MCP. The implementation used the locked brief, repository conventions, keyboard and contrast guidance and actual evidence. Impeccable found the app without an independent design context. No second design system or GSAP dependency was necessary.

GitHub, Playwright, Chrome DevTools, Context7, Motion, Figma, shadcn and 21st.dev were inventoried. No Figma file was specified. No externally generated interface or registry component was imported. Local Git and authenticated GitHub CLI handle the authorized branch and CI. The isolated Playwright browser uses a dedicated CDP connection to avoid a shared DevTools profile. The test scripts use local diagnostic packages outside the application dependency graph.

Context7 and primary references informed the integrations. See [Fiber and Rapier compatibility](https://github.com/pmndrs/react-three-rapier), [uPlot types](https://github.com/leeoniya/uPlot/blob/master/dist/uPlot.d.ts), [ECharts modules](https://echarts.apache.org/handbook/en/basics/import/) and [asset provenance](ASSET_LICENSES.md).

## Reproduction

Use a disposable worktree and database. Never direct the integration suite at a personal journal. Provision the matching evaluation recording, verified PhysioNet file and portable experimental projection using the NM-01 instructions for the cache-dependent paths. A clean CI checkout intentionally lacks recordings. The local check reads model hashes without executing joblib files.

```powershell
pnpm install --frozen-lockfile
uv sync --frozen --extra dev
uv run ruff check .
uv run ruff format --check .
uv run pytest services/core/tests tests/unit
pnpm typecheck
pnpm lint
pnpm test
pnpm audit
pnpm audit --prod
```

Set `DATABASE_URL=sqlite:///./data/nm02-qa.db` and `API_PORT=8102` only for the disposable API. Start it from the repository root with `uv run uvicorn neuromove.api.app:app --app-dir services/core --host 127.0.0.1 --port 8102 --ws-max-size 65536`. For browser tests build with `NEXT_PUBLIC_API_URL=http://127.0.0.1:8102` using `pnpm --filter @neuromove/web build` and start `pnpm --filter @neuromove/web start -p 3102`. Use a separate diagnostics directory with the versions in the table. Set NM_DIAGNOSTICS to that directory and NM_AXE to the absolute local axe.min.js file. Set PLAYWRIGHT_TEST_BASE_URL to http://127.0.0.1:3102. The following commands generate local evidence.

```powershell
$env:NM_DISPOSABLE="yes"
pnpm --filter @neuromove/web exec playwright test --workers=1 --reporter=list
node scripts/nm02_ui.cjs matrix
node scripts/nm02_ui.cjs legacy
node scripts/nm02_ui.cjs cross
node scripts/nm02_cdp.cjs
node scripts/nm02_lighthouse.mjs 3 overview
node scripts/nm02_lighthouse.mjs 1 models
node scripts/nm02_soak.cjs 1800
```

Run the backend-only test with `scripts/nm01_stream.py --seconds 1800` on its dedicated port 8101. The two endurance runs are independent. Do not combine their sample counts or treat virtual ticks as wall time. The browser harness counts actual draw calls per animation frame, the outbound WebSocket byte buffer, and the difference between the core cursor and observed messages. Internal OS queue depth is unavailable.


The scripts write evidence under reports/NM-02. Use a disposable checkout to preserve the archived measurements. For the final paired route measurements and the short stop regression, use the same production services and these commands.

```powershell
$env:NM_PROBE="final"
node scripts/nm02_lighthouse.mjs 2 overview models
$env:NM_PROBE="stop"
node scripts/nm02_soak.cjs 24
Remove-Item Env:NM_PROBE
```

For the optional CPU dependency check, export the frozen runtime with `uv export --frozen --no-dev --no-emit-project --no-hashes --format requirements-txt --no-annotate`. Save it as deps.txt in a temporary directory. Use `uv pip compile <path-to-deps.txt> scripts/nm01-requirements.txt --no-annotate --no-header --output-file <temporary-resolved-file>` with Python 3.13 on Windows and run `pip-audit --no-deps --disable-pip -r <temporary-resolved-file>`. Only use --no-deps on a fully resolved list. The recorded audit includes the exact resolved versions.
