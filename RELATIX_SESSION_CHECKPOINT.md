# RELATIX — SESSION CHECKPOINT

## 1. Project identity and purpose

- **Project:** Relatix
- **Product:** Rule-Based Chen ER Diagram Generator for Windows
- **Purpose:** An offline-first desktop application for students, instructors, and database designers that converts structured schema input into a canonical ER schema, semantic validation results, editable Chen diagrams, SQLite DDL, and exports.
- **Processing policy:** Deterministic rules only. No AI, LLM, pretrained model, generative image, telemetry, remote service, CDN, or external API dependency.
- **Current checkpoint:** Day 7 current-state SVG, PNG, PDF, SQL, and JSON exports are implemented and verified by automated tests on 2026-11-21. Development startup now runs the backend, Vite, and Electron from `npm run dev` with one main-process-only token, visible health feedback, and actionable validation failures. Production per-launch token behavior is unchanged. Days 1–7 plus the startup fix remain uncommitted. The 2026-12-06 eight-task correction batch is complete in the working tree: a centralized modal/dialog and toast system, exact supplied light/dark splash assets, centralized deterministic SQLite affinity mapping, and verified delete/undo/redo/shortcut/export/workflow behavior, plus a crash-recovery journal race fix. Full verification passed (backend 135, config 6, renderer 41 files/294 tests, E2E 6/6, lint/typecheck/format/contracts/build). Manual UI verification, actual application export testing, packaged export verification, future packaging/release work, final UX polish, and final release validation remain pending; each requires separate approval.

## 2. Technology and process architecture

### Approved stack

- Desktop shell: Electron
- Frontend: React, TypeScript, HTML, CSS
- Diagram: custom SVG components and ELK.js
- Backend: Python, FastAPI, Pydantic v2
- Application storage: SQLite through standard-library `sqlite3`
- Tests: pytest, Vitest, React Testing Library
- Packaging: PyInstaller and Electron Builder
- Selected packaging runtime: Python 3.13.17

### Process ownership

1. **Electron main process (trusted):** window lifecycle, native dialogs/files, Python sidecar lifecycle, production per-launch token, development attach mode, authenticated HTTP proxy, and PDF bytes through `printToPDF`.
2. **Renderer (sandboxed):** React UI, implemented wizard/forms/editor, schema/layout stores, ELK layout, SVG rendering, interaction, layout undo/redo, and export serialization.
3. **Python sidecar:** canonical Pydantic models, rule context, semantic validation, SQL generation, and validation-gated SQLite project persistence.

The renderer never receives the backend token. Renderer API calls use the narrow allowlisted preload/main-process IPC proxy. The backend binds to `127.0.0.1` on an ephemeral port. Production uses a per-launch token; `npm run dev` uses a gitignored `.env.development.local` token/port shared only with Electron main and the backend process.

## 3. Approved requirements and design decisions

- The canonical schema is the single source of truth for validation, SQL, JSON, SVG, and all later outputs.
- Schema data and layout data are separate versioned structures; layout is keyed by stable schema IDs.
- Entity rectangles have sharp corners; default diagram styling is professional black and white.
- Binary relationships only in v1; the structural endpoint array remains future-compatible, but semantic validation requires exactly two endpoints.
- Weak entities have exactly one identifying relationship to one strong owner in v1; partial keys are required.
- Relationship attributes are supported on regular and identifying relationships.
- Attribute kinds are simple, composite, multivalued, and derived. Keys are none, primary, or partial and apply only to valid leaf attributes.
- SQLite affinities are `TEXT`, `INTEGER`, `REAL`, `BLOB`, and `NUMERIC`; new attributes default to `TEXT`.
- Required exports are editable SVG, PDF, PNG, JSON, and SQL. PDF is derived from the vector print surface and does not replace editable SVG.
- Invalid error-severity schemas cannot be saved or used for SQL generation; warnings do not block generation.
- Invalid-unsaved recovery uses a separate checksummed, sequence-guarded journal under Electron `userData/recovery` and explicit review; it never overwrites or automatically merges into the last valid project. Draft recovery with no saved project is reviewable as unsaved work. Stale, missing, corrupt, or newer-saved-revision journal entries are read-only until explicitly discarded or saved after validation.
- Zustand with separate project/editor/UI stores and snapshot undo/redo capped at 100 is approved for the renderer.

