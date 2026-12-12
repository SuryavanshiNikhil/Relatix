# ARCHITECTURE.md

Project: **Relatix - Rule-Based Chen ER Diagram Generator**
Document status: Approved architecture baseline with a dev-only startup token exception; Phase 3 Days 1-7 complete. Duplicate relationship names, explicit FK/unique key metadata, and expanded semantic attribute types were approved on 2026-11-22; Phase 2 implementation is authorized next, with later phases gated separately.
Version: 1.3 (approved model/capability amendments)
Last updated: 2026-11-22
Final product name: **Relatix** (approved 2026-11-02)

This document defines the technical design. Requirement details are in `PROJECT_REQUIREMENTS.md`. Status and next steps are in `DEVELOPMENT_PROGRESS.md`. The Interactive ER Diagram Editor is mandatory core functionality, not an optional extension. PDF is a mandatory derived export; editable SVG remains the primary diagram export.

---

## 1. System Overview

Relatix is a single-user, offline desktop application composed of three processes:

```
+-------------------------------------------------------------+
| Electron main process (trusted)                             |
|  - window lifecycle, menus, native dialogs                  |
|  - Python sidecar lifecycle, token, port                    |
|  - authenticated HTTP proxy for renderer API calls          |
|  - PDF generation (printToPDF) and native file writes       |
+------------------------------+------------------------------+
                               | IPC (contextBridge, allowlist)
+------------------------------v------------------------------+
| Renderer (sandboxed, contextIsolation)                      |
|  React + TypeScript                                         |
|  - wizard / forms / schema store / validation UI            |
|  - SVG diagram, ELK layout, interaction, undo/redo          |
|  - SVG/PNG/PDF print-surface serialization, SQL preview     |
+------------------------------+------------------------------+
                               | HTTP 127.0.0.1 + token (main only)
+------------------------------v------------------------------+
| Python sidecar (FastAPI, uvicorn)                           |
|  - canonical Pydantic schema                                |
|  - rule engine, validation, SQL generation                  |
|  - SQLite project persistence and migrations                |
+-------------------------------------------------------------+
```

The renderer never holds the backend token. Direct renderer-to-backend HTTP is not part of the design. This removes CORS exposure, keeps the token in the trusted process, and gives the renderer a mockable API boundary.

### 1.1 Process Responsibilities

| Concern | Owner |
|---|---|
| Canonical schema definition | Backend Pydantic models |
| Transport TypeScript types | Generated from FastAPI OpenAPI |
| Schema editing operations | Renderer domain module (same canonical shape) |
| Rule derivation | Backend |
| Validation | Backend (authoritative) |
| Project persistence | Backend SQLite |
| Layout | Renderer (ELK.js + attribute pass) |
| SVG rendering | Renderer |
| Interaction, selection, zoom/pan | Renderer |
| Undo/redo | Renderer |
| Native file dialogs and writes | Electron main |
| Diagram export serialization (SVG/PNG/PDF print surface) | Renderer; PDF bytes produced by main; files written by main |
| SQL serialization | Backend generation, exported via main |
| Packaging | Electron Builder + PyInstaller |

---

## 2. Architecture Decisions

### ADR-001: Local Python sidecar, not embedded Python

**Decision:** The backend runs as a separately packaged PyInstaller executable, spawned by Electron main on `127.0.0.1` with an ephemeral port and a per-launch token. In `npm run dev`, the orchestrator starts the Python backend once and Electron attaches to it; the development token is generated once and persisted only in gitignored `.env.development.local`.

**Why:** Keeps FastAPI/Pydantic as the single rules and validation authority, isolates crashes, and is testable independently.

**Trade-offs:** Additional packaging complexity, sidecar startup latency, antivirus sensitivity, and orphan-process risk. Mitigated in Phase 0 with a packaging spike and explicit lifecycle handling.

### ADR-002: Pydantic is the single schema source of truth

**Decision:** `SchemaDocument` and related models are defined only in Pydantic. FastAPI's OpenAPI document is exported to a file, and TypeScript transport types are generated with `openapi-typescript`. Hand-written TS uses aliases of the generated types; no independent schema semantics are defined in TS. JSON contract fixtures are validated by both test suites.

**Why:** Prevents Python/TypeScript drift, especially for validation and SQL-facing semantics.

**Trade-offs:** A code generation step in the build. Generated types are committed or regenerated deterministically during checks.

### ADR-003: Renderer owns SVG and layout; backend owns rules and SQL

**Status:** Approved 2026-11-03 (D-06).

**Decision:** ELK.js layout, SVG generation, interaction, undo/redo, and SVG/PNG serialization run in the renderer. Validation, rule derivation, SQL, and persistence run in the backend.

**Why:** Avoids two rendering implementations and keeps diagram interaction local and responsive. Matches the approved split in `AGENTS.md`.

**Trade-offs:** Backend alone cannot render an SVG. Server-side rendering is explicitly out of scope.

### ADR-004: Schema and layout are separate versioned documents

**Decision:** Persist `schema_json` and `layout_json` in separate columns (and separate version fields) of the same project record. Layout is keyed by stable schema UUIDs.

**Why:** Meets the approved architecture rule, allows layout-only changes without validation, supports undo/relayout independently, and makes regeneration safe.

**Trade-offs:** Requires reconciliation when elements are created/deleted.

### ADR-005: SQLite via stdlib `sqlite3`, no ORM

**Decision:** Use `sqlite3` with a repository layer, explicit SQL, WAL mode, and `PRAGMA user_version` migrations.

**Why:** Small dependency surface, full control over SQL, no ORM mapping complexity for JSON documents. The app database stores projects only.

**Trade-offs:** Manual repository code and migration handling.

### ADR-006: Snapshot-based undo/redo

**Status:** Approved 2026-11-03 (D-08).

**Decision:** Undo history stores immutable snapshots of `{schema, layout}` plus a label, capped at 100 entries. Drags create one snapshot on pointer-up. Project switching clears history.

**Why:** ER project documents are small; snapshots are robust and simple compared with inverse operations across two data structures.

**Trade-offs:** Memory grows with schema size and history depth. Cap and measure in Phase 7.

### ADR-007: Main-process API proxy

**Status:** Approved 2026-11-03 (D-07).

**Decision:** Preload exposes a narrow `api.request` IPC method. Main validates path/method, attaches the token, calls the sidecar, and returns status and JSON. No generic network or filesystem access is exposed.

**Why:** Keeps the token out of the renderer, avoids CORS, simplifies CSP, and centralizes error handling.

**Trade-offs:** IPC serialization overhead (negligible for project-sized payloads) and an extra layer to test.

### ADR-008: Binary relationships in v1

**Decision:** Relationships have exactly two endpoints in v1. The data model uses an endpoint array to allow future n-ary support, but validation rejects counts other than two.

**Why:** Chen notation supports n-ary relationships, but the brief consistently describes connecting entities and the SQL mapping is much simpler and safer for binary relationships. N-ary is explicitly deferred.

**Trade-offs:** Some valid ER models cannot be expressed until a later phase. D-01 was approved on 2026-11-02: binary relationships only in v1.

### ADR-009: Deterministic visual system

**Decision:** A small token set defines black/white notation, typography, spacing, and selection/focus states. Diagram geometry derives from measured text and fixed shape rules.

**Why:** Professional appearance, consistent exports, and testable layout.

**Trade-offs:** No diagram export themes. The approved 2026-11-22 reference-based UI redesign adds application-shell Light/Dark and accent preferences and a dark in-app canvas presentation; serialization continues to emit the original black-on-white notation tokens.

### ADR-010: Zustand for renderer state

