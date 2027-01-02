# Astro Version Note

A collapsible panel that shows which build a site is running: the version (usually a short commit hash) and when it was
built. It sits collapsed in a footer until someone presses its toggle, so you can check what is deployed without it
getting in readers' way.

Framework-agnostic Web Component (`<version-note>`, Light DOM) for Astro 5, 6, and 7. No runtime dependencies.

## Installation

```bash
pnpm add @sjohansson/astro-version-note
```

## Usage

Register the element and bundle its styles on every page with the integration:

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import versionNote from "@sjohansson/astro-version-note/integration";

export default defineConfig({
  integrations: [versionNote()],
});
```

Render the panel at build time and point a toggle button at it with `aria-controls`:

```astro
---
import { versionNoteHTML } from "@sjohansson/astro-version-note";
import { getBuildInfo } from "@sjohansson/astro-version-note/build-info";
---

<footer>
  <version-note
    id="site-version"
    set:html={versionNoteHTML({ ...getBuildInfo(), locale: "en-AU", timeZone: "Australia/Sydney" })}
  />
  <button type="button" aria-controls="site-version" aria-expanded="false" aria-label="Show version info">v</button>
</footer>
```

Rendering with `versionNoteHTML` formats the build time once, in the zone you choose, and the element adopts that markup.
Without it the element renders from its attributes and formats the time in the visitor's locale and zone.

`getBuildInfo()` finds the commit, the build time, and a link to the commit. See [Build info](#build-info). To show
something else, such as a release number, pass your own `version`, `versionUrl`, and `built`.

In Starlight, put both in a component that overrides its
[`Footer`](https://starlight.astro.build/reference/overrides/#footer).

The toggle is yours: any button, any text or icon. The package only looks for `aria-controls`.

Without the integration, register it yourself. The element then injects its styles with a `<style>` tag when the first
note connects, so the panel shows unstyled until the script runs:

```astro
<script>
  import { registerVersionNote } from "@sjohansson/astro-version-note";
  registerVersionNote(); // or registerVersionNote({ injectStyles: false }) to bring your own
