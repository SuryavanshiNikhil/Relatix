# PROJECT_REQUIREMENTS.md

Project: **Relatix - Rule-Based Chen ER Diagram Generator**
Document status: Approved requirements baseline (2026-11-03) with the reference-based UI redesign scope approved on 2026-11-22; duplicate relationship names, explicit foreign keys/unique keys, and expanded attribute data types approved on 2026-11-22. Phase 2 (duplicate relationship names) is authorized next; the foreign-key, data-type, SQL, UI, and regression phases require their own authorization gates.
Version: 1.2 (approved capability amendments)
Last updated: 2026-11-22

This document is the authoritative functional and non-functional requirements record. Requirement text marked **Confirmed** comes directly from the approved project brief. Items marked **Proposed** are design decisions needed to make the brief implementable and require user approval before Phase 0.

**Final product name:** Relatix (approved 2026-11-02).
**Mandatory core functionality:** the Interactive ER Diagram Editor (FR-EDIT) is confirmed mandatory (2026-11-02), not optional scope.
**Mandatory exports:** SVG, PNG, PDF, JSON, and SQL are in scope for v1. PDF is a mandatory derived export; editable SVG remains the primary diagram export.

---

## 1. Product Vision

Relatix is an offline Windows desktop application for students, instructors, and database designers. Users describe a database domain through structured questions or direct forms. Relatix converts that description into:

1. a canonical, validated database schema,
2. an editable Chen-notation ER diagram rendered as real SVG,
3. executable SQLite DDL with explicit constraints and semantic warnings,
4. exportable files.

The application must behave deterministically. No part of the pipeline may use AI, machine learning, generative imagery, or remote services.

---

## 2. Hard Product Restrictions (Confirmed)

- No AI, LLM, pretrained model, image generation, or AI-assisted diagram generation.
- The diagram is never a static screenshot inside the application.
- All rendered diagram elements must be actual editable SVG elements.
- **The interactive ER diagram editor is mandatory.** Diagrams produced by the Guided Wizard or Manual Form Builder must remain fully editable.
- **The canonical ER schema is the single source of truth.** Every manual diagram edit updates the schema, and validation, SQL generation, JSON export, SVG rendering, and all other outputs consume the updated schema.
- **Invalid changes cannot be saved.** Relationships must never be disconnected from real entities, key definitions must remain consistent, and project saves require validation with zero error-severity issues. Warnings are allowed.
- **Unsaved changes must be guarded.** The user must be warned before unsaved changes are discarded on project switch, project close, or application quit.
- **PDF export is mandatory.** PDF is generated from the current diagram's vector print surface, not a screenshot, and never replaces editable SVG as the primary export.
- **Invalid data must never overwrite the last valid saved project.** A crash while invalid unsaved edits exist may leave those edits only in a non-authoritative recovery journal. Recovery requires explicit user action, is marked invalid-unsaved, and must pass validation before it can be saved as project data.
- Entity rectangles use sharp corners only.
- Default visual style is professional black and white.
- Cardinality uses 1:1, 1:M, and M:M.
- Participation supports optional and mandatory.
- Existing working functionality must be preserved.
- The application works fully offline. No telemetry, analytics, external API calls, CDNs, or remote assets.

---

## 3. Technology Stack (Confirmed)

| Layer | Technology |
|---|---|
| Desktop shell | Electron |
| Frontend | React, TypeScript, HTML, CSS |
| Diagram | Custom SVG components, ELK.js |
| Backend | Python, FastAPI, Pydantic v2 |
| Application storage | SQLite |
| Testing | pytest, Vitest, React Testing Library |
| Packaging | Electron Builder, PyInstaller |

The final packaged backend runtime must be Python 3.12 or 3.13 unless PyInstaller support for Python 3.14 is proven in Phase 0 (see risk R-01).

---

## 4. Functional Requirements

The Interactive ER Diagram Editor (FR-EDIT, section 4.8) is mandatory core functionality. The remaining modules support it or consume the canonical schema it edits.

### 4.1 Guided Question Wizard (FR-WIZ)

- FR-WIZ-01: The wizard starts a new project and collects a project name, optional description, entities, attributes, relationships, cardinality, participation, and keys through ordered questions.
- FR-WIZ-02: The wizard supports strong and weak entities, identifying relationships, simple, composite, multivalued, and derived attributes, primary keys, partial keys, and relationship attributes.
- FR-WIZ-03: The user can navigate backward and forward without losing entered data.
- FR-WIZ-04: The wizard provides a review step that shows the resulting schema and live validation issues before project creation.
- FR-WIZ-05: The wizard must produce the exact same canonical schema model as the Manual Form Builder (FR-FORM).
- FR-WIZ-06: The wizard must not silently discard invalid input. Invalid fields are identified and explained.
- FR-WIZ-07: The wizard must be keyboard usable.

