# Astro Components

> **Single source of truth** for all AI coding agents — Claude Code, GitHub Copilot,
> Copilot Workspace, and GitHub agent session runners.

A pnpm monorepo of framework-agnostic Web Component libraries designed for use in
Astro 5, 6, or 7 sites. Each package builds to pure ESM JavaScript — no `.astro` files are
distributed.

## Project Layout

```text
packages/
  astro-reactflow/       # React Flow diagram integration (@sjohansson/astro-reactflow)
  astro-theme-toggle/    # Theme toggle Web Components    (@sjohansson/astro-theme-toggle)
  astro-version-note/    # Version note Web Component     (@sjohansson/astro-version-note)
  astro-update-notice/   # Deploy notice Web Component   (@sjohansson/astro-update-notice)
  astro-votes/           # Like/dislike Web Component     (@sjohansson/astro-votes)
  astro-umami/           # Umami tracker + event relay    (@sjohansson/astro-umami)
  astro-plausible/       # Plausible tracker + event relay (@sjohansson/astro-plausible)
shared/
  astro/                 # Helpers for the integrations: stylesheets on every page
  analytics-relay/       # Relay and `init` CLI source that astro-umami and astro-plausible bundle
  dom/                   # Small helpers for the Web Components: SSR-safe base class, HTML escaping, styles
examples/
  basic-usage/           # Example Astro site using all packages
  theming-showcase/      # Theme toggle showcase (inline colors)
  theming-showcase-attributes/ # Theme toggle showcase (data attributes, own CSS)
  starlight-tailwind/    # Components with Starlight and Tailwind 4
.changeset/              # Changesets config (versioning & publishing)
.github/workflows/       # CI/CD (GitHub Actions)
.github/actions/         # Composite actions shared by the workflows
.github/social-preview.png # GitHub social preview image (see Repository Metadata)
tsdown.package.config.ts # Shared tsdown build factory
vitest.config.ts         # Shared test config
e2e/                     # Browser tests, one folder per example site
playwright.config.ts     # Browser test config; serves the built examples
tsconfig.json            # Root TypeScript config (all packages extend this)
tsconfig.tests.json      # Same, for the tests (allows dot access on index signatures, as Biome wants)
biome.json               # Linter & formatter config
size-limits.json         # Most each package may add to a page, gzipped
```

## Tech Stack

| Tool          | Version    | Purpose                                            |
| ------------- | ---------- | -------------------------------------------------- |
| Node.js       | >=22       | Consumer support (22, 24, 26)                      |
| Node.js (dev) | 26         | Local development (pinned in `.node-version`)      |
| pnpm          | 12.x       | Package manager (pinned via `packageManager`)      |
| TypeScript    | 6.x        | Type checking & declaration emit                   |
| Astro         | 5, 6, or 7 | Peer dependency for integrations (dev-pinned to 7) |
| tsdown        | 0.23.x     | Build (ESM bundles + .d.ts, Rolldown)              |
| Vite          | 8.x        | Dev server & test infrastructure                   |
| Vitest        | 5.x        | Test runner (happy-dom environment)                |
| Playwright    | 1.x        | Browser tests against the built examples           |
| Biome         | 2.x        | Linting & formatting (no eslint/prettier)          |
| Changesets    | 3.x        | Versioning & npm publishing                        |

## Packages

### `@sjohansson/astro-reactflow`

React Flow diagram wrapper for Astro. Ships a React component (`ReactFlowWrapper`)
and an optional Astro integration for SSR configuration.

- **Component type:** React (requires `@astrojs/react`). Renders on the server too: `src/server-layout.ts` estimates what
  React Flow measures in the browser, and `data-static` marks the markup until React has taken over.
- **Peer deps:** `astro ^5 || ^6 || ^7`, `@astrojs/react ^4 || ^5 || ^6 || ^7`, `react ^19`, `react-dom ^19`, `@xyflow/react ^12.5.3 || ^13`
- **Exports:** `.` (component), `./integration` (Astro integration)

### `@sjohansson/astro-theme-toggle`

Framework-agnostic theme system built on Web Components. Provides a toggle button,
a multi-theme controller, and a preview palette — all as custom elements.