**Status:** Approved 2026-11-03 (D-08).

**Decision:** Use one schema/project store and one editor/UI store with typed actions. No router and no UI framework in v1. CSS Modules plus tokens.

**Why:** Small, testable, avoids duplicating schema state, and supports command-based history. The wizard, forms, and canvas all mutate the same store through domain operations.

**Trade-offs:** Requires discipline to keep transient state out of the canonical store.

### ADR-011: No server-side layout or rendering

**Decision:** Layout and diagram export serialization are renderer responsibilities; PDF bytes are produced by main from the renderer's print surface. The backend has no graph-layout dependency.

**Why:** Single implementation, smaller backend bundle, and interactive performance.

**Trade-offs:** Headless SQL/validation is available, but headless diagram export is not.

### ADR-012: Editable diagram is mandatory and schema-authoritative

**Status:** Confirmed mandatory by the user on 2026-11-02.

**Decision:** The SVG diagram is the primary editing surface after either input method. All entity, attribute, relationship, endpoint, key, cardinality, and participation edits go through canonical schema domain operations. The renderer keeps no second editable schema. Layout contains only geometry (positions, viewport, routing hints) keyed by stable schema IDs.

**Why:** This is a mandatory product requirement. It guarantees that validation, SQL, JSON, SVG, and every other output reflect manual edits rather than the original wizard/form snapshot.

**Trade-offs:** Every editor action needs a testable domain operation and reconciliation logic. Purely visual tweaks that would imply schema changes are not permitted.

### ADR-013: Validation-gated persistence and unsaved-changes guard

**Decision:** Domain operations reject structurally inconsistent edits (dangling endpoints, keys invalid for the owner/kind). Validation runs after schema changes and immediately before manual save and autosave. Error-severity issues block persistence; the backend re-validates every write. Invalid edits remain in memory, are marked invalid/unsaved, and trigger a Save / Discard / Cancel guard on project switch, window close, or app quit. Layout-only changes reuse the same save path and validation gate.

**Why:** The user requires validation before saving and prevention of invalid or disconnected relationships and inconsistent keys. The requirement is enforced in the renderer UX and again at the trusted backend boundary.

**Trade-offs:** Invalid drafts cannot be persisted to the project database. A crash can lose invalid unsaved edits unless the non-authoritative recovery journal in ADR-014 is intact. The last valid saved project is never corrupted. The UI must make the invalid-unsaved state prominent and must not silently close.

### ADR-014: Non-authoritative crash recovery journal

**Decision:** Invalid-unsaved edits may be preserved only in a separate, debounced, atomically written recovery journal under `<Electron userData>/recovery/`, never in the project database. The journal records the project ID, the base saved revision, schema/layout versions, the raw schema and layout, the current validation summary, a timestamp, and an integrity checksum. It is not a project record and is not consumed by normal loading, SQL generation, or exports; recovered data is validated only after explicit Review. On launch, if an intact journal exists, the app offers Review Recovery, Discard, or Later. Review is allowed only when the checksum is valid, the saved project still exists, and the base revision matches; otherwise recovered data can be inspected or copied read-only but never merged automatically. Recovered edits open as invalid-unsaved state with the normal validation gate and unsaved-changes guard. A successful valid save or explicit Discard removes the journal; Later preserves it without loading it. If the journal cannot be written or verified, invalid edits may be lost on crash, but the last valid saved project remains authoritative and unchanged.

**Why:** This preserves as much work as possible without weakening validation-gated persistence or allowing invalid data to overwrite the last valid saved project.

**Trade-offs:** Adds a small local recovery file that may contain project data under `userData`; it is excluded from logs and deleted after valid save or discard. A crash during journal writing can lose the newest invalid edits, but atomic replacement preserves the last complete journal. Recovery is deliberately explicit rather than automatic.

---

## 3. Canonical Data Model

### 3.1 Document Shapes (conceptual JSON)

```jsonc
{
  "id": "uuid",
  "name": "University",
  "description": "optional",
  "schema": {
    "schemaVersion": 1,
    "entities": [
      {
        "id": "uuid",
        "name": "Student",
        "kind": "strong",
        "attributes": [
          {
            "id": "uuid",
            "name": "student_id",
            "kind": "simple",
            "key": "primary",
            "dataType": "TEXT",
            "parentId": null,
            "derivation": null
          }
        ]
      }
    ],
    "relationships": [
      {
        "id": "uuid",
        "name": "Enrolls",
        "kind": "regular",
        "endpoints": [
          {
            "entityId": "uuid",
            "cardinality": "1",
            "participation": "mandatory",
            "role": null
          },
          {
            "entityId": "uuid",
            "cardinality": "M",
            "participation": "optional",
            "role": null
          }
        ],
        "attributes": []
      }
    ]
  },
  "layout": {
    "layoutVersion": 1,
    "viewport": { "x": 0, "y": 0, "zoom": 1 },
    "nodes": {
      "uuid": {
        "x": 120,
        "y": 80,
        "width": 160,
        "height": 64,
        "pinned": false
      }
    },
    "edges": {}
  },
  "revision": 7,
  "createdAt": "2026-11-02T10:00:00Z",
  "updatedAt": "2026-11-02T10:05:00Z"
}
```

### 3.2 Model Invariants

- All element IDs are UUID strings generated with `crypto.randomUUID()` or Python `uuid4()`. IDs never change on rename.
- Entity, relationship, and attribute names are trimmed, non-empty, at most 100 characters, and contain no control characters. Names may contain Unicode.
- Arrays preserve declaration order. Determinism of layout (for new nodes), SQL column order, and export ordering depends on this.
- `parentId` refers to an attribute in the same owner's `attributes` array. The parent must be `composite`. Cycles are forbidden.
- Attribute `keyStatus` is `primary` only for strong entities, `partial` only for weak entities, `foreign` or `unique` only for simple leaf entity attributes, and `none` otherwise. Relationship attributes cannot be primary, partial, foreign, or unique. Keys apply only to simple leaf attributes.
- Foreign-key attributes carry explicit reference metadata: referenced entity, referenced attribute, and referenced key. The referenced attribute must be a primary or unique simple leaf attribute on the referenced entity, and type configuration must be compatible.
- A weak entity has exactly one identifying relationship to a strong owner in v1.
- An identifying relationship has one weak endpoint with cardinality `M` and mandatory participation, and one strong endpoint with cardinality `1`.
- Relationship endpoints reference existing entities. Exactly two endpoints in v1.
- Relationship display names are not unique identifiers; relationship UUIDs are. Entity names are unique case-insensitively; attribute names are unique case-insensitively within their owner.
- `dataType` is a semantic type: `VARCHAR`, `CHAR`, `INT`, `BIGINT`, `SMALLINT`, `DECIMAL`, `FLOAT`, `DOUBLE`, `DATE`, `TIME`, `DATETIME`, `TIMESTAMP`, `BOOLEAN`, `EMAIL`, or legacy `TEXT`. `VARCHAR` defaults to length 255; `CHAR` requires a length; `DECIMAL` requires precision and scale; `EMAIL` is semantic and maps to SQL `VARCHAR(254)`. Legacy `TEXT` remains valid for backward compatibility.
- Layout keys may reference deleted elements transiently; the layout reconciler prunes them.
- Schema and layout versions are independent integers. Unknown versions are rejected with an upgrade-required error.

### 3.3 Derived Rule Outputs

The rule engine produces an immutable `RuleContext` used by validation and SQL generation:

