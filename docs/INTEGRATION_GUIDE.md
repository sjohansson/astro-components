# Integration Guide

How to use the packages in an Astro site, with or without their integrations. Each package README has the full options.

Most of the components are custom elements such as `<theme-toggle>`. There is no `.astro` component to import: write the
tag in your page, and register the element once in the browser. `ReactFlowWrapper` is the exception. It is a React
component.

## What each integration does

An integration is a line in `astro.config.mjs` that sets a package up for every page. They are optional, apart from
where the table says you would have to do the same work yourself.

| Package               | The integration                                                                                 | Without it                                                  |
| --------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `astro-theme-toggle`  | Can add the script that applies the theme before paint                                          | Put `themeInitScript` in `<head>` yourself                  |
| `astro-version-note`  | Registers `<version-note>` and bundles its styles                                               | Call `registerVersionNote()`                                |
| `astro-update-notice` | Writes the build version, checks it from open pages, registers `<update-notice>` and its styles | Write the version file and call `startUpdateCheck()`        |
| `astro-votes`         | Registers `<vote-buttons>` and sets where votes are sent                                        | Call `configureVotes()` and `registerVoteButtons()`         |
| `astro-reactflow`     | Adds `@astrojs/react` if missing and configures Vite                                            | Add `react()` and the Vite settings from the package README |
| `astro-umami`         | Starts the Umami tracker on every page                                                          | Start the tracker from `@sjohansson/astro-umami/client`     |
| `astro-plausible`     | Starts the Plausible tracker on every page                                                      | Start the tracker from `@sjohansson/astro-plausible/client` |

The theme toggle integration does not register its elements. Do that in a script, as below.

## Theme toggle

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import themeToggle from "@sjohansson/astro-theme-toggle/integration";

export default defineConfig({
  // injectScript applies the stored theme before the page paints, so there is no flash
  integrations: [themeToggle({ injectScript: true })],
});
```

```astro
<theme-toggle></theme-toggle>

<script>
  import { registerThemeToggle } from "@sjohansson/astro-theme-toggle";
  registerThemeToggle();
</script>
```

## Version note

```js
import versionNote from "@sjohansson/astro-version-note/integration";

export default defineConfig({
  integrations: [versionNote()],
});
```

```astro
---
import { versionNoteHTML } from "@sjohansson/astro-version-note";
---

<version-note id="site-version" set:html={versionNoteHTML({ version: "f61f9f0", built: new Date() })} />
<button type="button" aria-controls="site-version" aria-expanded="false">Version</button>
```

## Update notice

```js
import updateNotice from "@sjohansson/astro-update-notice/integration";

export default defineConfig({
  integrations: [updateNotice()],
});
```

```astro
<update-notice></update-notice>
```

Put it in your layout, so it is on every page.

## Vote buttons

```js
import votes from "@sjohansson/astro-votes/integration";

export default defineConfig({
  integrations: [votes({ transport: "umami" })],
});
```

```astro
<vote-buttons item="my-post"></vote-buttons>
```

## React Flow

Install the React renderer as well: `pnpm add @astrojs/react react react-dom @xyflow/react`.

```js
import reactFlow from "@sjohansson/astro-reactflow/integration";

export default defineConfig({
  integrations: [reactFlow()],
});
```

```astro
---
import { ReactFlowWrapper } from "@sjohansson/astro-reactflow";

const nodes = [
  { id: "1", type: "input", label: "Start", position: { x: 0, y: 0 } },
  { id: "2", type: "output", label: "End", position: { x: 0, y: 120 } },
];
const edges = [{ id: "e1-2", source: "1", target: "2" }];
---

<ReactFlowWrapper client:only="react" nodes={nodes} edges={edges} />
```

Use `client:only="react"`. The diagram needs a browser to measure itself.

## Umami and Plausible

Both bundle the tracker and send events to your own domain, so they also need the relay that `astro-umami init` or
`astro-plausible init` writes. See the [Umami](../packages/astro-umami/README.md) and
[Plausible](../packages/astro-plausible/README.md) READMEs.

## Troubleshooting

- **An element shows nothing.** It is not registered. Check that the integration is in `astro.config.mjs`, or that your
  page calls the `register…` function in a `<script>`.
- **The integration cannot be found.** Import it from the `/integration` path, and restart the dev server.
- **`NoMatchingRenderer` for a diagram.** `@astrojs/react` is not registered. Use the integration or add `react()`.