### 4.2 Manual Form Builder (FR-FORM)

- FR-FORM-01: Users can create and edit entities, attributes, relationships, endpoints, cardinality, participation, keys, and relationship attributes through structured forms.
- FR-FORM-02: The builder provides lists/tables for entities, attributes, and relationships with create, edit, and delete actions.
- FR-FORM-03: Destructive actions are undoable or confirmed.
- FR-FORM-04: The builder uses the same schema domain operations and canonical model as the wizard and diagram editor.
- FR-FORM-05: The builder shows validation errors and warnings in context and in a summary.
- FR-FORM-06: The builder must be keyboard usable.

### 4.3 Internal Schema Builder (FR-SCHEMA)

- FR-SCHEMA-01: A single canonical schema model represents project data.
- FR-SCHEMA-02: All elements use stable UUIDs. Renaming does not change IDs.
- FR-SCHEMA-03: Attributes are owned by an entity or a relationship. Composite attributes reference a parent attribute in the same owner. Attributes persist a stable semantic data type configuration and optional key/reference metadata; relationship and attribute display names are not schema identities.
- FR-SCHEMA-04: Schema versioning is explicit. Unknown future versions are rejected with an actionable message.
- FR-SCHEMA-05: Schema mutations are expressed as deterministic domain operations with tests.
- FR-SCHEMA-06: Schema data and diagram layout data are separate structures with independent version fields.

### 4.4 Database Rule Engine (FR-RULES)

- FR-RULES-01: The rule engine derives database semantics from the canonical schema using deterministic rules only.
- FR-RULES-02: Derived semantics include effective primary keys, weak-entity ownership, composite attribute flattening metadata, relationship cardinality summary, and relational mapping decisions.
- FR-RULES-03: The rule engine is pure and has no dependency on UI, network, or persistence.
- FR-RULES-04: Rule outputs are consumed consistently by validation, diagram labeling, and SQL generation.

### 4.5 Schema Validation Engine (FR-VALID)

- FR-VALID-01: Validation returns structured issues: stable code, severity (`error` or `warning`), human-readable message, target element type, and target ID.
- FR-VALID-02: Validation runs after every schema change and immediately before every manual save and autosave.
- FR-VALID-03: Error-severity issues block SQL generation, SQL export, and project persistence. Warnings do not block generation or persistence.
- FR-VALID-04: The diagram continues to render while issues exist so the user can locate them.
- FR-VALID-05: Validation must detect at minimum: duplicate entity/attribute names, missing references, invalid key usage, weak-entity violations, identifying relationship violations, malformed composites, invalid endpoints, disconnected relationships, inconsistent key definitions, invalid foreign-key references, incompatible FK types, invalid data-type configuration, and SQL naming collisions. Relationship display names may repeat; relationship identity is always the stable UUID. SQL table/column collisions are reported as non-blocking warnings SQL001/SQL002 under the single catalog in `ARCHITECTURE.md`; they are not error-severity issues.
- FR-VALID-06: The exact rule catalog is maintained in `ARCHITECTURE.md`; changes require approval.
- FR-VALID-07: Canonical domain operations must reject edits that would create a disconnected relationship, an endpoint referencing a missing entity, or a key that is invalid for its owner or attribute kind. Validation remains the final authority.
- FR-VALID-08: The backend re-validates every project write. A write containing error-severity issues is rejected even if the renderer bypasses its own save guard.

### 4.6 Chen ER Diagram Generator (FR-DIAGRAM)

The renderer must produce genuine SVG elements for all notation:

| Construct | Required rendering |
|---|---|
| Entity | Sharp-cornered rectangle, no rounded corners |
| Weak entity | Double sharp-cornered rectangle with visible gap |
| Attribute | Ellipse |
| Multivalued attribute | Double ellipse |
| Derived attribute | Dashed ellipse |
| Primary key | Solid underline on attribute text |
| Partial key | Dashed underline on attribute text in weak entities |
| Composite attribute | Parent ellipse connected to child ellipses |
| Relationship | Diamond polygon |
| Identifying relationship | Double diamond |
| Participation | Optional: single connector line; mandatory: double connector line |
| Cardinality | `1` or `M` label at each endpoint; derived 1:1 / 1:M / M:M summary |
| Connectors | Real SVG `<line>`, `<polyline>`, or `<path>` elements |