## 3a. Proposed UI Design System v1.0 (Not Yet Approved for Implementation)

On 2026-11-04, a visual direction was accepted as a **proposed future UI direction only**.
It does not amend the approved requirements or architecture. The approved v1 documents
currently exclude custom color themes and dark mode; Light/Dark/System theme support
requires separate requirements and architecture approval before implementation.

Proposed direction:

- Light, Dark, and System themes, with System as the proposed default following Windows
  appearance.
- Proposed Light tokens: background `#FFFFFF`, surface `#F5F6F8`, primary text `#242630`,
  accent `#7558D9`.
- Proposed Dark tokens: background `#191A20`, surface `#23252D`, primary text `#F0F0F4`,
  accent `#9A82F0`.
- Segoe UI, semibold headings, regular body text, and clear readable diagram labels.
- Compact buttons with subtle corner radius, clean inputs, visible focus states, minimal
  panels, subtle separators, compact dialogs, desktop-style tabs, and informative tooltips.
- Avoid excessive rounded cards, generic AI-dashboard aesthetics, glassmorphism, decorative
  gradients, unnecessary containers, and wasteful whitespace.
- Proposed hybrid editor layout: maximum-space central canvas, collapsible left tools,
  contextual/collapsible right properties, compact top toolbar, and optional bottom status.
- UI theme accents remain separate from diagram/export styling. Black-and-white default
  Chen notation and standalone readable exports remain mandatory.

Theme preference persistence, exact token refinements, panel behavior, accessibility details,
and other UI implementation choices remain future planning work. No theme switching,
persistence, UI screens, components, dependencies, or diagram color-theme feature is
implemented or approved by this checkpoint.

## 3b. Approved UI Specification v1.0 Planning Baseline

The approved Relatix UI Specification v1.0 is documented in
`UI_SPECIFICATION.md`. It is a permanent planning baseline and does not
authorize implementation.

The approved direction uses a hybrid editor:

- Large central interactive Chen diagram canvas.
- Collapsible left tools panel.
- Contextual, collapsible right Properties panel.
- Compact top toolbar.
- Optional bottom validation/save status bar.

The specification preserves required v1 navigation, canonical-schema ownership,
weak-entity ownership and identifying-relationship constraints, relationship
attributes on regular and identifying relationships, SQL003 behavior for
omitted derived relationship attributes, validation-gated persistence,
revision-checked permanent project deletion, Save / Discard / Cancel guards,
editable SVG and the SVG/PDF/PNG/JSON/SQL export set, accessibility, and the
Electron/renderer/backend boundaries.

Current implementation status as of 2026-11-21:

- Days 1–6 implemented SQLite project CRUD, secure API/IPC plumbing, shared renderer schema operations, Manual Builder, Guided Wizard, Chen SVG rendering, ELK layout, the interactive editor, validation-gated save/autosave, unsaved-change guards, Electron-main-owned close/quit coordination, and crash recovery with final reliability corrections.
- Day 7 implemented current-state exports for SVG, PNG, vector PDF, validated SQL, and JSON, with secure IPC, Electron-native dialogs/atomic writes, `printToPDF`, a minimal Export panel, and automated tests for every format and error path.
- Development startup was subsequently fixed so `npm run dev` starts one backend, waits for health/project readiness, starts Vite/Electron, shares the token only through Electron main, and stops child process trees cleanly; `Check Backend` and `Create Project` now give visible feedback.
- Actual application export testing has not been performed: the running desktop app has not yet been used to export all five formats through native dialogs and open or inspect the outputs outside the test harness.
- Packaged export verification, final packaging/release work, and Light/Dark/System themes are not implemented; theme support remains a future proposal only.
- The UI is an integrated working prototype, not the final full UI Specification v1.0 shell; major panels, dialogs, and full accessibility polish remain future work.
- Day 7 added no dependency and changed no canonical schema, Pydantic, OpenAPI, generated contract, or backend persistence file.

Remaining approval gates:

- Request separate authorization before actual application export testing, packaging, packaged export verification, final UI polish, or release validation.
- Finalize only the explicitly unresolved implementation details recorded in the specification and approved Phase 3 plan.
- Do not begin theme implementation or final packaging/release work without the applicable separate authorization.

## 4. Completed phases

### Phase 0 — Foundation

Completed and committed as `0a758e2b0e43540c6b87ffd6f9904b1a95563bde`:

