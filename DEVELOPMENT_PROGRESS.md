# DEVELOPMENT_PROGRESS.md

Project: **Relatix - Rule-Based Chen ER Diagram Generator for Windows**
Document status: Day 8 manual-QA correction work, its E2E regression fixes, the Manual Builder validation-feedback correction, and the single-entity drag correction are complete. Phase UI-Redesign-01 completed the Diagram Workspace visual redesign and was verified by the full automated suite, lint, typecheck, formatting, build, and all six desktop E2E tests including workspace layout geometry checks (2026-11-22). The reference-based nine-screen UI redesign scope, including dark purple shell, Light/Dark and accent preferences, and dark-canvas white-notation display, was explicitly approved by the user on 2026-11-22; exports remain black-on-white. Reference UI redesign Stages 2–10 are complete and Stage 10 final verification passed: full automated suite, lint, typecheck, formatting, build, and all six desktop E2E tests. A dark-theme-only diagram visibility fix was also completed: the live SVG no longer paints a white background over the dark canvas, while Light Theme and all exports are unchanged. The default startup page was changed from Manual Builder to Home: a fresh launch now shows the splash screen followed by Home, with all sidebar navigation intact. Phase 2 (duplicate relationship names, D-19), Phase 3 (explicit FK/UNIQUE, D-20), and Phase 4 (D-18 semantic data-type expansion) are implemented, verified, and officially approved complete (2026-11-23). The SQL generation `INVALID_PAYLOAD` failure (root cause: `description: null` rejected by non-nullable schema/project description models) was fixed with null-to-empty coercion and useful SQL-view error details; regression tests added (2026-11-23). Phase 4 final verification: backend 111 passed, config 6 passed, renderer/contract 181 passed, desktop E2E 6 passed; lint, typecheck, format, and build passed; manual SQL execution and FK verification passed. Manual visual comparison against the supplied reference images, packaged verification, and final release work remain pending. Phase 5 Capability Program (P5-A–P5-H) is approved by the user (2026-11-23); only P5-A and P5-B are authorized. P5-A Selection Foundation is user-verified/approved (2026-11-23). P5-B Smart Connector Routing is manually verified/approved by the user (2026-11-26). P5-C Gate 3A is officially closed by the user; Gate 3B (Group/Ungroup only) is implemented and targeted-tested, and Gate 3C (Group Delete only) is implemented and targeted-verified - both await explicit user approval. Gate 3B/3C excluded items (Lock/Unlock, Gate 4, toolbar redesign, centralized shortcut refactor) and P5-D-P5-H remain unauthorized.
Version: 1.0 (approved planning baseline)
Last updated: 2026-12-06
Final product name: **Relatix** (approved 2026-11-02)

This document is the permanent project memory. Its entries are updated after every completed task. Conversation history is not used for recovery; all information is stored here or in the other permanent documentation files.

---

## 1. Mission Status
- [x] Analyze requirements from the master instruction.
- [x] Propose detailed architecture.
- [x] Define project folder structure.
- [x] Identify dependencies and integration risks.
- [x] Prepare a phase-wise implementation plan.
- [x] Create project documentation (AGENTS.md, PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md).
- [x] Integrate the user's mandatory Interactive ER Diagram Editor requirement into all four documents (documentation only; no code).
- [x] Confirm final product name **Relatix** (2026-11-02).
- [x] Confirm the Interactive ER Diagram Editor as mandatory core functionality (2026-11-02).
- [x] Add mandatory PDF export and invalid-unsaved crash-recovery requirements to the planning documents (2026-11-02).
- [x] Final planning approval gate (approved 2026-11-03).
- [x] Phase 0 implementation, verification, and initial Git commit.
- [x] Phase 1 canonical schema and contract implementation.
- [x] Phase 2 semantic validation and deterministic SQL generation implementation, quality gate, and Git commit.
- [x] Phase 3 detailed planning and decision confirmation (2026-11-04; implementation not authorized).
- [x] Phase 3 Stage 1 contracts and domain boundary implementation, correction, and final verification (2026-11-04; independently reverified 2026-11-05).
- [x] Day 1 SQL mapping corrections and Phase 3 project persistence/API/IPC foundations (2026-11-21).
- [x] Day 2 canonical renderer schema operations, Manual Builder, Guided Wizard, validation/save integration, and verification (2026-11-21).
- [x] Day 3 Chen diagram core; Day 4 ELK layout; Day 5 interactive editor, bounded layout undo/redo, pin-aware relayout, and zoom/pan/fit (2026-11-21).
- [x] Day 6 manual save UX, debounced validation-gated autosave, unsaved-change guards, non-authoritative crash recovery, and final reliability correction (2026-11-21).
- [x] Day 7 current-state SVG, PNG, PDF, SQL, and JSON exports with Electron-native file writes and vector PDF printing (2026-11-21).
- [x] Day 8 manual-QA corrections for cumulative diagram drags, attribute/composite dragging, diamond label rendering, SQL naming/mapping correctness, SVG whitespace, recovery cleanup/availability, project navigation/refresh feedback, endpoint-aware cardinality labels, and visual-content viewBox bounds (2026-11-22).
- [x] Day 8 E2E regression correction for distinct save/refresh status locators, verified saved state, and New project reset behavior; full desktop E2E suite passed (2026-11-22).
- [x] Manual Builder validation-feedback correction for stale validation responses, Student add/create regression coverage, and actionable missing-requirement messages (2026-11-22).
- [x] Single-entity canvas drag viewBox stability correction, full automated verification, and manual desktop drag verification (2026-11-22).
- [x] Phase UI-Redesign-01 Diagram Workspace visual redesign with scoped dark workspace, tools/properties panels, responsive workspace layout, grid/snap/pan controls, selection indicators, and E2E layout geometry checks (2026-11-22).
- [x] Reference UI redesign Stage 2 shared foundation: purple-first dark design tokens, light/accent overrides, validated localStorage preferences, title bar, sidebar navigation, and reusable panel/button/chip/empty-state components (2026-11-22).
- [x] Reference UI redesign Stage 3 real-state splash overlay and Home dashboard with live schema/project statistics, validation state, recent projects, and real navigation actions (2026-11-22).
- [x] Reference UI redesign Stage 4 mode-selection screen and Guided Wizard restyle with left step rail, progress indicator, attribute table, Attribute Guide, and Cancel/Back/Next controls (2026-11-22).
- [x] Reference UI redesign Stage 5 diagram workspace toolbar, document tab, tools rail, properties header, status strip, purple diagram tokens, and persisted grid/snap preferences (2026-11-22).
- [x] Reference UI redesign Stage 6 project manager with searchable project library, revision details, current-project marking, and real open/create/refresh actions (2026-11-22).
- [x] Reference UI redesign Stage 7 SQL & schema view with real backend generation, schema JSON tab, validation issues, and SQL warnings (2026-11-22).
- [x] Reference UI redesign Stage 8 settings view with persisted theme/accent, diagram preferences, export defaults, and restore-defaults action (2026-11-22).
- [x] Reference UI redesign Stage 9 export workspace with real persisted SVG content options, compact/workspace variants, and one visible export control set (2026-11-22).
- [x] Reference UI redesign Stage 10 final verification: full automated suite, lint, typecheck, formatting, production build, and all six desktop E2E tests passed (2026-11-22).
- [x] Dark Theme diagram visibility fix: live SVG background is transparent only in Dark Theme; Light Theme and black-on-white exports are unchanged (2026-11-22).
- [x] Default startup page changed from Manual Builder to Home: fresh launch shows splash then Home; all navigation and project behavior preserved (2026-11-22).
- [x] SQL generation `INVALID_PAYLOAD` root cause fixed: `description: null` accepted as empty string for schema/project payloads; SQL view shows backend validation details; regression tests added (2026-11-23).

---

## 2. Folder Structure (Approved 2026-11-03)

```text
Relatix/
  AGENTS.md
  PROJECT_REQUIREMENTS.md
  ARCHITECTURE.md
  DEVELOPMENT_PROGRESS.md
  package.json
  tsconfig.json
  electron.vite.config.ts
  .gitignore
  .gitattributes
  LICENSE
  README.md
  resources/
    icons/
  scripts/
    dev.mjs
    generate-types.mjs
    check-contracts.mjs
    build-backend.ps1
    package.ps1
  src/
    main/
      index.ts, backend.ts, apiProxy.ts, ipc.ts, menu.ts, dialogs.ts, recovery.ts, paths.ts, logger.ts
    preload/
      index.ts, types.ts
    renderer/
      index.html, main.tsx
      app/
      domain/
        schema/, layout/, commands/, export/
      features/
        projects/, wizard/, manual-form/, validation/, diagram/, sql/, settings/
      services/
      store/
      components/ui/
      styles/
    shared/
      api/generated.ts
      fixtures/
  backend/
    pyproject.toml, requirements.lock
    relatix_backend/
      __init__.py, main.py
      api/, core/, domain/, rules/, validation/, sql/, storage/, scripts/
    tests/
      unit/, integration/, fixtures/
    build/
  tests/
    renderer/, contract/
  docs/
    images/
```

---

## 2a. Decision Tracking (Approved)

| ID | Decision | Status | Notes |
|---|---|---|---|
| D-01 | Binary relationships only in v1; model allows n-ary | **Approved 2026-11-02** | Validation blocks >2 endpoints; n-ary explicitly out of scope |
| D-02 | Weak entity scope: 1 identifying relationship to strong owner; partial keys dashed underline | **Approved 2026-11-02** | v1 scope; multiple owners and chains out of scope |
| D-03 | Relationship attributes supported in v1 on regular and identifying relationships | **Approved 2026-11-02** | Identifying-relationship attributes map to weak entity table; multivalued use weak-key helper tables |
| D-04 | Attribute SQL types: SQLite affinities, default TEXT, no length/precision in v1 | **Superseded 2026-11-22** | Superseded by D-18; legacy TEXT remains compatible |
| D-05 | Export formats: SVG (primary editable), mandatory PDF, PNG, JSON, SQL | **Approved 2026-11-02** | All five exports confirmed; PDF derived from vector print surface |
| D-06 | Layout ownership: ELK.js + SVG in renderer; validation/SQL/persistence in backend | **Approved 2026-11-03** | ADR-003 |
| D-07 | Transport security: main-process proxy, token never reaches renderer | **Approved 2026-11-03** | ADR-007 |
| D-08 | State management: Zustand store + snapshot-based undo/redo | **Approved 2026-11-03** | ADR-006, ADR-010 |
| D-09 | Python packaging runtime: 3.12/3.13 unless 3.14 proved compatible | **Approved 2026-11-03** | R-01 |
| D-10 | Application name: Relatix | **Approved** | Final name; approved 2026-11-02 |
| D-11 | Phase 3 API uses nested schema and layout properties | **Approved 2026-11-04** | Schema and layout remain separate and persist atomically |
| D-12 | Project ID and schema document ID remain separate | **Approved 2026-11-04** | Both are stable UUIDs; CRUD uses project ID |
| D-13 | Layout is a strict, versioned, dedicated contract | **Approved 2026-11-04** | Exact fields and coordinate conventions were finalized in Phase 3 Stage 1 as layout contract v1 |
| D-14 | Empty project creation is rejected | **Approved 2026-11-04** | Create and update require zero error-severity validation issues |
| D-15 | Project deletion is permanent and revision-checked | **Approved 2026-11-04** | Explicit UI confirmation; no soft delete |
| D-16 | Autosave and recovery journal remain later-phase work | **Approved 2026-11-04** | Phase 3 provides persistence foundations only |
| D-17 | Electron main controls close/quit coordination | **Approved 2026-11-04** | Renderer reports state and save result; Save/Discard/Cancel is explicit |
| D-18 | Semantic attribute data types and configuration | **Approved 2026-11-22** | VARCHAR/CHAR length, DECIMAL precision/scale, EMAIL semantic→VARCHAR(254), legacy TEXT preserved; supersedes D-04 |
| D-19 | Duplicate relationship display names allowed | **Approved 2026-11-22** | Relationships are identified by UUID; SCH003 retired; entity/attribute uniqueness preserved |
| D-20 | Explicit FK and UNIQUE key semantics | **Approved 2026-11-22** | Attributes may be primary/partial/foreign/unique/none; FK stores referenced entity/attribute/key and must be validated and emitted as SQL constraints |

---

## 2b. Proposed UI Design System v1.0 (Future Direction)

The following visual direction was accepted as a **proposed future UI direction only** on
2026-11-04. It does not change the approved v1 requirements or architecture. In
particular, the current approved documents still exclude custom color themes and dark mode.
Theme support requires separate requirements and architecture approval before implementation.

### Proposed theme system

- Light, Dark, and System themes are proposed.
- System is the proposed default and would follow the Windows appearance.
- Manual Light/Dark/System selection and preference persistence are proposed.
- Theme persistence implementation remains a future implementation detail.

### Proposed initial tokens

Light:

- Background: `#FFFFFF`
- Surface: `#F5F6F8`
- Primary text: `#242630`
- Accent: `#7558D9`

Dark:

- Background: `#191A20`
- Surface: `#23252D`
- Primary text: `#F0F0F4`
- Accent: `#9A82F0`

### Proposed typography and component style

- Primary font: Segoe UI.
- Headings: semibold; body: regular.
- Diagram labels remain clear and readable without oversized or decorative typography.
- Buttons remain compact with subtle corner radius.
- Inputs have clean borders and visible focus states.
- Sidebars, panels, dialogs, tabs, separators, and tooltips remain compact and informative.
- Avoid excessive rounded cards, glassmorphism, decorative gradients, unnecessary containers,
  generic AI-dashboard aesthetics, and whitespace that reduces useful workspace.

### Proposed editor layout

- Hybrid layout with a large central diagram canvas.
- Collapsible left tools panel.
- Contextual, collapsible right properties panel.
- Compact top toolbar.
- Optional bottom status bar.
- The canvas receives maximum available space.

### Diagram and theme separation

- UI accent colors must not automatically recolor diagram notation.
- Approved Chen notation and black-and-white default diagram/export styling remain unchanged.
- Any future dark application mode must preserve canvas and diagram contrast.
- Exported SVG, PNG, and PDF must remain readable and standalone.
- Selection, focus, and validation overlays remain excluded from exports.
- No diagram color-theme feature is proposed or approved by this entry.

### Proposed future UI decisions

The following require future UI implementation planning: exact token refinements, theme
preference persistence mechanism, navigation and panel behavior, toolbar grouping, spacing
and sizing, empty states, form presentation, validation and export dialog behavior,
accessibility details, dirty-state presentation, notifications, and diagram label/connector
readability treatment.

## 2c. Approved UI Specification v1.0 Planning Baseline (2026-11-04)

The approved Relatix UI Specification v1.0 is documented in
`UI_SPECIFICATION.md`. It records the required v1 navigation and workflows, the
hybrid editor direction, Chen notation, weak-entity rules, relationship
attributes, validation presentation, persistence and deletion flows, exports,
accessibility considerations, component responsibilities, and architecture
boundaries.

This is the approved planning baseline for UI work. Day 2 implemented the first
UI foundation: canonical renderer schema operations, Manual Builder, Guided
Wizard, validation display, and validation-gated project create/save integration.
Days 3–7 later implemented Chen rendering, ELK layout, the interactive editor,
persistence UX/recovery, and working export controls. The integrated UI is still
not the final full UI Specification v1.0 shell; remaining UI polish requires its
approved step.

Light / Dark / System theme support remains a future proposal only. System is
the proposed default, but themes are **not** an approved v1 requirement and
require separate requirements and architecture approval.

## 2d. Confirmed Requirement Changes (2026-11-02)

**Final application name: Relatix.** Approved by the user on 2026-11-02 and used consistently in documentation and implementation.

**Mandatory Interactive ER Diagram Editor.** Confirmed by the user as mandatory core functionality, not optional scope.

Documented behavior:
- Diagrams from the Guided Wizard and Manual Form Builder remain fully editable; no static image is used as the primary or editing surface.
- Entity, attribute, and relationship create/rename/edit/delete operations are mandatory, including strong/weak entities, all attribute kinds, primary/partial/none key status, identifying relationships, relationship attributes, cardinality 1:1/1:M/M:M, and optional/mandatory participation.
- Drag/reposition, relationship endpoint reassignment/connection adjustment, automatic connector updates, zoom, pan, and fit-to-screen are mandatory.
- Undo/redo covers schema and layout; save/reopen restores both schema and layout; unsaved changes invoke a Save / Discard / Cancel guard.
- The canonical schema is the single source of truth. Every manual edit updates it; validation, SQL, JSON, SVG, and all outputs use the edited schema.
- Invalid/disconnected relationships and inconsistent keys are prevented at edit time and validation. Save, autosave, and project creation require zero error-severity issues; warnings are allowed; the backend re-validates every write.
- This replaces the earlier draft-persistence decision: invalid schemas cannot be saved to the project database.

**Mandatory PDF export.** Confirmed in v1. PDF is generated from the current diagram's vector print surface, not a screenshot, and never replaces editable SVG as the primary export. Requirements: A4/Letter portrait/landscape, fit-to-page, white background, no selection/focus/validation overlays, fully offline.

**Invalid-unsaved crash recovery.** Invalid edits still cannot be saved to the project database. A separate non-authoritative, checksummed, atomically written journal under `userData/recovery` may preserve them across a crash. On restart the user must choose Review Recovery, Discard, or Later; nothing is auto-loaded or auto-merged. Review opens the last valid saved project plus recovered data as invalid-unsaved, and the normal validation gate and unsaved-changes guard apply. A valid explicit save or Discard clears the journal; if the journal is damaged or the base revision does not match, recovered data is read-only and cannot overwrite the last valid project.

Affected phases: 2 (validation/save gate and SQL warning catalog), 3 (write validation, close hooks), 4 (creation gate), 5 (connector-driven rendering), 6 (routing/readability, saved layout), 7 (full editor), 8 (save/autosave/unsaved guard, PDF export, crash recovery), 9 (packaged export verification), 10 (final PDF/crash-recovery verification).

---

## 3. Phase-Wise Implementation Plan

### Phase 0: Project Setup and Tooling (Approval Gate: final planning approval already granted 2026-11-03; requires separate explicit user authorization to start)
**Goal:** Init repo, tooling, scaffolds, contract tooling, packaging spike.

**Scope:**
- `git init`, `.gitignore`, base configs
- `package.json` scripts per AGENTS.md
- Electron + Vite/React/TypeScript scaffold (main/preload/renderer)
- FastAPI scaffold + health + token auth + config
- SQLite storage + migrations + `PRAGMA user_version`
- OpenAPI export, `openapi-typescript`, contract fixtures/check
- ESLint/TS/ruff/pytest/Vitest config
- PyInstaller spike + Electron Builder skeleton + sidecar lifecycle stub
- Placeholder tests

**Acceptance Criteria:**
- Dev can start window + backend health via proxy
- Tests run (placeholders)
- Contract generation produces types
- PyInstaller minimal sidecar build attempted; result recorded
- Python runtime decision recorded
- Git initialized

### Phase 1: Canonical Schema and Contract (Approval Gate: after Phase 0)
**Goal:** Pydantic canonical schema, generated TS types, contract fixtures.

**Scope:**
- Pydantic models for all elements, versions
- OpenAPI + TS generation
- Contract fixtures (backend + renderer)
- Contract tests
- Renderer domain operation scaffolds

**Acceptance Criteria:**
- Single source of truth in Pydantic
- Types generated from OpenAPI
- Fixtures pass both suites
- Versions enforced

### Phase 2: Rule Engine, Validation, and SQL Generation (Approval Gate: after Phase 1)
**Goal:** Authoritative validation + deterministic SQLite DDL.

**Scope:**
- Rule engine (RuleContext)
- Validation catalog/engine (single catalog, all codes)
- SQL generator with mappings, quoting, deterministic collision handling, warnings SQL001-SQL004 only
- Endpoints `/validate`, `/sql/generate`
- Golden SQL + in-memory SQLite execution tests