- FR-DIAGRAM-01: Diagram text must be SVG `<text>` (or `<tspan>`), not HTML overlays and not `<foreignObject>`.
- FR-DIAGRAM-02: The default theme is black strokes and text on white. No gradients, shadows, decorative color, or rounded entity rectangles.
- FR-DIAGRAM-03: The diagram must render from the canonical schema and layout without network access.
- FR-DIAGRAM-04: The live diagram must never be replaced by a raster image.
- FR-DIAGRAM-05: Fonts must use a portable system font stack with a generic fallback in exported SVG.

### 4.7 Automatic Layout Engine (FR-LAYOUT)

- FR-LAYOUT-01: ELK.js computes the core entity/relationship layout.
- FR-LAYOUT-02: A deterministic secondary pass places attributes and composite attribute trees around their owner without overlaps.
- FR-LAYOUT-03: Layout is keyed by stable schema element IDs.
- FR-LAYOUT-04: Automatic layout must not discard schema data.
- FR-LAYOUT-05: The user can regenerate layout while preserving pinned nodes, and can reset layout entirely.
- FR-LAYOUT-06: Deterministic inputs must produce deterministic layout output for the same seed/options.
- FR-LAYOUT-07: Layout must complete within the performance budget for the supported schema size.

### 4.8 Interactive Diagram Editor (FR-EDIT) - MANDATORY

The interactive editor is a core requirement, not an optional enhancement. Any diagram produced by the Guided Wizard (FR-WIZ) or Manual Form Builder (FR-FORM) must remain fully editable in the diagram editor. A static image, screenshot, or raster snapshot is never the primary diagram or the editing surface.

#### 4.8.1 Entity editing
- FR-EDIT-01: Add, rename, edit, and delete entities.
- FR-EDIT-02: Edit the entity properties available in the canonical model (name and kind) and change the entity type between strong and weak.
- FR-EDIT-03: Support strong and weak entity notation and semantics, including the identifying relationship and partial key rules.
- FR-EDIT-04: Entity deletion must cascade to owned attributes and connected relationships in a single confirmed, undoable operation, or be blocked while dependencies exist. A dangling relationship must never result.

#### 4.8.2 Attribute editing
- FR-EDIT-05: Add, rename, edit, and delete attributes on entities and relationships.
- FR-EDIT-06: Change attribute kinds: simple, composite, multivalued, and derived.
- FR-EDIT-07: Change attribute properties: data type, parent attribute for composites, optional derivation description, and key status.
- FR-EDIT-08: Change key properties among none, primary key, and partial key. Primary keys are valid only for strong-entity leaf attributes; partial keys are valid only for weak-entity leaf attributes; relationship attributes cannot be keys.
- FR-EDIT-09: Support composite attribute hierarchies and enforce valid parents and no cycles.

#### 4.8.3 Relationship editing
- FR-EDIT-10: Add, edit, and delete relationships.
- FR-EDIT-11: Rename relationships and change the connected entities (relationship endpoints).
- FR-EDIT-12: Change cardinality between 1:1, 1:M, and M:M. The editor exposes both per-endpoint `1`/`M` labels and the derived summary; changing either updates the canonical endpoint cardinalities consistently.
- FR-EDIT-13: Change optional and mandatory participation per endpoint.
- FR-EDIT-14: Support identifying relationships and relationship attributes, including attributes on regular and identifying relationships.
- FR-EDIT-15: Connect entities by creating relationships; disconnect by reassigning or deleting relationship endpoints with confirmation and undo.

#### 4.8.4 Visual diagram editing
- FR-EDIT-16: Drag and drop entities and relationship nodes to reposition them. Positions are stored in layout data, not in the canonical schema.
- FR-EDIT-17: Move and adjust relationship connections: reposition relationship nodes, reassign connector endpoints to other existing entities, and let connector geometry recompute automatically. Free-floating connector lines disconnected from canonical endpoints are forbidden.
- FR-EDIT-18: Maintain clear, readable relationship lines and cardinality labels. Routing must avoid overlapping unrelated nodes where practical and must update after schema or layout changes.
- FR-EDIT-19: Automatically update the diagram's shapes, labels, cardinality summary, participation lines, and connectors whenever schema properties change.
- FR-EDIT-20: Provide cursor-centered zoom, pan, and fit-to-screen. Keyboard-accessible equivalents are required.
- FR-EDIT-21: Provide selection and focus indicators that are excluded from exports.
- FR-EDIT-22: Clicking a validation issue selects and reveals its target element.
- FR-EDIT-23: All interactive SVG elements must be keyboard reachable with accessible names and selection state.