- Electron/Vite/React/TypeScript scaffold.
- FastAPI backend sidecar with health endpoint and token authentication.
- SQLite initialization/migration foundation.
- Secure Electron main-to-Python communication with loopback binding, per-launch token, and allowlisted IPC proxy.
- OpenAPI export, generated TypeScript contract tooling, ESLint, TypeScript, Ruff, pytest, and Vitest setup.
- Python 3.13.17 packaging choice, PyInstaller sidecar verification, and Electron Builder Windows packaging preparation.
- Node DEP0190 shell warning fixed by removing shell-based Electron Vite spawning.
- Phase 0 tests, security checks, Electron-to-Python smoke checks, build, and packaging checks passed.

### Phase 1 — Core Domain Model and Canonical ER Schema

Completed and committed as `dba96aa7fb865ee8f37f22358991269050f14a31`:

- Canonical Pydantic models for `SchemaDocument`, entities, attributes, relationships, and relationship endpoints.
- Approved enums for entity kind, attribute kind, key status, SQLite affinity, cardinality, and participation.
- Strict `extra="forbid"` parsing and supported schema-version rejection.
- Explicit UUID factories for newly created objects; missing UUIDs are not silently generated while parsing existing JSON.
- Owner-local flat attribute lists with `parentId` for composite relationships.
- Deterministic JSON serialization and round-trip fixtures.
- Canonical OpenAPI components and generated TypeScript contracts without a second schema definition.
- Phase 1 fixtures and tests passed.

### Phase 2 — Semantic Validation Engine and Deterministic SQL Generation

Completed and committed as `46590b443a66cb4055c4f4962cf7a515c2430fe4` with message:

`feat(validation): add semantic rules and deterministic SQL generation`

Implemented:

- Pure collision-safe `RuleContext` for ownership, composite hierarchy, leaves, keys, weak ownership, cardinality summaries, and SQL mapping inputs.
- Structured issue/report models with severity, code, message, target location, related IDs, deterministic ordering, and exact deduplication identity.
- Validation catalog:
  - `SCH001–SCH008`
  - `ENT001–ENT006`
  - `ATTR001–ATTR007`
  - `REL001–REL006`
  - `SQL001–SQL004` warning-only catalog
- SCH008 global uniqueness across entity IDs, relationship IDs, entity attribute IDs, and relationship attribute IDs; `documentId` is excluded.
- Duplicate occurrences are detected before single-value indexes are built and retain `ownerKind`, `ownerId`, `collection`, and `collectionIndex`.
- Endpoint targets use relationship ID plus zero-based `endpointIndex`.
- Authenticated validation and SQL generation APIs.
- Deterministic SQLite DDL with quoting, collision suffixing, keys, foreign keys, weak-entity effective keys, relationship mappings, composite leaf flattening, multivalued helper tables, and SQL warnings.
- Backend, integration, generated-contract, and SQL execution tests.

### Phase 3 Stage 1 — Contracts and Domain Boundary

Completed on 2026-11-04 and independently reverified on 2026-11-05. This stage was
originally limited to the approved Layout Contract v1 boundary; SQLite persistence and
later Phase 3 stages were subsequently implemented as Days 1 and 6 in the working tree.

- Added strict, versioned Pydantic layout models and cross-schema validation.
- Enforced canonical element identity, ownership, connector-pair, composite hierarchy,
  relationship endpoint direction, binary completeness, and duplicate-route rules.
- Accepted approved bidirectional element connectors while retaining directional
  entity-to-relationship-endpoint routes.
- Made relationship bounds required and entity/attribute bounds optional.
- Preserved absent optional bounds during deterministic serialization.
- Registered layout models in OpenAPI and regenerated the TypeScript contract.
- Corrected the generator with `defaultNonNullable: false` so required and optional
  nullable/non-nullable properties are represented accurately.
- Added regression tests for layout behavior, serialization, and generated TypeScript
  property semantics.

Final verification (2026-11-05):

- Backend: 89 passed.
- Renderer/contract: 9 passed.
- OpenAPI generation and contract consistency: passed.
- TypeScript typecheck: passed.
- ESLint and Ruff: passed.
- `git diff --check`: passed.
- Repeated TypeScript generation produced identical SHA-256 hashes.
- One pre-existing Starlette/httpx deprecation warning remains.

## 5. Implemented API surface

