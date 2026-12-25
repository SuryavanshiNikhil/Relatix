# Relatix v0.1.1 Release Notes

## What's New

- **Import Project** — Relatix can now import previously exported Relatix JSON project files.
- **Full schema and diagram restoration** — imported projects restore the canonical schema and the exact exported diagram state.
- **Validation and duplicate handling** — imports are validated, duplicates are never overwritten, and a new copy can be imported with a fresh project ID.
- **Version handling fixes** — unsupported or missing version fields are rejected consistently.
- **Landing page release coordinates** — release resolution now defaults to the public repository `SuryavanshiNikhil/Relatix`.

## Import Project

- Select a JSON file exported with **Export JSON** (native file picker; `.json` files only; maximum 10 MB).
- The import validates:
  - `exportKind` and `exportVersion`
  - `schemaVersion`, `documentId`, schema name, entities, and relationships
  - `layoutVersion`, `schemaDocumentId`, viewport, element positions, connectors, cardinality labels, groups, and locked elements
- Unsupported version values (`exportVersion`, `schemaVersion`, `layoutVersion`) are rejected. A missing `schemaVersion`, or a missing `layoutVersion` on an otherwise present layout object, is also rejected.
- If the layout object is missing or malformed, Relatix generates a fresh layout from the schema and shows an explicit warning.
- Project metadata (`name`, `description`) is restored when present.

## Restored data

- **Project metadata:** name and description.
- **Schema:** entities, attributes (including composite, multivalued, derived, key status, data type, and parent relationships), relationships (endpoints, cardinality, participation, role labels, relationship attributes).
- **Diagram layout:** element positions and sizes, z-index, connector points and anchors, cardinality labels, groups, locked elements, and viewport zoom/pan.

## Duplicate handling

- Existing projects are never overwritten.
- When a conflict is found, you can choose **Cancel** or **Import as a new copy**.
- The copy gets a fresh project ID and a disambiguated name; internal entity, attribute, and relationship IDs are preserved.

## Bug fixes

- The import modal no longer renders a `<p>` inside the Modal `description` ReactNode, which caused a React console error.
- Version handling is now consistent: missing or unsupported `schemaVersion` and `layoutVersion` are rejected rather than partially accepted.

## Compatibility notes

- JSON exports use `exportVersion: 1`, `schemaVersion: 1`, and `layoutVersion: 1`.
- Imports of older exports that omit `schemaVersion` are rejected.

## Installation / update

- Download `Relatix.Setup.0.1.1.exe` from the [GitHub Release v0.1.1](https://github.com/SuryavanshiNikhil/Relatix/releases/tag/v0.1.1) or directly from [the installer asset](https://github.com/SuryavanshiNikhil/Relatix/releases/download/v0.1.1/Relatix.Setup.0.1.1.exe).
- **Size:** 144,763,960 bytes (138.1 MB)
- **SHA-256:** `b7d4cf09941a65a1bd1e74673c030548a4f84bcc82348aee40a78268b99ff21f`
- Run the installer on Windows 10/11 x64 and follow the on-screen steps. Existing projects are not modified by installing the new version.

## Known limitations

- The JSON export does not include the validation report, app preferences, or backend-assigned project ID/revision/timestamps.
- Import does not adopt the currently open project; the imported project appears in the library and opens through the normal unsaved-changes guard.