#### 4.8.5 Undo, redo, and saving
- FR-EDIT-24: Undo and redo all schema edits and layout edits (drag, relayout, viewport commits) with meaningful history labels. History is capped and clears when the project changes; it is not required to survive application restart.
- FR-EDIT-25: Persist every valid manual change to the open project. Saving and autosave are gated by validation (FR-EDIT-29); invalid edits remain in memory and are never silently treated as saved.
- FR-EDIT-26: Restore the last saved canonical schema and the last saved diagram layout when a project is reopened. Layout must not be discarded on schema reopen.
- FR-EDIT-27: Regenerate automatic layout without losing schema data, and support reset-layout and preserve-pins behavior.
- FR-EDIT-28: Warn the user before discarding unsaved changes when switching projects, creating/opening another project, closing the project window, or quitting the application. Offer Save, Discard, and Cancel; if validation errors block Save, explain what must be fixed.
- FR-EDIT-29: Run validation before manual save and autosave. Error-severity issues block persistence; warnings allow it. The backend re-validates on write. Invalid edits stay in memory, are clearly marked as unsaved and invalid, and remain subject to the unsaved-changes guard.

#### 4.8.6 Data consistency (critical)
- FR-EDIT-30: The canonical ER schema remains the single source of truth. Every manual diagram edit must update the schema through canonical domain operations.
- FR-EDIT-31: The renderer must not maintain a second independent editable schema or treat layout/visual properties as schema data.
- FR-EDIT-32: SQL generation, validation, JSON export, SVG rendering, and every other output must use the current edited schema, never the original wizard/form-generated snapshot.
- FR-EDIT-33: Prevent invalid or disconnected relationships and inconsistent key definitions at edit time and through validation.
- FR-EDIT-34: Schema, layout, and rendering must remain separate concerns. Pixel positions, zoom, pan, and viewport state live only in layout/editor state.
- FR-EDIT-35: Reopening a project restores the saved schema and saved layout; no automatic relayout is allowed to overwrite saved positions.

### 4.9 SQL Schema Generator (FR-SQL)

- FR-SQL-01: Generate deterministic SQLite DDL from the canonical validated schema.
- FR-SQL-02: Quote all identifiers. Escape embedded quotes correctly.
- FR-SQL-03: Emit primary keys, foreign keys, unique constraints, and not-null constraints where representable.
- FR-SQL-04: Map strong entities, weak entities, composite attributes, multivalued attributes, derived attributes, relationships, relationship attributes, and identifying relationships according to the mapping rules in `ARCHITECTURE.md`.
- FR-SQL-05: Block generation with a structured error when validation errors exist.
- FR-SQL-06: Emit non-blocking warnings where SQLite cannot enforce ER semantics, including certain mandatory participation cases.
- FR-SQL-07: Never execute generated SQL against the application database. Generated SQL is an output only.
- FR-SQL-08: The same validated schema always produces byte-identical SQL for the same options.

### 4.10 Export Engine (FR-EXPORT)

- FR-EXPORT-01: Export the diagram as standalone, self-contained, editable SVG.
- FR-EXPORT-02: Exported SVG must contain the diagram geometry, text, styling, and metadata needed to open in standard SVG tools.
- FR-EXPORT-03: Export PNG raster images at selectable scale (at least 1x, 2x, 3x) with a white background. PNG is a derived convenience export; the in-app diagram remains SVG.
- FR-EXPORT-04: Export the project as a JSON document containing schema and layout with versions.
- FR-EXPORT-05: Export generated SQL as a `.sql` file.
- FR-EXPORT-06: Use native save dialogs with sanitized default filenames and safe overwrite behavior.
- FR-EXPORT-07: Handle write failures with actionable errors and do not corrupt existing files.
- FR-EXPORT-08: Export the current diagram as a PDF document. PDF is mandatory in v1. It must use the current edited diagram, a white background, and the same diagram geometry and labels as the on-screen SVG; selection, focus, and validation overlays are excluded. PDF is a derived visual export and does not replace editable SVG.
- FR-EXPORT-09: Support at least A4 and Letter page sizes with portrait and landscape orientation, fitting the diagram to the page without clipping. PDF generation must work fully offline with no external assets or remote content. The same diagram and export options must produce the same visible content, though PDF container metadata may vary.
- FR-EXPORT-10: SVG, PNG, and PDF are visual exports of the current diagram. They are not project persistence and are not blocked by validation severity, though validation issues remain visible in the editor. SQL generation and SQL export remain blocked by error-severity issues.