**Acceptance Criteria:**
- Errors block SQL and project writes; warnings allow both
- DDL executes in SQLite with expected constraints
- Deterministic byte-for-byte
- Warnings emitted as specified; SQL001-SQL004 are warnings only and no SQL-prefixed error codes exist
- Backend revalidates every project write and rejects error-severity issues

### Verified Completed Phase Record (2026-11-03)

Relatix is an offline-first Windows desktop application: Electron + React + TypeScript frontend, Python FastAPI/Pydantic backend, and SQLite foundation. Processing is deterministic and rule-based; no AI, LLM, pretrained model, remote service, telemetry, or network dependency is used.

**Phase 0 — Foundation**

- Electron/Vite/React/TypeScript shell and FastAPI sidecar established.
- SQLite initialization/migration foundation, OpenAPI export and generated-contract tooling established.
- Electron main owns the per-launch backend token and authenticated sidecar lifecycle.
- Renderer access is restricted to the allowlisted preload/main-process IPC proxy; backend binds to `127.0.0.1`.
- Python 3.13.17 was selected for packaging; PyInstaller sidecar and Windows Electron Builder preparation were verified.
- Phase 0 tests, lint, typecheck, contract checks, Electron build, packaging smoke checks, and security boundaries passed.

**Phase 1 — Core Domain Model and Canonical ER Schema**

- Canonical Pydantic v2 models cover `SchemaDocument`, entities, attributes, relationships, and binary relationship endpoints.
- Approved enums cover entity kind, attribute kind, key status, SQLite affinity, cardinality, and participation.
- Strict unknown-field rejection, supported schema-version enforcement, explicit UUID factories, missing-UUID rejection during parsing, deterministic JSON serialization, and round-trip fixtures are implemented.
- FastAPI OpenAPI components and generated TypeScript contracts are committed; no duplicate TypeScript schema semantics were introduced.

**Phase 2 — Semantic Validation Engine and Deterministic SQL Generation**

- Pure collision-safe `RuleContext` derives ownership, composite metadata, keys, weak ownership, cardinality summaries, and SQL mapping inputs.
- Validation catalog implemented: `SCH001–SCH008`, `ENT001–ENT006`, `ATTR001–ATTR007`, `REL001–REL006`, and warning-only `SQL001–SQL004`.
- Structured issues include severity, stable code, deterministic message, target kind/ID, endpoint index or occurrence location, related IDs, and exact deduplication identity.
- SCH008 enforces global uniqueness across entity, relationship, entity-attribute, and relationship-attribute IDs; `documentId` is excluded and duplicate occurrences retain owner/collection/index metadata.
- Authenticated `POST /api/v1/validate` returns semantic reports; structural payload failures remain HTTP 422.
- Authenticated `POST /api/v1/sql/generate` returns deterministic SQLite DDL and warnings, and blocks schemas containing error-severity issues.
- SQL tests cover deterministic output, SQLite execution, key/FK/table/column mapping, collision warnings, derived and multivalued attributes, and mandatory M:M participation warnings.
- Phase 2 verification at the time of completion: 50 backend tests passed; 92% overall backend coverage; 100% validation-engine coverage; 7 renderer/contract tests passed; Ruff, ESLint, TypeScript typecheck, OpenAPI contract checks, and Electron build passed. `git diff --check` passed. One existing Starlette/httpx deprecation warning remains. The Stage 1 suite supersedes these counts.

**Historical backend endpoint status at Phase 2 completion**

- `GET /api/v1/health`
- `POST /api/v1/validate`
- `POST /api/v1/sql/generate`

At Phase 2 completion, project CRUD and persistence repository operations were not
implemented. Day 1 later added the project APIs and repository; Day 6 added autosave,
crash recovery, and native close/quit Save/Discard/Cancel UX. The current API surface
is summarized in `RELATIX_SESSION_CHECKPOINT.md`, and current implementation status
is recorded in section 4 below.

### Phase 3: Persistence, Projects API, and Main Proxy (Approval Gate: after Phase 2)
**Goal:** Project CRUD, validation-gated saves, autosave readiness, secure transport, close/quit hooks.

**Historical status at Phase 3 planning time:** Stage 1 layout contract v1 was complete and independently verified; Stages 2–6 were pending. **Current status:** Stages 2–6 and later Day 2–Day 7 work were implemented as verified working-tree work, including SQLite repository/migrations, project APIs, main/preload allowlisting, renderer persistence boundary, main-controlled close/quit UX, diagram rendering/layout/editor, and export IPC/serializers.

**Scope:**
- Projects repo/migrations
- API endpoints CRUD with create/save validation gate
- Optimistic concurrency (revision)
- Electron main backend lifecycle + token + proxy
- Preload allowlist
- Renderer API client
- Dirty-state reporting and native close/quit Save / Discard / Cancel hooks

**Acceptance Criteria:**
- Create/list/open/save/delete projects
- Invalid schemas (error-severity issues) are rejected on create and save; warnings persist
- 409 on conflict
- Token never reaches renderer
- Backend binds 127.0.0.1 only
- Close/quit hook can query dirty state and abort close

**Approved Phase 3 planning decisions (2026-11-04):**
- **D1 — Nested schema and layout:** Project API payloads nest independent `schema` and `layout` properties; both persist atomically.
- **D2 — Separate identities:** Project identity and `schema.documentId` are separate stable UUIDs; CRUD uses the project ID.
- **D3 — Strict layout contract:** Layout uses a strict, versioned Pydantic contract; exact fields and coordinate conventions are finalized during contract design.
- **D4 — Reject empty projects:** Create and update require zero error-severity validation issues; warnings are allowed.
- **D5 — Permanent deletion:** Delete is permanent and requires an expected revision; no soft delete.
- **D6 — Autosave later:** Originally deferred beyond Phase 3; implemented in Day 6 with validation-gated debounced autosave and a separate checksummed recovery journal.
- **D7 — Main-controlled close/quit:** Electron main owns close/quit interception and Save / Discard / Cancel coordination.

**Phase 3 implementation plan (approved for implementation after separate authorization):**

**Objectives**
- Establish safe SQLite project persistence and project CRUD.
- Persist canonical schema and diagram layout separately.
- Enforce backend validation before project creation and saving.
- Add revision-based optimistic concurrency and secure Electron transport boundaries.
- Provide renderer persistence and dirty-state integration points without implementing later-phase UI.

**Included scope**
- Typed SQLite repository and sequential migrations.
- List, create, read/open, update/save, and permanent delete project APIs.
- Nested schema/layout request and response contracts.
- Strict versioned layout model.
- Validation-gated create/update behavior.
- Warning persistence and error rejection.
- Revision conflict handling and structured API errors.
- Main/preload project API allowlisting.
- Renderer project service/store persistence boundary.
- Dirty-state and main-controlled close/quit Save / Discard / Cancel integration.
- Unit, integration, contract, security, migration, and verification tests.

**Explicit exclusions**
- Guided Wizard, Manual Form Builder, and interactive diagram editor.
- ELK layout, layout reconciliation, SVG rendering, and exports.
- Full project dashboard or visual redesign.
- Autosave timers/debounce UX and crash-recovery journal.
- New dependencies or changes to Phase 0–2 behavior.

**Implementation stages and acceptance gates**
1. **Contracts and domain boundaries:** define project requests, summaries, full responses, strict layout models, revisions, timestamps, and errors; verify OpenAPI/generated TypeScript consistency and independent IDs.
2. **SQLite repository and migrations:** implement typed CRUD, deterministic JSON, parameterized SQL, short transactions, revision increments/conflicts, revision-checked deletion, and migration fixtures; verify round trips, atomicity, conflicts, deletion, and migration safety.
3. **Backend project APIs:** register authenticated CRUD routes, validate before persistence, map not-found/conflict/validation/storage failures, and preserve existing validation/SQL behavior; verify invalid writes leave the database unchanged and warning-bearing writes succeed.
4. **Electron main/preload integration:** extend only the project route/method allowlist, preserve token isolation, and forward structured errors; verify allowed requests, rejected routes, and token secrecy.
5. **Renderer persistence boundary:** add typed service/store operations, separate project/document IDs, saved revision and snapshot tracking, dirty-state calculation, save statuses, and conflict/validation handling; verify failed saves preserve edits.
6. **Main-controlled close and quit:** request renderer state, coordinate Save / Discard / Cancel, prevent close after failed/canceled saves, and handle renderer unavailability explicitly; verify all close outcomes.
7. **Full verification and documentation:** run backend/renderer tests, lint, typecheck, contract checks, Electron build, security checks, migration tests, and `git diff --check`; update the handoff with results.

**Anticipated file changes**
- Existing: `backend/relatix_backend/main.py`, `backend/relatix_backend/api/errors.py`, `backend/relatix_backend/storage/database.py`, `backend/relatix_backend/storage/migrations.py`, `src/main/apiProxy.ts`, `src/main/ipc.ts`, `src/main/index.ts`, `src/preload/index.ts`, `src/preload/types.ts`, `src/shared/api/openapi.json`, `src/shared/api/generated.ts`, `DEVELOPMENT_PROGRESS.md`, and `RELATIX_SESSION_CHECKPOINT.md`.
- New: `backend/relatix_backend/domain/projects.py`, `backend/relatix_backend/storage/projects_repo.py`, `backend/relatix_backend/api/projects.py`, `backend/tests/unit/test_projects_repo.py`, `backend/tests/integration/test_projects_api.py`, `tests/contract/projectFixtures.test.ts`, `tests/renderer/projectService.test.ts`, and `tests/renderer/projectStore.test.ts`.

**Test strategy**
- Repository unit tests for CRUD, serialization, revisions, conflicts, exceptions, and migrations.
- API integration tests for authentication, CRUD round trips, validation-gated writes, warnings, conflicts, deletion, and unchanged Phase 2 endpoints.
- Contract tests for OpenAPI routes, generated types, payloads, responses, and error envelopes.
- Renderer and IPC tests for service requests, store transitions, dirty state, save failures, conflicts, close decisions, and token isolation.
- Security and performance checks for allowlists, parameterized SQL, bounded transactions, summary-only list responses, and preservation of local edits after failures.

### Phase 3 Stage 1: Contracts and Domain Boundary — Complete (2026-11-04; reverified 2026-11-05)

Stage 1 implemented and verified the approved Layout Contract v1 boundary only. It did
not start SQLite persistence, project CRUD, IPC integration, renderer persistence,
lifecycle handling, autosave, recovery, or any later stage.

**Completed**

- Strict, versioned Pydantic layout models with bounded finite numeric fields.
- Cross-schema validation for layout identity, canonical element references, ownership,
  connector pairs, composite parent-child routes, relationship endpoint direction, and
  binary relationship route completeness.
- Bidirectional element connector handling with normalized duplicate-route identity.
- Required relationship bounds and optional entity/attribute bounds.
- Deterministic layout serialization that preserves absent optional bounds.
- OpenAPI registration and regenerated TypeScript contracts.
- Corrected OpenAPI-to-TypeScript generation with
  `defaultNonNullable: false`, preserving required versus optional and nullable versus
  non-nullable property semantics.
- Regression coverage for layout boundaries, connector behavior, serialization, and
  TypeScript property optionality.

**Verification**

- Backend tests: 89 passed.
- Renderer/contract tests: 9 passed.
- OpenAPI generation: passed.
- Contract consistency: passed.
- TypeScript typecheck: passed.
- ESLint: passed.
- Ruff: passed.
- `git diff --check`: passed.
- Repeated TypeScript generation produced identical SHA-256 hashes.
- One pre-existing Starlette/httpx deprecation warning remains.

**Historical boundary after reverification**

Stage 1 is complete, its documentation has been reconciled, and it has been independently
reverified. The approved full-scope audit and acceleration plan are complete. Later
persistence foundation work was authorized and completed on 2026-11-21; subsequent Day 2–Day 7
work implemented the wizard/forms, diagram core, layout, editor, persistence UX, recovery, and
working exports. Current status is recorded in section 4 below.

**Unresolved technical details**
- Exact internal class/function names and existing-file integration points must follow repository conventions when implementation is authorized.
- Close/quit IPC timeout and renderer-unavailable handling require implementation-level specification while preserving D7; they are not new product decisions.

### Phase 4: Wizard and Manual Form Builder (Approval Gate: after Phase 3)
**Goal:** Both inputs produce canonical schema.

**Scope:**
- Wizard flow with review
- Manual Form Builder
- Shared schema summary/issues
- Domain operations wired to store
- Equivalence tests

**Acceptance Criteria:**
- Equivalent inputs produce deep-equal canonical schemas
- Validation shown in context
- Wizard/manual project creation uses the same validation gate as save
- Both input methods route their completed schema into the mandatory editor; no frozen diagram
- Keyboard accessible

### Phase 5: Diagram Core - Shapes, Connectors, Text (Approval Gate: after Phase 4)
**Goal:** SVG notation per requirements.

**Scope:**
- Shape components for all constructs
- Schema-driven connectors (lines/polylines/paths), double participation lines
- Border anchoring, automatic connector updates, label collision handling
- Labels, cardinality, underlines (solid/dashed)
- Composite connectors
- Style tokens, no rounded entities
- Selection overlays excluded from exports
- Export serialization scaffold

**Acceptance Criteria:**
- All constructs render as real SVG
- No img/foreignObject/static diagram surface
- Sharp corners
- Correct notation
- Connectors cannot exist without canonical endpoints
- Connector/label shapes update after schema/layout changes

### Phase 6: Layout Engine (ELK + Attribute Placement) (Approval Gate: after Phase 5)
**Goal:** Automatic layout.

**Scope:**
- ELK core layout for entities/relationships
- Deterministic attribute placement + collision pass
- Connector routing/readability pass and label reservation
- Layout merge/reconcile by IDs; saved layout authoritative on reopen
- Pins, auto-arrange, reset
- Determinism tests

**Acceptance Criteria:**
- Layout preserves schema
- Positions keyed by IDs
- Renames don't reset positions
- Deterministic outputs
- Reopening does not silently overwrite saved layout
- Connectors avoid unrelated nodes where practical

### Phase 7: Interactive Editor, Undo/Redo, Zoom/Pan (Approval Gate: after Phase 6)
**Goal:** Full mandatory editor UX.

**Scope:**
- Selection; entity add/rename/retype/delete with cascade guard
- Attribute add/rename/kind/key/parent/data-type editing with guards
- Relationship add/edit/delete; endpoint reassignment and reconnect handles; cardinality summary + per-endpoint edits; participation; identifying relationships; relationship attributes
- Connect/disconnect with confirmation/undo
- Drag/reposition; connector auto-update
- Zoom, pan, fit-to-screen; keyboard equivalents
- Snapshot undo/redo (cap 100) for schema and layout
- Validation issue click-to-select
- Keyboard accessibility and focus/selection states

**Acceptance Criteria:**
- All required entity, attribute, and relationship edits work
- Dangling relationships and invalid keys are rejected at edit time
- All schema and layout operations undoable/redoable
- Drag positions persisted; names don't reset positions
- Layout regeneration without losing schema
- Fit-to-screen works within approved zoom bounds
- Focus/selection accessible
- Generated diagram remains fully editable after both input methods

### Phase 8: Exports, Crash Recovery, and Persistence UX (Approval Gate: after Phase 7)
**Goal:** SVG/PNG/PDF/JSON/SQL exports, validation-gated save/autosave, invalid-unsaved crash recovery, unsaved-changes guard.

**Scope:**
- Standalone SVG export
- PNG rasterization
- Mandatory PDF export: renderer print surface + main `printToPDF`, A4/Letter, portrait/landscape, fit-to-page, no overlays
- JSON export
- SQL export (blocked on errors)
- Save/autosave validation gate, invalid-unsaved status, issue panel
- Save/reopen restores schema and layout
- Non-authoritative recovery journal: atomic checksummed writes under `userData/recovery`, startup Review/Discard/Later prompt, base-revision/checksum checks, read-only fallback, no auto-load or auto-merge
- Unsaved-changes guard: Save / Discard / Cancel on switch/close/quit
- Conflict recovery UX
- Native dialogs

**Acceptance Criteria:**
- SVG editable in standard tools
- PNG at selectable scales
- PDF opens in standard viewers, matches the current diagram, uses the selected A4/Letter page and orientation, fits without clipping, excludes overlays, and works offline
- JSON roundtrip
- SQL exported only when valid
- Error-severity issues block manual save and autosave; warnings allow saves
- Backend rejects invalid writes even when called directly
- Reopening restores last saved schema and layout
- A simulated crash with invalid edits leaves the project database unchanged; the recovery prompt appears; recovered data is never auto-merged or auto-saved; invalid recovery data cannot be saved until validation passes
- Unsaved changes cannot be discarded without an explicit user decision
- Canceled/invalid Save leaves state intact

### Phase 9: Packaging and Integration Testing (Approval Gate: after Phase 8)
**Goal:** Windows installer, sidecar packaging, smoke tests.

**Scope:**
- PyInstaller sidecar packaging
- Electron Builder NSIS
- Lifecycle hardening
- Clean VM smoke tests
- Logging/diagnostics
- Documentation updates

**Acceptance Criteria:**
- Offline installer works
- No orphan processes
- All exports, including PDF, work packaged
- Tests/lint/typecheck pass

### Phase 10: Polish, Performance, Final Verification (Approval Gate: final approval)
**Goal:** Performance/budget checks, accessibility, final docs.

**Scope:**
- Performance profiling vs budgets (editing, zoom/pan/fit, connector routing)
- Accessibility audit
- Error messages/actionability, especially invalid-unsaved and guard dialogs
- Mandatory editor end-to-end verification from both input methods
- Save gate, reopen restore, and unsaved-changes guard verification
- PDF export verification in a standard viewer and packaged build
- Crash-recovery verification: journal integrity, explicit prompt, last valid project unchanged, no auto-merge, validation-gated recovery save
- Documentation completeness
- Final test suite run
- Release readiness check

**Acceptance Criteria:**
- Meets NFR budgets
- All acceptance criteria satisfied
- Every mandatory editor operation verified from wizard- and form-created projects
- Invalid edits cannot be saved; warnings allow saves; backend re-validates
- Reopen restores schema and layout; unsaved guard offers Save/Discard/Cancel
- PDF export and invalid-unsaved crash recovery verified end to end
- Docs complete and current

---

## 4. Current Status

**Reference UI Redesign Status (2026-11-22):** Stages 2–10 are complete and verified. This status supersedes older Day 8 wording retained below as history.

**Capability Amendment Status (2026-11-23):** Phase 2 (duplicate relationship names, D-19), Phase 3 (explicit FK/UNIQUE, D-20), and Phase 4 (semantic data types, D-18) are complete, verified, and officially approved.

**Phase 5 Capability Program Status (2026-11-23, updated 2026-11-26):** The user approved the P5-A through P5-H capability program with phased implementation and verification gates. **P5-A is user-verified and approved. P5-B straight connector behaviour has been manually verified and approved by the user. P5-C is approved** with decisions: (1) backward-compatible optional layout metadata for Lock/Group, no DB migration; (2) keep Connector and Note tools in a separate "Other / Utilities" toolbar group; (3) keep Undo/Redo limited to currently supported layout history; do not redesign unified schema history in P5-C. **Gate 2 (Group Movement + Duplicate) is implemented and awaiting user approval. Gate 3A (Copy/Cut/Paste) is officially closed by user approval. Gate 3B (Group/Ungroup only) is implemented and targeted-tested, awaiting explicit user approval before any Gate 3B-excluded work or Gate 4.** Trash/D-15 soft-delete is approved in principle but not authorized in P5-A/P5-B/P5-C. Lock/group metadata must remain separate from ER schema semantics, preferably in layout/project presentation data; no DB migration. Schema-affecting P5-C operations are not claimed undoable unless actually supported by existing history.

**P5-A Selection Foundation (complete, user-verified/approved 2026-11-23):** Implemented Ctrl/Shift multi-select, marquee selection, Escape clear, Ctrl+A Select All, selection visuals, and related tests.

