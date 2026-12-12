# Relatix UI Specification v1.0

**Status:** Approved planning baseline. Phase 3 Stage 1 contracts are complete. The
reference-based nine-screen UI redesign (Stages 2–10) was approved on 2026-11-22 and
implemented in the working tree. The 2026-12-06 correction batch added a centralized
modal/dialog and toast system. Sections that began as planning-only are annotated
below with their current implementation status.

**Theme status:** Light and Dark themes plus accent preferences were approved on
2026-11-22 and are implemented. A System-following theme remains a proposed future
direction and is not an approved v1 requirement.

## 1. Scope and principles

Relatix is an offline Windows desktop application for creating editable Chen ER
diagrams from a canonical validated schema.

The UI must:

- Preserve the canonical schema as the single source of truth.
- Keep diagram layout separate from schema data.
- Use real editable SVG elements.
- Preserve deterministic validation, SQL generation, persistence, and export behavior.
- Avoid database-table-card representations.
- Avoid presenting unapproved features as required v1 functionality.

## 2. Required v1 navigation

Required navigation is limited to:

1. Welcome / Projects
2. New Project
3. Guided Wizard
4. Manual Form Builder
5. ER Diagram Editor

Required workflows also include opening, switching, saving, discarding,
cancelling, and permanently deleting projects.

Settings, Examples, Starred, Help centers, onboarding tours, accounts, and theme
settings are proposed future features, not required v1 navigation.

## 3. Application shell

The shell may show:

- Current project name.
- Saved, dirty, invalid-unsaved, saving, or error state.
- Navigation back to Projects.
- Contextual Save, Validation, and Export actions.

The renderer must not receive backend tokens or unrestricted filesystem access.

## 4. Welcome / Projects

The screen provides:

- Project list.
- New Project.
- Open Project.
- Project metadata and saved-state information.
- Empty and error states.

### Project switching

For a dirty project:

- **Save:** validate and persist before switching.
- **Discard:** explicitly discard in-memory changes.
- **Cancel:** remain on the current project.

### Project deletion

Project deletion is distinct from diagram-element deletion and must:

1. Require explicit confirmation.
2. Identify the project being deleted.
3. Include the expected project revision.
4. Refuse deletion on revision conflict.
5. Preserve the current state if deletion fails.
6. Remain permanent after successful deletion.

### Empty and error states

- No projects: show New Project and Open Project.
- Load failure: show an actionable error without replacing current state.
- Backend unavailable: show retry and diagnostic information.
- Unsupported or corrupt project: show the problem explicitly.

## 5. New Project

The user selects:

- Guided Wizard.
- Manual Form Builder.

Project creation must:

1. Produce the canonical schema.
2. Produce separate layout data where applicable.
3. Run backend validation.
4. Reject error-severity issues.
5. Allow warnings.
6. Persist only after successful validation.
7. Open the editor after successful persistence.

Empty project creation is rejected.

Project metadata must not be added to the canonical schema unless explicitly
supported by the approved persistence contract.

Project identity is separate from schema identity:

- The project ID and `schema.documentId` are separate stable UUID identities.
- Project CRUD operations use the project ID.
- The two IDs must not be assumed to be equal.

## 6. Guided Wizard

Required steps:

1. Project/domain metadata
2. Entities
3. Attributes
4. Relationships
5. Review and validation

### Domain/project metadata

The UI may collect project metadata only where supported by the approved model.

Domain notes must not be assumed to be canonical schema data. They are either:

- Persisted project metadata if explicitly supported.
- UI-only draft information.
- A future proposal requiring approval.

### Entities

Supports:

- Strong entities.
- Weak entities.
- Renaming.
- Safe deletion through undo or confirmation.

### Weak entity rules

The UI must clearly explain and enforce that every weak entity:

- Has exactly one identifying relationship.
- Has exactly one strong owner entity.
- Has a mandatory partial key.
- Cannot have multiple owners.
- Cannot participate in identifying chains.

Multiple-owner structures and identifying chains are outside v1 scope. The UI
must reject them or keep them visibly invalid; it must never present them as
valid schema structures.

### Attributes

Supports approved:

- Simple attributes.
- Composite attributes.
- Multivalued attributes.
- Derived attributes.
- Primary keys.
- Partial keys.
- Entity-owned attributes.
- Relationship-owned attributes.

Key ownership, attribute ownership, composite parenting, and entity/attribute
compatibility must follow backend validation rules.

### Relationships

Supports:

- Regular relationships.
- Identifying relationships.
- Exactly two endpoints.
- Endpoint cardinality `1` or `M`.
- Optional or mandatory participation.
- Role labels for self-relationships.
- Relationship attributes.

The UI must use `M`, not `N`.