### 4.11 Project Persistence (FR-PERSIST)

- FR-PERSIST-01: Store projects in a SQLite database under Electron `userData`.
- FR-PERSIST-02: Schema and layout are stored separately with independent version fields.
- FR-PERSIST-03: Projects can be created, listed, opened, renamed, saved, and deleted. Opening restores the saved schema and saved layout.
- FR-PERSIST-04: Autosave persists valid changes after a short debounce and exposes saved/saving/invalid/error status. Autosave must not persist a schema with error-severity issues.
- FR-PERSIST-05: Simultaneous stale writes are rejected with an optimistic concurrency conflict and recoverable UX.
- FR-PERSIST-06: Database migrations are versioned and must not destroy user projects.
- FR-PERSIST-07: Manual saves and autosaves validate first. The backend re-validates and rejects a write with error-severity issues; warnings are persisted.
- FR-PERSIST-08: The application tracks unsaved changes across schema and layout edits and invokes the unsaved-changes guard before discarding them.
- FR-PERSIST-09: Maintain a non-authoritative crash-recovery journal for invalid-unsaved edits outside the project database under Electron `userData`. Journal writes are atomic and debounced, and contain the project ID, base project revision, schema/layout versions, raw schema and layout, validation summary, timestamp, and integrity checksum. The journal must never be treated as validated project data by SQL generation, normal project loading, or exports, and it must never overwrite or be merged automatically into the last valid saved project. Writing the journal does not mark the project saved or clear the invalid-unsaved status. Recovered data enters the editor only through explicit Review and then passes the normal validation gate.
- FR-PERSIST-10: On startup, detect an intact recovery journal and offer explicit Review Recovery, Discard, or Later actions; never auto-open or auto-save recovered data. If the journal is intact and its base revision matches the saved project, Review opens the last valid saved project plus the recovered edits as invalid-unsaved state, with the unsaved-changes guard active. If the base revision does not match, the project is missing, or the journal is damaged, recovered data may be viewed or copied read-only but must not be merged automatically. Saving recovered edits requires the normal validation gate and an explicit user save. A successful valid save or explicit Discard removes the journal; otherwise it remains for a later prompt.

Crash behavior: invalid unsaved edits are never present in the project database. If the application crashes, those edits are lost unless an intact recovery journal exists; the last valid saved project and layout remain unchanged. If journal writing or verification fails, no invalid data is written to the project database and those invalid edits may be lost.

### 4.12 Packaging (FR-PACK)

- FR-PACK-01: Produce a Windows x64 installer with Electron Builder.
- FR-PACK-02: Bundle the Python backend with PyInstaller and start it as a local sidecar.
- FR-PACK-03: The packaged application runs offline and requires no separate Python installation.
- FR-PACK-04: Application data lives under Electron `userData`.
- FR-PACK-05: The sidecar is stopped when the application exits; orphan processes are avoided.
- FR-PACK-06: Startup failures produce actionable diagnostics and logs without exposing tokens or project contents.

---

## 5. Canonical Schema Requirements (Confirmed + Approved)

A project contains:

- project ID, name, optional description;
- schema version;
- entities;
- relationships;
- attributes owned by entities or relationships;
- validation issues (derived, not persisted);
- layout version and layout data (persisted separately from schema).

### 5.1 Entity

- Stable UUID.
- Name.
- Kind: `strong` or `weak`.
- Attributes.

### 5.2 Attribute

- Stable UUID.
- Owner: entity or relationship.
- Name.
- Kind: `simple`, `composite`, `multivalued`, or `derived`.
- Key: `none`, `primary`, `partial`, `foreign`, or `unique`.
- Optional parent attribute ID for composite children.
- Semantic data type: `VARCHAR`, `CHAR`, `INT`, `BIGINT`, `SMALLINT`, `DECIMAL`, `FLOAT`, `DOUBLE`, `DATE`, `TIME`, `DATETIME`, `TIMESTAMP`, `BOOLEAN`, `EMAIL`, or legacy `TEXT`.
- Optional type configuration: `length` for `VARCHAR`/`CHAR`; `precision` and `scale` for `DECIMAL`.
- Optional foreign-key reference metadata: referenced entity ID, referenced attribute ID, and resolved referenced key.
- Optional derivation description for derived attributes (documentation only, never executed) (**Approved 2026-11-03**).