- `entityById`, `attributeById`, `relationshipById` indexes;
- owner map for attributes;
- composite hierarchy and flattened leaf lists;
- effective primary key for each entity (owner key + partial keys for weak entities);
- identifying relationship resolution and weak ownership;
- cardinality summaries (`1:1`, `1:M`, `M:M`);
- relational mapping plan (tables, columns, FKs, PKs, warnings).

The diagram also consumes cardinality summaries and weak/identifying flags, but it does not duplicate validation logic.

---

## 4. Backend Design

### 4.1 Package Layout (approved 2026-11-03)

```
backend/
  pyproject.toml
  requirements.lock
  relatix_backend/
    __init__.py
    main.py                 # FastAPI app factory, lifespan, token dependency
    api/
      deps.py               # auth, get_repo, get_settings
      health.py
      projects.py
      validation.py
      sql.py
      errors.py             # error envelope handlers
    core/
      config.py             # env: port, token, db path, log path
      logging.py
      security.py           # constant-time token check
      exceptions.py
    domain/
      enums.py
      models.py             # Pydantic v2 canonical schema
      issues.py             # issue/severity/target models
      mapping.py            # relational mapping plan models
    rules/
      engine.py             # build RuleContext
      keys.py
      composites.py
      cardinality.py
      naming.py?            # app-side name normalization, not SQL naming
    validation/
      engine.py             # registry + orchestration
      catalog.py            # codes, messages, severities
      rules_schema.py
      rules_entity.py
      rules_attribute.py
      rules_relationship.py
      rules_sql.py
    sql/
      generator.py
      naming.py
      mapping.py
      renderer.py           # deterministic DDL text
    storage/
      database.py           # connection, WAL, PRAGMA user_version
      migrations.py
      projects_repo.py
    scripts/
      export_openapi.py
      run_dev.py
  tests/
    unit/
    integration/
    fixtures/
  build/
    relatix-backend.spec
```

### 4.2 API Contract (v1)

All endpoints are under `/api/v1` and require `X-Relatix-Token` matching the per-launch token. The backend binds to `127.0.0.1` only. Renderer calls go through the Electron main proxy.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Readiness, app version, schema/layout version support |
| GET | `/projects` | List project summaries |
| POST | `/projects` | Create project; returns full record |
| GET | `/projects/{id}` | Read project |
| PUT | `/projects/{id}` | Validate and save with `expectedRevision`; 422 on error issues, 409 on conflict |
| DELETE | `/projects/{id}` | Delete project |
| POST | `/validate` | Validate a schema, return issues |
| POST | `/sql/generate` | Generate SQLite DDL or return validation errors |

Project creation and every project write validate the schema. Error-severity issues are rejected with `VALIDATION_FAILED`; warning-severity issues are saved with the project. The backend re-validates even when the renderer has already validated, so an invalid schema cannot be persisted by bypassing the UI. SQL generation uses the same gate.

Error envelope:

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Schema has validation errors.",
    "details": { "issues": [] }
  }
}
```

Common codes: `UNAUTHORIZED`, `NOT_FOUND`, `CONFLICT`, `INVALID_PAYLOAD`, `VALIDATION_FAILED`, `INTERNAL_ERROR`.

### 4.3 Storage Schema

Database location: `<Electron userData>/relatix.db`. Development fallback: `backend/dev-data/relatix.db`, gitignored.

Crash-recovery journal location: `<Electron userData>/recovery/unsaved-<projectId>.json`. It is separate from the project database, written atomically via a temporary file and rename, and validated by SHA-256 checksum before use. It is never loaded as a project automatically and is deleted after a successful valid save, explicit discard, or clean resolution of the unsaved-changes guard. Stale temporary files are removed on startup; logs never include journal contents.

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE projects (
  id              TEXT PRIMARY KEY NOT NULL,
  name            TEXT NOT NULL,
  description     TEXT NOT NULL DEFAULT '',
  schema_json     TEXT NOT NULL,
  layout_json     TEXT NOT NULL,
  schema_version  INTEGER NOT NULL,
  layout_version  INTEGER NOT NULL,
  revision        INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

CREATE INDEX idx_projects_updated_at ON projects(updated_at DESC);

CREATE TABLE app_meta (
  key   TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
```

- Migrations are sequential Python functions keyed to `PRAGMA user_version`; each runs in a transaction.
- `schema_json` and `layout_json` are serialized from validated Pydantic/JSON structures with stable key ordering.
- A project write is committed only after validation returns zero error-severity issues and the revision matches. Schema and layout are written atomically in the same transaction.
- Deletions are permanent in v1 with confirmation in the UI.
- A pre-migration backup is not required in v1; migrations must be additive and tested against fixture databases. Destructive migrations are forbidden without explicit approval.

### 4.4 Rule Engine

`build_rule_context(schema)` is pure and deterministic. It resolves:

- attribute ownership and composite leaves;
- primary/partial keys and effective entity keys;
- identifying relationship chains (one level in v1);
- 1:1/1:M/M:M summaries per relationship;
- SQL mapping decisions (FK side, junction tables, helper tables).

Validation rules consume the context and schema; SQL generation consumes the context and mapping plan. Neither re-implements key resolution.

### 4.5 Validation Catalog

Issues have `code`, `severity`, `message`, `target {kind, id}`, optional `relatedIds`, and optional `hint`. Error issues block SQL generation, SQL export, project creation, manual save, and autosave. Warnings never block generation or persistence.

Validation is paired with command-level guards in the schema domain layer. Guards reject direct attempts to create a relationship endpoint that references a missing entity, leave a relationship without two endpoints, create a dangling connector, assign a partial key to a strong entity, assign a primary key to a weak entity, put a key on a composite/multivalued/derived attribute, or attach a key to a relationship attribute. Entity deletion cascades owned attributes and connected relationships in one confirmed undoable operation, or is blocked while dependencies exist. Guards prevent corrupt states from entering the canonical schema; validation remains the final authority and the backend re-validates every write.

| Code | Severity | Rule |
|---|---|---|
| SCH001 | error | Schema must contain at least one entity |
| SCH002 | error | Entity names must be unique case-insensitively |
| SCH003 | retired | Reserved. Relationship names may be duplicated; identity is the stable UUID. |
| SCH004 | error | Attribute names must be unique case-insensitively within their owner |
| SCH005 | error | Every attribute parent and relationship endpoint must reference an existing element |
| SCH006 | error | Entity has no attributes |
| SCH007 | error | Names must be non-empty, at most 100 chars, without control characters |
| SCH008 | error | Element IDs must be unique within the schema |
| ENT001 | error | Strong entity must have at least one primary key attribute |
| ENT002 | error | Weak entity must have at least one partial key attribute |
| ENT003 | error | Weak entity must have exactly one identifying relationship |
| ENT004 | error | Weak entity has no strong owner (owner must be a strong entity in v1) |
| ENT005 | error | Strong entity cannot use partial keys |
| ENT006 | error | Weak entity cannot use primary keys; use partial keys |
| ATTR001 | error | Composite attribute must have at least one child |
| ATTR002 | error | Parent attribute must exist, be composite, and have the same owner |
| ATTR003 | error | Composite attribute hierarchy must not contain a cycle |
| ATTR004 | error | Only composite attributes may have children |
| ATTR005 | error | Keys may only be assigned to simple leaf attributes |
| ATTR006 | error | Multivalued, derived, or composite attributes cannot be keys |
| ATTR007 | error | Relationship attributes cannot have key status |
| ATTR008 | error | Foreign-key reference is missing, targets a missing element, or targets a non-key attribute |
| ATTR009 | error | Foreign-key and referenced key data-type configuration are incompatible |
| ATTR010 | error | Data-type configuration is invalid for the selected semantic type |
| ATTR011 | error | Foreign-key references are only valid on simple leaf entity attributes |
| REL001 | error | Relationship must have exactly two endpoints |
| REL002 | error | Endpoint entity must exist |
| REL003 | error | Identifying relationship must have exactly one weak and one strong endpoint |
| REL004 | error | Weak endpoint of an identifying relationship must use cardinality M and mandatory participation |
| REL005 | warning | Self-referencing relationship requires review |
| REL006 | error | Identifying relationship cannot connect two strong entities or two weak entities |
| SQL001 | warning | Generated table name collision resolved deterministically |
| SQL002 | warning | Generated column name collision resolved deterministically |
| SQL003 | warning | Derived attribute omitted from SQL |
| SQL004 | warning | Mandatory participation is not enforceable by SQLite constraints for this mapping |