- `GET /api/v1/health`
- `POST /api/v1/validate`
  - Structural payload errors return HTTP 422.
  - Semantically invalid schemas return HTTP 200 with a `ValidationReport`.
- `POST /api/v1/sql/generate`
  - Returns deterministic SQLite SQL and warnings.
  - Returns validation failure for error-severity issues.
- `GET /api/v1/projects`
- `POST /api/v1/projects`
- `GET /api/v1/projects/{project_id}`
- `PUT /api/v1/projects/{project_id}`
- `DELETE /api/v1/projects/{project_id}`
  - Project writes are validation-gated and revision-checked.
  - Schema and layout persist as separate versioned documents in SQLite.
- Electron IPC:
  - API proxy: `api:request`, including the allowlisted SQL generation route.
  - Recovery: `recovery:write`, `recovery:list`, `recovery:read`, `recovery:inspect`, and `recovery:discard`.
  - Lifecycle: `app:document-state-changed`, `app:flush-save`, `app:flush-save-result`, `app:discard-document`, and `app:discard-document-result`.
  - File export: `file:save` and `file:export-pdf`.
  - Recovery IPC writes only under Electron `userData/recovery` and never enters the project database; sequence-guarded writes reject stale snapshots with `RECOVERY_STALE_SEQUENCE`.
  - Lifecycle IPC lets Electron main request/await renderer Save or Discard and cancel close/quit when work cannot be safely completed.
  - File export IPC opens native dialogs, validates payloads, writes files atomically, and creates hidden print windows for vector PDF output.

Project CRUD, repository operations, manual save/autosave, optimistic concurrency, the recovery journal, native close/quit Save/Discard/Cancel coordination, export IPC/native file-write APIs, and one-command development startup are implemented in the working tree. Manual UI verification, actual application export testing, and packaged export verification remain pending.

## 6. Important implementation files