New attributes default to `VARCHAR(255)`. `EMAIL` is stored semantically and emitted as `VARCHAR(254)` in SQL. Legacy `TEXT` attributes remain valid and preserve their stored meaning on save/load/export.

### 5.3 Relationship

- Stable UUID.
- Name. Relationship display names may be duplicated; identity and all behavior are keyed by the relationship UUID.
- Kind: `regular` or `identifying`.
- Exactly two endpoints (**Approved v1 scope, D-01**).
- Optional attributes.

### 5.4 Relationship Endpoint

- Entity ID.
- Cardinality: `1` or `M`.
- Participation: `mandatory` or `optional`.
- Optional role label to disambiguate self-relationships (**Approved 2026-11-03**).

### 5.5 Derived Semantics

- Cardinality summary is derived from both endpoints: 1:1, 1:M, or M:M.
- Effective primary key is derived by the rule engine.
- Weak entity keys combine the owner key and the weak entity partial key.

---

## 6. Validation Requirements (Approved Catalog)

Error-severity issues block SQL, SQL export, and project persistence (manual save and autosave). Warning-severity issues do not block generation or persistence.

Validation is complemented by command-level guards: domain operations reject edits that would create disconnected relationships, endpoints referencing missing entities, or keys invalid for the owner's entity kind or attribute kind. These guards prevent corrupt states from entering the canonical schema; the validation engine remains the final authority and the backend re-validates on write.

At minimum, validation must cover:

- schema has at least one entity;
- unique names for entities and attributes within their owner; relationship display names may repeat but every relationship retains a unique stable UUID;
- every attribute and relationship endpoint references an existing element;
- strong entities have at least one primary key attribute;
- weak entities have at least one partial key and an identifying relationship;
- primary keys cannot be multivalued, derived, or composite parents;
- weak entities cannot use primary keys; strong entities cannot use partial keys;
- foreign keys reference existing entity attributes that are primary or unique keys, with compatible data-type configuration;
- unique keys may be used for FK targets and do not replace required primary/partial keys;
- composite attributes have valid children and no cycles;
- multivalued and derived attributes have no children;
- relationship endpoints are exactly two in v1;
- identifying relationships connect exactly one weak entity to one strong owner, with weak-side cardinality `M` and mandatory participation;
- a weak entity has exactly one identifying relationship in v1;
- SQL table/column name collisions are surfaced before generation as non-blocking warnings SQL001/SQL002;
- data-type configuration is valid for the selected semantic type;
- every entity has at least one attribute (error SCH006; blocks project persistence and SQL readiness);
- element IDs are unique across entities, relationships, entity attributes, and relationship attributes (error SCH008); `documentId` is excluded from this namespace;
- self-referencing relationships are allowed but flagged as a warning for review.

SQL naming collisions are warnings SQL001/SQL002, not errors, because the mapping resolves them deterministically by suffixing. SQL003 (derived attribute omitted) and SQL004 (mandatory participation not enforceable) are also warnings. SQL001 through SQL004 are the only `SQL`-prefixed issue codes; no `SQL`-prefixed error codes exist. Transport error `VALIDATION_FAILED` is an API envelope code, not a validation issue code.

The full catalog with codes is in `ARCHITECTURE.md`.

---

## 7. Visual and Interaction Requirements (Confirmed)

- Default palette: black `#000000` strokes/text, white `#FFFFFF` background, optional neutral grays for non-primary UI chrome only.
- Diagram canvas uses a white background and clear black notation.
- Selection uses a non-decorative focus indicator (for example, a dashed bounding box) that does not alter exported appearance.
- Entity corners are square.
- No decorative icons inside diagram shapes.
- Labels wrap within shape bounds; text measurement is shared between layout and renderer.
- Zoom, pan, and fit-to-screen are available with defined ranges and tested bounds.
- Relationship connectors and cardinality labels remain readable after dragging, editing, and relayout.
- Keyboard shortcuts are documented in the UI or help.
- Undo/redo shortcuts: Ctrl+Z and Ctrl+Y / Ctrl+Shift+Z.
- Delete key deletes the selected element after confirmation or with undo availability.
- Unsaved changes trigger a Save / Discard / Cancel guard before project switch, window close, or application quit.

---

## 8. Non-Functional Requirements