### Review

Shows:

- Schema summary.
- Errors and warnings.
- Target elements.
- Cardinality summaries: `1:1`, `1:M`, `M:M`.
- Weak-entity violations.
- Relationship-attribute issues.

Errors block creation and saving. Warnings do not.

## 7. Manual Form Builder

The builder may present:

- Entities.
- Attributes.
- Relationships.
- Validation and semantic summaries.
- Contextual editing forms.

### Constraints section

The Constraints section is only a presentation and navigation surface for
approved semantic validation information.

It is not:

- A second schema model.
- An independent rules engine.
- An editable constraint database.
- A replacement for backend validation.
- A separate source of truth.

### Deletion

Entity, attribute, and relationship deletion must use safe undo or explicit
confirmation and must preserve schema integrity.

## 8. Relationship attributes

Relationship attributes are first-class canonical attributes owned by
relationships. The UI supports attributes owned by both regular and identifying
relationships.

Relationship attributes must support the approved attribute kinds and
key/ownership semantics, including applicable:

- Simple attributes.
- Composite attributes.
- Multivalued attributes.
- Derived attributes.
- Key classifications allowed by the schema and validation rules.

### Properties panel

When a relationship or relationship attribute is selected, the contextual
Properties panel must allow editing:

- Relationship ownership.
- Attribute name.
- Attribute kind.
- Key status where valid.
- Composite parent/child relationships where valid.
- Derivation information where valid.
- Other approved schema fields.

### Chen canvas

Relationship attributes remain editable from the diagram:

- Select the relationship attribute directly.
- Open its contextual properties.
- Rename or edit supported properties.
- Preserve the relationship owner.
- Recompute connectors and layout as needed.
- Include relationship-attribute edits in undo/redo history.

Relationship attributes must not be converted into entity-owned attributes or
detached free-floating diagram objects.

### Approved SQL mapping

The approved SQL mapping for relationship attributes is:

- Attributes owned by identifying relationships map to the weak entity table.
- Multivalued relationship attributes use helper tables.
- Multivalued attributes of identifying relationships use the weak entity's
  effective key for those helper tables.

These are the existing approved mapping rules. No additional SQL behavior is
defined by this specification.

### SQLite type affinity implementation status

- Attribute SQL types are resolved through one centralized, deterministic affinity
  table in `backend/relatix_backend/domain/sqlite_affinity.py`, shared by SQL
  generation and FK type-compatibility validation.
- VARCHAR/CHAR/TEXT/EMAIL → TEXT; INT/BIGINT/SMALLINT/INTEGER → INTEGER;
  REAL/FLOAT/DOUBLE → REAL; DECIMAL/NUMERIC → NUMERIC; DATE/DATETIME/TIME/TIMESTAMP/
  BOOLEAN → NUMERIC; BLOB → BLOB.
- Names, keys, foreign keys, UNIQUE, NOT NULL, weak/identifying, composite,
  multivalued, derived, and relationship attributes are preserved. SQL generation
  never executes the emitted script, and SQL-prefixed warnings remain separate from
  validation errors.

## 9. ER Diagram Editor

```text
+-------------------------------------------------------------+
| Compact toolbar / project state                             |
+-------------------------------------------------------------+
| Collapsible tools | Large central SVG canvas | Properties   |
| panel             |                         | panel        |
+-------------------------------------------------------------+
| Optional validation/save status                             |
+-------------------------------------------------------------+
```

The canvas receives maximum available space.

### Toolbar and tools

Supports:

- Select.
- Pan.
- Add entity.
- Add relationship.
- Add attribute.
- Reassign relationship endpoint.
- Undo/redo.
- Zoom and fit.
- Validation.
- Export.
- Save.

Free-floating disconnected connectors are not allowed.

### Properties panel

The contextual panel edits canonical elements.

#### Entity

- Name.
- Strong/weak kind.
- Weak-entity owner and identifying relationship information.
- Attributes.
- Related validation issues.

#### Attribute

- Name.
- Kind.
- Owner.
- Key status.
- Parent attribute where applicable.
- Derivation information where applicable.
- Data affinity where supported.

#### Relationship

- Name.
- Regular/identifying kind.
- Exactly two endpoints.
- Roles.
- Cardinality.
- Participation.
- Relationship attributes.
- Derived cardinality summary.

#### Relationship attribute

- Name.
- Relationship owner.
- Approved attribute kind.
- Key status where valid.
- Composite parent/child data where valid.
- Derived status and derivation information where valid.
- Validation issues.

Renaming preserves stable IDs and layout positions.

## 10. Editor interaction

### Selection

Click selection is required.