- **Component type:** Web Components (custom elements, Light DOM)
- **Peer deps:** `astro ^5 || ^6 || ^7` (optional)
- **Exports:** `.` (all), `./core` (Web Components only), `./astro` (re-exports + integration), `./integration`, `./themes`, `./themes/*`
- **Themes:** `themes` in the integration injects a script that calls `registerThemes()` with the named families. The
  `themes` attribute of an element wins over it. An element that connects before its themes are registered leaves the
  page and storage alone until `load` (`awaitsThemes` in `theme-registry.ts`).
- **SPA nav:** `astro:after-swap` listeners with proper cleanup in `disconnectedCallback`

### `@sjohansson/astro-version-note`

Collapsible build info panel: version (commit hash) and build time. Renders as `<version-note>`, opened by any
button whose `aria-controls` names its `id`.

- **Component type:** Web Component (custom element, Light DOM)
- **Peer deps:** `astro ^5 || ^6 || ^7`
- **Exports:** `.` (element, register fn, `versionNoteHTML` and `formatBuildTime` for server rendering),
  `./integration` (registers the element on every page)
- **Attributes:** `id`, `open`, `version`, `built`, `locale`, `time-zone`, label attributes, `close-class`,
  `scroll-to-bottom`

### `@sjohansson/astro-update-notice`

Notice for visitors with an open tab when a new version of the site is live. Renders as `<update-notice>`.

- **Component type:** Web Component (custom element, Light DOM) plus an Astro integration
- **Peer deps:** `astro ^5 || ^6 || ^7`
- **Exports:** `.` (element, register fn, `startUpdateCheck`, `getAvailableUpdate`), `./integration`
- **Styles:** the element adds them to `document.adoptedStyleSheets`, because a stylesheet injected with `page-ssr` does
  not reach Starlight pages. `src/styles.ts` explains the cascade; `e2e/starlight-tailwind` guards it.
- **Version:** the integration puts the same version in the page script and in `update-notice.json`, written in
  `astro:build:done`. Pages compare the two. In dev only the element is registered.
- **Router:** once an update is found, `astro:before-preparation` is cancelled, which makes `<ClientRouter />` load the page
  in full. Not for `traverse`: the address has changed by then, so assigning a URL with a `#hash` would load nothing.

### `@sjohansson/astro-votes`

Like and dislike buttons for static sites. Renders as `<vote-buttons>`. Votes go to an analytics tool as events
(Umami built in), the `astro-votes-sync` CLI writes totals to a JSON file in CI, and the site reads it at build time.

- **Component type:** Web Component (custom element, Light DOM) plus a Node CLI
- **Peer deps:** `astro ^5 || ^6 || ^7` (optional)
- **Exports:** `.` (element, register fn, data and markup helpers, wire format), `./integration`, `./sync` (Node only)
- **Bin:** `astro-votes-sync`
- **Wire format:** event `vote`, property `vote` = `<item>:<op>`, ops `up`, `up-undo`, `down`, `down-undo`. Changing
  it breaks every consumer's existing counts.
- **Umami limit:** the values endpoint returns at most 100 rows, so the sync splits the time window until each part
  fits. Keep that when touching `fetchUmamiValues`.
- **Relay rule:** `voteRelayRule()` returns the `events` option for the astro-umami and astro-plausible relays. No
  cross-package import, only a shared shape.

### `@sjohansson/astro-umami`

First-party Umami analytics. The Umami Cloud tracker is vendored (`vendor/umami.js`, byte-identical to upstream)
and bundled into the page through `startUmami()`, which sets `window.umamiConfig` and then runs the script. Events
go to `<hostUrl>/api/send` on the site, where a relay forwards them to Umami with the visitor IP and user agent.

- **Component type:** Astro integration (page script) plus a platform-neutral relay and a Node CLI
- **Peer deps:** `astro ^5 || ^6 || ^7` (optional)
- **Exports:** `.` (options and config helpers), `./integration`, `./client` (`startUmami`, browser only),
  `./relay` (`createRelay`, `swaHandler`, `clientIp`)
- **Bin:** `astro-umami init --target swa` writes `api/send/` as one self-contained file for Static Web Apps
  managed functions. The file comes from `dist/templates/swa.mjs`, a second tsdown config in the package.