- NFR-01: Windows 10/11 x64 support.
- NFR-02: Fully offline at runtime; no outbound internet connections.
- NFR-03: Backend binds only to `127.0.0.1` with a per-launch token.
- NFR-04: Electron `contextIsolation: true`, `nodeIntegration: false`, sandbox where compatible.
- NFR-05: Startup target: application window visible within 3 seconds; ready for editing within 5 seconds on a typical SSD machine.
- NFR-06: Supported schema budget for smooth editing: 200 entities, 1000 attributes, 300 relationships. Larger schemas may show a warning.
- NFR-07: Dragging, panning, zooming, and fit-to-screen remain responsive (target 30+ FPS) within the schema budget.
- NFR-08: Validation and SQL generation for the schema budget complete in under 250 ms on a typical desktop.
- NFR-09: Deterministic diagram layout and SQL output.
- NFR-10: The last valid saved project and layout are never corrupted by failed saves or crashes. Invalid unsaved edits are never written to the project database and are clearly marked; they trigger the unsaved-changes guard. A non-authoritative recovery journal may preserve them across a crash, but recovery requires explicit user action, remains invalid-unsaved, and must pass validation before a project save. The application must not silently discard or auto-merge recovered invalid data.
- NFR-11: UTF-8 text, including non-ASCII names, is preserved in UI, DB, SVG, and SQL.
- NFR-12: Application logs exclude tokens and full project contents.
- NFR-13: Critical domain logic has automated tests. Overall line coverage target for domain modules is at least 80%.
- NFR-14: Accessibility: keyboard navigation for wizard, forms, and diagram; accessible names; visible focus.

---

## 9. Out of Scope for v1 (Approved 2026-11-03)

- N-ary relationships (more than two endpoints).
- Weak entities with multiple identifying relationships or chained weak owners.
- Crow's foot notation, UML class diagrams, and other notations.
- Reverse engineering an existing database into an ER diagram.
- Multi-user collaboration, cloud sync, telemetry.
- AI-assisted naming, validation, or generation (permanently out of scope).
- DOCX export and configurable multi-page print layout beyond the required fitted A4/Letter PDF export.
- ~~Custom color themes, dark mode, user-supplied diagram themes.~~ **Superseded for the approved reference-based UI redesign on 2026-11-22:** the dark purple application shell, explicit Light/Dark theme selection, accent selection, and dark-canvas white-notation display are in scope. Generated SVG, PNG, and PDF exports remain black-on-white; no user-supplied diagram export theme is introduced.
- Executing generated SQL against a selected database server.
- Auto-migration of existing databases.

---

## 10. Acceptance Criteria Summary

A release is acceptable only when:

1. Both input methods create equivalent canonical schemas.
2. Every diagram construct in FR-DIAGRAM renders as real SVG with correct notation.
3. Any diagram generated by the wizard or manual builder remains fully editable; no static image is used as the editing surface.
4. Entity, attribute, and relationship editing work as specified, including strong/weak types, all attribute kinds, keys, cardinality, participation, identifying relationships, and relationship attributes.
5. Drag, endpoint reassignment, automatic connector updates, zoom, pan, and fit-to-screen work; relationship lines remain readable.
6. Every manual edit updates the canonical schema and all outputs consume the updated schema.
7. Undo/redo covers schema and layout edits; save/reopen restores the saved schema and saved layout.
8. Invalid or disconnected relationships and inconsistent keys are prevented; save/autosave require zero validation errors and the backend re-validates writes.
9. Unsaved changes prompt Save / Discard / Cancel before project switch, window close, or app quit.
10. Validation implements the approved catalog and blocks invalid SQL and persistence.
11. SQL output for representative schemas executes successfully in SQLite with expected constraints.
12. SVG/PNG/PDF/JSON/SQL exports succeed and reopen correctly; PDF opens in standard viewers with the expected diagram, page settings, white background, and no selection overlays.
13. All automated tests, lint, and typecheck pass.
14. The packaged Windows installer runs offline on a clean machine.
15. Documentation and progress files are current.
16. A simulated crash with invalid unsaved edits leaves the last valid saved project unchanged; on restart the recovery prompt appears, recovered data is never auto-merged or auto-saved, and invalid recovered data cannot be saved until the normal validation gate passes.
17. SQL warning/error naming is consistent: SQL001-SQL004 are non-blocking warnings and no SQL-prefixed error codes exist.

---

## 11. Approval Gates and Open Decisions

D-01 through D-10 are approved. No decisions remain open. IDs match `DEVELOPMENT_PROGRESS.md`.