- [backend/relatix_backend/domain/models.py]([LOCAL_PATH_REDACTED]): Phase 1 canonical Pydantic schema; preserve unchanged unless explicitly approved.
- [backend/relatix_backend/domain/issues.py]([LOCAL_PATH_REDACTED]): validation issue, target, severity, and report models.
- [backend/relatix_backend/rules/context.py]([LOCAL_PATH_REDACTED]): collision-safe derived rule context.
- [backend/relatix_backend/validation/catalog.py]([LOCAL_PATH_REDACTED]): stable issue catalog.
- [backend/relatix_backend/validation/engine.py]([LOCAL_PATH_REDACTED]): semantic validation orchestration and rules.
- [backend/relatix_backend/sql/generator.py]([LOCAL_PATH_REDACTED]): deterministic SQLite SQL generation.
- [backend/relatix_backend/api/validation.py]([LOCAL_PATH_REDACTED]): `/validate` endpoint.
- [backend/relatix_backend/api/sql.py]([LOCAL_PATH_REDACTED]): `/sql/generate` endpoint.
- [backend/relatix_backend/main.py]([LOCAL_PATH_REDACTED]): FastAPI app and route registration.
- [src/shared/api/openapi.json]([LOCAL_PATH_REDACTED]): generated API contract.
- [src/shared/api/generated.ts]([LOCAL_PATH_REDACTED]): generated TypeScript contract.
- [backend/relatix_backend/domain/layout.py]([LOCAL_PATH_REDACTED]): strict, versioned layout contract v1 and cross-schema layout validation; currently untracked.
- [backend/tests/unit/test_layout_models.py]([LOCAL_PATH_REDACTED]): layout parsing, bounds, connector, ownership, serialization, and validation tests; currently untracked.
- [backend/relatix_backend/domain/serialization.py]([LOCAL_PATH_REDACTED]): deterministic layout serialization integration.
- [backend/relatix_backend/domain/openapi.py]([LOCAL_PATH_REDACTED]): layout model registration in the canonical OpenAPI schema.
- [scripts/generate-types.mjs]([LOCAL_PATH_REDACTED]): `defaultNonNullable: false` generation correction.
- [tests/contract/schemaFixtures.test.ts]([LOCAL_PATH_REDACTED]): generated TypeScript optional/nullable contract assertions.
- [backend/tests/unit/test_domain_openapi.py]([LOCAL_PATH_REDACTED]): OpenAPI layout component assertions.
- [src/main/recoveryJournal.ts]([LOCAL_PATH_REDACTED]): checksummed, atomic, sequence-guarded recovery journal storage under Electron `userData`.
- [src/main/recovery.ts]([LOCAL_PATH_REDACTED]): recovery IPC handlers.
- [src/shared/ipc.ts]([LOCAL_PATH_REDACTED]): shared IPC channel constants for API, recovery, lifecycle, and file export channels.
- [src/main/lifecycle.ts]([LOCAL_PATH_REDACTED]): Electron main window/app close/quit Save / Discard / Cancel coordination and backend shutdown.
- [src/preload/index.ts]([LOCAL_PATH_REDACTED]): narrow renderer bridge including `window.relatix.app` and `window.relatix.file`.
- [src/preload/types.ts]([LOCAL_PATH_REDACTED]): recovery sequence fields, lifecycle bridge types, and export request/result types.
- [src/renderer/services/recoveryService.ts]([LOCAL_PATH_REDACTED]): renderer boundary for recovery IPC.
- [src/renderer/domain/recovery.ts]([LOCAL_PATH_REDACTED]): recovery availability classification, including unsaved drafts and stale revisions.
- [src/renderer/store/recoveryStore.ts]([LOCAL_PATH_REDACTED]): explicit Review/View/Continue/Discard recovery flow.
- [src/renderer/features/recovery/RecoveryPrompt.tsx]([LOCAL_PATH_REDACTED]): recovery and unsaved-change UI surfaced from `App`.
- [src/renderer/store/schemaEditorStore.ts]([LOCAL_PATH_REDACTED]): canonical schema/layout state plus manual save, autosave, all-dirty recovery journaling, awaited flush/discard, generation guards, and dirty/save status.
- [src/renderer/app/App.tsx]([LOCAL_PATH_REDACTED]): lifecycle state reporting and awaited navigation guards.
- [tests/renderer/recoveryJournal.test.ts]([LOCAL_PATH_REDACTED]): journal write/list/read/inspect/corruption/discard/stale-sequence coverage.
- [tests/renderer/recoveryReliability.test.ts]([LOCAL_PATH_REDACTED]): crash-during-autosave, unsaved-draft, rapid-edit, in-flight-write/save, failure, and revision-conflict coverage.
- [tests/renderer/lifecycle.test.ts]([LOCAL_PATH_REDACTED]): main-controlled close/quit outcomes and backend shutdown coverage.
- [src/main/exports.ts]([LOCAL_PATH_REDACTED]): Electron-main export IPC, input validation, atomic native writes, and vector PDF print handling.
- [src/renderer/services/exportService.ts]([LOCAL_PATH_REDACTED]): current-state orchestration for SVG, PNG, PDF, JSON, and validation-gated SQL exports.
- [src/renderer/domain/export]([LOCAL_PATH_REDACTED]): export names, PNG rasterization, PDF print surface, and JSON project envelope helpers.
- [src/renderer/features/export/ExportPanel.tsx]([LOCAL_PATH_REDACTED]): minimal current-state export controls.
- [tests/renderer/exportDocuments.test.ts]([LOCAL_PATH_REDACTED]): exact cardinality SVG, standalone markup, empty diagram, PDF surface, JSON envelope, and sanitized-name coverage.
- [tests/renderer/exportService.test.ts]([LOCAL_PATH_REDACTED]): service orchestration for all formats, cancellation, invalid scale, validation block, SQL warnings, and bridge errors.
- [tests/renderer/exportsMain.test.ts]([LOCAL_PATH_REDACTED]): native save IPC, atomic writes, cancellation, PDF print surface, and unsafe input rejection.
- [scripts/dev.mjs]([LOCAL_PATH_REDACTED]): development orchestrator for backend startup, health/project readiness, Vite/Electron startup, startup locking, and child-tree shutdown.
- [scripts/dev-config.mjs]([LOCAL_PATH_REDACTED]): dev-only token/port parsing, generation, validation, and persistence helpers for `.env.development.local`.
- [src/main/backend.ts]([LOCAL_PATH_REDACTED]): backend lifecycle plus external dev-backend attach configuration; token remains in Electron main.
- [tests/node/devConfig.test.mjs]([LOCAL_PATH_REDACTED]): dev token/port configuration tests.
- [tests/renderer/externalBackend.test.ts]([LOCAL_PATH_REDACTED]): loopback token/config validation for external dev backend mode.