SQL001-SQL004 are produced from the relational mapping plan. The SQL generation endpoint returns the same warning codes alongside the generated DDL so the UI does not have two warning vocabularies. They never block generation. SQL001-SQL004 are the only `SQL`-prefixed issue codes and all are warnings; there are no `SQL`-prefixed error codes. SQL naming collisions are resolved deterministically as SQL001/SQL002 warnings, not errors. `VALIDATION_FAILED` is an API error-envelope code, not a validation issue code. `SCH003` is retired and must not be reintroduced as an active validation issue; existing tests and fixtures that assert it must be replaced as part of the approved Phase 2 change.

SCH008 covers the global element-ID namespace across entities, relationships, entity attributes, and relationship attributes. `documentId` is excluded because it identifies the document rather than a schema element. Duplicate occurrences are reported individually with target location metadata (`ownerKind`, `ownerId`, `collection`, and `collectionIndex`); endpoint targets use the relationship ID plus a zero-based `endpointIndex`. Duplicate detection occurs before any single-value index is built, so no object can be silently overwritten. Validation issue identity excludes the generated message and includes the complete target location and sorted related IDs.

The catalog is versioned with the schema version. Adding or changing rules requires an approved requirements update.

### 4.6 SQL Generation

Mapping rules (SQLite dialect, deterministic):

1. **Strong entity** → table with one column per simple leaf attribute. Composite attributes are flattened to their leaves; the parent ellipse is structural only. Effective primary key → `PRIMARY KEY`. Key columns are `NOT NULL`.
2. **Weak entity** → table with owner effective-key columns plus partial-key columns. `PRIMARY KEY (owner keys..., partial keys...)`, foreign key to the owner table. The identifying relationship itself creates no additional table. Relationship attributes on the identifying relationship are stored on the weak entity table; simple and composite leaf attributes become columns, derived attributes are omitted with warning SQL003, and multivalued attributes use helper tables keyed by the weak entity effective key.
3. **Multivalued attribute** on entity E → table `<E>_<attribute path>` with E's effective-key columns, the value column, `PRIMARY KEY (key columns..., value)`, and a foreign key to E.
4. **1:M relationship** → foreign key on the M-side table referencing the 1-side effective key. When the user defines an explicit FK attribute for that relationship endpoint, the generator reuses that attribute's name and semantic type configuration; otherwise it derives a deterministic FK column name. Nullability is `NOT NULL` when the M-side participation is mandatory, otherwise nullable. Relationship attributes become columns on the M-side table.
5. **M:M relationship** → junction table with foreign keys to both entities' effective keys. `PRIMARY KEY` covers all FK columns. Relationship attributes become columns. Mandatory participation cannot be enforced by DDL → warning SQL004.
6. **1:1 relationship** → foreign key on the endpoint selected by rule: prefer a mandatory endpoint; if both are equal, the second endpoint. Add `UNIQUE` on the FK columns. An explicit FK attribute on the selected endpoint is reused when compatible. Nullability follows the holder's participation. A mandatory non-holder participation cannot be fully enforced → warning SQL004.
7. **Relationship attributes** follow the related table: M-side table for 1:M, FK-holder table for 1:1, junction table for M:M, and the weak entity table for identifying relationships. Composite attributes flatten; derived attributes are omitted with warning SQL003; multivalued relationship attributes create helper tables keyed by the relationship instance key, except identifying relationships, which use the weak entity effective key.
8. **Self-relationships** use role labels where present and the same rules; FK columns are prefixed/resolved deterministically on collision.
9. **Derived attributes** are omitted from DDL with warning SQL003. No triggers or views are generated in v1.
10. **Identifier handling:** all identifiers are double-quoted, with embedded quotes doubled. NUL and control characters are rejected by validation. Table/column name candidates preserve user names unless a collision occurs; collisions are resolved by deterministic suffixing (`_2`, `_3`, ...) with warning SQL001/SQL002.
11. **Types:** Semantic types are emitted as deterministic SQL column types. `VARCHAR(n)` and `CHAR(n)` emit parameterized types; `DECIMAL(p,s)` emits precision/scale; `INT/BIGINT/SMALLINT/FLOAT/DOUBLE/DATE/TIME/DATETIME/TIMESTAMP/BOOLEAN` emit their SQL type names; `EMAIL` is semantic in the schema and emits `VARCHAR(254)`. Legacy `TEXT` remains supported and is emitted as `TEXT` for backward compatibility. D-04 is superseded by the 2026-11-22 approved amendment.
12. **Output:** begins with `PRAGMA foreign_keys = ON;` followed by `CREATE TABLE` statements. Statement order follows entity declaration order, then relationship/attribute helper tables in declaration order. No transaction wrapper is included in the generated text.
13. **Determinism:** the same schema and options produce identical text. SQL is generated only when validation has zero errors.

SQL is never executed by the application. Tests execute generated SQL in an isolated in-memory SQLite database to verify it parses and creates the intended constraints.

---

## 5. Renderer Design

### 5.1 Source Layout (approved 2026-11-03)

```
src/
  main/
    index.ts               # app, window, lifecycle
    backend.ts             # spawn, health wait, token, shutdown
    apiProxy.ts            # allowlisted HTTP proxy
    ipc.ts                 # typed IPC handlers
    menu.ts
    dialogs.ts
    recovery.ts            # non-authoritative invalid-unsaved journal
    paths.ts
    logger.ts
  preload/
    index.ts               # contextBridge API
    types.ts
  renderer/
    index.html
    main.tsx
    app/
      App.tsx
      screens/
      styles/
        tokens.css
        globals.css
    domain/
      schema/
        factories.ts
        operations.ts
        selectors.ts
        invariants.ts
      layout/
        types.ts
        merge.ts
        defaults.ts
      commands/
        history.ts
        labels.ts
      export/
        svgSerializer.ts
        pngRasterizer.ts
        pdfPrintSurface.ts
    features/
      projects/
      wizard/
      manual-form/
      validation/
      diagram/
        DiagramView.tsx
        SvgCanvas.tsx
        shapes/
          EntityShape.tsx
          AttributeShape.tsx
          RelationshipShape.tsx
          Connector.tsx
        layout/
          elkLayout.ts
          attributeLayout.ts
          geometry.ts
          textMeasure.ts
        interaction/
          useDrag.ts
          useZoomPan.ts
          useKeyboard.ts
          hitTesting.ts
        export/
          exportDiagram.ts
      sql/
      settings/
    services/
      apiClient.ts
      validationService.ts
      projectService.ts
    store/
      projectStore.ts
      editorStore.ts
      uiStore.ts
    components/
      ui/
  shared/
    api/
      generated.ts         # openapi-typescript output
    fixtures/
      schema-minimal.json
      schema-university.json
      schema-invalid.json
      layout-example.json
scripts/
  dev.mjs
  generate-types.mjs
  check-contracts.mjs
  build-backend.ps1
  package.ps1
resources/
  icons/
  backend/                 # populated at build time
tests/
  renderer/
  contract/
```