| ID | Decision | Choice | Status |
|---|---|---|---|
| D-01 | Relationship arity | Binary relationships only in v1; model shape allows future n-ary | **Approved 2026-11-02** |
| D-02 | Weak entity scope | Exactly one identifying relationship to a strong owner; partial keys use dashed underlines | **Approved 2026-11-02** |
| D-03 | Relationship attributes | Supported in v1 on regular and identifying relationships; identifying-relationship attributes map to the weak entity table | **Approved 2026-11-02** |
| D-04 | Attribute SQL types | SQLite affinities with default `TEXT`; no length/precision in v1 | **Approved 2026-11-02** |
| D-05 | Export formats | Editable SVG primary; mandatory PDF; PNG, JSON, SQL also supported | **Approved 2026-11-02** |
| D-06 | Layout ownership | ELK.js and SVG rendering in renderer; validation/SQL/persistence in backend | **Approved 2026-11-03** |
| D-07 | Transport security | Renderer calls a main-process API proxy over IPC; token never reaches renderer | **Approved 2026-11-03** |
| D-08 | State management | Zustand store plus snapshot-based undo/redo | **Approved 2026-11-03** |
| D-09 | Python packaging runtime | Use Python 3.12 or 3.13 for PyInstaller compatibility unless 3.14 is proven | **Approved 2026-11-03** |
| D-10 | Application name | **Relatix** | **Approved 2026-11-02** |

The mandatory Interactive ER Diagram Editor requirement is confirmed core scope. All decisions D-01 through D-10 are approved. Final planning approval was granted on 2026-11-03. Phases 0–2 are committed, and Phase 3 Stage 1 is complete, independently verified, and uncommitted. Later phases require separate explicit user authorization.

---

## 12. Document History

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-11-02 | Initial requirements baseline from the master project instruction. |
| 0.2 | 2026-11-02 | Added the mandatory interactive ER diagram editor requirements, schema single-source-of-truth rules, validation-gated persistence, reconnect/line behavior, fit-to-screen, and unsaved-changes guard. Expanded acceptance criteria accordingly. |
| 0.3 | 2026-11-02 | Approved final product name Relatix; confirmed the Interactive ER Diagram Editor as mandatory core functionality; D-10 marked approved while D-01 through D-09 remain open. |
| 0.4 | 2026-11-02 | Added mandatory PDF export (A4/Letter, fitted, vector print surface), non-authoritative invalid-unsaved crash recovery, consistency checks for the mandatory editor and save guards, and single-catalog SQL warning naming (SQL001-SQL004; no SQL error codes). Approved D-01 (binary relationships only), D-02 (single strong owner for weak entities), D-03 (relationship attributes; identifying-relationship attributes on the weak entity table), D-04 (five SQLite affinities, default TEXT, no length/precision), and D-05 (SVG, PDF, PNG, JSON, SQL). |
| 0.5 | 2026-11-03 | Approved D-06: process ownership — renderer owns ELK.js layout, SVG rendering, interaction, undo/redo, and export serialization; Python backend owns validation/rules, SQL generation, and persistence; Electron main owns PDF generation, native file operations, and the API proxy. No functional requirement changed. |
| 0.6 | 2026-11-03 | Approved D-07: transport security — the renderer never receives the backend token, API calls use an allowlisted Electron main-process IPC proxy, and the backend binds to 127.0.0.1 with a per-launch token. No functional requirement changed. |
| 0.7 | 2026-11-03 | Approved D-08: Zustand with separate project/editor/UI stores; snapshot-based undo/redo of schema and layout capped at 100; all schema mutations through canonical domain operations. No functional requirement changed. |
| 0.8 | 2026-11-03 | Approved D-09: target Python 3.12 or 3.13 for the packaged PyInstaller backend unless the Phase 0 spike proves 3.14 compatibility; record the final runtime choice before packaging. All decisions D-01 through D-10 are now approved. |
| 0.9 | 2026-11-03 | Approved the residual non-decision design items: derived-attribute derivation description, self-relationship role label, validation catalog baseline, v1 out-of-scope list, and the proposed project/source/backend layouts. Awaiting explicit final planning approval before Phase 0. |
| 1.0 | 2026-11-03 | Explicit final planning approval granted. Requirements baseline approved; Phase 0 remains held pending separate authorization to start. |
| 1.1 | 2026-11-05 | Status reconciliation: Phases 0–2 committed, Phase 3 Stage 1 complete and uncommitted, later stages unauthorized. No functional requirement changed. |
| 1.2 | 2026-11-22 | User-approved UI redesign scope: dark purple application shell, Light/Dark theme and accent preferences, white-on-transparent Chen notation on the dark in-app canvas, and the nine reference-based screens. Export appearance remains black-on-white; no AI/generated artwork or new framework is introduced. |