**P5-B Smart Connector Routing (implemented/corrected 2026-11-23/2026-11-26; manually verified and approved by user 2026-11-26):** Universal straight connectors for ALL Chen connector types (entity-attribute, entity-relationship, relationship-entity, relationship-attribute): exactly 2 boundary points `[start,end]`, no intermediate routing points, no bends/curves/elbows/orthogonal/collision-avoidance routing. Boundary endpoints: entity rectangle distributed side anchor on boundary; attribute ellipse boundary intersection via `ellipseBoundaryPoint`; relationship diamond boundary intersection via `diamondBoundaryPoint`. Deterministic direction-aware anchor distribution preserved; crossings remain straight. `syncChenLayout` recomputes all connector points from current geometry. Relationship/cardinality/role-label semantics preserved.

**Current Phase:** Phase 5 Capability Program - **P5-B manually verified and approved. P5-C Gate 3A is officially closed. Gate 3B (Group/Ungroup only), Gate 3C (Group Delete only), and Gate 4 (Lock/Unlock only) are implemented and targeted-verified, awaiting explicit user approval. Gate 5 (Visual Lock Indicator only) is implemented and targeted-verified, awaiting explicit user approval. Gates 6-7 blocked pending approvals.**

**Last Completed Task:** P5-C Gate 5 (Visual Lock Indicator only). Added subtle monochrome, non-interactive canvas lock indicators for locked entity, relationship, and attribute shapes using existing `lockedElementIds` layout metadata; indicators include accessible `Locked element` title, update immediately after lock/unlock, and remain correct through layout sync/save-reopen/undo-redo. Export serialization unchanged and editor-only lock indicators excluded from SVG/PNG/PDF exports. No schema/relationship semantics, toolbar, shortcut, or Gate 6+ changes.

**Files Created/Modified (P5-C Gate 3C):** `src/renderer/store/schemaEditorStore.ts`, `src/renderer/features/diagram/useDiagramInteractions.ts`, `src/renderer/features/diagram/DiagramPanel.tsx`, `src/renderer/features/diagram/DiagramInspector.tsx`, `src/renderer/app/styles/globals.css`, `src/renderer/domain/schema/operations.ts`, `tests/renderer/grouping.test.ts`, `tests/renderer/diagramEditor.test.tsx`, `DEVELOPMENT_PROGRESS.md`.

**Files Created/Modified (P5-C Gate 4):** `backend/relatix_backend/domain/layout.py`, `src/shared/api/openapi.json`, `src/shared/api/generated.ts`, `src/renderer/domain/layout/chen.ts`, `src/renderer/store/schemaEditorStore.ts`, `src/renderer/features/diagram/useDiagramInteractions.ts`, `src/renderer/features/diagram/DiagramInspector.tsx`, `src/renderer/features/diagram/DiagramPanel.tsx`, `tests/renderer/locking.test.ts` (new), `tests/renderer/schemaEditorStore.test.ts`, `DEVELOPMENT_PROGRESS.md`.

**Files Created/Modified (P5-C Gate 5):** `src/renderer/features/diagram/shapes/ChenShapes.tsx`, `src/renderer/features/diagram/ChenDiagram.tsx`, `src/renderer/app/styles/globals.css`, `tests/renderer/ChenDiagram.test.tsx`, `tests/renderer/locking.test.ts`, `tests/renderer/exportDocuments.test.ts`, `DEVELOPMENT_PROGRESS.md`.

**Remaining Work:**

- User approval of P5-C Gate 3B, Gate 3C, Gate 4, and Gate 5; proceed only after explicit approval.
- Gates 6-7 remain blocked pending approvals: toolbar/UI layout, centralized shortcuts, full Gate 7 verification.
- Manual visual comparison of the redesigned Diagram Workspace against the supplied reference image; the image was not visually inspectable by the assistant in this session.
- Packaged export verification, packaging, final installer validation, and final release verification remain out of scope until separately approved.

**Next Step:** Stop after Gate 5 report. Await explicit user approval before Gate 6 or any excluded work. Do not begin toolbar redesign, centralized shortcut refactor, or later gates.

**Known Issues:** Existing Starlette/httpx test dependency emits one deprecation warning. P5-A background left-drag in Select mode starts marquee selection; pan remains available via Pan tool and middle-mouse drag. P5-C Gate 2 adds multi-select group movement and Ctrl/Cmd+D duplicate; Gate 3A adds Ctrl/Cmd+C/X/V copy/cut/paste; Gate 3B adds Ctrl/Cmd+G/Ctrl/Cmd+Shift+G group/ungroup and group-aware selection with explicit member drill-in. Gate 3C adds whole-group Delete/Backspace confirmation and group-delete store/UI flow. Gate 4 adds lock metadata and enforcement (move/resize/edit/delete blocked for locked elements; copy allowed, cut blocked, paste/duplicate create unlocked copies; group/ungroup blocked when locked members involved; lock state preserved in layout/group metadata). Duplicate/copy/cut/paste/group delete remain schema-affecting and are not undoable in current layout-only history (per P5-C decision 3). Group/Ungroup and lock toggles are layout-only and undoable through existing layout history. Gate 5 adds subtle non-interactive canvas lock indicators on locked shapes; inspector continues to show lock state and blocked feedback. Centralized shortcut system, toolbar redesign, search, and project trash are not implemented. Packaged-installer/export verification remains out of scope.

**Tests Run (P5-C Gate 5, 2026-11-26):** `npm run test:renderer -- tests/renderer/locking.test.ts tests/renderer/ChenDiagram.test.tsx tests/renderer/exportDocuments.test.ts tests/renderer/diagramEditor.test.tsx tests/renderer/DiagramWorkspace.test.tsx tests/renderer/chenLayout.test.ts tests/renderer/exportService.test.ts` passed - 7 files, 100 tests passed. `npm run typecheck` passed. `npm run lint` passed (`All checks passed!`). `npx prettier --check "src/renderer/features/diagram/shapes/ChenShapes.tsx" "src/renderer/features/diagram/ChenDiagram.tsx" "src/renderer/app/styles/globals.css" "tests/renderer/ChenDiagram.test.tsx" "tests/renderer/locking.test.ts" "tests/renderer/exportDocuments.test.ts"` initially reported `ChenShapes.tsx` and `ChenDiagram.test.tsx` needed formatting; `npx prettier --write` fixed them; recheck passed. Backend tests not run (no backend files changed). Not rerun: full renderer suite, build, E2E.

**Tests Run (P5-C Gate 4, 2026-11-26):** `npm run test:renderer -- tests/renderer/locking.test.ts tests/renderer/grouping.test.ts tests/renderer/diagramEditor.test.tsx tests/renderer/schemaEditorStore.test.ts tests/renderer/duplicateSelection.test.ts tests/renderer/diagramClipboard.test.ts tests/renderer/layoutHistory.test.ts tests/renderer/chenLayout.test.ts tests/renderer/DiagramWorkspace.test.tsx` passed - 9 files, 99 tests passed. `npm run typecheck` passed. `npm run lint` passed (`All checks passed!`). `npx prettier --check "src/renderer/store/schemaEditorStore.ts" "src/renderer/features/diagram/useDiagramInteractions.ts" "src/renderer/features/diagram/DiagramInspector.tsx" "src/renderer/features/diagram/DiagramPanel.tsx" "src/renderer/domain/layout/chen.ts" "src/shared/api/openapi.json" "src/shared/api/generated.ts" "tests/renderer/locking.test.ts" "tests/renderer/schemaEditorStore.test.ts"` initially reported `schemaEditorStore.ts` and `DiagramInspector.tsx` needed formatting; `npx prettier --write` fixed them. `backend\.venv\Scripts\python.exe -m ruff format --check backend/relatix_backend/domain/layout.py` passed (1 file already formatted). Not rerun: backend pytest, full renderer suite, build, E2E.

**Tests Run (P5-C Gate 3C, 2026-11-26):** `npm run test:renderer -- tests/renderer/grouping.test.ts tests/renderer/diagramEditor.test.tsx tests/renderer/schemaEditorStore.test.ts tests/renderer/duplicateSelection.test.ts tests/renderer/diagramClipboard.test.ts tests/renderer/layoutHistory.test.ts tests/renderer/chenLayout.test.ts tests/renderer/DiagramWorkspace.test.tsx` passed - 8 files, 91 tests passed. `npm run typecheck` initially failed in `tests/renderer/grouping.test.ts` (`state.layout.entities` possibly undefined); fixed with a null-safe map and reran `npm run typecheck` - passed. `npm run lint` passed (`All checks passed!`). `npx prettier --check "src/renderer/store/schemaEditorStore.ts" "src/renderer/features/diagram/useDiagramInteractions.ts" "src/renderer/features/diagram/DiagramPanel.tsx" "src/renderer/features/diagram/DiagramInspector.tsx" "src/renderer/app/styles/globals.css" "tests/renderer/grouping.test.ts" "tests/renderer/diagramEditor.test.tsx"` passed. Not rerun: backend pytest, full renderer suite, build, E2E.

**Tests Run (P5-C Gate 3C unsafe-delete message fix, 2026-11-26):** `npm run test:renderer -- tests/renderer/grouping.test.ts tests/renderer/diagramEditor.test.tsx tests/renderer/schemaEditorStore.test.ts tests/renderer/duplicateSelection.test.ts tests/renderer/diagramClipboard.test.ts tests/renderer/layoutHistory.test.ts tests/renderer/chenLayout.test.ts tests/renderer/DiagramWorkspace.test.tsx` passed - 8 files, 92 tests passed. `npm run typecheck` passed. `npm run lint` passed (`All checks passed!`). `npx prettier --check "src/renderer/domain/schema/operations.ts" "src/renderer/store/schemaEditorStore.ts" "src/renderer/features/diagram/DiagramPanel.tsx" "src/renderer/features/diagram/useDiagramInteractions.ts" "src/renderer/features/diagram/DiagramInspector.tsx" "src/renderer/app/styles/globals.css" "tests/renderer/grouping.test.ts" "tests/renderer/diagramEditor.test.tsx" "DEVELOPMENT_PROGRESS.md"` initially reported `tests/renderer/diagramEditor.test.tsx` needed formatting; `npx prettier --write "tests/renderer/diagramEditor.test.tsx"` fixed it; recheck passed. Not rerun: backend pytest, full renderer suite, build, E2E.

**Tests Run (P5-C Gate 3B, 2026-11-26):** `npm run test:renderer -- tests/renderer/grouping.test.ts tests/renderer/diagramEditor.test.tsx tests/renderer/schemaEditorStore.test.ts tests/renderer/duplicateSelection.test.ts tests/renderer/diagramClipboard.test.ts tests/renderer/layoutHistory.test.ts tests/renderer/chenLayout.test.ts` passed - 7 files, 81 tests passed. `npm run typecheck` passed. `npm run lint` passed (`All checks passed!`). `npx prettier --check src/renderer/domain/schema/types.ts src/renderer/domain/layout/chen.ts src/renderer/store/schemaEditorStore.ts src/renderer/features/diagram/useDiagramInteractions.ts src/renderer/features/diagram/ChenDiagram.tsx src/renderer/domain/layout/serializeChenSvg.ts src/renderer/app/styles/globals.css tests/renderer/grouping.test.ts tests/renderer/diagramEditor.test.tsx src/shared/api/openapi.json src/shared/api/generated.ts` initially reported 4 files needing formatting; `npx prettier --write src/renderer/store/schemaEditorStore.ts src/renderer/features/diagram/ChenDiagram.tsx src/renderer/domain/layout/serializeChenSvg.ts tests/renderer/grouping.test.ts` fixed them. `backend\.venv\Scripts\python.exe -m ruff format --check backend/relatix_backend/domain/layout.py backend/relatix_backend/domain/openapi.py` reported `layout.py` needed formatting (pre-existing style in touched file); `backend\.venv\Scripts\python.exe -m ruff format backend/relatix_backend/domain/layout.py` reformatted it; recheck passed (2 files already formatted). Not rerun: backend pytest, full renderer suite, build, E2E. Regression coverage included Gate 3A clipboard tests, Gate 2 duplicate tests, P5-A/P5-B diagram interaction and Chen layout tests, layout history tests, and schema editor store tests.

**Tests Run (P5-B final universal straight connector correction, 2026-11-26):** `npm run test:renderer -- tests/renderer/chenLayout.test.ts tests/renderer/diagramEditor.test.tsx` passed — 2 files, 39 tests passed. `npm run typecheck` passed. `npm run lint` passed. `npx prettier --check "src/renderer/domain/layout/chen.ts" "tests/renderer/chenLayout.test.ts" "DEVELOPMENT_PROGRESS.md"` passed. `npm run test:renderer` passed — 30 files, 196 tests passed. Backend tests not run (no backend affected). `npm run test:e2e` — **5 passed, 1 failed** (35.9s). Failure: `crash recovery preserves the last valid project and blocks invalid saves` — strict-mode violation `getByRole('button', { name: 'Review recovered edits' })` resolved to 2 elements; unrelated to P5-B connector routing files.

**Tests Run (P5-B final overlap correction, 2026-11-26):** `npm run test:renderer -- tests/renderer/chenLayout.test.ts tests/renderer/diagramEditor.test.tsx` passed — 2 files, 35 tests passed. `npm run typecheck` passed. `npm run lint` passed. `npx prettier --check src/renderer/domain/layout/chen.ts tests/renderer/chenLayout.test.ts` passed. `npm run test:renderer` passed — 30 files, 192 tests passed. Backend tests not run (no backend affected). `npm run test:e2e` not rerun in that pass; previously observed unrelated crash-recovery locator failure remained.

**Tests Run (P5-B correction, 2026-11-26, earlier pass):** `npm run test:renderer -- tests/renderer/chenLayout.test.ts tests/renderer/diagramEditor.test.tsx` passed — 2 files, 33 tests passed. `npm run typecheck` passed. `npm run lint` passed. `npx prettier --check src/renderer/domain/layout/chen.ts tests/renderer/chenLayout.test.ts DEVELOPMENT_PROGRESS.md` passed. `npm run test:renderer` passed — 30 files, 190 tests passed. `npm run test:backend` passed — 112 passed, 1 existing Starlette/httpx deprecation warning. `npm run test:e2e` — 5 passed, 1 failed (48.8s), unrelated crash-recovery locator strict-mode violation.

**Tests Run (P5-B initial, 2026-11-23, historical):** `npm run test:renderer -- tests/renderer/chenLayout.test.ts tests/renderer/diagramEditor.test.tsx` passed — 2 files, 28 tests passed. `npm run test:renderer -- tests/renderer/chenLayout.test.ts` passed — 1 file, 10 tests passed. `npm run typecheck` passed. `npm run lint` passed. `npx prettier --check src/renderer/domain/layout/chen.ts src/renderer/domain/layout/svgGeometry.ts tests/renderer/chenLayout.test.ts` passed. `npm run test:renderer` passed — 30 files, 187 tests passed. `npm run test:backend` passed — 112 passed, 1 existing Starlette/httpx deprecation warning. Not run: e2e/build/package.

**Tests Run (P5-A, 2026-11-23, historical):** `npm run test:renderer -- tests/renderer/diagramEditor.test.tsx` passed — 1 file, 20 tests passed. `npm run test:renderer -- tests/renderer/DiagramWorkspace.test.tsx tests/renderer/App.test.tsx tests/renderer/diagramEditor.test.tsx` passed — 3 files, 40 tests passed. `npm run typecheck` passed. `npm run lint` passed. `npx prettier --check <touched files>` passed. `npm run test:renderer` passed — 30 files, 185 tests passed. `npm run test:backend` passed — 112 passed, 1 existing Starlette/httpx deprecation warning.
**Files Created/Modified:** Day 8 touched `ARCHITECTURE.md`, `backend/relatix_backend/sql/naming.py`, `backend/relatix_backend/sql/generator.py`, `backend/tests/unit/test_sql_generator.py`, `src/main/recoveryJournal.ts`, `src/renderer/app/App.tsx`, `src/renderer/domain/layout/chen.ts`, `src/renderer/domain/layout/elk.ts`, `src/renderer/domain/layout/pins.ts`, `src/renderer/domain/layout/serializeChenSvg.ts`, `src/renderer/domain/layout/viewport.ts`, `src/renderer/domain/recovery.ts`, `src/renderer/domain/schema/selectors.ts`, `src/renderer/features/diagram/ChenDiagram.tsx`, `src/renderer/features/diagram/DiagramPanel.tsx`, `src/renderer/features/diagram/useDiagramInteractions.ts`, `src/renderer/features/diagram/shapes/ChenShapes.tsx`, `src/renderer/features/recovery/RecoveryPrompt.tsx`, `src/renderer/store/recoveryStore.ts`, `src/renderer/store/schemaEditorStore.ts`, `tests/e2e/relatix.spec.ts`, and new/updated tests under `tests/renderer/` including `recoveryJournal.test.ts`, `recoveryReliability.test.ts`, `recoveryAvailability.test.ts`, `App.test.tsx`, `pins.test.ts`, `diagramEditor.test.tsx`, `viewport.test.ts`, `chenLayout.test.ts`, `elkLayout.test.ts`, `ChenDiagram.test.tsx`, `exportDocuments.test.ts`, and `exportService.test.ts`. The E2E status/reset correction modified `src/renderer/app/App.tsx`, `tests/renderer/App.test.tsx`, `tests/e2e/relatix.spec.ts`, and `DEVELOPMENT_PROGRESS.md`. The Manual Builder correction specifically modified `src/renderer/store/schemaEditorStore.ts`, `src/renderer/app/App.tsx`, `tests/renderer/schemaEditorStore.test.ts`, `tests/renderer/ManualBuilder.test.tsx`, `tests/renderer/App.test.tsx`, and `DEVELOPMENT_PROGRESS.md`. The single-entity drag correction specifically modified `src/renderer/domain/layout/viewport.ts`, `src/renderer/features/diagram/useDiagramInteractions.ts`, `src/renderer/features/diagram/DiagramPanel.tsx`, `tests/renderer/diagramEditor.test.tsx`, `tests/renderer/viewport.test.ts`, and `DEVELOPMENT_PROGRESS.md`. No new dependency, canonical schema/Pydantic change, OpenAPI/generated contract change, backend change, commit, reset, stash, clean, or discard was introduced for either correction.

**Recovery Decision:**
 The recovery journal is intentionally not project data. It records the project ID, project name, base revision, schema/layout versions, raw schema/layout, validation summary, timestamp, SHA-256 checksum, and monotonic journal sequence; writes are atomic via temp-file replacement. Intact matching entries may be reviewed into the editor as unsaved work, including unsaved drafts with no saved project. Stale, missing, or corrupt entries are read-only until discarded or explicitly saved after validation; a newer saved revision is never overwritten.

**Blocked On:** Manual visual comparison against the supplied reference image, manual UI verification, actual application export testing, packaged export verification, packaging, final installer validation, and final release verification remain out of scope until separately approved.


### Historical End-of-Day Status (2026-11-05; superseded by current status above)

**Completed today**
- Reconciled Stage 1 documentation with the verified working-tree state.
- Reran the full quality gate: 89 backend tests, 9 renderer/contract tests, lint, typecheck, contract check, Electron build, and `git diff --check`.
- Completed the full-scope feature audit and November 5–8 feasibility assessment.
- Completed this end-of-day documentation update.
- No application source code was changed.

**Partial**
- Phases 0–2 are implemented and committed; Phase 2 has the documented SQL correctness gaps that must be fixed before release.
- Phase 3 Stage 1 is complete and independently reverified but remains uncommitted (12 modified paths, 3 untracked paths).
- 25 of 112 functional requirements are partial; 71 are not started.

**Pending**
- User decision on the release path and schedule.
- Separate authorization for Phase 3 Stage 2.
- All later Phase 3 stages, Phases 4–10, the Phase 2 SQL corrective work, and final release verification.
- No commit, staging, or history change was requested or performed.

### Full-Scope Audit Snapshot (2026-11-05)