## 7. Verified tests and commands

Verified after the startup fix on 2026-11-21:

- `npm test`: backend **95 passed** with 1 existing Starlette/httpx deprecation warning; config **6 passed**; renderer/contract **130 passed** in 25 files
- Ruff: passed
- ESLint: passed
- TypeScript typecheck: passed
- OpenAPI contract check: passed
- Electron build: passed
- `node scripts/dev.mjs --smoke`: passed backend health and project-list readiness with no orphan process or startup lock
- `RELATIX_SMOKE_TEST=1 npm run dev`: passed full startup with `RELATIX_SMOKE_RESULT` HTTP 200 through IPC and no orphan Relatix processes or startup lock
- Targeted Prettier checks for changed startup source/test/docs files: passed
- `git diff --check`: passed with pre-existing CRLF-to-LF warnings only
- Full `npm run format:check`: at that time reported 10 pre-existing unrelated unformatted files (later normalized; it passes in the current working tree)

One existing warning remains: Starlette reports that the current httpx integration is deprecated and recommends httpx2. It does not fail the test suite. These results are automated; manual UI verification, actual application export testing, and packaged export verification have not been performed.

Verified on 2026-12-06 after the eight-task correction batch:

- `npm run test:backend`: **135 passed** with the 1 existing Starlette/httpx deprecation warning
- `npm run test:config`: **6 passed**
- `npm run test:renderer`: **41 files, 294 tests passed**
- `RELATIX_PORT=51300 npm run test:e2e`: **6/6 passed** against the real Electron app
- `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run check:contracts`, and `npm run build`: all passed

The correction batch added focused coverage for the modal shell and toast store, the SQLite affinity table (including executing the generated script in an in-memory database), and an in-flight-journal recovery regression. No existing test was deleted or weakened, and no result is reported without having run the command.

Relevant commands:

```powershell
npm test
npm run lint
npm run typecheck
npm run check:contracts
npm run build
node scripts/dev.mjs --smoke
npm run dev
git diff --check
```

## 8. Exact Git history and current state

| Phase | Commit | Message |
|---|---|---|
| Phase 0 | `0a758e2b0e43540c6b87ffd6f9904b1a95563bde` | `chore: complete and verify Relatix Phase 0 foundation` |
| Phase 1 | `dba96aa7fb865ee8f37f22358991269050f14a31` | `feat(domain): add canonical ER schema models and contracts` |
| Phase 2 | `46590b443a66cb4055c4f4962cf7a515c2430fe4` | `feat(validation): add semantic rules and deterministic SQL generation` |

Phase 2 committed exactly 25 approved paths. Phase 0 and Phase 1 remain ancestors of `HEAD`.

Current state as of 2026-11-21 after Day 7:

- `HEAD` remains `46590b443a66cb4055c4f4962cf7a515c2430fe4`.
- Days 1–7 work remains uncommitted in the working tree.
- The working tree has 31 modified paths and 42 untracked paths.
- Nothing is staged, deleted, stashed, cleaned, or discarded.
- `out/` build output is ignored and does not affect the source diff.
- No commit, reset, stash, clean, or destructive Git operation was performed.

Working-tree path groups and purpose:

| Path group | Status | Purpose |
|---|---|---|
| `ARCHITECTURE.md`, `PROJECT_REQUIREMENTS.md`, `DEVELOPMENT_PROGRESS.md`, `README.md`, `RELATIX_SESSION_CHECKPOINT.md`, `UI_SPECIFICATION.md` | Modified/untracked | Approved baselines plus Day 1–7 status reconciliation, documentation cleanup, and session handoff. |
| `backend/relatix_backend/**`, `backend/tests/**` | Modified/untracked | Phase 2 SQL corrections, layout contract, project domain/repository/API, and validation-gated persistence tests. |
| `src/main/**`, `src/preload/**`, `src/shared/ipc.ts` | Modified/untracked | Secure API proxy, project/SQL route allowlist, app paths, Day 6 recovery IPC/journal, Electron lifecycle coordination, and Day 7 native export/IPC/PDF wiring. |
| `src/renderer/**` | Modified/untracked | Services, in-memory stores, wizard/manual builder, Chen diagram, ELK layout, interactive editor, save/autosave, recovery UI, and Day 7 export serializers/services/panel. |
| `src/shared/api/**`, `scripts/generate-types.mjs`, `tests/contract/**` | Modified | Generated OpenAPI/TypeScript contracts and contract checks; Day 7 made no canonical schema changes. |
| `scripts/dev.mjs`, `scripts/dev-config.mjs`, `tests/node/**` | Modified/untracked | Development startup orchestration, dev token/port handling, and Node configuration tests. |
| `tests/renderer/**` | Modified/untracked | Renderer, contract, diagram, editor, layout, persistence, autosave, recovery reliability, lifecycle, and Day 7 export format/error tests. |

