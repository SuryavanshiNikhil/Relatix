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

Status (verified 2026-12-12): this repository has **no Git remote**, so there is
currently **no public GitHub repository or release** to link to. The installer
(`release/Relatix Setup 0.1.0.exe`, 143,968,680 bytes) exists only locally. The
availability section therefore renders the honest “Not yet published” state and
**no download link**.

Downloads become available only when **all** of the following are true:

1. The repository is published on GitHub as a public repository.
2. A GitHub Release is published (not a draft) with the Windows installer
   (`.exe`) attached as a release asset — the uploaded asset must be the exact
   `Relatix Setup 0.1.0.exe` built from this source tree.
3. Both build variables are set for the site build (locally in `.env.local`, and
   in the Cloudflare Pages project settings for deployment):

   ```text
   VITE_GITHUB_OWNER=
   VITE_GITHUB_REPO=
   ```

4. The site is rebuilt and redeployed.

When both variables are non-empty, the page fetches the latest published
release from the public GitHub API
(`https://api.github.com/repos/{owner}/{repo}/releases/latest`, no token) and
shows the real version, published date, and installer size. The Download button
points directly at the release asset, a Release notes link points at the
release page, and a SHA-256 checksum is shown **only** when the API reports a
`sha256:` digest for the asset. Loading, missing-release, request-failure, and
no-installer states all degrade to an honest unavailable message — never a
fabricated download.

## Content rules

- Do not add screenshots, testimonials, metrics, customer logos, or download
  URLs that are not backed by a real artifact.
- Keep the page static-first. No analytics, telemetry, external fonts, or remote
  assets.
- Keep diagram visuals as editable SVG elements or CSS, never image snapshots.
