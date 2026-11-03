# RELATIX – SESSION CHECKPOINT

## Project
- Name: Relatix
- Product: Rule-Based Chen ER Diagram Generator for Windows
- Architecture: Electron + React + TypeScript + Python FastAPI + SQLite
- Development tool: OpenCode CLI
- Current stage: Phase 2 implementation complete (2026-11-03); awaiting Phase 3 approval

## Approved Decisions
- D-01: Binary relationships only in v1.
- D-02: Weak entity has exactly one strong owner.
- D-03: Relationship attributes supported; identifying relationship attributes map to weak entity table.
- D-04: Five SQLite affinities, default TEXT, no length/precision.
- D-05: All five exports: SVG, PDF, PNG, JSON and SQL.
- D-06: Process ownership. Approved 2026-11-03: renderer owns ELK.js layout, SVG rendering, interaction, undo/redo and export serialization; Python backend owns validation, SQL generation and persistence; Electron main owns PDF generation, native file operations and API proxy.
- D-07: Transport security. Approved 2026-11-03: renderer never receives the backend token; all API calls use an allowlisted Electron main-process IPC proxy; backend binds to 127.0.0.1 only with a per-launch token.
- D-08: State management. Approved 2026-11-03: Zustand with separate project, editor, and UI stores; snapshot-based undo/redo of schema and layout capped at 100; canonical domain operations only.
- D-09: Python packaging runtime. Approved 2026-11-03: target Python 3.12 or 3.13 for the packaged PyInstaller backend unless the Phase 0 spike proves Python 3.14 compatibility; record the final runtime choice before packaging.
- D-10: Application name Relatix.

## Pending Decisions
None. All decisions D-01 through D-10 are approved.

## Approved Planning Baseline (2026-11-03)
- Derived-attribute derivation description (documentation only).
- Self-relationship role label.
- Validation catalog (SCH001-SCH008/ENT/ATTR/REL errors; SQL001-SQL004 warnings only).
- SCH008 is approved for global uniqueness across entity, relationship, entity-attribute, and relationship-attribute IDs; documentId is excluded. Duplicate occurrences use location metadata and are detected before single-value indexes.
- v1 out-of-scope list.
- Project folder structure, backend package layout, and renderer source layout.

## Next Action
Phase 2 implementation completed 2026-11-03. Await explicit user approval to start Phase 3: Persistence and Projects API.

Do not start Phase 3 or implement persistence/project CRUD automatically.

## Critical Project Rules
1. Do not start Phase 3 until the user explicitly approves it.
2. Do not implement persistence or project CRUD prematurely.
3. Preserve all approved decisions.
4. Do not rewrite or restructure working planning documents unnecessarily.
5. Follow the existing AGENTS.md instructions.
6. Keep all four planning documents consistent:
   - AGENTS.md
   - PROJECT_REQUIREMENTS.md
   - ARCHITECTURE.md
   - DEVELOPMENT_PROGRESS.md
7. Never silently change approved requirements.
8. Work one decision at a time.

## Mandatory Resume Instructions

Whenever a new Relatix session starts:
1. Read AGENTS.md.
2. Read this checkpoint file.
3. Read DEVELOPMENT_PROGRESS.md.
4. Verify the actual approval statuses in PROJECT_REQUIREMENTS.md and ARCHITECTURE.md.
5. Identify the last completed decision.
6. Resume from the next pending decision.
7. Never assume a decision is approved just because it appears in an old conversation.

## Current Session Status
D-01 through D-10 approved.
All residual Proposed planning items approved.
No pending decisions or proposed items.
Final planning approval granted 2026-11-03.
Phase 0 completed and verified 2026-11-03.
Python 3.13.17 selected for packaged backend; PyInstaller build and packaged loopback health smoke passed.
Electron authenticated sidecar smoke passed; Node DEP0190 was fixed by removing shell-based Electron Vite spawning.
Phase 1 completed and verified 2026-11-03.
Canonical Pydantic models, explicit UUID factories, strict parsing, deterministic serialization, OpenAPI components, and contract fixtures are implemented.
Phase 2 semantic validation and deterministic SQL generation are implemented and verified. Final quality gate: 50 backend tests passed, 92% overall backend coverage, 100% validation-engine coverage, 7 renderer/contract tests passed, lint/typecheck/contracts/build passed. Phase 3 persistence and projects API are not implemented and await explicit approval.

Update this checkpoint whenever a decision is explicitly approved or the project phase changes.
