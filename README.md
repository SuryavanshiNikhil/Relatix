# Relatix

Offline, rule-based Chen ER diagram generator for Windows.

Phase 0 establishes the Electron shell, React/TypeScript renderer, FastAPI sidecar, and the token-isolated IPC proxy. ER editing, validation, and SQL generation are intentionally not implemented yet.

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

Electron main starts the Python sidecar on a random `127.0.0.1` port, generates a per-launch token, waits for `/api/v1/health`, and exposes only the allowlisted `api.request` IPC bridge to the renderer.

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
