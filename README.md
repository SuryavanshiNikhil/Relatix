# Relatix

Offline, rule-based Chen ER diagram generator for Windows.

🌐 **Official Website for Download Latest Version:**  https://60887433.relatix-9hp.pages.dev/

Phase 0 established the Electron shell, React/TypeScript renderer, FastAPI sidecar, and token-isolated IPC proxy. Phases 1 and 2 added the canonical ER schema, generated contracts, semantic validation, and deterministic SQL generation. Phase 3 Days 1-7 added layout contracts, project persistence/CRUD, both input methods, the interactive Chen diagram editor, ELK layout, save/recovery UX, and SVG/PNG/PDF/SQL/JSON exports. Packaging and final release verification remain pending.

## Prerequisites

- Node.js 24.x
- Python 3.13.x (3.12 is also supported by the approved runtime policy)
- Windows 10/11 x64

## Setup

```powershell
npm install
py -3.13 -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install --upgrade pip
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.lock
```

## Development

```powershell
npm run dev
```

`npm run dev` is the only command needed to start development. `scripts/dev.mjs` validates the local Python environment, loads a gitignored `.env.development.local` (generating a secure token and free port when missing), starts the FastAPI backend, waits for `/api/v1/health`, and then starts Vite and Electron. Electron attaches to that backend through main-process-only environment variables so no duplicate backend is spawned; the renderer still uses only the allowlisted `api.request` IPC bridge and never receives the token. Packaged production keeps the approved per-launch token behavior.

The backend smoke check can be run without opening the UI:

```powershell
node scripts/dev.mjs --smoke
```

## End-to-end verification

```powershell
npm run test:e2e
```

`npm run test:e2e` starts the real app through `npm run dev -- --e2e`, attaches Playwright to Electron over CDP, and runs six serial workflows: startup/backend health, guided wizard, manual builder, live Chen diagram editing/layout/notation, SVG/PNG/PDF/SQL/JSON exports with validation gates and project reopening, and crash recovery with a forced Electron restart. E2E mode uses an isolated `e2e-artifacts/user-data` directory and backend database, and redirects native save dialogs to `e2e-artifacts/exports`; production native dialog and per-launch token behavior are unchanged. Reports, screenshots, and logs are written under `e2e-artifacts/` and `backend/dev-data/e2e-dev.log`.

## Checks

```powershell
npm run typecheck
npm run lint
npm test
npm run check:contracts
npm run build
```

## Packaging preparation

```powershell
npm run build:backend
```

The backend is built as a one-folder PyInstaller sidecar at `backend\dist\relatix-backend`. The Electron Builder NSIS skeleton is configured in `package.json`; the Phase 0 spike does not produce a signed installer.