### 5.2 State Model

- `projectStore`: canonical project document, revision, dirty/saving/saved/invalid-unsaved/error state, latest validation report, last validation sequence number, and recovery-journal status. Recovery data is never part of the canonical project until the user explicitly reviews it and it passes the normal save gate.
- `editorStore`: selection, hover, active tool, drag preview, history stacks, layout status, zoom/pan transient state (mirrored into layout on commit).
- `uiStore`: dialogs, panels, notifications, wizard draft.

Rules:

- Components never hold canonical schema copies. Forms use controlled fields backed by the store and commit through domain operations.
- Every schema mutation goes through a domain operation and creates a history entry.
- Domain operations run guards before producing a new immutable schema. Guard failures leave the current state untouched and return an actionable field/issue error.
- Layout changes (drag, pan/zoom commit, relayout) also create history entries but never mutate schema and do not invoke schema validation during the gesture.
- Backend validation is authoritative. Renderer does only cheap structural guards (required fields, name length) for immediate form feedback.
- Debounced validation uses a request sequence; stale responses are discarded.
- Every write path (manual save and autosave) runs the validation gate. If the latest validation has errors or is stale, the save is blocked, status becomes `invalid-unsaved`, and the issues panel opens. Warnings allow the write.
- Successful writes use the latest revision and surface 409 conflicts. A dirty flag is derived from the document compared with the last saved snapshot; saving clears it.
- Layout-only changes validate the unchanged schema at write time (the backend always validates), but do not trigger a validation request on every drag frame.
- When the state is invalid-unsaved, a debounced recovery-journal write captures the current schema/layout, base revision, validation summary, timestamp, and checksum. This is not a project save and never changes the project database.

### 5.3 Schema Edit and Save Flow

```
user action
  -> domain guard (reject dangling endpoints / invalid keys)
  -> new immutable schema
  -> history snapshot
  -> diagram view model + incremental layout reconciliation
  -> debounced POST /validate (sequence N)
  -> latest report updates issues/highlights (stale responses discarded)

save trigger (manual save, autosave, project create/switch)
  -> ensure current validation report is current; else run validate now
  -> if error-severity issues: mark invalid-unsaved, show issues, DO NOT WRITE
  -> PUT /projects/{id} with expectedRevision
  -> backend re-validates; 422 keeps invalid edits in memory
  -> success: update revision, mark saved, refresh last-saved snapshot, delete recovery journal
  -> 409: show conflict recovery UX; keep local edits
```

Layout-only flow: operation → history snapshot → layout reconcile/render → save trigger → validation gate → write. No validation request is needed for each drag frame, but no write occurs until the schema passes the gate.

Crash-recovery flow while invalid-unsaved:

```
invalid schema/layout change
  -> recovery journal write (debounced, atomic, checksummed; never the project DB)
  -> app crash or force quit
  -> last valid project database record remains unchanged
  -> next launch verifies journal integrity and base revision
  -> prompt: Review Recovery / Discard / Later
  -> Review: load recovered schema/layout as invalid-unsaved beside the last valid saved baseline
  -> normal validation + unsaved-changes guard; explicit valid save is required to clear the journal
  -> Discard: delete journal; Later: keep journal without loading it
```

If the journal is damaged, has a checksum failure, does not match the project's base revision, or the saved project no longer exists, Review is disabled and the recovered data can only be inspected or copied read-only. It is never merged automatically.

### 5.4 Wizard and Form Builder

Both are thin UI layers over the same domain operations and validation report:

- Wizard keeps a draft `SchemaDocument` in `editorStore`/`uiStore`, asks ordered questions, supports back/forward, and ends with a review that creates a project.
- Project creation from the wizard review applies the same validation gate as saving: errors block creation; warnings are allowed.
- Manual builder edits an open project through lists and forms.
- A shared schema summary/issue list component is used by both.
- Both input methods hand the finished schema to the same mandatory diagram editor; neither produces a frozen diagram.
- Tests assert that equivalent answers/forms produce deep-equal canonical schemas and that both route into the same editor model.

### 5.5 Diagram Rendering

SVG structure (conceptual):

```
<svg viewBox=...>
  <rect class="canvas-background" />
  <g class="viewport" transform="translate(...) scale(...)">
    <g class="connectors">...</g>
    <g class="nodes">
      <EntityShape /> <WeakEntityShape />
      <RelationshipShape /> <IdentifyingRelationshipShape />
      <AttributeShape /> <MultivaluedAttributeShape /> <DerivedAttributeShape />
    </g>
    <g class="composite-connectors">...</g>
    <g class="labels">...</g>
    <g class="selection-overlay" data-export="ignore">...</g>
  </g>
</svg>
```

- Every visual element is a React SVG element (`rect`, `ellipse`, `polygon`, `line`, `polyline`, `path`, `text`, `tspan`). No HTML overlay, no `<foreignObject>`, no screenshot.
- Entity rectangles omit `rx`/`ry` or set them to `0`.
- Weak entities draw an outer and inner rectangle with a fixed gap.
- Attributes are ellipses; multivalued uses nested ellipses; derived uses `stroke-dasharray`.
- Keys render as a `<line>` under the text; partial keys use a dashed line.
- Composite relationships render as SVG lines from parent to child.
- Relationship diamonds are `<polygon>`; identifying relationships nest two diamonds.
- Mandatory participation uses two parallel connector lines; optional uses one.
- Cardinality labels `1`/`M` sit near endpoints. The derived summary (1:1, 1:M, M:M) remains canonical schema data but is not drawn inside the relationship diamond; only endpoint labels are rendered on the diagram.
- Connector geometry intersects the actual border of rectangles, ellipses, and diamond polygons. Self-relationships use a looped path.
- Connector paths are recomputed from the canonical schema and layout on every render. There is no separately stored connector model and no free-floating line.
- Relationship endpoint handles can be dragged to another existing entity. The operation updates the canonical endpoint atomically, reroutes connectors, validates, and creates one undo entry.
- Line routing avoids intersecting unrelated nodes where practical; cardinality labels are offset from lines and participate in collision checks. Double participation lines keep a visible gap.
- Text measurement uses a shared canvas-based utility with cached results and the same font token as rendering. Wrapping is word-first with character fallback.
- Selection/focus overlays are excluded from exports and do not change the exported appearance.
- Entity, attribute, relationship, and connector marks are selectable and editable; every schema-affecting edit flows through the canonical store, while drag/viewport edits flow only through layout state.

### 5.6 Layout Engine

Two phases:

1. **Core ELK layout**
   - Nodes: entities and relationships (not attributes).
   - Edges: entity–relationship connections.
   - Algorithm: ELK `layered`, left-to-right, with fixed spacing. ELK positions are deterministic for identical inputs/options.
   - Node sizes come from text measurement and shape padding.
   - ELK edge routes are ignored; connectors are drawn as straight SVG geometry between borders.

2. **Deterministic attribute placement**
   - Attributes are placed in rings around the owner, ordered by structural grouping and declaration order.
   - Composite children extend outward along the parent branch direction.
   - Collision detection against placed nodes, core nodes, and connector corridors; candidate positions are scored deterministically.
   - Bounded iterations; if no collision-free slot exists, the least-overlapping slot is used and a layout warning is exposed in development logs (no schema impact).

Layout operations:

