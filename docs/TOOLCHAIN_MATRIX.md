# Toolchain matrix · NM-01 · Windows 11 Home Single Language

PowerShell Get-CimInstance and Get-PSDrive showed i5-13450HX, 23.7 GiB visible, about 101 GiB free disk, initially under 1 GiB free RAM. nvidia-smi reported RTX 3050 6 GiB, driver 581.86, CUDA driver support 13.0. CPU training selected for portability. Driver information alone does not establish PyTorch GPU support.

| Tool | Discovery and verification | Availability | Use and evidence |
|---|---|---|---|
| Git 2.50.1 / gh 2.86 | version, fetch, ls-remote, run view | AVAILABLE_AND_VERIFIED | NM-01 branch, baseline/initial.md under reports/NM-01 |
| Python 3.13.6 / uv 0.9.13 | py -0p, .venv, frozen sync | AVAILABLE_AND_VERIFIED | science and tests, baseline/commands.jsonl |
| Node 22.20 / npm 10.9.3 / pnpm 10.20 | versions, frozen install | AVAILABLE_AND_VERIFIED | workspace checks |
| Playwright 1.62.1 | npx, CLI version, MCP tabs | AVAILABLE_AND_VERIFIED | browser diagnostics |
| Chrome DevTools MCP | list_pages | INSTALLED_BUT_BLOCKED | profile busy, use CDP through Playwright |
| Docker CLI | docker version | INSTALLED_BUT_BLOCKED | daemon pipe missing, unnecessary |
| Context7 | MCP resolve and query MNE EEGBCI | AVAILABLE_AND_VERIFIED | provider standardization |
| Notion | guide, search, enabled skills, memory query | AVAILABLE_AND_VERIFIED | no existing project match or applicable Notion skill |
| GitHub MCP, Vercel, Figma, Motion, 21st, shadcn, Ponytail, Graphify, TMR, OpenAI docs | session tool inventory | AVAILABLE_NOT_VERIFIED | gh used for GitHub, visual and hosting integrations outside scope |
| Playwright, balaxxh-security-review, evidence-reporting | local SKILL.md read | AVAILABLE_AND_VERIFIED | NM-01 tests, artifact review and reporting |
| Impeccable, anti-slop-ui, unslop, frontend-design, ui-ux-pro-max, React best practices, performance-engineering, accessibility-engineering, testing-setup, git-release-management | local skill inventory | AVAILABLE_NOT_VERIFIED | no redesign, repository gates apply |
| Dedicated EEG skill, Docker MCP | registry search | NOT_INSTALLED | MNE, SciPy and published protocols used |

See report.md and reports/NM-01 for actual test outcomes and versions. No global tool changes required.

## Final execution notes

The root workspace uses Next.js 15.5.29 after the scoped security patch, React 19, TypeScript 5 and Next lint. The Playwright runner, installed Chromium, Firefox and WebKit binaries executed successfully. Playwright's CDP session exposed Performance metrics. Lighthouse 13.9.1 and axe-core 4.14.1 ran in a separate diagnostics directory. The baseline and closing command logs retain failed attempts. The visual tool plugins were unnecessary for the scoped UI corrections.

The frozen uv environment plus scripts/nm01-requirements.txt supplied MNE 1.12.1, SciPy 1.18.1, scikit-learn 1.9.0, NumPy 2.5.2, pyRiemann 0.12, PyTorch 2.16.0 and MOABB 1.7.2. Python checks used Ruff, pytest and a targeted uvx mypy run with untyped function bodies checked. Scientific package versions and the benchmark CPU configuration are in reports/NM-01/scientific/benchmark.json. pnpm audit and pip-audit returned findings listed under reports/NM-01/security. No paid APIs or language models participate in inference.

### Repeating the browser checks

Use a disposable checkout and an isolated local database. Follow SCIENTIFIC_VALIDATION.md first, including the verified B01 replay file and model. The dataset flow also expects the verified S001 R04 EDF. Bind only to loopback. Set DATABASE_URL to sqlite:///./data/nm01-qa.db. Run the API on port 8101 using the virtual environment and uvicorn neuromove.api.app:app --app-dir services/core --host 127.0.0.1 --port 8101 --ws-max-size 65536. In another shell set NEXT_PUBLIC_API_URL to http://127.0.0.1:8101 before pnpm build. Start Next on 127.0.0.1 port 3101. Set PLAYWRIGHT_TEST_BASE_URL to http://127.0.0.1:3101. The repository smoke configuration separately checks port 3000 for an existing web server.

Install diagnostics with npm --prefix diagnostics install --ignore-scripts --no-audit --no-fund lighthouse@13.9.1 axe-core@4.14.1 in this disposable checkout. Run node scripts/nm01_browser.cjs performance for performance-browser.json and node scripts/nm01_workflow.cjs for workflow.json. The first script is the preserved browser.cjs harness with package paths adjusted for scripts/. Check individual visit outcomes even on process exit zero. Run the Playwright and Lighthouse commands as recorded in the evidence ledgers. Run scripts/nm01_stream.py --seconds 300 using Python in the same environment for the live socket exercise. Do not run these mutating checks against a personal database.