- Functional requirements audited: 112 (`FR-WIZ`, `FR-FORM`, `FR-SCHEMA`, `FR-RULES`, `FR-VALID`, `FR-DIAGRAM`, `FR-LAYOUT`, `FR-EDIT`, `FR-SQL`, `FR-EXPORT`, `FR-PERSIST`, `FR-PACK`).
- Status: 16 done, 25 partial, 71 not started.
- Fully implemented surfaces: canonical schema model, rule context, validation catalog, most deterministic SQL generation, layout contract v1, secure backend foundation, and SQLite migration foundation.
- Missing user-facing surfaces: wizard, manual form builder, all diagram rendering, ELK layout, editor interactions, projects UI, persistence/CRUD, autosave/recovery, all exports, and release packaging.
- Critical path: Stage 2 persistence/API -> shared domain operations and stores -> SVG shapes/connectors -> ELK layout -> editor -> persistence UX and exports -> packaging/E2E.
- A complete approved-scope release by 2026-11-08 is not feasible without reducing approved features or skipping required verification. The safe accelerated plan should target an integrated vertical slice by 2026-11-08 and a full release on a later date, or add substantial parallel capacity.

### Environment at Planning Time
- Working directory: `[LOCAL_PATH_REDACTED]`
- Repository state: Git repository initialized on `master`; Phase 0, Phase 1, and Phase 2 commits exist; Phase 3 Stage 1 code and documentation remain uncommitted in the working tree, with no files staged
- Node.js: v24.11.0
- npm: 11.6.1
- Host Python: 3.14.2
- Selected packaging Python: 3.13.17; PyInstaller 6.22.3 build completed successfully
- Git: 2.51.2.windows.1
- Platform: win32, Windows-first x64
- Dependencies, application scaffolding, tests, and an ignored local build output exist

---

## 5. Session Recovery Instructions

When starting a new session:
1. Read AGENTS.md, PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md in order.
2. Inspect project files and git status.
3. Check current phase and next step.
4. Continue from the last unfinished task without repeating completed work.
5. Update this document after every completed task.

---

## 6. Progress Log