- **Initial/incremental placement:** on element creation, compute a deterministic position near its owner/connected counterpart; do not move existing manual positions.
- **Auto Arrange (preserve pins):** full ELK recomputation; pinned nodes remain fixed and are treated as obstacles. May warn if constraints conflict.
- **Reset Layout:** clears pins and recomputes everything.
- Layout is asynchronous at the service boundary; Phase 6 may run ELK in a Web Worker if the performance budget requires it.
- Layout reconciliation removes positions for deleted IDs, preserves IDs across renames, and fills missing nodes.
- Saved layout is authoritative on reopen. Opening a project does not silently relayout or overwrite saved positions.
- Fit-to-screen computes a viewBox from the diagram bounds plus padding, clamped to the approved zoom range.

### 5.6.1 Connector Routing and Readability

After node and attribute placement, a deterministic routing pass computes each connector:

1. Choose anchors on the source/target borders based on relative node centers.
2. Try the straight segment; if it intersects an unrelated node (excluding owner/attribute groups), generate a small set of candidate two-segment paths around the obstacle.
3. Score candidates by node intersections, crossing count, length, and bend count in that order.
4. Reserve label boxes for endpoint cardinality labels; place labels on the least-overlapping side of the segment.
5. Draw mandatory participation as two parallel segments with a fixed offset; optional as one.
6. Recompute on every schema or layout change. Endpoint reassignment updates schema first, then reroutes.

If no acceptable route exists, the least-bad deterministic route is used. Connectors never exist independently of a canonical relationship endpoint or composite attribute parent-child link.

### 5.7 Interaction and Editing

#### Selection and layout
- Single selection; selection state is exposed through `aria-selected`.
- Pointer drag on a node updates a preview; commit on pointer-up creates one undo entry.
- Wheel zoom is cursor-centered; space+drag and middle-drag pan; keyboard equivalents are provided.
- Fit-to-screen is available from the toolbar and menu, with a keyboard shortcut.
- Delete key removes the selected element after confirmation or with undo available.
- Zoom/pan commitments are persisted as layout viewport; transient frames are not.

#### Entities
- Toolbar/inspector supports add, rename, edit, and delete.
- Entity kind can change between strong and weak only when the resulting key definitions and identifying relationship state remain valid; otherwise the guard blocks the change with an explanation.
- Deleting an entity cascades owned attributes and connected relationships in one confirmed undoable operation, or is blocked while dependencies require explicit handling.
- A newly added entity receives a deterministic layout position and remains fully editable.

#### Attributes
- Add, rename, edit, and delete attributes on entities or relationships.
- Change kind (simple, composite, multivalued, derived), data type, parent, derivation description, and key status.
- Changing a composite/multivalued/derived kind or deleting a parent is guarded so child attributes cannot be orphaned; the UI requires reassignment or a confirmed cascade.
- Key toggles are validated against entity kind and attribute kind immediately.

#### Relationships
- Add, rename, edit, and delete relationships and endpoints.
- Inspector edits connected entities, per-endpoint cardinality `1`/`M`, participation, and role labels. Choosing a combined 1:1/1:M/M:M updates both endpoint cardinalities consistently.
- Connect mode: select source entity, then target, then create a relationship via a small dialog with defaults (name, 1:M, optional).
- Endpoint handles can be dragged to another existing entity (reconnect). Disconnect deletes the relationship or reassigns endpoints; both are undoable.
- Identifying relationships and relationship attributes are editable; structural rules are enforced by guards and validation.
- Relationship positions are layout-only; cardinality/participation/endpoints are schema changes.

#### Undo, persistence, and guards
- Every schema and layout change is undoable/redoable with a meaningful label; drags and relayouts each produce one entry.
- Save and autosave use the validation gate in section 5.3. Invalid edits are never written.
- Dirty state is tracked against the last saved snapshot. Project switch, new/open project, window close, and app quit invoke a Save / Discard / Cancel guard.
- If Save is blocked by validation errors, the guard explains the blocking issues and keeps Save visible but unable to complete; it also offers Discard or Cancel and never silently discards. Choosing the blocked Save action reveals the issue list so the user can return and fix errors.
- If the app crashes or is force-killed while invalid edits exist, the last valid project record remains unchanged; any intact recovery journal is offered on next launch under ADR-014, never auto-loaded or auto-saved.
- Reopening restores schema and layout, including positions, pins, and viewport.
- Validation issue click selects the target and pans it into view.

### 5.8 Export

- **SVG:** serialize from the live SVG tree with selection overlays removed, tight bounds plus padding, white background, inline `<style>`, `xmlns`, `<title>`/`<desc>`, and a portable font stack. No external references. Exported SVG is editable in standard tools.
- **PNG:** rasterize the serialized SVG via an `Image` + canvas at 1x/2x/3x with white background. No external assets.
- **PDF (mandatory):** build a print surface from the same standalone SVG serialization, with selection/focus/validation overlays removed, white background, inline styles, and a portable font stack. The renderer sends only sanitized SVG markup and page options to main; main uses a fixed local HTML wrapper in a hidden sandboxed `BrowserWindow` and calls `webContents.printToPDF` with background printing and A4/Letter portrait/landscape page settings. The diagram is fitted to one page without clipping. No scripts or remote content are accepted. PDF bytes are written through the native save dialog. This is a derived visual export from the current diagram, not a screenshot, and does not replace editable SVG. Unlike SQL, PDF is not a persistence/SQL validation gate; it always represents the current edited diagram state.
- **JSON:** export the project document including schema and layout versions.
- **SQL:** request generation from the backend; block on validation errors; save the returned text.
- Native save dialogs and writes are handled by main. Renderer passes sanitized default names and content/bytes. Main rejects paths not chosen by the dialog.

---

## 6. Electron Main and Security