Shift+Click multi-selection is the proposed editor interaction, subject to future
implementation planning, accessibility review, and testing. It is not assumed
to be implemented.

### Dragging

Dragging changes layout only. Connector geometry recomputes automatically.
Completed drags are undoable.

### Pan and zoom

The editor supports pan, cursor-centered zoom where applicable, bounded zoom,
fit-to-screen, and readable labels.

### Undo and redo

Undo/redo covers:

- Schema edits.
- Layout edits.
- Entity, attribute, and relationship deletion.
- Relationship endpoint changes.
- Relationship-attribute edits.
- Properties changes.

Rejected edits do not enter history.

## 11. Deletion behavior

### Entity deletion

Use safe undo or explicit confirmation. The operation must either use an
approved cascade/domain operation or be blocked until dependent relationships
and attributes are handled. Dangling references are never permitted.

### Attribute deletion

Use safe undo or explicit confirmation. Update:

- Owner references.
- Composite parent/child references.
- Key definitions.
- Relationship ownership where applicable.
- Validation state.

### Relationship deletion

Use safe undo or explicit confirmation. Safely handle:

- Endpoints.
- Relationship-owned attributes.
- Identifying relationship semantics.
- Validation state.

### Project deletion

Requires explicit confirmation and expected-revision checking. It is permanent
after successful deletion.

## 12. Chen notation

| Element                  | Representation                             |
| ------------------------ | ------------------------------------------ |
| Strong entity            | Single sharp-cornered rectangle            |
| Weak entity              | Two nested sharp-cornered rectangles       |
| Regular relationship     | Diamond                                    |
| Identifying relationship | Two nested diamonds                        |
| Simple attribute         | Oval                                       |
| Composite attribute      | Parent and child ovals with SVG connectors |
| Multivalued attribute    | Two nested ovals                           |
| Derived attribute        | Dashed oval                                |
| Primary key              | Solid underline                            |
| Partial key              | Dashed underline                           |
| Optional participation   | Single connector line                      |
| Mandatory participation  | Double connector lines                     |
| Cardinality              | `1` or `M` per endpoint                    |
| Summary                  | Derived `1:1`, `1:M`, or `M:M`             |
| Relationship attribute   | Attribute connected to its relationship    |
| Self-relationship        | Loop connector with role labels            |

The live diagram and SVG export must contain real editable SVG elements.
Database-table cards and raster screenshots are not acceptable substitutes.

## 13. Derived relationship attributes and SQL

Derived relationship attributes must follow the approved canonical schema and
validation rules.

SQL behavior is limited to the approved behavior:

- SQL generation omits derived relationship attributes as specified.
- SQL generation reports the non-blocking `SQL003` warning.
- `SQL003` remains a warning, not an error.
- No additional SQL behavior, constraints, or warnings are invented.

SQL generation remains blocked by unrelated error-severity validation issues.

## 14. Validation panel

The Validation panel displays backend-generated information:

- Error and warning counts.
- Stable issue codes.
- Messages.
- Target and related elements.
- Navigation to affected properties and canvas elements.
- Weak-entity violations.
- Relationship-attribute issues.
- SQL warnings such as `SQL003`.

Selecting an issue may select the target, focus its properties, and pan the
canvas. Validation indicators are excluded from exports.

## 15. Export dialog

Supported formats:

- SVG.
- PDF.
- PNG.
- JSON.
- SQL.

Requirements:

- SVG is standalone and editable.
- PDF uses the vector print surface.
- Selection, focus, and validation overlays are excluded.
- JSON contains the canonical schema and the separate layout document, including
  the applicable version information for both.
- SQL is blocked by validation errors.
- SQL003 is reported for omitted derived relationship attributes.
- Export uses current schema and layout state.
- Export failures are explicit and actionable.
- Native file writes remain under the Electron main-process boundary.
- Export success and failure feedback is surfaced through the centralized toast
  system; field-level and validation errors remain inline with their controls.

## 16. Save and dirty state

The UI distinguishes:

- Saved.
- Dirty.
- Saving.
- Invalid-unsaved.
- Save failed.
- Revision conflict.

Before close, quit, or project switch:

- Clean state proceeds.
- Dirty state shows Save / Discard / Cancel.
- Save validates first.
- Failed validation or persistence keeps the project open.
- Discard requires explicit user choice.
- Invalid unsaved data cannot overwrite the last valid saved project.

Autosave and the separate recovery journal are implemented in the working tree.
Invalid-unsaved edits may be preserved only in the checksummed, sequence-guarded
journal under Electron `userData/recovery`; recovered edits are reviewed explicitly,
never loaded automatically, and must pass normal validation before an explicit save.
Save success and failure are surfaced through the centralized toast system, while a
validation-blocked save keeps its inline validation feedback and does not raise an
error toast.