## 9. Known warnings, limitations, and outstanding work

- The Starlette/httpx deprecation warning remains.
- The 2026-12-06 correction batch centralized modals/toasts, replaced the splash assets with the exact user-supplied PNGs, centralized deterministic SQLite affinity, and fixed a recovery-journal race. `createProject` now adopts the saved project and waits for any in-flight recovery write before discarding the draft entry, so a stale duplicate journal cannot be re-created.
- `npm run dev` uses a gitignored `.env.development.local` token/port; production still uses a per-launch token. An already-running Relatix Electron instance owns Electron's single-instance lock and must be closed before another dev launch.
- Full `npm run format:check` now passes; previously reported formatting drift was normalized in the working tree.
- Renderer stores still use `useSyncExternalStore` rather than the approved Zustand dependency; migration remains deferred.
- Electron main now owns native close/quit Save / Discard / Cancel coordination and backend shutdown; packaged end-to-end close/quit smoke verification remains later work.
- Schema undo and schema/layout unified history remain deferred; Day 5 implements layout-only history.
- Day 7 implemented the working export UX, native save dialogs, atomic file writes, and PDF `printToPDF` wiring; the E2E suite now exports SVG/PNG/PDF/SQL/JSON through the real app with an E2E-only save destination.
- Packaged application export verification remains: repeat export checks in a packaged Windows build, including native dialogs, and confirm PDF output from `printToPDF`.
- Packaged close/quit and crash-recovery verification remains; E2E crash recovery uses forced Electron termination in development mode.
- Future packaging/release work remains: PyInstaller/Electron Builder packaging, installer smoke verification, final UX polish, and release validation.
- The original 2026-11-05 audit snapshot remains in `DEVELOPMENT_PROGRESS.md` for history; it is no longer the current implementation status.
- Phase 1 canonical models and approved catalog/architecture decisions must not be changed silently.

## 10. Explicitly not implemented

The following features have **not** started or are not complete:

- Final polished export dialog matching the full UI Specification v1.0; Day 7 provides a minimal working Export panel.
- Packaged end-to-end verification of SVG, PNG, PDF, JSON, and SQL exports through native dialogs and Electron `printToPDF`.
- Final installer build and packaged end-to-end smoke verification.
- Packaged end-to-end verification of Electron-main close/quit Save / Discard / Cancel interception.
- Zustand store migration, unified schema/layout undo/redo, and full editor accessibility polish.
- System-following theme (Light and Dark themes plus accent preferences are implemented).

## 11. Phase 3 planning decisions

The following Phase 3 decisions were confirmed on 2026-11-04. Stage 1 is complete; Days 1–7 implemented later approved work in the working tree. Final packaging and release validation still require separate explicit authorization.

- **D1 — Nested schema and layout:** Project API requests and responses use nested `schema` and `layout` properties; both persist atomically.
- **D2 — Separate identities:** Project ID and `schema.documentId` are separate stable UUIDs; CRUD uses the project ID.
- **D3 — Strict layout contract:** Layout uses a strict, dedicated, versioned Pydantic contract; the v1 fields and coordinate conventions are finalized and tested.
- **D4 — Reject empty projects:** Create and update require zero error-severity validation issues; warnings are allowed.
- **D5 — Permanent deletion:** Deletion is permanent and requires an expected revision; no soft delete.
- **D6 — Autosave later:** Originally deferred after Phase 3; implemented in Day 6 using the existing project API and a separate Electron `userData/recovery` journal.
- **D7 — Main-controlled close/quit:** Electron main controls close/quit interception and Save / Discard / Cancel coordination.

## 12. Exact next session starting point