### 6.1 Window

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` where compatible.
- Production loads local files only. Navigation and window-open handlers are denied.
- CSP: local scripts/styles only, no remote content; minimal inline allowances if required by the bundler. No remote fonts or images.
- DevTools only in development builds.
- The main process intercepts window close and app quit. It asks the renderer whether the project has unsaved changes, then shows a native Save / Discard / Cancel decision. Cancel aborts the close; Save runs the validation-gated save first; Discard is explicit and never the default.
- In-app project switch and new/open actions use the same guard in the renderer before replacing project state. The last valid saved project and layout are never mutated by a discarded or failed save.

### 6.2 Backend Lifecycle

1. Acquire the Electron single-instance lock; `npm run dev` additionally acquires a filesystem startup lock so duplicate development launches are rejected or recovered.
2. Resolve `userData` paths and logs.
3. In packaged production, generate a 32-byte random token. In `npm run dev`, `scripts/dev.mjs` loads or generates the token in gitignored `.env.development.local`, selects a free localhost port, and passes both values to Electron through main-process-only `RELATIX_DEV_BACKEND_*` variables.
4. Select a free localhost port unless the dev orchestrator already provided one; pass `RELATIX_PORT`, `RELATIX_TOKEN`, `RELATIX_DB_PATH`, `RELATIX_LOG_PATH` to the sidecar.
5. Spawn `backend/relatix-backend.exe` (packaged) or the configured Python/uvicorn command (standalone development), `windowsHide: true`. Under `npm run dev`, skip spawning because the orchestrator owns the backend process.
6. Poll `/health` with the token for up to 15 seconds; surface a startup error with log location on failure. The dev orchestrator separately waits for `/health` and the projects endpoint before starting Electron.
7. Proxy renderer API requests; attach token; return structured status.
8. On quit, request graceful shutdown, then terminate the child tree if needed. `npm run dev` also stops both backend and frontend child trees on exit, signals, stale locks, or unexpected child exit. Avoid orphan processes.
9. On unexpected backend exit, notify the renderer, disable persistence-dependent actions, and offer retry. Do not silently restart in a loop.

Log files live under `userData/logs`. stdout/stderr are captured with size limiting. Tokens and full project bodies are never logged.

### 6.3 IPC Surface (minimal)

- `api.request({ method, path, body, requestId })` — allowlisted `/api/v1` paths and methods.
- `app.getInfo()` — versions, platform, backend status.
- `app.onBackendStatus(callback)` — ready/degraded/failed events.
- `app.documentStateChanged({ projectName, dirty, invalidUnsaved, canSave, validationErrorCount })` — renderer-to-main state for close/quit decisions.
- `app.confirmUnsaved({ projectName, savePossible })` — native Save / Discard / Cancel dialog for close/quit; returns the decision.
- `file.save({ suggestedName, filters, text | bytes })` — native save dialog and safe write for exports.
- `file.exportPdf({ suggestedName, svgMarkup, pageSize, orientation })` — main validates the SVG-only print payload, renders it with a fixed local HTML wrapper in a hidden sandboxed window, calls `printToPDF`, and writes through a native save dialog.
- `recovery.write({ projectId, baseRevision, schema, layout, validationSummary })` — atomic, debounced journal write under the fixed `userData/recovery` path; never a project write.
- `recovery.list()` / `recovery.read(projectId)` / `recovery.discard(projectId)` — inspect and resolve recovery journals; no renderer-supplied filesystem paths.
- `file.openProject()` — optional project JSON import dialog (read-only path chosen by user).
- Menu commands forwarded to renderer (`new`, `open`, `save`, `exportSvg`, `exportPng`, `exportPdf`, `exportJson`, `exportSql`, `undo`, `redo`, `relayout`, `fitToScreen`, `zoomIn`, `zoomOut`, `resetZoom`, `closeProject`).

Project persistence itself uses `api.request` against `/projects`; native file dialogs are for exports and optional imports only. The renderer never receives the token, and main never exposes arbitrary filesystem or database access.

No generic `readFile`, `writeFile`, `exec`, URL fetching, or DB access is exposed.

---

## 7. Build and Packaging

### 7.1 Development

- `npm run dev` starts the Python backend once, waits for health and the projects endpoint, then starts Vite and Electron. Electron attaches to that backend without spawning a duplicate.
- Standalone Electron development without the orchestrator still spawns the backend using the local Python environment and `uvicorn`, or a prebuilt sidecar when configured.
- Renderer served by Vite/electron-vite with HMR.
- API types regenerated from the backend OpenAPI export.
- Production and standalone Electron startup generate the token at runtime. The only `.env` exception is the gitignored `.env.development.local` used by `npm run dev`; it stores a local-only token and port, is never loaded into production packaging, and never exposes the token to the renderer.

### 7.2 Production

1. Build renderer/main/preload with electron-vite.
2. Export OpenAPI and verify generated types are current.
3. Build the backend with PyInstaller in one-folder mode (faster startup, easier diagnostics; determine final choice in Phase 0).
4. Stage the backend folder under Electron resources via electron-builder `extraResources`.
5. Build an NSIS x64 installer with Electron Builder.
6. Verify on a clean Windows VM: launch, backend readiness, CRUD, autosave, SVG/PNG/PDF/JSON/SQL exports, uninstall, no orphan process.

### 7.3 Versioning

- App semantic version in `package.json` and installer metadata.
- Schema and layout version integers evolve independently.
- SQL generator behavior is tied to the app version and tested by golden fixtures.
- Migration version is independent of schema version.

---

## 8. Dependencies

Only these categories are planned. Versions are pinned in lockfiles during Phase 0.

### Renderer/runtime
- `react`, `react-dom` — UI.
- `elkjs` — graph layout.
- `zustand` — state store.
- No router, UI kit, icon library, charting library, or utility CSS framework.

### Electron/build
- `electron`, `electron-vite`, `vite`, `@vitejs/plugin-react`, `typescript`.
- `electron-builder`.
- `eslint`, `typescript-eslint`, `eslint-plugin-react-hooks`, `prettier`.
- `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`.
- `openapi-typescript` (dev-only type generation).
- PDF export uses Electron's built-in `printToPDF`; no PDF library is added.

### Backend
- `fastapi`, `uvicorn`, `pydantic` v2.
- Python standard library `sqlite3`, `uuid`, `json`, `logging`.
- No ORM, no NumPy/pandas, no ML packages.

### Backend dev/packaging
- `pytest`, `pytest-cov`, `httpx` (TestClient), `ruff`, `pyinstaller`.

Dependency additions require approval and a documented reason in `DEVELOPMENT_PROGRESS.md`.

---

## 9. Testing Strategy

### 9.1 Backend
- Unit tests for every validation rule with minimal fixtures, including positive and negative cases.
- Rule engine tests for keys, composites, identifying relationships, cardinality, and mapping plans, including identifying-relationship attributes mapped to weak entity tables and multivalued helper tables keyed by the weak entity effective key.
- SQL golden tests plus execution of generated DDL in an in-memory SQLite database; verify PK/FK/UNIQUE/NOT NULL via `PRAGMA table_info` and `PRAGMA foreign_key_list`.
- Determinism tests: generate twice and compare byte-for-byte.
- Repository and migration tests against temporary databases.
- API integration tests with token auth, error envelopes, optimistic concurrency, and project roundtrips.
- Contract fixtures validated through Pydantic.

### 9.2 Renderer
- Domain operation tests: add/edit/delete entities, attributes, relationships, endpoints; invariants preserved.
- Layout merge tests: renames preserve IDs/positions; deletes prune; new nodes receive positions; pinned nodes honored.
- Undo/redo tests: schema and layout operations, grouping, cap.
- Geometry/text measurement tests with deterministic font metrics stubs.
- Component tests render SVG and assert required elements/attributes: sharp rects, double shapes, dashed styles, underlines, diamonds, double lines, labels.
- Export serialization tests: no overlays, valid XML, standalone SVG, correct bounds; PNG scales; PDF print surface contains the same SVG geometry and no selection/validation overlays.
- Main-process PDF integration tests: `printToPDF` produces a `%PDF-` file, expected page size/orientation, white background, and no script/remote payload acceptance.
- Editor operation tests for entity add/rename/retype/delete cascade, attribute kind/key/parent changes, relationship endpoint reassignment, cardinality summary editing, and participation changes.
- Guard tests proving dangling endpoints, missing entity references, invalid key assignments, and orphaned composite children are rejected before entering schema state.
- Save-gate tests: errors block manual save, autosave, and project creation; warnings allow writes; backend rejects invalid writes even when called directly.
- Unsaved-guard tests: dirty tracking, Save/Discard/Cancel behavior, canceled close leaves state intact, invalid Save explains blocking issues.
- Crash-recovery tests: atomic journal write and checksum verification; simulated crash leaves the project database byte-identical; Review/Discard/Later behavior; base-revision mismatch and corrupt journal are read-only; recovered invalid data cannot be saved or auto-merged; successful valid save clears the journal.
- Store/service tests with a mocked preload API: validation sequencing, autosave debounce, conflict handling.
- Contract fixture tests against generated types.

### 9.2a Automated desktop E2E (Playwright)
- `npm run test:e2e` starts the real app through `scripts/dev.mjs --e2e` and attaches Playwright to Electron over a local CDP endpoint. No browser binary is downloaded or used.
- E2E mode isolates `userData`, the backend SQLite database, recovery data, exports, logs, and reports under `e2e-artifacts/`. The isolated state is wiped once when the web server starts and preserved across in-run Electron restarts.
- The main process exposes E2E-only hooks: sanitized backend API failure logging in `apiProxy`, direct atomic writes to the E2E export directory in `exports`, and a dedicated `userData` path. These hooks are inactive in production.
- Crash recovery is simulated by writing `e2e-restart.json`, closing CDP, and killing the Electron process tree; `dev.mjs` relaunches Electron with an incremented `launchId` and rewrites the ready file.
- Cursor-centered wheel zoom attaches a native non-passive `wheel` listener to the SVG because React's `onWheel` listener is passive in the current runtime.
- The PDF print adapter maps `BrowserWindow.webContents` to the export manager, loads the vector print surface from a local `data:` URL, and clears the load timer on every failure path.

### 9.3 Manual/packaged smoke (Windows)
- Clean install, launch offline, create via wizard and manual builder, edit, undo/redo, save/reopen, relayout, export SVG/PNG/PDF/JSON/SQL, open the PDF in a standard viewer, run generated SQL in an external SQLite client, quit and verify no orphan backend process.
- Simulate a crash with invalid unsaved edits; verify the saved project is unchanged, the recovery prompt appears, and recovered data cannot auto-save until valid.

### 9.4 Commands (finalized in Phase 0)
`npm run test`, `npm run test:renderer`, `npm run test:backend`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run package`.