| Date | Task | Files Changed | Tests | Result | Notes |
|---|---|---|---|---|---|
| 2026-11-02 | Planning: analyze requirements, propose architecture, define structure, identify risks, create phase plan, write all docs | AGENTS.md, PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md | N/A (planning) | Completed | Awaiting approval to start Phase 0 |
| 2026-11-02 | Integrated mandatory interactive ER diagram editor requirement; changed persistence to validation-gated saves; expanded editor, connector, save/reopen, and unsaved-guard requirements; updated phase plan and risks | AGENTS.md, PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md | N/A (documentation only) | Completed | No code changed; awaiting explicit approval |
| 2026-11-02 | Recorded Relatix as approved final product name and confirmed the interactive editor as mandatory core functionality; updated decision statuses and document histories | AGENTS.md, PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md | N/A (documentation only) | Completed | No code changed; awaiting final planning approval |
| 2026-11-02 | Added mandatory PDF export and invalid-unsaved crash recovery; reconciled editor/save/guard requirements; verified Relatix approval and single SQL warning catalog | AGENTS.md, PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md | N/A (documentation only) | Completed | No code changed; awaiting final planning approval |
| 2026-11-02 | Approved D-01: binary relationships only in v1; endpoint array remains future-compatible; n-ary explicitly out of scope | PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md | N/A (documentation only) | Completed | D-02 through D-09 remain proposed |
| 2026-11-02 | Approved D-02: weak entities have exactly one identifying relationship to one strong owner; partial keys required and dashed; multiple owners and chains out of scope | PROJECT_REQUIREMENTS.md, DEVELOPMENT_PROGRESS.md | N/A (documentation only) | Completed | D-03 through D-09 remain proposed |
| 2026-11-02 | Approved D-03: relationship attributes supported on regular and identifying relationships; identifying attributes map to the weak entity table; multivalued attributes use weak-key helper tables; derived attributes warn SQL003 | PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md | N/A (documentation only) | Completed | D-04 through D-09 remain proposed |
| 2026-11-02 | Approved D-04: five SQLite affinities, default TEXT, no length or precision in v1 | PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md | N/A (documentation only) | Completed | D-05 through D-09 remain proposed |
| 2026-11-02 | Approved D-05: all five exports — editable SVG, mandatory PDF, PNG, JSON schema/layout, and SQL | PROJECT_REQUIREMENTS.md, DEVELOPMENT_PROGRESS.md | N/A (documentation only) | Completed | D-06 through D-09 remain proposed |
| 2026-11-03 | Approved D-06: process ownership — renderer owns layout/SVG/interaction/undo/export serialization; backend owns validation/SQL/persistence; Electron main owns PDF/native files/API proxy | ARCHITECTURE.md, PROJECT_REQUIREMENTS.md, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | N/A (documentation only) | Completed | D-07 through D-09 remain proposed |
| 2026-11-03 | Approved D-07: transport security — token stays in Electron main, renderer uses an allowlisted IPC API proxy, backend binds localhost with a per-launch token | ARCHITECTURE.md, PROJECT_REQUIREMENTS.md, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | N/A (documentation only) | Completed | D-08 and D-09 remain proposed |
| 2026-11-03 | Approved D-08: state management — Zustand project/editor/UI stores; snapshot undo/redo of schema and layout capped at 100; canonical domain operations only | ARCHITECTURE.md, PROJECT_REQUIREMENTS.md, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | N/A (documentation only) | Completed | D-09 remains proposed |
| 2026-11-03 | Approved D-09: Python packaging runtime — target 3.12/3.13 unless the Phase 0 spike proves 3.14 compatibility; record final runtime before packaging | ARCHITECTURE.md, PROJECT_REQUIREMENTS.md, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | N/A (documentation only) | Completed | All decisions D-01 through D-10 approved; awaiting final planning approval |
| 2026-11-03 | Approved residual non-decision planning items: derived-attribute description, self-relationship role label, validation catalog, v1 out-of-scope list, project folder structure, backend package layout, and renderer source layout | PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | N/A (documentation only) | Completed | No proposed planning items remain; awaiting explicit final planning approval |
| 2026-11-03 | Granted explicit final planning approval; marked requirements/architecture/progress baselines approved at version 1.0; Phase 0 held | PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | N/A (documentation only) | Completed | No code; Phase 0 requires separate authorization |
| 2026-11-03 | Completed Phase 0 setup: Electron/Vite/React/TypeScript shell, FastAPI sidecar, loopback token auth, SQLite migration, allowlisted main-process IPC proxy, OpenAPI contract tooling, and packaging scripts; fixed Node DEP0190 by invoking Electron Vite’s JS CLI without a shell | Existing Phase 0 scaffold, scripts/dev.mjs, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | Backend 14 passed; renderer 6 passed; typecheck, lint, contracts, Electron build, PyInstaller build, Electron smoke, packaged-sidecar smoke passed | Completed | Python 3.13.17 selected for packaging; awaiting Phase 1 approval |
| 2026-11-03 | Implemented Phase 1 canonical ER schema and contract: strict Pydantic models, explicit UUID factories, owner-local attributes with parentId, schema-version rejection, deterministic JSON serialization, OpenAPI components, fixtures, and contract tests | backend/relatix_backend/domain/, backend/relatix_backend/main.py, backend/tests/unit/, backend/tests/fixtures/, tests/contract/, vitest.config.mts, src/shared/api/openapi.json, src/shared/api/generated.ts, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | 27 backend tests passed; 7 renderer/contract tests passed; lint, typecheck, contract check, and Electron build passed | Completed | Structurally invalid semantic drafts remain representable; Phase 2 validation and rules are not implemented |
| 2026-11-03 | Implemented Phase 2 semantic validation and deterministic SQL generation: SCH001-SCH008, ENT001-ENT006, ATTR001-ATTR007, REL001-REL006, SQL001-SQL004, collision-safe RuleContext, validation/SQL APIs, deterministic SQL tests, and generated contracts | backend/relatix_backend/domain/issues.py, backend/relatix_backend/rules/, backend/relatix_backend/validation/, backend/relatix_backend/sql/, backend/relatix_backend/api/validation.py, backend/relatix_backend/api/sql.py, backend/tests/unit/test_validation_engine.py, backend/tests/unit/test_validation_catalog.py, backend/tests/unit/test_sql_generator.py, backend/tests/integration/, ARCHITECTURE.md, PROJECT_REQUIREMENTS.md, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md, src/shared/api/openapi.json, src/shared/api/generated.ts | 50 backend tests passed; 92% overall backend coverage with 100% validation-engine coverage; 7 renderer/contract tests passed; lint, typecheck, contract check, and Electron build passed | Completed | Added behavior-focused coverage for all validation-engine branches and SQL001-SQL004 warning behavior; SCH008 uses global element-ID uniqueness excluding documentId; Phase 3 remains out of scope |
| 2026-11-03 | Committed the verified Phase 2 implementation | Exactly 25 approved Phase 2 paths | Cached diff check passed; final worktree clean; Phase 0 and Phase 1 remain ancestors of HEAD | Completed | Commit `46590b443a66cb4055c4f4962cf7a515c2430fe4`, `feat(validation): add semantic rules and deterministic SQL generation`; Phase 3 remains out of scope |
| 2026-11-04 | Documented the approved Relatix UI Specification v1.0 planning baseline | UI_SPECIFICATION.md, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | `git diff --check` passed; no source tests required for documentation-only work | Completed | UI implementation has not started; Phase 3 implementation remains unauthorized; Light/Dark/System remains a future proposal only |
| 2026-11-04 | Implemented approved Phase 3 Stage 1 layout contracts and domain boundary | backend/relatix_backend/domain/layout.py, backend/relatix_backend/domain/serialization.py, backend/relatix_backend/domain/openapi.py, backend/tests/unit/test_layout_models.py, backend/tests/unit/test_domain_openapi.py, src/shared/api/openapi.json, src/shared/api/generated.ts | Backend 74 passed; focused layout tests 25 passed; renderer 7 passed; lint, typecheck, contract check, and `git diff --check` passed | Completed | Stages 2–7 remain unauthorized; no persistence, CRUD, IPC, renderer integration, or lifecycle work started |
| 2026-11-04 | Corrected Stage 1 TypeScript optional-property generation and completed final verification | scripts/generate-types.mjs, tests/contract/schemaFixtures.test.ts, src/shared/api/generated.ts, src/shared/api/openapi.json, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | Backend 89 passed; renderer/contract 9 passed; OpenAPI generation, contract check, typecheck, ESLint, Ruff, `git diff --check`, and deterministic hash verification passed | Completed | `defaultNonNullable: false` preserves required/optional and nullable/non-nullable semantics; Stage 2 remains unauthorized |
| 2026-11-05 | Reconciled Stage 1 documentation with the verified working-tree state and independently reran the full quality gate | ARCHITECTURE.md, PROJECT_REQUIREMENTS.md, DEVELOPMENT_PROGRESS.md, README.md, RELATIX_SESSION_CHECKPOINT.md | Backend 89 passed; renderer/contract 9 passed; lint, typecheck, OpenAPI contract check, Electron build, and `git diff --check` passed | Completed | Stage 1 remains uncommitted; Stage 2 remains unauthorized; no requirement or architecture behavior changed |
| 2026-11-05 | Completed the full-scope feature audit and November 5–8 feasibility assessment | DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | Documentation/audit only; the full quality gate above passed before the audit | Completed | 16/112 functional requirements done, 25 partial, 71 not started; identified Phase 2 SQL mapping gaps; full release by 2026-11-08 not feasible without reducing scope or verification |
| 2026-11-05 | Completed end-of-day progress consolidation: confirmed working-tree and timestamp state, reran the full quality gate, and updated progress/checkpoint documentation without changing application code | DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | Backend 89 passed; renderer/contract 9 passed; lint, typecheck, contract check, Electron build, and `git diff --check` passed | Completed | No application source code changed today; Stage 1 remains uncommitted; Stages 2–7 remain unauthorized; release-path decision pending |
| 2026-11-21 | Completed Day 1 SQL mapping corrections and Phase 3 project persistence/API/IPC foundations | backend/relatix_backend/sql/generator.py, backend/relatix_backend/domain/projects.py, backend/relatix_backend/storage/projects_repo.py, backend/relatix_backend/api/projects.py, backend/relatix_backend/api/deps.py, backend/relatix_backend/main.py, src/main/apiProxy.ts, src/preload/types.ts, src/renderer/services/projectService.ts, src/renderer/store/projectStore.ts, OpenAPI/TypeScript contracts, focused unit/integration/renderer tests | Backend 95 passed with 1 existing Starlette/httpx deprecation warning; renderer/contract 12 passed; TypeScript typecheck passed; ESLint passed; Ruff passed; OpenAPI generation and consistency passed | Completed | Existing Phase 3 Stage 1 working-tree changes were preserved. Migration 001 remains the active migration and already creates the versioned projects/app_meta schema. No commit or reset was performed. |
| 2026-11-21 | Completed Day 2 shared canonical schema operations, Manual Builder, Guided Wizard, validation/save integration, and full verification | src/renderer/domain/schema/, src/renderer/services/validationService.ts, src/renderer/store/schemaEditorStore.ts, src/renderer/store/useSchemaEditor.ts, src/renderer/store/useProjectStore.ts, src/renderer/features/schema/SchemaIssueList.tsx, src/renderer/features/manual/ManualBuilder.tsx, src/renderer/features/wizard/GuidedWizard.tsx, src/renderer/app/App.tsx, src/renderer/app/styles/globals.css, src/main/apiProxy.ts, tests/renderer/schemaOperations.test.ts, tests/renderer/schemaEquivalence.test.ts, tests/renderer/schemaEditorStore.test.ts, tests/renderer/ManualBuilder.test.tsx, tests/renderer/GuidedWizard.test.tsx, tests/renderer/projectStore.test.ts, tests/renderer/apiProxy.test.ts, DEVELOPMENT_PROGRESS.md | Backend 95 passed with 1 existing Starlette/httpx deprecation warning; renderer/contract 33 passed; TypeScript typecheck passed; ESLint and Ruff passed; OpenAPI generation and contract consistency passed; Electron build passed; `git diff --check` passed with pre-existing CRLF warnings | Completed | Both input methods use the same canonical operations and validation-gated create/save path. No new dependency, commit, reset, or overwrite of Day 1 work was performed. Next step is Phase 5 diagram core only after explicit approval. |
| 2026-11-21 | Completed Day 3 Phase 5 Chen diagram core with real editable SVG shapes, canonical layout synchronization, schema-driven connectors, Chen notation, exact cardinality labels, a live diagram tab, and a standalone SVG serialization scaffold | src/renderer/domain/layout/chen.ts, src/renderer/domain/layout/svgGeometry.ts, src/renderer/domain/layout/serializeChenSvg.ts, src/renderer/features/diagram/ChenDiagram.tsx, src/renderer/features/diagram/DiagramPanel.tsx, src/renderer/features/diagram/shapes/ChenShapes.tsx, src/renderer/domain/schema/types.ts, src/renderer/store/schemaEditorStore.ts, src/renderer/app/App.tsx, src/renderer/app/styles/globals.css, tests/renderer/chenLayout.test.ts, tests/renderer/ChenDiagram.test.tsx, tests/renderer/schemaEditorStore.test.ts, tests/renderer/App.test.tsx, DEVELOPMENT_PROGRESS.md | Backend 95 passed with 1 existing Starlette/httpx deprecation warning; renderer/contract 44 passed; TypeScript typecheck passed; ESLint and Ruff passed; targeted Prettier check passed; OpenAPI contract consistency passed; Electron build passed; `git diff --check` passed with pre-existing CRLF warnings | Completed | Deterministic fallback layout was used because ELK is not yet installed or approved. No interactive editor, ELK integration, full export UI, native file writes, dependency, commit, reset, or overwrite of earlier work was added. Next step requires explicit approval. |
| 2026-11-21 | Completed Day 4 Phase 6 ELK automatic layout with a real Auto Layout control, canonical-schema-to-ELK conversion, deterministic attribute placement, collision/corridor scoring, safe fallback, stale-result cancellation, and layout persistence through save/reopen | package.json, package-lock.json, src/renderer/domain/layout/elk.ts, src/renderer/store/schemaEditorStore.ts, src/renderer/features/diagram/DiagramPanel.tsx, src/renderer/app/App.tsx, src/renderer/app/styles/globals.css, tests/renderer/elkLayout.test.ts, tests/renderer/schemaEditorStore.test.ts, tests/renderer/App.test.tsx, DEVELOPMENT_PROGRESS.md | Backend 95 passed with 1 existing Starlette/httpx deprecation warning; renderer/contract 56 passed; TypeScript typecheck passed; ESLint and Ruff passed; targeted Prettier check passed; full `format:check` failed only on 12 pre-existing unrelated files; OpenAPI contract consistency passed; Electron build passed; `git diff --check` passed with pre-existing CRLF warnings | Completed | Added approved `elkjs` 0.12.1 runtime dependency through npm; no canonical schema or backend files changed. No commit, reset, stash, or discard was performed. Interactive editor, undo/redo, zoom/pan, autosave/recovery UX, full exports, and packaging remain out of scope until separately approved. |
| 2026-11-21 | Completed Day 5 Phase 7 interactive Chen diagram editor with entity/relationship dragging, owned-attribute movement, connector/cardinality synchronization, keyboard nudging, bounded layout undo/redo, pin-aware Auto Layout, Reset Layout, cursor-centered wheel zoom, pan, fit, reset zoom, and save/reopen persistence | src/renderer/domain/layout/pins.ts, src/renderer/domain/layout/viewport.ts, src/renderer/domain/layout/elk.ts, src/renderer/store/schemaEditorStore.ts, src/renderer/features/diagram/useDiagramInteractions.ts, src/renderer/features/diagram/ChenDiagram.tsx, src/renderer/features/diagram/DiagramPanel.tsx, src/renderer/features/diagram/shapes/ChenShapes.tsx, src/renderer/app/App.tsx, src/renderer/app/styles/globals.css, tests/renderer/pins.test.ts, tests/renderer/elkLayout.test.ts, tests/renderer/diagramEditor.test.tsx, tests/renderer/layoutHistory.test.ts, DEVELOPMENT_PROGRESS.md | Backend 95 passed with 1 existing Starlette/httpx deprecation warning; renderer/contract 68 passed in 15 files; TypeScript typecheck passed; ESLint and Ruff passed; targeted Prettier check passed; full `format:check` failed only on 12 pre-existing unrelated files; OpenAPI contract consistency passed; Electron build passed; `git diff --check` passed with pre-existing CRLF warnings | Completed | Reused the existing `LayoutDocument` contract; pinning uses `zIndex = 10`. No canonical schema, Pydantic, OpenAPI, generated contract, or backend file was changed. No commit, reset, stash, clean, or discard was performed. Autosave/recovery UX, full exports, and packaging remain out of scope until separately approved. |
| 2026-11-21 | Completed Day 6 manual save UX, debounced validation-gated autosave, duplicate-save coalescing, unsaved-change guards, and non-authoritative checksummed crash recovery | src/main/recoveryJournal.ts, src/main/recovery.ts, src/main/ipc.ts, src/preload/index.ts, src/preload/types.ts, src/renderer/services/recoveryService.ts, src/renderer/domain/recovery.ts, src/renderer/store/recoveryStore.ts, src/renderer/store/useRecovery.ts, src/renderer/store/schemaEditorStore.ts, src/renderer/app/App.tsx, src/renderer/app/styles/globals.css, src/renderer/features/recovery/RecoveryPrompt.tsx, tests/renderer/recoveryJournal.test.ts, tests/renderer/schemaEditorStore.test.ts, tests/renderer/App.test.tsx, DEVELOPMENT_PROGRESS.md | Backend 95 passed with 1 existing Starlette/httpx deprecation warning; renderer/contract 79 passed in 16 files; TypeScript typecheck passed; ESLint and Ruff passed; targeted Prettier checks passed; OpenAPI contract consistency passed; Electron build passed; `git diff --check` passed with pre-existing CRLF warnings | Completed | Reused SQLite project APIs and Electron `userData/recovery`; no new dependency, schema/OpenAPI change, backend persistence change, commit, reset, stash, clean, or discard. Full export UX and packaging remain out of scope until separately approved. |
| 2026-11-21 | Corrected Day 6 reliability gaps for full dirty-change recovery, journal-write concurrency, awaited flush/discard, stale revision safety, and Electron-main close/quit coordination | src/shared/ipc.ts, src/main/lifecycle.ts, src/main/ipc.ts, src/main/index.ts, src/main/recoveryJournal.ts, src/preload/index.ts, src/preload/types.ts, src/renderer/app/App.tsx, src/renderer/domain/recovery.ts, src/renderer/store/recoveryStore.ts, src/renderer/store/schemaEditorStore.ts, tests/renderer/lifecycle.test.ts, tests/renderer/recoveryReliability.test.ts, tests/renderer/recoveryJournal.test.ts, tests/renderer/App.test.tsx, tests/renderer/schemaEditorStore.test.ts, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | `npm test`: backend 95 passed with 1 existing Starlette/httpx deprecation warning; renderer/contract 96 passed in 18 files; TypeScript typecheck passed; ESLint and Ruff passed; OpenAPI contract consistency passed; Electron build passed; targeted Prettier checks passed; `git diff --check` passed with pre-existing CRLF warnings | Completed | Packaging, packaged close/quit smoke verification, and packaged export verification remain later work. No new dependency, canonical schema, Pydantic, OpenAPI, generated contract, backend persistence change, commit, reset, stash, clean, or discard. At that point Day 7 was not yet authorized; authorization and completion are recorded in the next row. |
| 2026-11-21 | Completed Day 7 current-state export system for SVG, PNG, PDF, SQL, and JSON with Electron-native writes, vector PDF printing, backend SQL validation gating, and focused format/error tests | src/shared/ipc.ts, src/main/apiProxy.ts, src/main/exports.ts, src/main/ipc.ts, src/main/index.ts, src/preload/types.ts, src/preload/index.ts, src/renderer/domain/export/names.ts, src/renderer/domain/export/pdfPrintSurface.ts, src/renderer/domain/export/pngRasterizer.ts, src/renderer/domain/export/projectExport.ts, src/renderer/domain/layout/serializeChenSvg.ts, src/renderer/services/exportService.ts, src/renderer/services/fileService.ts, src/renderer/services/sqlService.ts, src/renderer/features/export/ExportPanel.tsx, src/renderer/app/App.tsx, src/renderer/app/styles/globals.css, tests/renderer/apiProxy.test.ts, tests/renderer/ExportPanel.test.tsx, tests/renderer/exportDocuments.test.ts, tests/renderer/exportFixtures.ts, tests/renderer/exportService.test.ts, tests/renderer/exportsMain.test.ts, tests/renderer/fileService.test.ts, tests/renderer/sqlService.test.ts, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | `npm test`: backend 95 passed with 1 existing Starlette/httpx deprecation warning; renderer/contract 125 passed in 24 files; TypeScript typecheck passed; ESLint and Ruff passed; OpenAPI contract consistency passed; Electron build passed; targeted Prettier checks passed; full `format:check` still reports 11 pre-existing unrelated files; `git diff --check` passed with pre-existing CRLF warnings | Completed | User explicitly authorized Day 7. No new dependency, canonical schema, Pydantic, OpenAPI, generated contract, backend persistence change, commit, reset, stash, clean, or discard. Packaged end-to-end export verification and packaging remain later work. |
| 2026-11-21 | Cleaned duplicate, concatenated, and outdated documentation status/history sections | DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | Targeted Markdown/Prettier validation passed; no application tests rerun for documentation-only work | Completed | Clarified remaining actual application export testing, packaged export verification, and future packaging/release work. Preserved Day 1–Day 7 history. No source, test, configuration, dependency, or UI file changed; no Git state operation performed. |
| 2026-11-21 | Fixed development startup and backend integration so one command starts the FastAPI backend, Vite, and Electron with a shared main-process-only token, visible health feedback, and actionable validation-gated create failures | scripts/dev.mjs, scripts/dev-config.mjs, tests/node/devConfig.test.mjs, src/main/backend.ts, src/renderer/app/App.tsx, tests/renderer/App.test.tsx, tests/renderer/externalBackend.test.ts, package.json, eslint.config.mjs, README.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | `npm test`: backend 95 passed with 1 existing warning, config 6 passed, renderer/contract 130 passed in 25 files; typecheck, lint, contract check, and build passed; backend-only smoke and full Electron smoke passed with no orphan processes or lock; targeted Prettier and `git diff --check` passed | Completed | Documented a dev-only `.env.development.local` exception while preserving production per-launch token behavior. No canonical schema, backend persistence, dependency, commit, reset, stash, clean, or discard was introduced. Manual UI verification and packaging remain later work. |
| 2026-11-21 | Added and verified real desktop Playwright E2E coverage for all requested workflows | package.json, package-lock.json, playwright.config.ts, .gitignore, eslint.config.mjs, tsconfig.json, scripts/dev.mjs, src/main/apiProxy.ts, src/main/exports.ts, src/main/index.ts, src/renderer/features/diagram/DiagramPanel.tsx, src/renderer/features/diagram/ChenDiagram.tsx, src/renderer/features/diagram/useDiagramInteractions.ts, tests/e2e/harness.ts, tests/e2e/relatix.spec.ts, tests/renderer/diagramEditor.test.tsx, tests/renderer/exportsMain.test.ts, backend/tests/fixtures/schema_*.json, src/renderer/services/projectService.ts, src/renderer/store/projectStore.ts, tests/contract/schemaFixtures.test.ts, UI_SPECIFICATION.md, README.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md, RELATIX_SESSION_CHECKPOINT.md | `npm run test:e2e`: 6 passed; `npm test`: backend 95 passed with 1 existing warning, config 6 passed, renderer/contract 131 passed in 25 files; lint, typecheck, contract check, build, `format:check`, and `git diff --check` passed (CRLF warnings only) | Completed | User explicitly authorized Playwright; added `@playwright/test` 1.65.1. Fixed passive React wheel zoom, isolated E2E userData/backend DB/recovery, corrected the PDF print-window adapter and timer cleanup, fixed dev restart promise handling, and made E2E state deterministic. Native dialogs are bypassed only for the E2E export destination. No commit, reset, stash, clean, or discard was performed. |
| 2026-11-22 | Corrected manual-QA issues in cumulative diagram dragging, attribute and composite dragging, Chen diamond label rendering, SQL identifier normalization and relationship mapping, SVG visual bounds, recovery cleanup and availability, project refresh and navigation, and endpoint-aware cardinality labels | ARCHITECTURE.md, backend/relatix_backend/sql/naming.py, backend/relatix_backend/sql/generator.py, backend/tests/unit/test_sql_generator.py, src/main/recoveryJournal.ts, src/renderer/app/App.tsx, src/renderer/domain/layout/chen.ts, src/renderer/domain/layout/elk.ts, src/renderer/domain/layout/pins.ts, src/renderer/domain/layout/serializeChenSvg.ts, src/renderer/domain/layout/viewport.ts, src/renderer/domain/recovery.ts, src/renderer/domain/schema/selectors.ts, src/renderer/features/diagram/ChenDiagram.tsx, src/renderer/features/diagram/DiagramPanel.tsx, src/renderer/features/diagram/useDiagramInteractions.ts, src/renderer/features/diagram/shapes/ChenShapes.tsx, src/renderer/features/recovery/RecoveryPrompt.tsx, src/renderer/store/recoveryStore.ts, src/renderer/store/schemaEditorStore.ts, tests/renderer/recoveryJournal.test.ts, tests/renderer/recoveryReliability.test.ts, tests/renderer/recoveryAvailability.test.ts, tests/renderer/App.test.tsx, tests/renderer/chenLayout.test.ts, tests/renderer/elkLayout.test.ts, tests/renderer/pins.test.ts, tests/renderer/diagramEditor.test.tsx, tests/renderer/viewport.test.ts, DEVELOPMENT_PROGRESS.md | `npm test` passed with backend 99, config 6, and renderer/contract 143 in 27 files; `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run check:contracts`, and `npm run build` passed; `npm run test:e2e` not started because live dev lock PID 14872 was held | Completed | No new dependency, canonical schema change, OpenAPI change, generated contract change, commit, reset, stash, clean, or discard was introduced. E2E rerun and manual desktop verification remain pending. |
| 2026-11-22 | Fixed the E2E strict-mode failure and the New project reset regression exposed by the corrected saved-state assertion | src/renderer/app/App.tsx, tests/renderer/App.test.tsx, tests/e2e/relatix.spec.ts, DEVELOPMENT_PROGRESS.md | Targeted App tests 11 passed; typecheck passed; focused guided-wizard E2E 1 passed; full E2E 6 passed; full `npm test` passed with backend 99, config 6, and renderer/contract 143 in 27 files; lint, format check, contract check, and build passed | Completed | Root cause was an ambiguous `p[role="status"]` locator that matched both save and project-refresh statuses; the stronger saved assertion also exposed that New project changed views without resetting the editor. No new dependency, canonical schema change, OpenAPI change, generated contract change, commit, reset, stash, clean, or discard was introduced. Manual desktop verification remains pending. |
| 2026-11-22 | Corrected stale Manual Builder validation feedback and added Student add/create regressions | src/renderer/store/schemaEditorStore.ts, src/renderer/app/App.tsx, tests/renderer/schemaEditorStore.test.ts, tests/renderer/ManualBuilder.test.tsx, tests/renderer/App.test.tsx, DEVELOPMENT_PROGRESS.md | Focused renderer tests 30 passed; full `npm test` passed with backend 99, config 6, and renderer/contract 147 in 27 files; typecheck, lint, format check, contract check, and build passed; full E2E 6 passed in 22.5s using `RELATIX_PORT=51300` | Completed | Root cause was that `Student` was added correctly but had no attributes or primary key, while stale empty-schema validation could still overwrite current feedback. Validation responses are now sequence-invalidated on edit; current error messages are shown. No new dependency, canonical schema change, OpenAPI change, generated contract change, backend change, commit, reset, stash, clean, or discard was introduced. |
| 2026-11-22 | Corrected single-entity canvas drag viewBox instability | src/renderer/domain/layout/viewport.ts, src/renderer/features/diagram/useDiagramInteractions.ts, src/renderer/features/diagram/DiagramPanel.tsx, tests/renderer/diagramEditor.test.tsx, tests/renderer/viewport.test.ts, DEVELOPMENT_PROGRESS.md | Focused renderer tests 19 passed; full `npm test` passed with backend 99, config 6, and renderer/contract 158 in 27 files; typecheck, lint, build, and `git diff --check` passed | Completed | Root cause was a content-derived viewBox recomputed after drag commit, which translated/rescaled with a sole entity and canceled visible movement. The renderer now owns a stable minimum-sized canvas viewBox used by gestures, zoom, Fit, schema changes, and Auto Layout completion. No element-count special case, new dependency, canonical schema/API change, backend change, commit, reset, stash, clean, or discard was introduced. |
| 2026-11-22 | Implemented Phase UI-Redesign-01 Diagram Workspace visual redesign while preserving all editor functionality | src/renderer/app/App.tsx, src/renderer/features/diagram/DiagramPanel.tsx, src/renderer/features/diagram/DiagramToolsPanel.tsx (new), src/renderer/features/diagram/DiagramInspector.tsx (new), src/renderer/features/diagram/ChenDiagram.tsx, src/renderer/features/diagram/shapes/ChenShapes.tsx, src/renderer/features/diagram/useDiagramInteractions.ts, src/renderer/app/styles/globals.css, tests/renderer/DiagramWorkspace.test.tsx (new), tests/e2e/relatix.spec.ts, DEVELOPMENT_PROGRESS.md | Focused renderer tests 3 files/34 passed; full `npm test` passed with backend 99, config 6, and renderer/contract 163 in 28 files; `npm run lint`, `npm run typecheck`, `npm run format:check`, and `npm run build` passed; `npm run test:e2e` passed all six tests before and after new no-overflow/no-overlap layout assertions | Completed | Scoped dark styling applies only to Diagram Workspace through `.app-shell--diagram`; no global theme setting was added. Reused canonical store operations and existing components where possible; grid/snap/pan controls are functional, text-note and connector tools are informational because the canonical schema has no free-floating note model and connectors are derived. The supplied reference image was not visually inspectable by the assistant, so written specification plus DOM/E2E geometry checks were used; manual visual comparison remains pending. No new dependency, backend/API/canonical-schema/database change, Save As, commit, reset, stash, clean, or discard was introduced. |
| 2026-11-22 | Implemented reference UI redesign Stage 2 shared foundation: purple-first dark tokens, light/accent overrides, validated localStorage preferences, title bar, sidebar navigation, and reusable UI components | src/renderer/app/styles/tokens.css, src/renderer/app/styles/components.css (new), src/renderer/app/components/Icon.tsx (new), src/renderer/app/components/LogoMark.tsx (new), src/renderer/app/components/TitleBar.tsx (new), src/renderer/app/components/Sidebar.tsx (new), src/renderer/app/components/ui.tsx (new), src/renderer/app/navigation.ts (new), src/renderer/store/preferencesStore.ts (new), src/renderer/store/usePreferences.ts (new), src/renderer/main.tsx, src/renderer/app/App.tsx, DEVELOPMENT_PROGRESS.md | `npm run typecheck` passed; `npm run lint` passed; focused `npm run test:renderer -- tests/renderer/App.test.tsx` passed 13/13 after adding a 120 ms health-check feedback window; prior full renderer baseline was 163/163 in 28 files | Completed | Preserved all existing test-visible controls and selectors: the command-bar `New project` remains the exact accessible name, while the sidebar uses `Start a new project`; global export buttons remain visible on every view; default view remains Manual builder for existing tests. Replaced old view tabs with sidebar navigation. No new dependency, backend/API/canonical-schema/database change, commit, reset, stash, clean, or discard was introduced. Next step is Stage 3: SplashScreen and HomeDashboard. |
| 2026-11-22 | Implemented reference UI redesign Stage 3 real-state splash overlay and Home dashboard | src/renderer/features/home/SplashScreen.tsx (new), src/renderer/features/home/HomeDashboard.tsx (new), src/renderer/app/styles/components.css, src/renderer/app/App.tsx, DEVELOPMENT_PROGRESS.md | `npm run typecheck` passed; `npm run lint` passed; focused `npm run test:renderer -- tests/renderer/App.test.tsx` passed 13/13 | Completed | Splash steps are driven by actual backend and project-store state, with skip and a 3-second fallback; overlay is pointer-transparent so existing automated UI flows are not blocked. Home dashboard metrics, validation state, recent projects, and actions all use live editor/project data. No new dependency, backend/API/canonical-schema/database change, commit, reset, stash, clean, or discard was introduced. Next step is Stage 4: ModeSelection and wizard restyle. |
| 2026-11-22 | Implemented reference UI redesign Stage 4 mode selection and Guided Wizard restyle | src/renderer/features/home/ModeSelection.tsx (new), src/renderer/features/wizard/GuidedWizard.tsx, src/renderer/app/styles/components.css, src/renderer/app/App.tsx, DEVELOPMENT_PROGRESS.md | `npm run typecheck` passed; `npm run lint` passed; focused `npm run test:renderer -- tests/renderer/GuidedWizard.test.tsx tests/renderer/App.test.tsx` passed 15/15 | Completed | All wizard domain operations, labels, and navigation selectors were preserved; the wizard Cancel control uses the accessible name `Cancel wizard` to avoid colliding with the unsaved-changes dialog. Mode selection contains only real actions: guided setup, manual builder, blank schema, and open saved project. No new dependency, backend/API/canonical-schema/database change, commit, reset, stash, clean, or discard was introduced. Next step is Stage 5: DiagramPanel toolbar/menu/tabs/status restyle. |
| 2026-11-22 | Implemented reference UI redesign Stage 5 diagram workspace chrome restyle with grouped toolbar actions, document-tab presentation, icon tools rail, properties header, validation/status chips, purple diagram tokens, and persisted grid/snap preferences | src/renderer/app/components/Icon.tsx, src/renderer/features/diagram/DiagramPanel.tsx, src/renderer/features/diagram/DiagramToolsPanel.tsx, src/renderer/features/diagram/DiagramInspector.tsx, src/renderer/app/styles/globals.css, src/renderer/app/styles/components.css, tests/renderer/DiagramWorkspace.test.tsx, DEVELOPMENT_PROGRESS.md (plus Prettier normalization of Stage 2–4 files App.tsx, navigation.ts, HomeDashboard.tsx, ModeSelection.tsx, SplashScreen.tsx, GuidedWizard.tsx) | `npm run typecheck` passed; `npm run lint` passed; `npm run format:check` passed; focused `npm run test:renderer -- tests/renderer/DiagramWorkspace.test.tsx tests/renderer/diagramEditor.test.tsx tests/renderer/App.test.tsx` passed 34/34 | Completed | Diagram geometry, SVG notation, drag/zoom/pan/keyboard behavior, canonical edit operations, and all test selectors were preserved. Grid and snap toggles now read/write `preferencesStore`; the workspace test harness resets preferences per test so persisted state cannot leak between cases. Diagram token variables now derive from the approved theme/accent tokens, and dark-canvas notation strokes follow the active text token while exports remain black-on-white. No new dependency, backend/API/canonical-schema/database change, commit, reset, stash, clean, or discard was introduced. Next step is Stage 6: ProjectManager restyle. |
| 2026-11-22 | Implemented reference UI redesign Stage 6 project manager | src/renderer/features/projects/ProjectManager.tsx (new), src/renderer/app/App.tsx, src/renderer/app/styles/components.css, DEVELOPMENT_PROGRESS.md | `npm run typecheck` passed; `npm run lint` passed; `npm run format:check` passed; focused `npm run test:renderer -- tests/renderer/App.test.tsx` passed 13/13 | Completed | Replaced the inline Projects view with a dedicated component using live project-store state. Search, open, create, refresh, and back actions are real; the global `Refresh projects` and command-bar `New project` selectors remain unique and unchanged. Current project is marked from editor state; project metadata comes from `ProjectSummary`. No new dependency, backend/API/canonical-schema/database change, commit, reset, stash, clean, or discard was introduced. Next step is Stage 7: SchemaSqlView restyle. |
| 2026-11-22 | Implemented reference UI redesign Stage 7 SQL & schema workspace backed by the real SQL service | src/renderer/features/schema/SchemaSqlView.tsx (new), src/renderer/app/App.tsx, src/renderer/app/styles/components.css, tests/renderer/SchemaSqlView.test.tsx (new), DEVELOPMENT_PROGRESS.md | `npm run typecheck` passed; `npm run lint` passed; `npm run format:check` passed; focused `npm run test:renderer -- tests/renderer/SchemaSqlView.test.tsx tests/renderer/App.test.tsx` passed 16/16 | Completed | Added the previously missing SQL view rather than a visual mock: Generate SQL calls the backend through `SqlService`, blocks on validation errors, ignores stale responses after schema edits, and displays backend warnings. Schema JSON is read directly from canonical editor state; validation issues use the existing component. Added `sql` to the staged sidebar views. No new dependency, backend/API/canonical-schema/database change, commit, reset, stash, clean, or discard was introduced. Next step is Stage 8: SettingsView restyle. |
| 2026-11-22 | Implemented reference UI redesign Stage 8 settings workspace and connected export defaults to the preferences store | src/renderer/features/settings/SettingsView.tsx (new), src/renderer/features/export/ExportPanel.tsx, src/renderer/app/App.tsx, src/renderer/app/styles/components.css, tests/renderer/SettingsView.test.tsx (new), tests/renderer/ExportPanel.test.tsx, DEVELOPMENT_PROGRESS.md | `npm run typecheck` passed; `npm run lint` passed; `npm run format:check` passed; focused `npm run test:renderer -- tests/renderer/SettingsView.test.tsx tests/renderer/ExportPanel.test.tsx tests/renderer/App.test.tsx` passed 19/19 | Completed | Theme, accent, grid/snap, PNG scale, and PDF defaults are all real persisted preferences. ExportPanel now reads/writes the same store instead of local-only defaults, with the original 2x/A4/landscape defaults preserved. Added `settings` to staged sidebar views. No new dependency, backend/API/canonical-schema/database change, commit, reset, stash, clean, or discard was introduced. Next step is Stage 9: ExportPanel expansion with real serializer options. |
| 2026-11-22 | Implemented reference UI redesign Stage 9 export workspace with real serializer options and one visible export control set | src/renderer/domain/layout/serializeChenSvg.ts, src/renderer/domain/layout/chen.ts, src/renderer/services/exportService.ts, src/renderer/features/export/ExportPanel.tsx, src/renderer/store/preferencesStore.ts, src/renderer/features/settings/SettingsView.tsx, src/renderer/app/App.tsx, src/renderer/app/styles/components.css, tests/renderer/exportDocuments.test.ts, tests/renderer/exportService.test.ts, tests/renderer/ExportPanel.test.tsx, tests/renderer/SettingsView.test.tsx, tests/renderer/App.test.tsx, DEVELOPMENT_PROGRESS.md | Focused `npm run test:renderer -- tests/renderer/exportDocuments.test.ts tests/renderer/exportService.test.ts tests/renderer/ExportPanel.test.tsx tests/renderer/SettingsView.test.tsx tests/renderer/App.test.tsx` passed 45/45; `npm run typecheck`, `npm run lint`, and `npm run format:check` all passed | Completed | Added real optional `ChenSvgOptions` for attributes, cardinality, data types, and keys, threaded through SVG/PNG/PDF exports and persisted in the preferences store. ExportPanel now has compact and workspace variants; the `export` sidebar view shows one workspace control set and hides the compact global bar. Defaults preserve byte-identical deterministic SVG output. No black-and-white toggle was added because all visual exports are required to remain black-on-white. No new dependency, backend/API/canonical-schema/database change, commit, reset, stash, clean, or discard was introduced. Next step is Stage 10: full automated verification and consolidated per-stage report. |
| 2026-11-22 | Completed reference UI redesign Stage 10 final verification | DEVELOPMENT_PROGRESS.md only for this stage; no application source or test changes were needed | Full `npm test` passed: backend 99 with 1 existing Starlette/httpx deprecation warning, config 6, renderer/contract 178 in 30 files. `npm run lint`, `npm run typecheck`, `npm run format:check`, and `npm run build` all passed. `npm run test:e2e` passed 6/6 in 40.2s with `RELATIX_PORT=51300`. `git diff --check` reported only pre-existing CRLF warnings. | Completed | Verified the complete Stage 2–10 redesign from a clean dev-lock state. No dependency, backend/API/canonical-schema/database change, commit, reset, stash, clean, or discard was introduced. Manual visual comparison against the eight supplied reference screenshots remains the only redesign verification the assistant could not perform. Exact next step: user-side visual comparison, then manual running-app checks across all redesigned screens and exports; await explicit approval for packaged export verification, packaging, commit, or release work. |
| 2026-11-22 | Fixed dark-theme diagram visibility without changing Light Theme or exports | src/renderer/app/styles/globals.css, tests/renderer/ChenDiagram.test.tsx, DEVELOPMENT_PROGRESS.md | Baseline focused renderer tests 66/66 passed before the fix. After the fix, focused diagram/settings/export/App renderer tests passed 67/67; full `npm test` passed with backend 99 (1 existing warning), config 6, and renderer/contract 179 in 30 files. `npm run lint`, `npm run typecheck`, `npm run format:check`, and `npm run build` all passed. `npm run test:e2e` not rerun because an existing dev session held `backend/dev-data/dev-startup.lock` (starter PID 7264); no process was terminated. | Completed | Root cause: `ChenDiagram.tsx` renders the export serializer's hard-coded white background rectangle in the live SVG; dark-theme CSS turns notation white, so the white rectangle masked it. Fix is a dark-only CSS rule making that background transparent. The SVG `fill="#fff"` attribute and export serializer are untouched, so Light Theme and black-on-white SVG/PNG/PDF exports are unchanged. No geometry, interaction, schema, API, dependency, commit, reset, stash, clean, or discard was introduced. Exact next step: user-side visual confirmation in the running app, then rerun E2E once the existing dev session is closed. |
| 2026-11-22 | Changed the default startup page from Manual Builder to Home | src/renderer/app/App.tsx, tests/renderer/App.test.tsx, DEVELOPMENT_PROGRESS.md | Baseline `npm run test:renderer -- tests/renderer/App.test.tsx` passed 14/14 before the change. After the change the same focused suite passed 15/15 with a new splash-to-Home and return-to-Home regression test. Full `npm test` passed with backend 99 (1 existing warning), config 6, and renderer/contract 180 in 30 files. `npm run lint`, `npm run typecheck`, `npm run format:check`, and `npm run build` all passed. `npm run test:e2e` not rerun because `backend/dev-data/dev-startup.lock` was held by an existing local dev session (starter PID 1664, backend PID 14388, frontend PID 21508); no process was terminated. | Completed | Root cause: the React view state in `App.tsx` was initialized with `useState<WorkspaceView>('manual')`. Electron loads one renderer entry point with no route, there is no persisted navigation state, and `SplashScreen` only calls `setShowSplash(false)`, so the hardcoded `manual` default became the landing page after every splash. Changed only that initializer to `'home'`; `applyNavigation()` still opens Manual Builder after New Project or opening a saved project, and all sidebar navigation, theme, diagram, export, autosave, recovery, and unsaved-changes behavior are untouched. No new dependency, backend/API/canonical-schema/database change, commit, reset, stash, clean, or discard was introduced. Exact next step: user-side visual confirmation that a fresh launch opens Home after splash and that Manual Builder/Diagram still open from the sidebar; rerun E2E once the existing dev session is closed. |
| 2026-11-22 | Approved capability-amendment documentation pass (no runtime code) | PROJECT_REQUIREMENTS.md, ARCHITECTURE.md, DEVELOPMENT_PROGRESS.md | Documentation-only update; no tests run because no runtime code changed. Baseline gate was already green earlier in session: `npm test` passed (backend 99, config 6, renderer/contract 180), lint/typecheck/format passed. | Completed | Recorded D-18 semantic data types/configuration, D-19 duplicate relationship display names with SCH003 retired, D-20 explicit FK/unique key semantics. Added ATTR008-ATTR011 catalog entries and superseded D-04 while preserving legacy TEXT compatibility. SQL-prefixed codes remain warning-only. Next step is Phase 2 implementation only: remove relationship-name uniqueness checks, update affected tests/UI labels, and verify. |
| 2026-11-22 | Implemented Phase 2 duplicate relationship names (authorized) | backend/relatix_backend/validation/catalog.py, backend/relatix_backend/validation/engine.py, backend/tests/unit/test_validation_catalog.py, backend/tests/unit/test_validation_engine.py, src/renderer/domain/schema/operations.ts, src/renderer/features/manual/ManualBuilder.tsx, tests/renderer/schemaOperations.test.ts, DEVELOPMENT_PROGRESS.md | Focused: backend validation/catalog/sql 28 passed, 1 existing warning; renderer schemaOperations/schemaEditorStore/ManualBuilder 26 passed. Full `npm test` passed: backend 100, config 6, renderer/contract 181. `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build`, and `git diff --check` (CRLF-only warnings) passed. `npm run test:e2e` not rerun because dev lock held by starter PID 1664/backend PID 14388/frontend PID 21508. | Completed | Removed relationship-name uniqueness guard from renderer add/edit operations and retired backend SCH003 active rule/catalog entry. Entity and attribute uniqueness unchanged. Manual Builder relationship aria-labels now include endpoint entity names to disambiguate same-named relationships. Added tests for duplicate relationship names across different pairs, same pair, independent edit/delete by ID, and backend validation acceptance. No FK/data-type/SQL semantic changes were made. Next step: await explicit approval for Phase 3 FK support. |
| 2026-11-23 | Fixed SQL generation `INVALID_PAYLOAD` caused by null schema/project descriptions after Phase 3 FK work; surfaced backend validation details in SQL view and added regressions | backend/relatix_backend/domain/models.py, backend/relatix_backend/domain/projects.py, src/renderer/features/schema/SchemaSqlView.tsx, backend/tests/integration/test_sql_api.py, DEVELOPMENT_PROGRESS.md | Focused: `npm run test:backend -- backend/tests/integration/test_sql_api.py backend/tests/unit/test_sql_generator.py` passed 106 with 1 existing Starlette/httpx deprecation warning; `npx vitest run tests/renderer/SchemaSqlView.test.tsx tests/renderer/sqlService.test.ts` passed 5/5; `npm run typecheck` passed. Full: `npm test` passed (backend 106, config 6, renderer/contract 181); `npm run lint`, `npm run format:check`, `npm run build`, and `git diff --check` (CRLF-only warnings) passed. | Completed | Root cause: `SchemaDocument.description` was `str = ""` (non-nullable) while frontend payloads can send `description: null`, causing FastAPI/Pydantic request validation to fail as `INVALID_PAYLOAD` at `body.description`. Fix: coerce `None -> ""` in `SchemaDocument`, `ProjectCreateRequest`, and `ProjectUpdateRequest` description validators; keep FK fields/SQL behavior unchanged. `SchemaSqlView` now appends formatted backend `details.errors` for actionable messages. Added SQL API regressions for null description + 3 entities/2 relationships + explicit FK FOREIGN KEY, and meaningful invalid-payload errors. No dependency, schema/OpenAPI/generated-contract, or Phase 4 data-type change. `npm run test:e2e` not rerun because existing dev lock held by starter PID 1664/backend PID 14388/frontend PID 21508. Next step: await explicit approval for Phase 4 data-type expansion. |
| 2026-11-23 | Implemented Phase 4 (D-18) semantic data-type expansion with backward-compatible legacy types | backend/relatix_backend/domain/enums.py, backend/relatix_backend/domain/models.py, backend/relatix_backend/domain/factories.py, backend/relatix_backend/validation/engine.py, backend/relatix_backend/sql/generator.py, backend/tests/unit/test_domain_models.py, backend/tests/unit/test_domain_factories.py, backend/tests/unit/test_sql_generator.py, backend/tests/unit/test_validation_engine.py, src/shared/api/openapi.json, src/shared/api/generated.ts, src/renderer/domain/schema/types.ts, src/renderer/domain/schema/factories.ts, src/renderer/domain/schema/operations.ts, src/renderer/domain/layout/chen.ts, src/renderer/features/manual/ManualBuilder.tsx, src/renderer/features/diagram/DiagramInspector.tsx, src/renderer/features/wizard/GuidedWizard.tsx, DEVELOPMENT_PROGRESS.md | Focused backend D-18 tests passed. Full `npm test` passed: backend 111, config 6, renderer/contract 181. `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build` passed. `git diff --check` reported CRLF-only warnings. `npm run test:e2e` not rerun because existing dev lock is held by starter PID 1664/backend PID 14388/frontend PID 21508. | Completed | Added DataType semantic enum plus legacy INTEGER/REAL/BLOB/NUMERIC compatibility; Attribute carries length/precision/scale with normalization. SQL maps VARCHAR/CHAR/DECIMAL/EMAIL deterministically and uses referenced key SQL type for explicit FKs. Renderer editors expose data-type config; legacy types preserved when loaded. ATTR010 enforces invalid config; extra config on non-configurable types normalized away. No new dependency, schema version bump, backend persistence change, commit, reset, stash, clean, or discard. |
| 2026-11-23 | Documentation-only Phase 4 closeout (official approval recorded) | DEVELOPMENT_PROGRESS.md | No application source/tests/schemas/config changed. Final Phase 4 verification recorded: `npm test` passed (backend 111, config 6, renderer/contract 181 in 30 files); `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build` passed; `npm run test:e2e` passed 6/6 (40.7s). Manual SQL execution and FK verification passed (user-confirmed). | Completed | Marked Phase 2 (D-19), Phase 3 (D-20), and Phase 4 (D-18) as completed and officially approved. Corrected stale section-4 statements that Phase 3 was awaiting review and Phase 4 was unimplemented/not approved. Preserved historical log entries and decisions; no Phase 5 defined or authorized. No files staged, committed, reset, stashed, cleaned, or discarded. |
| 2026-11-23 | Implemented Phase 5 P5-A Selection Foundation (authorized; P5-B not started) | src/renderer/features/diagram/useDiagramInteractions.ts, src/renderer/features/diagram/DiagramPanel.tsx, src/renderer/features/diagram/ChenDiagram.tsx, src/renderer/features/diagram/shapes/ChenShapes.tsx, src/renderer/features/diagram/DiagramInspector.tsx, src/renderer/app/styles/globals.css, tests/renderer/diagramEditor.test.tsx, DEVELOPMENT_PROGRESS.md | `npm run test:renderer -- tests/renderer/diagramEditor.test.tsx` passed (1 file, 20 tests). `npm run test:renderer -- tests/renderer/DiagramWorkspace.test.tsx tests/renderer/App.test.tsx tests/renderer/diagramEditor.test.tsx` passed (3 files, 40 tests). `npm run typecheck` passed. `npm run lint` passed. `npx prettier --check <touched files>` passed. `npm run test:renderer` passed (30 files, 185 tests). `npm run test:backend` passed (112 passed, 1 existing Starlette/httpx deprecation warning). Not run: e2e/build/package. | Completed (awaiting user P5-A verification approval) | Added Ctrl/Shift multi-select, marquee selection in Select mode, Escape clear, Ctrl+A Select All, multi-selection visuals/status/inspector summary. Preserved existing drag/nudge/zoom/pan/fit/layout undo-redo behavior; middle-mouse pan retained and existing pan test updated to middle button. No P5-B+ work, no Trash/D-15 implementation, no lock/group/history data-model changes, no git state operations. Next step: await explicit P5-A verification approval before P5-B. |
| 2026-11-23 | Implemented Phase 5 P5-B Smart Connector Routing (authorized; P5-C not started) | src/renderer/domain/layout/chen.ts, src/renderer/domain/layout/svgGeometry.ts, tests/renderer/chenLayout.test.ts, DEVELOPMENT_PROGRESS.md | `npm run test:renderer -- tests/renderer/chenLayout.test.ts tests/renderer/diagramEditor.test.tsx` passed (2 files, 28 tests). `npm run test:renderer -- tests/renderer/chenLayout.test.ts` passed (1 file, 10 tests, includes 2 new P5-B tests). `npm run typecheck` passed. `npm run lint` passed. `npx prettier --check src/renderer/domain/layout/chen.ts src/renderer/domain/layout/svgGeometry.ts tests/renderer/chenLayout.test.ts` passed after formatting `chen.ts`. `npm run test:renderer` passed (30 files, 187 tests). `npm run test:backend` passed (112 passed, 1 existing Starlette/httpx deprecation warning). Not run: e2e/build/package. | Completed (awaiting user P5-B verification approval) | Added deterministic direction-aware connector routing, entity/relationship boundary anchor distribution, ellipse-center attribute endpoints, and automatic connector recalculation on movement/resizing via `syncChenLayout`. Preserved Chen notation, schema-driven connectors, cardinality/role labels, export behavior, and shape layout. Connector routes are now recomputed deterministically (no stale previous-point reuse). No P5-C+ work, no Trash/D-15 implementation, no lock/group/history data-model changes, no git state operations. Next step: await explicit P5-B verification approval before P5-C. |
| 2026-11-26 | P5-B correction: straight entity-to-attribute connectors and ellipse boundary endpoints (authorized P5-B correction; P5-C not started) | src/renderer/domain/layout/chen.ts, tests/renderer/chenLayout.test.ts, DEVELOPMENT_PROGRESS.md | `npm run test:renderer -- tests/renderer/chenLayout.test.ts tests/renderer/diagramEditor.test.tsx` passed (2 files, 33 tests). `npm run typecheck` passed. `npm run lint` passed. `npx prettier --check src/renderer/domain/layout/chen.ts tests/renderer/chenLayout.test.ts DEVELOPMENT_PROGRESS.md` passed. `npm run test:renderer` passed (30 files, 190 tests). `npm run test:backend` passed (112 passed, 1 existing warning). E2E 5 passed, 1 failed (48.8s): crash-recovery test failed on duplicate `Review recovered edits` button strict-mode locator; unrelated to P5-B connector files. | Completed (awaiting user P5-B visual verification approval) | Fixed two visual defects: attribute connectors now use single straight 2-point segments and terminate at ellipse boundary intersection, not center/interior. Added ellipse-line boundary intersection `ellipseBoundaryPoint(bounds, toward)`. Preserved entity-boundary anchor distribution, relationship/cardinality connectors, P5-A selection, exports, and schema semantics. No git state operations. Next step: user manual visual verification of P5-B correction; stop before P5-C. |
| 2026-11-26 | P5-B final overlap correction: enforce straight 2-point attribute connectors and crossing-minimizing anchor order (authorized P5-B correction; P5-C not started) | src/renderer/domain/layout/chen.ts, tests/renderer/chenLayout.test.ts, DEVELOPMENT_PROGRESS.md | `npm run test:renderer -- tests/renderer/chenLayout.test.ts tests/renderer/diagramEditor.test.tsx` passed (2 files, 35 tests). `npm run typecheck` passed. `npm run lint` passed. `npx prettier --check src/renderer/domain/layout/chen.ts tests/renderer/chenLayout.test.ts` passed. `npm run test:renderer` passed (30 files, 192 tests). Backend tests not run (no backend affected). E2E not rerun; prior unrelated crash-recovery locator failure remains. | Completed (awaiting user P5-B visual verification approval) | Root cause addressed defensively: hard-guaranteed entity-to-attribute connectors as exactly 2 points `[sourceAnchor.point, targetAnchor.point]`; no bends/elbows/intermediate points possible for attribute connectors. Ellipse boundary intersection preserved. Same-side anchor distribution remains deterministic and ordered by target projection along the entity side to minimize unnecessary crossings; crossings remain straight if unavoidable. No layout auto-rearrangement, no relationship/cardinality/Chen/schema/UI semantic changes. No git state operations. Next step: user manual visual verification; stop before P5-C. |
| 2026-11-26 | P5-B final universal straight connector correction (authorized P5-B correction; P5-C not started) | src/renderer/domain/layout/chen.ts, tests/renderer/chenLayout.test.ts, DEVELOPMENT_PROGRESS.md | `npm run test:renderer -- tests/renderer/chenLayout.test.ts tests/renderer/diagramEditor.test.tsx` passed (2 files, 39 tests). `npm run typecheck` passed. `npm run lint` passed. `npx prettier --check \"src/renderer/domain/layout/chen.ts\" \"tests/renderer/chenLayout.test.ts\" \"DEVELOPMENT_PROGRESS.md\"` passed. `npm run test:renderer` passed (30 files, 196 tests). Backend tests not run (no backend affected). `npm run test:e2e` 5 passed, 1 failed (35.9s): crash-recovery locator strict-mode violation (`Review recovered edits` resolved to 2 elements), unrelated to connector routing. | Completed (awaiting user P5-B visual verification approval) | Root cause: relationship/entity connectors still used multi-point elbow/orthogonal routing in `routePoints` (same-side bend, adjacent-side elbow, opposite-side straight) and were not universally forced to 2 points. Fix: removed multi-point route generation; all Chen connectors now constructed as exactly 2 boundary points `[start,end]` (with degenerate nudge preserving 2 points). Added `diamondBoundaryPoint(bounds,toward)` for relationship diamond boundary intersection; preserved `ellipseBoundaryPoint` for attributes; preserved entity distributed side anchors on rectangle boundary. Deterministic direction-aware anchor distribution retained; crossings remain straight. No schema/SQL/UI/Chen semantic changes. No git state operations. Next step: user manual visual verification; stop before P5-C. |
| 2026-11-26 | Implemented P5-C Gate 2 Group Movement + Duplicate (authorized; Gates 3-7 not started) | src/renderer/domain/layout/pins.ts, src/renderer/domain/schema/duplicate.ts, src/renderer/store/schemaEditorStore.ts, src/renderer/features/diagram/useDiagramInteractions.ts, tests/renderer/diagramEditor.test.tsx, tests/renderer/duplicateSelection.test.ts, DEVELOPMENT_PROGRESS.md | `npm run test:renderer -- tests/renderer/diagramEditor.test.tsx tests/renderer/duplicateSelection.test.ts tests/renderer/schemaOperations.test.ts` passed (3 files, 35 tests). `npm run typecheck` passed. `npm run lint` passed. `npx prettier --check` passed for touched files after formatting 3 files. Full test/build/E2E not rerun. | Completed (awaiting user Gate 2 approval) | Added batch multi-select layout move/preview, selected-set arrow nudge, and duplicate-selection domain logic with safe ID remap/internal-connection rules and +24/+24 offset. Ctrl/Cmd+D guarded by SVG focus/editable/dialog/repeat checks. Schema-affecting duplicate not claimed undoable (decision 3). Lock enforcement deferred to Gate 4. No Git state operations. Next step: await explicit Gate 2 approval before Gate 3. |
| 2026-11-26 | Implemented P5-C Gate 3A Copy/Cut/Paste (authorized; Gate 3B not started) | src/renderer/domain/clipboard/diagramClipboard.ts (new), src/renderer/domain/schema/operations.ts, src/renderer/store/schemaEditorStore.ts, src/renderer/features/diagram/useDiagramInteractions.ts, tests/renderer/diagramClipboard.test.ts (new), tests/renderer/schemaOperations.test.ts, tests/renderer/diagramEditor.test.tsx, tests/renderer/schemaEditorStore.test.ts, DEVELOPMENT_PROGRESS.md | `npm run test:renderer -- tests/renderer/diagramClipboard.test.ts tests/renderer/duplicateSelection.test.ts tests/renderer/schemaOperations.test.ts tests/renderer/diagramEditor.test.tsx tests/renderer/schemaEditorStore.test.ts tests/renderer/layoutHistory.test.ts` passed (6 files, 67 tests). `npm run typecheck` passed. `npm run lint` passed (`All checks passed!`). `npx prettier --check <touched files>` passed after formatting 7 files. Backend tests, full renderer suite, build, and E2E not rerun. | Completed (awaiting user Gate 3A approval) | Added centralized in-memory DiagramClipboard with deep-clone copy, owner-guarded attribute copy, internal relationship preservation, fresh-ID/remapped paste with +24/+24 repeated offsets, FK sanitization, and clear blocked messages. Store adds copy/cut/paste actions, pruneLayout, lock-ready affected-element guard hook, and bulk delete via `collectDeletedElementIds/deleteElements` with cascade/weak-entity guards. Diagram keyboard handlers support guarded Ctrl/Cmd+C/X/V (focus/editable/dialog/repeat/modifier checks, no double-trigger). Copy/cut/paste schema-affecting operations are not undoable in current layout-only history (P5-C Decision 3). No lock/group metadata or DB migration added. No Git state operations. Next step: await explicit Gate 3A approval before Gate 3B. |
| 2026-11-26 | Implemented P5-C Gate 3B Group/Ungroup only (authorized; Group Delete/Lock/Unlock/Gate 4 not started) | backend/relatix_backend/domain/layout.py, backend/relatix_backend/domain/openapi.py, src/shared/api/openapi.json, src/shared/api/generated.ts, src/renderer/domain/schema/types.ts, src/renderer/domain/layout/chen.ts, src/renderer/domain/layout/serializeChenSvg.ts, src/renderer/store/schemaEditorStore.ts, src/renderer/features/diagram/useDiagramInteractions.ts, src/renderer/features/diagram/ChenDiagram.tsx, src/renderer/app/styles/globals.css, tests/renderer/grouping.test.ts (new), tests/renderer/diagramEditor.test.tsx, DEVELOPMENT_PROGRESS.md | `npm run test:renderer -- tests/renderer/grouping.test.ts tests/renderer/diagramEditor.test.tsx tests/renderer/schemaEditorStore.test.ts tests/renderer/duplicateSelection.test.ts tests/renderer/diagramClipboard.test.ts tests/renderer/layoutHistory.test.ts tests/renderer/chenLayout.test.ts` passed (7 files, 81 tests). `npm run typecheck` passed. `npm run lint` passed (`All checks passed!`). `npx prettier --check <touched frontend files + generated openapi/generated.ts>` initially reported 4 files needing formatting; `npx prettier --write src/renderer/store/schemaEditorStore.ts src/renderer/features/diagram/ChenDiagram.tsx src/renderer/domain/layout/serializeChenSvg.ts tests/renderer/grouping.test.ts` fixed them and recheck passed. `backend\.venv\Scripts\python.exe -m ruff format --check backend/relatix_backend/domain/layout.py backend/relatix_backend/domain/openapi.py` reported layout.py formatting; `ruff format backend/relatix_backend/domain/layout.py` reformatted it (pre-existing style in touched file) and recheck passed. Backend pytest, full renderer suite, build, E2E not rerun. | Completed (awaiting user Gate 3B approval) | Added backward-compatible presentation-only layout groups (`LayoutGroup.groupId`, `memberIds`) with no DB migration and no ER schema semantic change. Backend layout validation enforces unique group IDs, unique member membership, and stale/ambiguous member rejection; syncChenLayout cleans stale/duplicate members and removes <2-member groups. Store adds layout-only undoable `groupSelection`/`ungroupSelection`, group cleanup on layout prune, and member-delete cleanup via sync/prune (one-member remainder removed). Diagram supports guarded Ctrl/Cmd+G and Ctrl/Cmd+Shift+G, group-aware click selection (whole group) and explicit member drill-in on second click when group fully selected, and group bounds rendering in editor/export SVG with viewBox inclusion. Group Delete, Lock/Unlock, Gate 4 functionality, centralized shortcut refactor, and toolbar redesign not implemented. No Git state operations. Next step: await explicit Gate 3B approval before any excluded Gate 3B work or Gate 4. |
| 2026-11-26 | Implemented P5-C Gate 3C Group Delete only (authorized; Lock/Unlock/Gate 4 not started) | src/renderer/store/schemaEditorStore.ts, src/renderer/features/diagram/useDiagramInteractions.ts, src/renderer/features/diagram/DiagramPanel.tsx, src/renderer/features/diagram/DiagramInspector.tsx, src/renderer/app/styles/globals.css, tests/renderer/grouping.test.ts, tests/renderer/diagramEditor.test.tsx, DEVELOPMENT_PROGRESS.md | `npm run test:renderer -- tests/renderer/grouping.test.ts tests/renderer/diagramEditor.test.tsx tests/renderer/schemaEditorStore.test.ts tests/renderer/duplicateSelection.test.ts tests/renderer/diagramClipboard.test.ts tests/renderer/layoutHistory.test.ts tests/renderer/chenLayout.test.ts tests/renderer/DiagramWorkspace.test.tsx` passed (8 files, 91 tests). `npm run typecheck` initially failed in `tests/renderer/grouping.test.ts` (`state.layout.entities` possibly undefined); fixed with null-safe map and reran — passed. `npm run lint` passed (`All checks passed!`). `npx prettier --check "src/renderer/store/schemaEditorStore.ts" "src/renderer/features/diagram/useDiagramInteractions.ts" "src/renderer/features/diagram/DiagramPanel.tsx" "src/renderer/features/diagram/DiagramInspector.tsx" "src/renderer/app/styles/globals.css" "tests/renderer/grouping.test.ts" "tests/renderer/diagramEditor.test.tsx"` passed. Backend pytest, full renderer suite, build, E2E not rerun. | Completed (awaiting user Gate 3C approval) | Added `selectedWholeGroups`/`deleteGroups` in schemaEditorStore. Group delete reuses existing `collectDeletedElementIds`/`deleteElements` cascade and weak-entity integrity guards, includes lock-ready affected-element guard hook, prunes/syncs layout group metadata, clears layout history (schema-affecting, not undoable in current layout-only history per Decision 3). Delete/Backspace on whole selected group requests confirmation via diagram dialog; inspector shows "Delete selected group" action for whole-group multi-selection. Individual member deletion remains isolated (does not delete remaining group members; existing one-member remainder cleanup preserved). No Lock/Unlock, Gate 4, toolbar redesign, centralized shortcut refactor, or unrelated features. No Git state operations. Next step: await explicit Gate 3C approval before any excluded work or Gate 4. |
| 2026-11-26 | Fixed Gate 3C unsafe group-delete error visibility/message (bug fix only; no Gate 4/Lock/Unlock) | src/renderer/domain/schema/operations.ts, src/renderer/features/diagram/DiagramPanel.tsx, src/renderer/app/styles/globals.css, tests/renderer/grouping.test.ts, tests/renderer/diagramEditor.test.tsx, DEVELOPMENT_PROGRESS.md | `npm run test:renderer -- tests/renderer/grouping.test.ts tests/renderer/diagramEditor.test.tsx tests/renderer/schemaEditorStore.test.ts tests/renderer/duplicateSelection.test.ts tests/renderer/diagramClipboard.test.ts tests/renderer/layoutHistory.test.ts tests/renderer/chenLayout.test.ts tests/renderer/DiagramWorkspace.test.tsx` passed (8 files, 92 tests). `npm run typecheck` passed. `npm run lint` passed (`All checks passed!`). `npx prettier --check ...` initially flagged `tests/renderer/diagramEditor.test.tsx`; `prettier --write` fixed it; recheck passed. | Completed (awaiting user Gate 3C approval) | Traced guard: `operations.deleteElements` throws `INVALID_RELATIONSHIP` when deleting an identifying relationship while its weak entity remains -> `schemaEditorStore.deleteGroups` catches and sets `state.error` -> App global error banner renders it. Fixed user-facing clarity by updating guard message to "Cannot delete this identifying relationship because it is required by a weak entity. Remove or resolve the weak entity dependency first." and showing the error inside the group-delete confirmation dialog (dialog stays open on failure; schema/layout unchanged). Added UI test proving the alert message is visible and state unchanged on blocked delete. No unrelated functionality changed; no Git state operations. |
| 2026-11-26 | Implemented P5-C Gate 4 Lock/Unlock only (authorized; no toolbar redesign/centralized shortcut refactor/Gate 5+) | backend/relatix_backend/domain/layout.py, src/shared/api/openapi.json, src/shared/api/generated.ts, src/renderer/domain/layout/chen.ts, src/renderer/store/schemaEditorStore.ts, src/renderer/features/diagram/useDiagramInteractions.ts, src/renderer/features/diagram/DiagramInspector.tsx, src/renderer/features/diagram/DiagramPanel.tsx, tests/renderer/locking.test.ts, tests/renderer/schemaEditorStore.test.ts, DEVELOPMENT_PROGRESS.md | `npm run test:renderer -- tests/renderer/locking.test.ts tests/renderer/grouping.test.ts tests/renderer/diagramEditor.test.tsx tests/renderer/schemaEditorStore.test.ts tests/renderer/duplicateSelection.test.ts tests/renderer/diagramClipboard.test.ts tests/renderer/layoutHistory.test.ts tests/renderer/chenLayout.test.ts tests/renderer/DiagramWorkspace.test.tsx` passed (9 files, 99 tests). `npm run typecheck` passed. `npm run lint` passed (`All checks passed!`). Prettier initially flagged `schemaEditorStore.ts` and `DiagramInspector.tsx`; `prettier --write` fixed them. `ruff format --check backend/relatix_backend/domain/layout.py` passed. | Completed (awaiting user Gate 4 approval) | Added backward-compatible `lockedElementIds` layout metadata (no DB migration), backend validation/openapi/generated contract, layout sync/prune cleanup. Store: lock/unlock, lock guards for schema edits/deletes/cascades, group/ungroup/group delete, drag/nudge, cut; copy allowed; paste/duplicate produce unlocked copies; lock state preserved in layout/group metadata. Inspector: Lock/Unlock controls, lock status, disabled edit controls for locked selections. Interactions: blocked locked drag/nudge with clear error. Focused tests cover lock/unlock, persistence/sync cleanup, movement, editing, deletion, clipboard, grouping, cascade. No toolbar redesign, no centralized shortcut refactor, no Gate 5+ work. |
| 2026-11-26 | Implemented P5-C Gate 5 Visual Lock Indicator only (authorized; no toolbar redesign/centralized shortcut refactor/Gate 6+) | src/renderer/features/diagram/shapes/ChenShapes.tsx, src/renderer/features/diagram/ChenDiagram.tsx, src/renderer/app/styles/globals.css, tests/renderer/ChenDiagram.test.tsx, tests/renderer/locking.test.ts, tests/renderer/exportDocuments.test.ts, DEVELOPMENT_PROGRESS.md | `npm run test:renderer -- tests/renderer/locking.test.ts tests/renderer/ChenDiagram.test.tsx tests/renderer/exportDocuments.test.ts tests/renderer/diagramEditor.test.tsx tests/renderer/DiagramWorkspace.test.tsx tests/renderer/chenLayout.test.ts tests/renderer/exportService.test.ts` passed (7 files, 100 tests). `npm run typecheck` passed. `npm run lint` passed (`All checks passed!`). Prettier initially flagged `ChenShapes.tsx` and `ChenDiagram.test.tsx`; `prettier --write` fixed them; recheck passed. Backend tests not run (no backend files changed). | Completed (awaiting user Gate 5 approval) | Added subtle monochrome non-interactive SVG lock indicators (`data-testid="diagram-lock-indicator"`, `pointer-events="none"`, `<title>Locked element</title>`) near top-right of locked entity, relationship, and attribute shapes. ChenDiagram passes `lockedIds` from `layout.lockedElementIds`; no duplicate lock state. Existing shapes/semantics unchanged; indicator updates immediately on lock/unlock and remains correct through sync/save-reopen/undo-redo/mixed selection. `serializeChenSvg` export path unchanged; regression test confirms exported SVG contains no lock indicator markers. No toolbar/Inspector redesign, no lock shortcuts, no Gate 6+ work. |

