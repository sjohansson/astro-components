# Astro Update Notice

Tells visitors who have your site open that a new version is live, and offers a reload.

A tab can stay open for days. After a deploy it still shows the old pages, and on many hosts the scripts it would load
next are gone. This package notices the deploy, shows a small message, and makes the next `<ClientRouter />` navigation a
full page load, so the old scripts do not run on new pages.

Framework-agnostic Web Component (`<update-notice>`, Light DOM) and integration for Astro 5, 6, and 7. No runtime
dependencies, and no service worker.

## Installation

```bash
pnpm add @sjohansson/astro-update-notice
```

## Usage

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import updateNotice from "@sjohansson/astro-update-notice/integration";

export default defineConfig({
  integrations: [updateNotice()],
});
```

Put the element in your layout. It brings its own styles, also next to Tailwind:

```astro
<update-notice></update-notice>
```

### Starlight

Starlight has no layout to edit, so add the element to one of its components. `SkipLink` is the first one in `<body>`:

```astro
---
// src/components/SkipLink.astro
import Default from "@astrojs/starlight/components/SkipLink.astro";
---

<Default />
<update-notice></update-notice>
```

```js
// astro.config.mjs
starlight({
  title: "My docs",
  components: { SkipLink: "./src/components/SkipLink.astro" },
});
```

There is nothing to see in `astro dev`, where no check runs. Add `open` to look at it: `<update-notice open>`.

## How it works

- Each build writes its version to `update-notice.json` in the root of the site. The pages know the version they were
  built with.
- An open page fetches that file when the visitor comes back to the tab, at most once a minute, and every 15 minutes
  while the tab is visible. Hidden tabs make no requests, and neither does loading a page. It also checks at once when
  Vite reports that a script of the page's build is gone.
- When the versions differ, the notice opens and the checks stop. Nothing reloads by itself, so nobody loses what they
  were typing.
- With `<ClientRouter />`, the next link is then loaded in full instead of swapped in. Back, forward and form
  submissions are left to the router.
- No answer, or one that is not as expected, is ignored until the next check.

The notice means "different", not "newer", so going back to an earlier deploy shows it too.

## Integration options

| Option               | Description                                                                      | Default             |
| -------------------- | -------------------------------------------------------------------------------- | ------------------- |
| `version`            | Version of this build. The notice shows when it differs                          | new for every build |
| `interval`           | Milliseconds between checks while visible. `0`: only when the visitor comes back | `900000`            |
| `reloadOnNavigation` | Load the next `<ClientRouter />` page in full once there is an update            | `true`              |
| `styles`             | Add the default styles to every page                                             | `true`              |

By default every build counts as a new version, also a nightly rebuild of the same code. To count only new commits, pass
the commit, for example with
[`@sjohansson/astro-version-note`](https://github.com/sjohansson/astro-components/tree/main/packages/astro-version-note#build-info):

```js
import { getBuildInfo } from "@sjohansson/astro-version-note/build-info";

updateNotice({ version: getBuildInfo().version });
```

The version is part of a script that every page loads, so a new version changes the HTML of every page. Anyone can read
it in `update-notice.json`.

## Hosting

- `update-notice.json` must reach visitors fresh. The request skips the browser cache, but not a CDN that keeps the file
  after a deploy. Hosts that clear their cache on deploy need nothing. Elsewhere, give the file a short cache time.
- If your host replaces files one server at a time, a visitor can see the notice while a deploy is under way, and again
  after reloading.

## Element

| Attribute       | Description                           | Default                                    |
| --------------- | ------------------------------------- | ------------------------------------------ |
| `open`          | Shown when present                    | absent, set when there is an update        |
| `message`       | Text of the notice                    | `A new version of this site is available.` |
| `reload-label`  | Text of the reload button             | `Reload`                                   |
| `dismiss-label` | Accessible name of the dismiss button | `Dismiss`                                  |

`open` is also a property. Screen readers announce the message when it appears, and focus stays where it was. A
dismissed notice stays away until the page is loaded again.

## Your own interface

Leave the element out and listen for the event, fired once on `document`:

```astro
<script>
  document.addEventListener("update-available", (event) => {
    const { current, latest } = (event as CustomEvent).detail;
    console.log(`${current} is open, ${latest} is live`);
  });
</script>
```

Without the integration, write the version file in your build and call `startUpdateCheck({ version, url })` yourself. Add
`registerUpdateNotice()` if you use the element.

| Export                      | Description                                                                                             |
| --------------------------- | ------------------------------------------------------------------------------------------------------- |
| `startUpdateCheck(options)` | Starts checking. Takes `version`, `url`, `interval` and `reloadOnNavigation`. Returns `{ check, stop }` |
| `getAvailableUpdate()`      | `{ current, latest }` once an update is found                                                           |
| `registerUpdateNotice()`    | Defines `<update-notice>` and adds its styles, unless given `{ styles: false }`                         |
| `UpdateNoticeElement`       | The element class                                                                                       |
| `UPDATE_AVAILABLE_EVENT`    | `"update-available"`                                                                                    |
| `DEFAULT_INTERVAL`          | `900000`                                                                                                |
| `DEFAULT_LABELS`            | Default texts                                                                                           |

## Styling

There is nothing to import and no cascade layer to declare, with or without Tailwind and Starlight. Resets do not reach
the notice. Set these properties on `update-notice`, `:root` or any other element around it:

| Property                     | Default             |
| ---------------------------- | ------------------- |
| `--update-notice-background` | `#1f2937`           |
| `--update-notice-color`      | `#f9fafb`           |
| `--update-notice-border`     | `1px solid #4b5563` |
| `--update-notice-radius`     | `0.5rem`            |
| `--update-notice-offset`     | `1rem`              |
| `--update-notice-z-index`    | `1000`              |

The notice is dark on light and dark pages alike. To have it follow Starlight's theme, use its colors:

```css
:root {
  --update-notice-background: var(--sl-color-bg-nav);
  --update-notice-color: var(--sl-color-text);
  --update-notice-border: 1px solid var(--sl-color-hairline-light);
}
```

With Tailwind 4, utilities on the element set the properties and the position:

```astro
<update-notice class="right-auto left-4 [--update-notice-background:var(--color-indigo-700)]"></update-notice>
```

For anything else, write a rule for `.update-notice`, `.update-notice__message`, `.update-notice__reload` or
`.update-notice__dismiss`. Keep it out of cascade layers, or the default wins.

To write your own, pass `styles: false`. Hide the closed notice without `display: none`, or screen readers will not
announce it.