**Exact stopping point (2026-11-21):** Day 7, the development-startup fix, and real desktop Playwright E2E verification are complete. `npm run test:e2e` passes all six workflows against the real Electron app, and the full quality gate passes. Current-state SVG, PNG, PDF, SQL, and JSON exports, native file writes, vector PDF printing, backend SQL validation gating, a minimal Export panel, one-command backend/Vite/Electron startup, visible health feedback, interactive diagram editing, and recovery UX are implemented in the working tree. Packaged export/close-quit verification, packaging, and final release validation remain pending. Nothing is staged or committed. `HEAD` remains the Phase 2 commit. Days 1–7, the startup fix, and E2E work remain uncommitted.

**Exact stopping point (2026-12-06):** The eight-task correction batch is complete in the working tree. It added a centralized modal/dialog system (focus management, Escape-cancel-only close, focus restore) with migrated destructive confirmations, a bounded toast system for save/delete/export success and failure plus warnings while field errors stay inline, the exact user-supplied light/dark splash PNGs, centralized deterministic SQLite type affinity shared by SQL generation and FK validation, and verification of Delete Project, undo/redo, Gate 6 shortcuts, viewport-independent black-and-white SVG/PNG/PDF exports, and the end-to-end workflows (wizard, builder, editing, validation, SQL, save/autosave, reopen, unsaved protection, recovery, switching, export, dark/light). E2E exposed a recovery-journal race: a debounced/in-flight draft write could land after `createProject` discarded the draft and re-create a stale entry. `createProject` now adopts the saved project, waits for the active write, then discards the draft, with a regression test. Full verification passed (backend 135, config 6, renderer 41 files/294 tests, E2E 6/6, lint/typecheck/format/contracts/build). Nothing is staged or committed; `HEAD` remains the Phase 2 commit.

**Completed on 2026-11-21:** Playwright dependency and E2E harness, CDP-attached real-app verification of all six requested workflows, isolated E2E userData/backend DB/recovery, E2E-only API/export hooks, non-passive wheel zoom fix, PDF print adapter fix, dev restart fix, deterministic E2E state, formatting normalization, full quality gate, and progress/checkpoint/architecture/README documentation updates.

**Completed on 2026-12-06:** The eight-task correction batch — centralized `Modal` shell and migrated destructive confirmations, bounded toast feedback, exact splash PNGs, centralized SQLite affinity, verification of Delete Project/undo-redo/Gate 6 shortcuts/exports/workflows, and the recovery-journal race fix with its regression test — plus updated `DEVELOPMENT_PROGRESS.md`, this checkpoint, and `UI_SPECIFICATION.md`.

**Partial:** The application is an integrated vertical slice verified in development mode. Packaged export verification, packaged close/quit and crash-recovery smoke verification, packaging, final release verification, Zustand migration, unified schema/layout undo/redo, and full accessibility polish remain incomplete. E2E exports use an isolated save destination rather than native dialogs.

**Pending:** Manual visual confirmation of the approved dark/light loading screens, manual running-app checks for the implemented Gate 6 shortcuts and the 2026-12-06 modal/toast behavior, and packaged installer/prepared build verification, packaged export and close/quit verification, final UX polish, or release validation. Do not commit or package without that approval.

**Next authorized task:** None. The 2026-12-06 eight-task correction batch is complete in the working tree; awaiting consolidated manual testing and a user decision for packaging or release work. The earlier 2026-12-05 six-task batch (quality gates, viewport-independent black-and-white exports, project deletion, schema-wide undo/redo, centralized keyboard shortcuts, and dark/light loading screens) remains complete.

The next session must:

1. Read [AGENTS.md]([LOCAL_PATH_REDACTED]).
2. Read [PROJECT_REQUIREMENTS.md]([LOCAL_PATH_REDACTED]).
3. Read [ARCHITECTURE.md]([LOCAL_PATH_REDACTED]).
4. Read [DEVELOPMENT_PROGRESS.md]([LOCAL_PATH_REDACTED]).
5. Read this checkpoint.
6. Inspect the current Git state, repository tree, development startup scripts, schema/layout stores, persistence UX, close/quit lifecycle wiring, export serializers/services, and Electron export/PDF wiring.
7. Confirm separate explicit authorization before packaging or starting later work.

Exact resume and verification commands:

```powershell
git status --short
git log -1 --oneline
npm test
npm run lint
npm run typecheck
npm run check:contracts
npm run build
git diff --check
```

Do not jump directly into coding, modify approved architecture decisions, stage files, or commit unless explicitly requested.