</script>
```

## Behaviour

- Starts collapsed. Any element with `aria-controls` naming the note's `id` toggles it, and gets `aria-expanded` kept in
  step. The close button inside collapses it, and so does Escape while focus is in the panel or on its toggle.
- Focus moves to the close button when the toggle had focus, and back to the toggle on close.
- `open` reflects the state. Each change fires a bubbling `version-note-toggle` event with `detail.open`.
- While collapsed the panel is `visibility: hidden`, so its close button is out of the tab order.
- With `scroll-to-bottom`, opening scrolls the page to the end. Useful when the note lives in a footer.
- Honours `prefers-reduced-motion`: the durations drop to `0s`. See [Styling](#styling) to opt out.

## Build info

`getBuildInfo()` from `@sjohansson/astro-version-note/build-info` returns `{ version, built, commit, versionUrl }`.

- **Commit**: from the variables set by GitHub Actions, GitLab CI, Vercel, Netlify, Cloudflare Pages and Workers Builds,
  and Azure Pipelines. Elsewhere it runs `git rev-parse HEAD`. With neither, `version` is `"dev"`.
- **Link**: from the host's repository variables, or the `origin` remote. Without a repository on GitHub, GitLab, or
  Bitbucket there is no link. Anyone who can see the page can see the repository's address, so leave `versionUrl` out if
  that is private.
- **Build time**: `SOURCE_DATE_EPOCH` when set, for reproducible builds, otherwise the time the build started reading it.
  Every page in a build gets the same value.

It takes `fallback`, `length` (of the short hash, default `7`), `env`, and `cwd`.

It reads the machine it runs on, so call it in prerendered pages. A page rendered on demand would read the server instead
of the build, and some runtimes have no git or `node:child_process`.

## API

### Element attributes

| Attribute          | Description                                     | Default              |
| ------------------ | ----------------------------------------------- | -------------------- |
| `id`               | Needed for toggle buttons to find the note      | none                 |
| `open`             | Expanded when present                           | absent               |
| `version`          | Version to show                                 | `""`                 |
| `version-url`      | Link for the version, `http` or `https`         | none                 |
| `built`            | Build time, ISO 8601. Leave out to drop the row | none                 |
| `locale`           | Locale for the build time                       | runtime locale       |
| `time-zone`        | IANA time zone for the build time               | runtime zone         |
| `version-label`    | Label before the version                        | `version:`           |
| `built-label`      | Label before the build time                     | `built:`             |
| `close-label`      | Accessible name of the close button             | `Close version info` |
| `close-text`       | Visible text of the close button                | `×`                  |
| `close-class`      | Extra classes on the close button               | none                 |
| `scroll-to-bottom` | Scroll the page to the end when opened          | absent               |

The markup attributes are only read when the element renders its own markup. Server-rendered markup is kept as is.

### Element properties and methods

`open` (boolean, read and write), `show()`, `hide()`, `toggle()`.

### Exports

| Export                         | Description                                                          |
| ------------------------------ | -------------------------------------------------------------------- |
| `versionNoteHTML(options)`     | Inner HTML for `<version-note>`. Options mirror the attributes above |
| `getBuildInfo(opts)`           | Commit, build time, and link. Import from `/build-info`, server only |
| `formatBuildTime(built, opts)` | The date formatting `versionNoteHTML` uses                           |
| `registerVersionNote(opts)`    | Defines `<version-note>`. `opts.injectStyles` (default `true`)       |
| `VersionNoteElement`           | The element class                                                    |
| `DEFAULT_LABELS`               | Default label text                                                   |
| `VERSION_NOTE_STYLES`          | The default stylesheet as a string                                   |

`versionNoteHTML` options: `version` (required), `versionUrl`, `built` (string or Date), `locale`, `timeZone`, `versionLabel`,
`builtLabel`, `closeLabel`, `closeText`, `closeClass`, and `closeHTML` (trusted HTML for the close button, such as an
icon; wins over `closeText`).

### Integration options

| Option   | Description                                                              | Default |
| -------- | ------------------------------------------------------------------------ | ------- |
| `styles` | Bundle the default styles into every page. `false` leaves styling to you | `true`  |

### Styling

The default styles sit in the `version-note` cascade layer and inside `:where()`, so any unlayered rule on your site
wins over them. With Tailwind 4, declare the layer before Tailwind so utilities, such as those in `close-class`, win too:

```css
@layer version-note;
@import "tailwindcss";
```

The padding and bottom margin of the panel are outside the layer, so that resets such as Tailwind's do not remove them.
Change them with an unlayered `.version-note` rule.

Tune it with custom properties on `version-note`:

| Property                       | Default                          |
| ------------------------------ | -------------------------------- |
| `--version-note-duration`      | `0.5s`, `0s` with reduced motion |
| `--version-note-line-duration` | `0.4s`, `0s` with reduced motion |
| `--version-note-easing`        | `cubic-bezier(0.4, 0, 0.2, 1)`   |
| `--version-note-max-height`    | `8rem`                           |
| `--version-note-gap`           | `1.25rem`                        |
| `--version-note-font-size`     | `0.625rem`                       |
| `--version-note-line-color`    | `currentColor`                   |
| `--version-note-line-size`     | `1px`                            |

Setting a duration on `version-note` replaces the reduced-motion `0s` as well. To change the speed and still honour
reduced motion, set it inside `@media (prefers-reduced-motion: no-preference)`. To animate for everyone:

```css
version-note {
  --version-note-duration: 0.5s;
  --version-note-line-duration: 0.4s;
}
```

Classes: `.version-note` (panel), `.version-note__close`, `.version-note__list` (a `<dl>`), `.version-note__label`,
`.version-note__value`, `.version-note__link`. To replace the styles entirely, pass `styles: false` to the integration (or
`injectStyles: false` to `registerVersionNote`) and write your own against `version-note`, `version-note[open]`, and
those classes.

## Development

```bash
pnpm dev        # Rebuild on changes
pnpm test       # Run package tests
pnpm build      # Emit ESM and types to dist/
pnpm clean      # Remove build output
```

The package has no runtime dependencies. The few helpers it has in common with the other packages are bundled in.
