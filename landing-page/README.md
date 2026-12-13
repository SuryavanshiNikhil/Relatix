# Relatix landing page

Independent marketing site for Relatix. This package is intentionally isolated
from the Electron application.

## Isolation

- Own `package.json`, lockfile, dependencies, and `node_modules`.
- Not part of the root npm package or workspace.
- Not included in the Electron build or installer.
- Excluded from the root ESLint and Prettier runs.
- Must not import from `../src` or call Electron IPC / the FastAPI backend.

## Stack

- React 19 + TypeScript with standard Vite client rendering.
- No router, CSS framework, UI component library, or animation library.
- The decorative Chen diagram is hand-authored SVG, not a screenshot.
- All copy is limited to capabilities documented in the repository.

## Commands

```powershell
npm install
npm run dev
npm run test
npm run typecheck
npm run build
npm run preview
```

The development server runs on port `5174`.

## Release & download configuration

Status (verified 2026-12-13): the repository is public at
`SuryavanshiNikhil/Relatix` with a published v0.1.0 GitHub Release carrying the
Windows installer asset.

The page resolves the latest published release from the public GitHub API
(`https://api.github.com/repos/{owner}/{repo}/releases/latest`, no token) and
shows the real version, published date, and installer size. The Download button
points directly at the release asset, a Release notes link points at the
release page, and a SHA-256 checksum is shown **only** when the API reports a
`sha256:` digest for the asset. Loading, missing-release, request-failure, and
no-installer states all degrade to an honest unavailable message — never a
fabricated download. The current resolver state is exposed for debugging as
`data-release-state` on the availability status block.

Repository coordinates default to the public `SuryavanshiNikhil/Relatix`
values in `src/config/release.ts`. The build variables below are therefore
**optional overrides** (e.g. for forks or previews); when set at build time
(locally in `.env.local`, and in the Cloudflare Pages project settings for
deployment) they take precedence:

```text
VITE_GITHUB_OWNER=
VITE_GITHUB_REPO=
```

Note: Vite inlines `VITE_*` variables at **build** time. A deployment built
without them previously rendered the unconfigured “Not yet published” state;
the embedded defaults make that failure mode impossible for this repository
while still allowing overrides.

## Content rules

- Do not add screenshots, testimonials, metrics, customer logos, or download
  URLs that are not backed by a real artifact.
- Keep the page static-first. No analytics, telemetry, external fonts, or remote
  assets.
- Keep diagram visuals as editable SVG elements or CSS, never image snapshots.