- **Vendored script:** `import run from "../vendor/umami.js?fn"` wraps the file in a function at build time
  (`vendorScriptPlugin` in `tsdown.package.config.ts`, also in `vitest.config.ts`). Never edit `vendor/umami.js`;
  `pnpm update-tracker` refreshes it and the `Update Umami tracker` workflow opens a PR when upstream changes.
- **Relay rules:** `events: { name: { property: pattern } }` forwards an event only with the listed properties,
  each matching its pattern. The CLI takes them as `--rule name:property=regex`.
- **Tracker settings:** `UmamiOptions` has one key for every `data-*` attribute the vendored tracker reads.
  `tests/tracker-settings.test.ts` lists the attributes from `vendor/umami.js` and fails when a tracker update adds
  or removes one; then update `UmamiOptions`, `umamiConfig`, that test and the README table together.

### `@sjohansson/astro-plausible`

First-party Plausible analytics with the same shape as astro-umami. The tracker is the official
`@plausible-analytics/tracker` npm package (a dependency, bundled by the consumer's Vite), so nothing is vendored;
the `Update Plausible tracker` workflow keeps it current. Events go to `endpoint` (default `/api/event`), where the
relay forwards them to Plausible with the visitor IP in `X-Forwarded-For`. Plausible drops events without a real
visitor IP.

- **Component type:** Astro integration (page script) plus a platform-neutral relay and a Node CLI
- **Deps:** `@plausible-analytics/tracker`; peer `astro ^5 || ^6 || ^7` (optional)
- **Exports:** `.`, `./integration`, `./client` (`startPlausible`, `track`), `./relay`
- **Bin:** `astro-plausible init --target swa` writes `api/event/`, same mechanics as astro-umami.
- **Tracker updates:** `pnpm update-tracker` moves `@plausible-analytics/tracker` to the newest npm release. pnpm
  rewrites the range floor too, so every tracker release is a patch of this package. The `Update Plausible tracker`
  workflow does it daily and opens a PR with the changeset; Renovate is disabled for that dependency in
  `renovate.json`.
- **Tracker settings:** `PlausibleOptions` has one key for every key of the tracker's `PlausibleConfig`; the ones that
  take a function there take the name of a function on `window`. `tests/tracker-settings.test.ts` lists the keys from
  the package's `plausible.d.ts` and fails when a tracker update adds or removes one; then update `PlausibleOptions`,
  `plausibleConfig`, that test and the README table together.

## Build & Test Commands

All commands run from the **repo root**:

```bash
# Install dependencies
pnpm install

# Build all packages (ESM + .d.ts)
pnpm build

# Run tests (vitest, all packages)
pnpm test
pnpm test --run          # single run, no watch

# Browser tests in Chromium, against the built packages and examples
pnpm exec playwright install chromium   # once, and after a Playwright update
pnpm build && pnpm --filter "./examples/*" run build
pnpm test:browser

# Type check (tsc --noEmit: sources, then tests with tsconfig.tests.json)
pnpm typecheck

# Check what each built package would publish: exports, types, files (build first)
pnpm check:packages

# Check what each built package adds to a page against size-limits.json (build first)
pnpm check:size

# Lint & format (biome)
pnpm lint                # check
pnpm lint:fix            # auto-fix
pnpm format              # format only

# Full check (lint + typecheck + test)
pnpm check

# Dev mode (watch all packages)
pnpm dev

# Versioning & publishing
pnpm changeset           # create a changeset
pnpm changeset:version   # bump versions
pnpm changeset:publish   # build + publish to npm
```

## Architecture & Conventions

### Distribution

- Packages build to **pure JavaScript** (ESM only, ES2022 target).
- No `.astro` files in `dist/` — components are Web Components or React components.
- Each package uses `tsdown` (Rolldown-based) via the shared factory in `tsdown.package.config.ts`.
- CSS files are emitted to `dist/assets/` with content hashing (Rolldown asset pipeline).
- `shared/` holds source used by more than one package, imported by relative path. tsdown bundles it into each package,
  so the packages stay free of dependencies on each other. A change there needs a changeset for every package that uses it.
- `"astro"` is always externalized; package-specific externals are configured per package.

### Package Size

- `pnpm check:size` bundles one entry per component the way a site would, without peer dependencies, and fails when the
  gzipped size is over its limit in `size-limits.json`. `load` is fetched with the page, `later` by a dynamic import.
- Over the limit: make it smaller first. Raise the limit only when the feature is worth the bytes, and say so in the PR.
- A new component gets its own entry. Limits sit 5–10 % above the current size; the trackers get more room, because
  their updates come from upstream.

### Web Components

- Use **Light DOM** (not Shadow DOM) so styles integrate with the host page and
  class-based dark mode (`.dark`) works without `:host-context`.
- Add styles at build time with `pageStyles()` from `shared/astro/page-styles.ts`, not `page-ssr` alone, which misses
  pages that integrations inject, such as all of Starlight's.
- Add styles from script with `adoptStyles()` from `shared/dom/adopt-styles.ts`, not a `<style>` tag: a strict Content
  Security Policy blocks those, and `style` attributes in markup. Setting `element.style` is fine.
- Follow this pattern: `connectedCallback` renders, `disconnectedCallback` cleans up
  event listeners, `attributeChangedCallback` re-renders when connected.
- For SPA navigation support, listen for `astro:after-swap` in `connectedCallback`
  and remove the listener in `disconnectedCallback`.
- Export both the element class and a `register*()` function per component.

### TypeScript

- Root `tsconfig.json` is the single base config; packages extend it.
- Strict mode is fully enabled (all strict flags on).
- `"ignoreDeprecations": "5.0"` is set in the root tsconfig for forward-compat with
  the TypeScript deprecation timeline.
- `verbatimModuleSyntax: true` — use `import type` for type-only imports.

### Code Style

- **Biome** is the only linter and formatter — do not use eslint or prettier.
- Double quotes, 2-space indent, 120-char line width, LF line endings.
- Imports are auto-organized by Biome (`organizeImports: "on"`).
- Do not bypass or suppress existing Biome rules.

### Testing

- **Vitest** with **happy-dom** environment — tests live in `packages/*/tests/`.
- Pattern: `packages/**/tests/**/*.{test,spec}.{js,ts,jsx,tsx}`.
- Web Component tests import from `../src/` and verify exports, static properties,
  and class structure. DOM behavior tested via happy-dom.
- No mocks for `.astro` files — all components are now pure JS.
- **Browser tests** live in `e2e/<example>/*.spec.ts` and run against the built example sites. Use them for what
  happy-dom cannot show: layout, focus and Tab order, the top layer, first paint, other tabs, downloads, pages without
  JavaScript. Everything else belongs in Vitest. Import `test` from `e2e/test.ts`; it fails on any page error.

### Node & Engine Policy

- Published packages declare `engines.node: ">=22"` for consumer compatibility
  (Node 22, 24, 26).
- Root workspace declares `engines.node: ">=24"` (dev only).
- `.node-version` pins Node 26 for local tooling (nvm, fnm, mise).

## Changesets (Mandatory)

**This is an absolute, non-negotiable requirement for every AI agent: any change that is expected to have a changeset
MUST include one.** The work is not done until the changeset exists. Do not skip it, postpone it or leave it to the
user, and do not wait to be asked.

- **A changeset is expected** for every change that affects what a published package under `packages/` ships or how it
  behaves for consumers: source, styles, types, exports, CLI output, vendored files, dependencies, peer ranges,
  `engines`, and the package README shown on npm.
- **No changeset is expected** when no published package is affected: tests, `examples/`, CI workflows, repo tooling and
  root documentation such as this file. Say so in the PR description.
- **When in doubt, add one.**
- Put it in the same PR as the change, as `.changeset/<short-kebab-case-name>.md`. `pnpm changeset` is interactive, so
  agents can write the file directly:

  ```markdown
  ---
  "@sjohansson/astro-votes": patch
  ---

  Describe the change for users of the package. This text becomes the changelog entry.
  ```

- List every affected package, each with its own semver bump (`patch`, `minor` or `major`).
- If the change evolves during review, update its changeset to match.
- Never edit a package `version` or `CHANGELOG.md` by hand, and do not run `pnpm changeset:version` or
  `pnpm changeset:publish`. The release workflow does that.

## Pull Requests & Commits

Pull requests are **squash merged only**: each PR becomes one commit on `main`, with the PR title as its subject.

- **One feature per PR.** A PR holds one feature, fix or refactor, together with its tests, docs and changeset. If the
  title needs an "and" to cover two unrelated changes, or two types would apply, split it.
- Put unrelated fixes, cleanups and dependency updates found along the way in their own PR, on a branch from `main`.
  Do not add them to the current branch.
- A change may span several packages when it is the same change in each.
- **The PR title is a Conventional Commit**: `type(scope): summary`. The scope is optional; use the package name without
  the npm scope, e.g. `fix(astro-votes): keep counts when the sync fails`. Mark breaking changes with `!`.
- Allowed types and subject rules are in
  [.github/copilot-commit-message-instructions.md](.github/copilot-commit-message-instructions.md). They apply to PR
  titles and to commits on the branch.
- Update the PR title and description when the scope changes during review, so they describe what is merged.

## CI/CD

GitHub Actions (`.github/workflows/`):

- **ci.yml** — runs on push to `main` and on every PR, stacked ones included:
  - `lint` job: Biome check + TypeScript typecheck (Node 26)
  - `test` job: Vitest run + coverage upload to Codecov (Node 26)
  - `compat` job: tests, build and the built CLIs on Node 22 and 24, the other versions in `engines`
  - `browser` job: Builds packages and examples, then runs the Playwright tests in Chromium (Node 26)
  - `build` job: Build all packages, verify `dist/` directories exist, check published files and sizes, build the
    examples (Node 26)
- **release.yml** — runs on push to `main`:
  - `checks` job: Biome, typecheck and Vitest with the coverage thresholds. The `release` job waits for it, so a
    failure stops the publish. The compat and browser tests run only in `ci.yml`.
  - Changesets action: creates release PRs, or publishes to npm and then pushes a git tag and creates a GitHub
    release for each published package (Node 26). The action major must match the Changesets CLI major (action v2
    for CLI 3.x), or it publishes without tags and releases.
- **update-umami-tracker.yml** — daily: compares `packages/astro-umami/vendor/umami.js` with the Umami Cloud script
  and, when it changed, opens a PR with the new copy and a patch changeset.
- **update-plausible-tracker.yml** — daily: moves `@plausible-analytics/tracker` to the newest npm release and, when
  it moved, opens a PR with a patch changeset. Renovate is disabled for that dependency.
- Both tracker update workflows use a read-only `validate` job that checks out `main` without persisted checkout
  credentials, refreshes the tracker, runs the package tests, typecheck and Biome, and uploads the changed files and
  check results. A write-enabled `publish` job applies that artifact and uses the composite action
  `.github/actions/tracker-update-pr` to write the changeset and open or refresh the PR, as a draft when a check fails.
  When upstream matches `main` again, the publisher closes the PR.
- The release and tracker PRs are opened by the `astro-components-bot` GitHub App, so CI runs on them (a PR opened with
  `GITHUB_TOKEN` waits for approval). The workflows read its client ID from the `ASTRO_COMPONENTS_BOT_CLIENT_ID`
  variable and its key from the `ASTRO_COMPONENTS_BOT_PRIVATE_KEY` secret.

All CI jobs use `pnpm/action-setup@v6` (reads the pnpm version from `packageManager`) + `actions/setup-node@v7` with
`pnpm install --frozen-lockfile`.

## Repository Metadata

- `.github/social-preview.png` is the **source of truth** for the GitHub social
  preview (Open Graph) image shown when the repo is shared.
- GitHub has no API or in-repo config for this — the image is uploaded manually at
  **Settings → Social preview**. Whenever the file changes, it must be re-uploaded
  there to stay in sync.
- Constraints: 1280×640 (2:1 ratio), under 1 MB (GitHub upload limit).

## Do Not

- Do **not** finish, commit or open a PR for a change that needs a changeset without one. No exceptions (see
  [Changesets](#changesets-mandatory)).
- Do **not** distribute `.astro` files in packages — build to JS.
- Do **not** use Shadow DOM for Web Components (Light DOM only, for dark mode compat).
- Do **not** use npm, yarn, eslint, prettier, jest, webpack, or tsup.
- Do **not** add dependencies without necessity — these are lightweight packages.
- Do **not** bypass Biome rules or skip CI checks.
- Do **not** combine unrelated changes in one PR, or merge with a merge commit or rebase (squash only).
- Do **not** use or require a pnpm major other than the one pinned in `packageManager` (currently 12). Upgrade by changing that field.