## 17. Accessibility and proposed shortcuts

All controls and SVG elements must be keyboard reachable or accessible by name.
Focus indicators, dialog focus management, validation navigation, and
non-color state indicators are required.

Proposed shortcuts:

- Ctrl+Z — Undo.
- Ctrl+Y or Ctrl+Shift+Z — Redo.
- Delete — Delete selected element with safe undo/confirmation.
- Escape — Cancel or clear selection.
- Keyboard zoom and fit actions.

The final shortcut map remains subject to implementation planning and testing.

### Centralized modal and toast implementation status

- A single reusable `Modal` shell provides overlay/panel structure, dialog or
  alertdialog role, `aria-modal`, labelledby/description wiring, initial focus,
  focus restoration, and Escape-as-cancel-only close for every application dialog.
- Destructive confirmations (unsaved changes, project delete, crash recovery,
  recovery review, and diagram group delete) use this shell. Escape never discards
  changes, and a failed save keeps the user in place.
- Save, delete, export, backend, and warning feedback uses a bounded toast region with
  `status`/`alert` roles. Field-level and validation errors remain inline, and a
  validation-blocked save emits no error toast.

## 18. Visual and theme boundaries

The proposed visual direction includes:

- Compact desktop controls.
- Subtle separators.
- Compact dialogs.
- Segoe UI.
- Purple UI accent.
- No glassmorphism.
- No decorative gradients.
- No excessive cards or containers.

These do not change approved diagram styling.

Diagrams and exports remain professional black-and-white Chen notation,
independent of UI accents.

Light and Dark themes plus accent preferences are implemented following approval on
2026-11-22. A System-following theme remains a proposed future direction only and
requires separate requirements and architecture approval.

### Startup loading screen implementation status

- The startup loading screens use the exact user-supplied `.png` assets, copied
  byte-for-byte over `relatix-splash-dark.png` (from `Relatix Neon Tech Splash
Screen.png`) and `relatix-splash-light.png` (from `Relatix App Icon on Soft Blue
Waves.png`), with no rescaling or recompression.
- The screens remain theme-aware, and the persisted preference is applied before first
  paint to avoid a wrong-theme startup flash.
- The animated progress bar was removed from the startup overlay; the real-state status
  steps and skip action remain.

### Centralized shortcut implementation status

- The approved final keyboard shortcut map is implemented centrally in
  `src/renderer/app/shortcuts.ts` and shared by the global and diagram handlers.
- The implementation was verified with focused shortcut, help, and editor regression tests
  plus the full renderer suite; manual visual verification remains pending.

## 19. Component responsibilities

These are planning responsibilities, not implementation authorization:

- **Application shell:** global navigation, project context, status, and menus.
- **Project list:** project summaries, open, switch, and delete actions.
- **Wizard:** ordered draft collection and review.
- **Form builder:** structured schema editing through domain operations.
- **Diagram canvas:** SVG rendering, selection, layout interaction, and connector updates.
- **Tools panel:** editor commands.
- **Properties panel:** selected-element editing.
- **Validation panel:** issue display and navigation.
- **Export dialog:** format and option selection.
- **Save guard:** explicit Save / Discard / Cancel decisions.
- **Project store:** canonical project, revision, dirty/save state.
- **Editor store:** selection, viewport, layout interaction, and history.
- **UI store:** dialogs, panels, notifications, and wizard UI state.

Stores must not duplicate schema semantics.

## 20. Architecture alignment

The specification preserves:

- **Electron main:** lifecycle, backend startup, authenticated proxy, native
  dialogs, file writes, and PDF bytes.
- **Preload:** minimal allowlisted IPC API.
- **Renderer:** React UI, schema/layout interaction, SVG rendering, viewport,
  undo/redo, and export serialization.
- **Python backend:** canonical Pydantic models, validation, deterministic SQL,
  and persistence.

The renderer must not maintain a second schema or validation engine. All edits
use canonical domain operations, and persistence remains validation- and
revision-gated. The renderer never receives the backend token.

## 21. Open decisions and future scope

1. Whether future theme support receives separate requirements and architecture approval.
2. Exact supported project metadata fields.
3. Safe undo versus confirmation presentation.
4. Whether Shift+Click multi-selection enters the first editor implementation.
5. Final keyboard shortcut map.
6. Panel dimensions and collapse behavior.
7. Validation grouping and filtering.
8. Export naming and overwrite behavior.
9. Self-relationship routing.
10. Connector and label collision handling.
11. Accessibility audit criteria.
12. Final persistence and recovery UX.

These decisions must not alter the canonical schema, validation catalog, process
ownership, security boundaries, or persistence rules without separate approval.