| 2026-12-05 | Implemented Phase 5 Gate 6 centralized keyboard shortcuts (authorized) | src/renderer/app/shortcuts.ts (new), src/renderer/app/ShortcutHelp.tsx (new), src/renderer/app/App.tsx, src/renderer/app/components/TitleBar.tsx, src/renderer/features/diagram/DiagramPanel.tsx, src/renderer/features/diagram/useDiagramInteractions.ts, src/renderer/app/styles/components.css, tests/renderer/shortcuts.test.ts (new), tests/renderer/ShortcutHelp.test.tsx (new), tests/renderer/App.test.tsx, DEVELOPMENT_PROGRESS.md | `npm run typecheck` passed; `npm run lint` passed (`All checks passed!`); `npx prettier --check` passed after formatting new files; full `npm run test:renderer` passed (39 files, 284 tests); focused diagram/workspace/App plus new shortcut/help tests passed. Group-delete dialog now focuses Cancel and cancels with Escape. | Completed (awaiting user Gate 6 verification approval) | Central shortcut map implemented in `src/renderer/app/shortcuts.ts` as the single authoritative map shared by global and diagram handlers, with centralized editable-target, modal-dialog, repeat, and preventDefault guards, scoped resolution, undo/redo, zoom/pan/fit, selection, copy/cut/paste/duplicate/group/ungroup, delete, save, and help actions. `src/renderer/app/ShortcutHelp.tsx` renders the grouped help dialog with focus restore and Escape/F1/question-mark close. Title bar exposes the shortcuts trigger with `keyboard` icon. Diagram interactions delegate to the central dispatcher, add zoom/pan/fit/reset and stopPropagation when handled, and shape nudge ignores Ctrl/Meta arrows. No new dependency, backend/API/canonical-schema/database change, commit, reset, stash, clean, or discard was introduced. Next step: user-side Gate 6 manual verification and final verification rerun. |