---

## 10. Risks and Mitigations

| ID | Risk | Impact | Mitigation |
|---|---|---|---|
| R-01 | Python 3.14 not fully supported by PyInstaller or dependencies | Packaging blocked | Phase 0 spike; use Python 3.12/3.13 for the sidecar; pin in build docs. D-09 approved 2026-11-03: 3.12/3.13 is the default unless 3.14 is proven compatible. |
| R-02 | Electron + PyInstaller sidecar startup/orphan failures | App unusable, lingering processes | Lifecycle state machine, readiness polling, graceful shutdown, kill-tree fallback, packaging tests |
| R-03 | Antivirus false positives on unsigned PyInstaller binaries | Install/launch friction | Prefer one-folder build, document signing option, test on clean VM |
| R-04 | ELK + custom attribute placement produces overlapping or poor layouts | Poor usability | Deterministic tests, collision pass, manual drag fallback, relayout, golden layouts |
| R-05 | SVG text metrics differ between layout, UI, and export | Overlaps/clipping | Shared canvas measurement utility, font tokens, geometry tests, export uses rendered state |
| R-06 | Pydantic/TypeScript contract drift | Runtime/type errors | Generated TS types, OpenAPI check, shared JSON contract fixtures in both test suites |
| R-07 | Autosave/undo inconsistency or data loss | Trust loss | Single store, revision-based optimistic concurrency, autosave error UX, migration tests |
| R-08 | SQL mapping cannot express all ER participation semantics | Incorrect expectations | Explicit warning catalog, documentation, tests; never claim enforcement that DDL lacks |
| R-09 | Large schemas degrade interaction | Poor performance | 200/1000/300 budget, incremental layout, worker option, profiling in Phase 10 |
| R-10 | Unicode/Windows path/encoding issues | Corrupted exports/DB | UTF-8 everywhere, pathlib, non-ASCII fixtures, packaged smoke test |
| R-11 | Unauthorized local access to sidecar | Local data exposure | Random token, localhost binding, token kept in main, request allowlist |
| R-12 | Scope creep / accidental AI dependency | Violates constraints, delays | Hard restrictions in AGENTS.md, dependency approval gate, per-phase review |
| R-13 | Validation gate prevents saving work-in-progress; a crash may lose invalid edits if no intact recovery journal exists | User frustration/data loss | Prominent invalid-unsaved state, issue panel, Save/Discard/Cancel guard, non-authoritative recovery journal, last valid snapshot preserved, automated save-gate and crash-recovery tests |
| R-14 | Editor operations bypass canonical schema or diverge from forms | Corrupt or inconsistent outputs | Single store, domain operations only, guard tests, no second editable model, backend re-validation |
| R-15 | Connector routing/label collisions make complex diagrams unreadable | Poor usability | Deterministic routing pass, label reservation, readability tests, drag/relayout fallback |
| R-16 | PDF print rendering differs from the on-screen SVG or fails offline | Unusable PDF export | Reuse the standalone SVG print surface, fixed local HTML wrapper, no remote assets, page-fit tests, packaged PDF smoke test |
| R-17 | Recovery journal contains stale or mismatched invalid data | Accidental overwrite or confusion | Checksum + base-revision match, explicit Review/Discard/Later, read-only fallback, no automatic merge or save, journal cleanup tests |

---

## 11. Phase Plan Reference

The authoritative phase checklist, acceptance criteria, and status live in `DEVELOPMENT_PROGRESS.md`. Phases 0–2 are committed. Phase 3 Stage 1 is complete, independently verified, and uncommitted; Phase 3 Stages 2–7 and all later phases require separate explicit user authorization.

---

## 12. Document History

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-11-02 | Initial proposed architecture. |
| 0.2 | 2026-11-02 | Integrated mandatory editable-diagram architecture (ADR-012), validation-gated persistence and unsaved-changes guard (ADR-013), schema guards, endpoint reconnection, connector routing/readability, fit-to-screen, revalidation on write, tests, and risks. |
| 0.3 | 2026-11-02 | Approved final product name Relatix; confirmed ADR-012 interactive editor as mandatory core functionality. No architectural behavior changed. |
| 0.4 | 2026-11-02 | Added mandatory PDF export via a renderer-built print surface and Electron `printToPDF`; added ADR-014 non-authoritative crash-recovery journal for invalid-unsaved edits; clarified the single SQL warning catalog and removed SQL error-code ambiguity. |
| 0.5 | 2026-11-03 | Approved ADR-003 process ownership (D-06): renderer owns layout/SVG/interaction/undo/export serialization, backend owns validation/SQL/persistence, Electron main owns PDF/native files/API proxy. No architectural behavior changed. |
| 0.6 | 2026-11-03 | Approved ADR-007 transport security (D-07): token stays in Electron main, renderer uses an allowlisted IPC API proxy, backend binds localhost with a per-launch token. No architectural behavior changed. |
| 0.7 | 2026-11-03 | Approved ADR-006 and ADR-010 state management (D-08): Zustand project/editor/UI stores, snapshot undo/redo capped at 100, canonical domain operations only. No architectural behavior changed. |
| 0.8 | 2026-11-03 | Approved D-09: target Python 3.12/3.13 for the packaged PyInstaller backend unless the Phase 0 spike proves 3.14 compatibility. All decisions D-01 through D-10 are approved. |
| 0.9 | 2026-11-03 | Approved the backend package layout, renderer source layout, and project folder structure baselines. Validation catalog, derived-attribute description, self-relationship role label, and v1 out-of-scope list approved in the requirements baseline. Awaiting explicit final planning approval. |
| 1.0 | 2026-11-03 | Explicit final planning approval granted. Architecture baseline approved; Phase 0 remains held pending separate authorization to start. |
| 1.1 | 2026-11-05 | Status reconciliation: Phases 0–2 committed, Phase 3 Stage 1 complete and uncommitted, later stages unauthorized. No architectural behavior changed. |
| 1.2 | 2026-11-21 | Added dev-only startup orchestration: one managed backend process, gitignored `.env.development.local` token/port, Electron attach mode, startup lock, child-tree shutdown, and preserved production per-launch token behavior. |
| 1.3 | 2026-11-21 | Documented real-desktop Playwright E2E verification over CDP, isolated E2E state/export hooks, Electron restart simulation, non-passive wheel zoom, and the `webContents`-backed PDF print adapter. No production architecture behavior changed. |