| 2026-12-05 | Completed approved dark/light loading-screen work (Task 6) | src/renderer/features/home/SplashScreen.tsx, src/renderer/index.html, src/renderer/app/styles/globals.css, src/renderer/app/styles/components.css, tests/renderer/SplashScreen.test.tsx (new), DEVELOPMENT_PROGRESS.md | `npm run test:renderer` full suite passed (39 files, 284 tests); focused SplashScreen + App tests passed (23/23); typecheck, lint, and format:check passed; production build passed with splash assets bundled. | Completed (awaiting user visual verification approval) | Startup loading screens now use the supplied `relatix-splash-dark.png` and `relatix-splash-light.png` references with theme-aware selection; the animated progress bar was removed, the persisted theme is applied before first paint via an inline bootstrap to avoid a wrong-theme startup flash, and `html` background matches the active token. Splash asset handling and branding/wave/glow design remain from the approved supplied references. No new dependency, backend/API/canonical-schema/database change, commit, reset, stash, clean, or discard was introduced. Next step: user-side visual confirmation of the dark/light loading screens, then final verification and manual testing. |
| 2026-12-06 | Task 1: centralized modal/dialog system and compact toast feedback | src/renderer/app/components/Modal.tsx (new), src/renderer/store/toastStore.ts (new), src/renderer/store/useToasts.ts (new), src/renderer/app/components/Toasts.tsx (new), src/renderer/app/App.tsx, src/renderer/features/projects/ProjectManager.tsx, src/renderer/features/recovery/RecoveryPrompt.tsx, src/renderer/features/diagram/DiagramPanel.tsx, src/renderer/features/export/ExportPanel.tsx, src/renderer/app/styles/components.css, src/renderer/app/styles/globals.css, tests/renderer/Modal.test.tsx (new), tests/renderer/toasts.test.tsx (new), tests/renderer/App.test.tsx, tests/renderer/ProjectManager.test.tsx, tests/renderer/ExportPanel.test.tsx, tests/renderer/diagramEditor.test.tsx, DEVELOPMENT_PROGRESS.md | Focused renderer tests passed; full `npm run test:renderer` passed (41 files, 294 tests); typecheck, lint, format:check passed. | Completed | Added one reusable `Modal` shell (overlay/panel, dialog/alertdialog role, `aria-modal`, labelledby/description, initial focus, focus restore, Escape → cancel-only close, inline `role="alert"` errors) and migrated the unsaved-changes dialog, project delete alertdialog, crash-recovery and recovery-review dialogs, and diagram group-delete dialog. The unsaved dialog keeps Save and continue / Discard changes / Cancel with Save focused; Escape never discards and a failed save keeps the user in place. Added a bounded toast store/rendering for save, delete, export success/failure, backend errors, and warnings; field/validation errors stay inline and validation-blocked saves emit no error toast. Removed obsolete inline dialog CSS. Exact visible names and test ids required by existing tests were preserved. No commit, reset, stash, clean, or discard. |
| 2026-12-06 | Task 2: replaced splash images with the exact supplied light/dark assets | src/renderer/assets/branding/relatix-splash-light.png, src/renderer/assets/branding/relatix-splash-dark.png | SHA-256 hashes of both copies match `Relatix App Icon on Soft Blue Waves.png` and `Relatix Neon Tech Splash Screen.png`; dimensions 1672x941 preserved; SplashScreen/theme-bootstrap tests passed; full renderer suite passed; build bundles both assets. | Completed | Copied the user-supplied `.png` files byte-for-byte over the existing splash assets with no rescaling or recompression. Theme-aware selection, the pre-paint persisted-theme bootstrap, and removal of the progress bar remain intact, so the correct image is shown without a wrong-theme flash. No approximations, new dependency, or obsolete splash reference remains. No commit/push. |
| 2026-12-06 | Task 3: centralized deterministic SQLite affinity mapping | backend/relatix_backend/domain/sqlite_affinity.py (new), backend/relatix_backend/sql/generator.py, backend/relatix_backend/validation/engine.py, backend/tests/unit/test_sqlite_affinity.py (new), backend/tests/unit/test_sql_generator.py, backend/tests/unit/test_validation_engine.py, backend/tests/integration/test_sql_api.py, DEVELOPMENT_PROGRESS.md | Focused affinity/generator/validation/SQL API tests passed; full `npm run test:backend` passed (135 passed, 1 existing Starlette/httpx deprecation warning). | Completed | Added one affinity table mapping VARCHAR/CHAR/TEXT/EMAIL → TEXT; INT/BIGINT/SMALLINT/INTEGER → INTEGER; REAL/FLOAT/DOUBLE → REAL; DECIMAL/NUMERIC → NUMERIC; DATE/DATETIME/TIME/TIMESTAMP/BOOLEAN → NUMERIC; BLOB → BLOB. SQL generation and FK type-compatibility validation both call `attribute_sql_type`; names, keys, FKs, UNIQUE, NOT NULL, weak/identifying, composite, multivalued, derived, and relationship attributes are preserved with deterministic output. No SQL is executed by generation. SQL warnings remain separate from validation errors. Added a required regression test proving every semantic type maps and the generated script executes in an in-memory SQLite database. |
| 2026-12-06 | Tasks 4-8 verification plus recovery-journal race fix | src/renderer/store/schemaEditorStore.ts, tests/renderer/recoveryReliability.test.ts, tests/e2e/relatix.spec.ts, DEVELOPMENT_PROGRESS.md | Full final verification: backend 135, config 6, renderer 41 files/294 tests, E2E 6/6 with `RELATIX_PORT=51300`; lint, typecheck, format:check, contracts, and production build all passed. | Completed | Verified Delete Project, undo/redo, Gate 6 shortcuts, SVG/PNG/PDF export viewport independence and black-and-white/group strokes, and the end-to-end workflows (wizard, builder, editing, validation, SQL, save/autosave, reopen, unsaved protection, recovery, switching, export, dark/light). E2E surfaced a real recovery defect: a debounced/in-flight draft journal write could land after `createProject` discarded the draft, re-creating a stale entry and showing two recovery rows. `createProject` now adopts the saved project, waits for any active recovery write, then discards the draft entry; a regression test proves the discard waits for the in-flight write. E2E crash-recovery closes the review modal before switching views. No test was deleted or weakened and no results were claimed without running the command. No commit/push. |
| 2026-12-06 | Improved SQL001 relationship table-name collision warnings, junction FK coverage, and SQL-view mapping details | backend/relatix_backend/sql/generator.py, backend/tests/unit/test_sql_generator.py, src/renderer/features/schema/SchemaSqlView.tsx, src/renderer/app/styles/components.css, tests/renderer/SchemaSqlView.test.tsx, DEVELOPMENT_PROGRESS.md | `npm run test:backend` passed (140 passed, 1 existing Starlette/httpx deprecation warning); focused SQL generator/validation/SQL API 46 passed; focused `SchemaSqlView` 4 passed; `npm run test:renderer` passed (41 files, 295 tests); `npm run lint`, `npm run typecheck`, and `npm run format:check` passed after fixing one E501 line in the new backend test. | Completed (awaiting user review) | Only M:M relationships generate junction tables, so only they now reserve table names and emit SQL001; 1:1 and 1:M relationships keep normalized names without consuming a table name, and their genuine column collisions remain SQL002. SQL001 messages now name the original relationship, both endpoint entities, the resolved table, and the reason; `hint` carries the original relationship name, endpoints, UUID, and table mapping and is rendered as a secondary details line in the SQL view. `_mapping_warnings` mirrors generation ordering, including multivalued helper-table reservations, so validation and generation warnings agree. The canonical schema is never mutated; resolved table names exist only in generated SQL and warnings. New tests cover duplicate M:M names with unique tables, repeated-generation determinism, canonical-name/schema preservation, junction FK targets via `PRAGMA foreign_key_list`, warning/generation consistency, 1:M not reserving a name, and SQL001 remaining a non-blocking warning. No unrelated feature or architecture change; no commit/push. Next step: user review of the new SQL001 messages and mapping details. |
| 2026-12-06 | Completed Modern Creative Workspace visual redesign pass (appearance-only) | src/renderer/app/styles/tokens.css, src/renderer/app/styles/globals.css, src/renderer/app/styles/components.css, src/renderer/features/wizard/GuidedWizard.tsx, DEVELOPMENT_PROGRESS.md | Full `npm run test:renderer` passed (41 files, 295 tests); focused wizard/App/Export/Schema/Settings renderer suites passed (5 files, 32 tests); `npm run typecheck` passed; `npm run lint` passed; `npx prettier --check` passed; `npm run build` passed (renderer CSS bundle 73.19 kB). Backend, config, and E2E suites not rerun because no backend/config/E2E source changed. | Completed | Appearance-only redesign pass toward a polished Modern Creative Workspace: token system refactored into a refined dark/light/accent/elevation/motion token set (added previously-missing `--radius-md` and `--shadow-md`, semantic color overrides for Light theme, motion tokens); app background converted from decorative radial/grid gradients to solid theme surfaces; shell surfaces (title bar, sidebar, panels, wizard rail/guide, diagram topbar/tools/inspector, home hero, mode cards, export formats, SQL code surface, settings toggles) converted from gradient/glow/glass styling to solid, restrained surfaces; buttons gained focus ring and motion tokens; modal and wizard step panels gained purposeful entrance animations; toast animation uses motion tokens; `prefers-reduced-motion` disables the new animations. One minimal JSX presentation edit added `key={step}` to the Guided Wizard panel so the approved step transition animation can replay per step (all wizard inputs are React-controlled, so behavior/state are unchanged). No backend/API/IPC/schema/domain/persistence/architecture change, no test edit, no dependency added, no commit/push. Remaining visual issues: manual visual confirmation of the redesigned surfaces in the running desktop app, responsive layout checks at narrower widths, and final E2E/manual QA pass. Next step: user-side visual confirmation of the redesign across Home, Manual Builder, Guided Wizard, Diagram, SQL, Export, Settings, modals, toasts, and both themes, then final verification. |
| 2026-12-06 | Completed final UI/UX polish pass (appearance-only): workspace cleanup, loading screen, autosave switch, toolbar export nav, design refinements | src/renderer/app/App.tsx, src/renderer/features/home/SplashScreen.tsx, src/renderer/app/styles/globals.css, src/renderer/app/styles/components.css, tests/renderer/App.test.tsx, tests/renderer/SplashScreen.test.tsx, DEVELOPMENT_PROGRESS.md | Full `npm run test:renderer` passed (41 files, 295 tests); focused wizard/App/Export/Schema/Settings renderer suites passed (5 files, 32 tests); `npm run test:backend` passed (140 passed, 1 pre-existing Starlette/httpx deprecation warning); `npm run typecheck` passed; `npm run lint` passed; `npx prettier --check .` passed; `npm run build` passed (renderer CSS bundle 74.80 kB). | Completed | Final professional UI/UX polish pass with strict appearance-only scope (change how Relatix looks, not how it works). Home: removed the duplicate Export controls section; added one compact `Export` navigation button in the workspace toolbar that navigates to the existing Export page via the existing navigation mechanism; the dedicated Export page was not modified. Project toolbar: retained essential controls (Project name, Open project, Refresh projects, New project, Save project, Autosave, save/autosave status, unsaved-changes indicator) and added the Export navigation action; spacing/alignment tightened. Autosave: replaced the checkbox presentation with a compact switch (appearance-none pill input, accent when checked) plus a visible `Autosave` label and compact ON/OFF status (`.autosave-status`, green when enabled, neutral grey when disabled); existing autosave state/callback, timing, persistence, and recovery behavior untouched; save status and unsaved-changes indicator remain visible. Loading screen: removed manual actions (Start Relatix / Skip intro); auto-transition to Home gated on backend + project-library readiness with a 3000 ms minimum display duration measured from splash mount; init longer than 4 s keeps the splash visible until ready and then hides after the minimum elapses; no artificial delay beyond the minimum; navigation races prevented via effect cleanup. Tests were updated only where the intentional UI behavior changed (splash manual action removal, splash→Home timing, export navigation). No backend/API/IPC/schema/domain/persistence/architecture change, no new dependency, no commit/push. Remaining visual issues: manual visual confirmation of the final polished surfaces in the running desktop app, responsive-width visual checks, and final E2E/manual QA pass. Next step: user-side visual confirmation of the final polished surfaces, then final verification; stop before any packaging, commit, or release work. |
| 2026-12-06 | Restored original splash screen images (appearance-only visual correction) | src/renderer/app/styles/components.css, src/renderer/features/home/SplashScreen.tsx, src/renderer/app/styles/globals.css, DEVELOPMENT_PROGRESS.md | Full `npm run test:renderer` passed (41 files, 295 tests); focused SplashScreen + App suites passed; `npm run typecheck` passed; `npm run lint` passed; `npx prettier --check .` passed; `npm run build` passed (renderer CSS bundle 74.69 kB). | Completed | Restored exact supplied splash assets: source PNG SHA-256 hashes match the originals (`relatix-splash-dark.png` D70E585D…, `relatix-splash-light.png` 0AF760ED…). Removed the dark (`rgba(5,7,18,0.55)`) and light (`rgba(247,247,250,0.6)`) overlay backgrounds on `.splash__overlay` that were fading/darkening the full-bleed splash image; no overlay, opacity, filter, blend mode, tint, blur, glow, or regeneration remains on the image path. Theme-specific image selection, automatic transition timing, backend/project readiness gating, and manual-action removal remain unchanged. No backend/API/IPC/schema/domain/persistence/architecture change, no new dependency, no commit/push. Remaining visual issues: manual visual confirmation of the restored splash screens in the running desktop app, then final E2E/manual QA pass. Next step: user-side visual confirmation that both splash screens now match the original supplied images, then final verification; stop before any packaging, commit, or release work. |
| 2026-12-06 | Completed compact workspace toolbar & Home layout correction (appearance-only) | src/renderer/app/App.tsx, src/renderer/app/styles/components.css, src/renderer/app/styles/globals.css, DEVELOPMENT_PROGRESS.md | Full `npm run test:renderer` passed (41 files, 295 tests); `npm run test:backend` passed (140 passed, 1 pre-existing Starlette/httpx deprecation warning); `npm run typecheck` passed; `npm run lint` passed; `npx prettier --check .` passed; `npm run build` passed (renderer CSS bundle 74.88 kB). | Completed | Final UI/UX presentation-only correction: workspace toolbar regrouped with a `project-bar__actions` action group (Refresh/New/Save together); Export kept as compact far-right toolbar navigation button; Autosave switch reduced to a compact horizontal toggle (2rem × 1.05rem, accent when checked, focus ring retained) with visible Autosave label and compact ON/OFF status; toolbar button heights normalized (`min-height: 2rem`) and save-status hint typography compacted for a single balanced row. Home duplicate Export controls were already removed; dedicated Export page and all export functionality untouched; autosave behavior/state/timing untouched. No backend/API/IPC/schema/domain/persistence/architecture change, no new dependency, no commit/push. Remaining visual issues: manual visual confirmation of the compact toolbar in the running desktop app, responsive-width visual checks, final E2E/manual QA pass. Next step: user-side visual confirmation of the compact toolbar across Home/Manual Builder/Diagram at 1920×1080, 1600×900, 1366×768, 1280×720, then final verification; stop before any packaging, commit, or release work. |
| 2026-12-06 | Corrected oversized Autosave toggle size (appearance-only) | src/renderer/app/styles/globals.css, DEVELOPMENT_PROGRESS.md | Full `npm run test:renderer` passed (41 files, 295 tests); `npm run typecheck` passed; `npm run lint` passed; `npx prettier --check .` passed; `npm run build` passed (renderer CSS bundle 75.00 kB). | Completed | Root cause fixed: the compact switch inherits the project-bar input sizing floor (`min-width: 10rem`) which overrode the intended switch width, rendering the Autosave control oversized (~175px). Switch now explicitly sized at 38px × 20px track with 14px knob, `flex: 0 0 auto`, `min-width/max-width: 38px`, neutral grey off-state track, purple accent when checked, 12px label, 11px ON/OFF state, keyboard focus ring retained. No autosave state/handler/timing change; no other toolbar control changed. No backend/API/IPC/schema/domain/persistence/architecture change, no new dependency, no commit/push. Remaining visual issues: manual visual confirmation of the compact Autosave toggle in the running desktop app, then final E2E/manual QA pass. Next step: user-side visual confirmation of the corrected Autosave toggle, then final verification; stop before any packaging, commit, or release work. |
| 2026-12-06 | Grouped compact Autosave control and proportionate switch sizing in workspace toolbar (appearance-only) | src/renderer/app/App.tsx, src/renderer/app/styles/components.css, src/renderer/app/styles/globals.css, DEVELOPMENT_PROGRESS.md | Full `npm run test:renderer` passed (41 files, 295 tests); `npm run typecheck` passed; `npm run lint` passed; `npx prettier --check .` passed; `npm run build` passed (renderer CSS bundle 75.14 kB). | Completed | Final Autosave presentation correction: wrapped the Autosave label + ON/OFF status in a `project-bar__autosave` flex group (switch + label + status visually connected, `align-self: center`); reduced switch to 34px × 18px track with 12px knob (accent ON / neutral grey OFF), label 12px, ON/OFF 11px, nowrap; preserved autosave state/handler/timing/keyboard accessibility. No functional change; no backend/API/IPC/schema/domain/persistence/architecture change, no new dependency, no commit/push. Remaining visual issues: manual visual confirmation of the grouped compact Autosave control in the running desktop app, then final E2E/manual QA pass. Next step: user-side visual confirmation of the grouped Autosave control and final verification; stop before any packaging, commit, or release work. |
| 2026-12-06 | Recreated Autosave toggle from design reference and fixed Auto Layout light-theme visibility (appearance-only) | src/renderer/app/styles/components.css, src/renderer/app/styles/globals.css, DEVELOPMENT_PROGRESS.md | Full `npm run test:renderer` passed (41 files, 295 tests); `npm run typecheck` passed; `npm run lint` passed; `npx prettier --check .` passed; `npm run build` passed (renderer CSS bundle 75.57 kB). | Completed | Final combined visual correction: (1) Autosave toggle recreated as native interactive CSS switch from the attached design reference — compact 34px × 18px track, 12px white knob with smooth transition, purple track ON / neutral grey OFF, AUTOSAVE label + green/grey ON/OFF status grouped beside the switch, both themes, keyboard focus retained; autosave state/handler/timing/persistence untouched. (2) Auto Layout button in Light Theme given explicit high-contrast accent styling (light-theme-scoped: purple background/border, white text, white hover) while preserving Dark Theme, size, position, and functionality. No backend/API/IPC/schema/domain/persistence/architecture change, no new dependency, no commit/push. Remaining visual issues: manual visual confirmation of the recreated Autosave toggle and fixed Auto Layout button in the running desktop app, then final E2E/manual QA pass. Next step: user-side visual confirmation of both fixes, then final verification; stop before any packaging, commit, or release work. |
| 2026-12-12 | Fixed app-close trap: always offer Wait/Discard/Cancel for unsaved work and honor approved exits | src/main/lifecycle.ts, src/main/index.ts, src/renderer/store/schemaEditorStore.ts, src/renderer/app/App.tsx, tests/renderer/lifecycle.test.ts, tests/renderer/recoveryReliability.test.ts, DEVELOPMENT_PROGRESS.md | `npx vitest run tests/renderer/lifecycle.test.ts tests/renderer/recoveryReliability.test.ts` passed (2 files, 36 tests); full `npm run test:backend` passed (140 passed, 1 existing Starlette/httpx deprecation warning); full `npm run test:renderer` passed (41 files, 314 tests); `npm run test:config` passed (6); `npm run test:e2e` passed (6/6, 50.2s); `npm run typecheck`, `npm run lint`, `npx prettier --check .`, `npm run check:contracts`, and `npm run build` passed. | Completed (pre-packaging) | Root cause (two coupled defects): lifecycle treated any debounced/pending work as "still saving", so it offered only Wait/Cancel and Wait could never succeed for an invalid project; and the renderer beforeunload guard canceled closes because main never handled will-prevent-unload. Fix: the native dialog always shows `Wait for save`, `Discard changes & close`, and `Cancel` with message `Unsaved Changes`; Wait flushes through the normal validation gate and reports failure without trapping; Discard runs a new exit-only `schemaEditorStore.discardForExit()` that cancels timers, invalidates the work generation, awaits an in-flight save and recovery write, then removes the recovery journal (failure now cancels close with an actionable error); Cancel keeps the window open. De-duplicated close/quit decisions, sequenced backend stop before quit, and added a will-prevent-unload handler that only overrides the renderer guard after `isCloseApproved()`. Navigation discard behavior is unchanged. New tests cover clean close, dirty close, never-saved project, Wait, Discard, Cancel, in-flight save, queued autosave, queued recovery, invalid Wait-then-Discard, discard cleanup failure, in-flight recovery/save before exit discard, timer cancellation, duplicate close/quit, approved window close, backend-stop sequencing, failed save, and failed backend stop. No commit/reset/clean/stash; no user data changed. Next step: rebuild the Windows installer with the approved packaging pipeline and perform fresh-installation verification, then record the results. |
| 2026-12-12 | Rebuilt the Windows installer and verified the packaged app through a fresh installation | release/Relatix Setup 0.1.0.exe, release/win-unpacked, backend/dist/relatix-backend, DEVELOPMENT_PROGRESS.md | Full suites rerun before packaging: backend 140 passed (1 existing Starlette/httpx deprecation warning), renderer 314 passed in 41 files, config 6 passed, E2E 6/6 passed (50.2s); typecheck, lint, Prettier, contracts, and build all passed. Packaging used `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/package.ps1` (PyInstaller sidecar + Electron Builder NSIS x64). Artifacts: `release/Relatix Setup 0.1.0.exe` 143,968,680 bytes (137.30 MB), `release/win-unpacked` 434,330,977 bytes, `backend/dist/relatix-backend` 31,741,999 bytes, packaged sidecar 6,667,523 bytes. Fresh silent install to `%LOCALAPPDATA%\Temp\relatix-fresh-install` exited 0 and installed 434,786,522 bytes with the backend sidecar present. Packaged Playwright `_electron` verification passed all 37 checks: launch reaches Home with backend Connected at version 0.1.0; invalid `student` project with no primary key shows the exact dialog `Unsaved Changes` with buttons `Wait for save`, `Discard changes & close`, `Cancel` (cancelId 2, defaultId 0); Cancel keeps the window open and produces no error box; Wait reports `Changes were not saved` and leaves the window open; Discard closes, removes the recovery journal, and leaves no orphan `relatix-backend.exe`; relaunch shows no crash-recovery prompt and restores no discarded edits; a valid student/course 1:M project saves, SQL preview and SQL export validation gates work; layout drag, Auto Layout, and Undo/Redo restore positions; SVG (2,946 bytes, real vector, no image or foreignObject), PNG (84,975 bytes), PDF (35,077 bytes, `%PDF-`), SQL (287 bytes), and JSON (6,898 bytes) all export; light and dark themes apply; discarding an invalid edit left the SQLite database byte-identical (SHA-256 `b65d4a6585bcc4a268e70b8a033a8e79689f102db59e51d8deaa68acaf80ec3a` before and after) and the saved primary key intact; final clean close showed no dialog and stopped the backend. | Completed (installation verified) | Root cause fixed and re-verified in the packaged build: the close path always offers Wait/Discard/Cancel, validation failure never traps the user, exit discard is journal-then-close transactional, approved exits override the renderer beforeunload guard, and backend shutdown is sequenced before quit. Artifact path: `[LOCAL_PATH_REDACTED] Setup 0.1.0.exe`. Test installations and isolated data are confined to `%LOCALAPPDATA%\Temp\relatix-fresh-install` and `%LOCALAPPDATA%\Temp\relatix-fresh-data` and can be removed after verification. Only NSIS is configured; no portable EXE target exists or was produced. No commit, push, reset, clean, or stash; no user project data was modified. Next step: user review and explicit approval to commit the release-ready source, then distribute the installer; no further code changes are required for the close/recovery fix or packaging. |
