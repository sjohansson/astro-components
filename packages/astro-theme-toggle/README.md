# Astro Theme Toggle

Light and dark mode for Astro 5, 6, and 7, from a single button to a menu with several themes, high contrast, and
color-vision variants. The visitor's choice is stored in `localStorage` and can be applied before the page paints.

Framework-agnostic Web Components (Light DOM) with no runtime dependencies:

| Element              | What it is                                                                |
| -------------------- | ------------------------------------------------------------------------- |
| `<theme-toggle>`     | A button that switches between light and dark                             |
| `<theme-controller>` | A menu for theme, scheme (system, light, dark), contrast and color vision |
| `<theme-preview>`    | A page section that shows every color of a set of themes                  |

## Installation

```bash
pnpm add @sjohansson/astro-theme-toggle
```

## Usage

Add the integration, so the stored theme is applied before the page paints:

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import themeToggle from "@sjohansson/astro-theme-toggle/integration";

export default defineConfig({
  integrations: [themeToggle({ injectScript: true })],
});
```

Write the element in a page or layout, and register it in a script:

```astro
<theme-toggle></theme-toggle>

<script>
  import { registerThemeToggle } from "@sjohansson/astro-theme-toggle";
  registerThemeToggle();
</script>
```

Use the class that it sets on `<html>` in your CSS:

```css
.scheme-dark body {
  background: #111;
  color: #eee;
}
```

With Tailwind CSS 4, point its `dark:` variant at the `.dark` class: `@custom-variant dark (&:where(.dark, .dark *));`.

The other elements are registered with `registerThemeController()` and `registerThemePreview()`, or all three with
`registerAll()`.

## `<theme-toggle>`

Sets `.dark` on `<html>` when dark, and `scheme-light` or `scheme-dark`. Both elements also set the `color-scheme`
property there, so scrollbars, form controls, and `light-dark()` in your CSS follow the theme. It follows the OS until the visitor clicks it.

| Attribute              | Values                          | Default        |
| ---------------------- | ------------------------------- | -------------- |
| `apply-mode`           | `class`, `attribute`, or `both` | `class`        |
| `attribute-name`       | name of the data attribute      | `data-theme`   |
| `attribute-companions` | `false` to leave out `-scheme`  | `true`         |
| `label`                | name of the button              | `Toggle theme` |

```html
<!-- data-theme="light|dark" and data-theme-scheme, without .dark -->
<theme-toggle apply-mode="attribute"></theme-toggle>

<!-- .dark and data-mode -->
<theme-toggle apply-mode="both" attribute-name="data-mode"></theme-toggle>
```

## `<theme-controller>`

A button that opens a menu. It starts with light, dark, and a high contrast version of each. Name the themes to offer in
the integration, and register the element:

```js
// astro.config.mjs
themeToggle({
  injectScript: true,
  themes: ["default", "kawaii", "less-is-more", "seventies"],
});
```

```astro
<theme-controller preset="full" show-labels></theme-controller>

<script>
  import { registerThemeController } from "@sjohansson/astro-theme-toggle";
  registerThemeController();
</script>
```

The themes load from a script that the browser caches, and the build leaves out the families you do not name. `themes`
also takes [themes of your own](#custom-themes). Without the integration, register them in a script, before the element:

```ts
import { registerThemeController, registerThemes } from "@sjohansson/astro-theme-toggle/core";
import { kawaiiThemes } from "@sjohansson/astro-theme-toggle/themes/kawaii";

registerThemes(kawaiiThemes);
registerThemeController();
```

| Attribute              | Values                                                                           | Default      |
| ---------------------- | -------------------------------------------------------------------------------- | ------------ |
| `preset`               | `basic`, `accessible`, or `full`. [See below](#scheme-contrast-and-color-vision) | `basic`      |
| `families`             | ids of the theme families to offer, separated by spaces, in that order           | all          |
| `themes`               | JSON array of themes for this element, in place of the registered ones           | registered   |
| `family`               | id of one theme family, to offer only that                                       | all          |
| `show-labels`          | text next to the icons when present                                              | absent       |
| `label-position`       | `auto`, `below`, `above`, `right`, or `left`                                     | `auto`       |
| `labels`               | JSON object with [translations](#translating-the-text)                           | English      |
| `expand-direction`     | `auto`, `vertical`, or `horizontal`. `auto` is vertical above 768 px             | `auto`       |
| `expand-side`          | `auto`, `start` (above or left), or `end`                                        | `auto`       |
| `sections-direction`   | `auto`, `vertical`, or `horizontal`                                              | `auto`       |
| `apply-mode`           | `inline`, `attribute`, or `both`                                                 | `inline`     |
| `attribute-name`       | name of the data attribute                                                       | `data-theme` |
| `attribute-companions` | `false` to set only the one attribute                                            | `true`       |
| `theme-color`          | color the browser like the theme when present. [See below](#browser-color)       | absent       |

From a script: `setFamily(id)`, `setScheme("system" | "light" | "dark")`, `setContrast("system" | "normal" | "more")`,
`setVariation(id)`, `getThemes()`, and `getFamilies()`.

### Styling with custom properties

By default (`apply-mode="inline"`) the controller sets the colors of the theme as custom properties on `<html>`. Use them
in your CSS:

```css
.card {
  color: var(--theme-fg-primary);
  background: var(--theme-bg-secondary);
  border: 1px solid var(--theme-border-default);
}
```

They are listed under [CSS custom properties](#css-custom-properties).

### Styling with data attributes

With `apply-mode="attribute"` it sets no colors, only `color-scheme`. It describes the theme with attributes on `<html>`, and the colors are
yours:

```html
<html
  data-theme="high-contrast-dark"
  data-theme-family="default"
  data-theme-scheme="dark"
  data-theme-contrast="more"
></html>
```

```css
/* one theme */
[data-theme="high-contrast-dark"] {
  --my-bg: #000;
}

/* any dark theme */
[data-theme-scheme="dark"] {
  --my-bg: #111;
}

/* any high contrast theme */
[data-theme-contrast="more"] {
  --border-width: 2px;
}

/* every theme in a family */
[data-theme-family="kawaii"] {
  --accent: hotpink;
}
```

`both` sets the attributes and the custom properties.

A name that does not start with `data-` gets it added, so `mode` becomes `data-mode`, and the other attributes follow:
`data-mode-scheme` and so on.

### Scheme, contrast, and color vision

The visitor picks along three separate axes:

| Axis         | Attribute              | `ThemeConfig` field | Values                       |
| ------------ | ---------------------- | ------------------- | ---------------------------- |
| scheme       | `data-theme-scheme`    | `scheme`            | `light` / `dark`             |
| contrast     | `data-theme-contrast`  | `contrast`          | `normal` / `more`            |
| color-vision | `data-theme-variation` | `variation`         | `normal` + e.g. `protanopia` |

They combine freely, so high contrast and protanopia can be on at the same time. With data attributes that needs no theme
of its own:

```html
<html data-theme-scheme="light" data-theme-contrast="more" data-theme-variation="protanopia">
```

```css
[data-theme-variation="protanopia"] {
  --accent: #6a5acd;
}
[data-theme-contrast="more"][data-theme-variation="protanopia"] {
  /* high-contrast tuning for protanopia, composed from two axes */
}
```

A theme says what it is made for with `contrast` and `variation`. Leave them out for normal contrast and color vision:

```ts
{ id: "seventies-protanopia-light", variation: "protanopia", scheme: "light", /* … */ }
```

The `preset` decides which of these the menu offers: `basic` has the scheme, `accessible` adds contrast, and `full` adds
color vision. A control only shows when one of the themes uses it, and each variation is an option of its own.

In `inline` and `both` mode the controller uses the nearest theme when no theme matches the whole selection. It gives up
color vision first, then contrast. Data attributes always have exactly what was picked.

The `theme-*` / `scheme-*` / `family-*` **classes are always set** regardless of
mode, so existing class-based CSS keeps working.

### Generating a starter stylesheet

If you'd rather not hand-write every rule, `generateThemeStylesheet` turns a set
of theme configs into `[data-theme="id"] { …vars… }` blocks (it is **not**
injected automatically):

```ts
import { defaultThemes, generateThemeStylesheet } from "@sjohansson/astro-theme-toggle";

const css = generateThemeStylesheet(defaultThemes); // base name 'data-theme'
const custom = generateThemeStylesheet(defaultThemes, "data-color-mode");
```

## `<theme-preview>`

Shows the colors of each theme, for a style guide. The section itself follows the active theme.

| Attribute  | Values                                                           | Default    |
| ---------- | ---------------------------------------------------------------- | ---------- |
| `theme`    | id of one theme, or `all`                                        | `all`      |
| `family`   | id of one family                                                 | all        |
| `families` | ids of several families, separated by spaces, in that order      | all        |
| `preset`   | leave out themes that the same preset of the controller does not | none       |
| `themes`   | JSON array of themes, in place of the registered ones            | registered |

## Using both, and reacting to changes

`<theme-toggle>` and `<theme-controller>` share one stored choice, so you can use either or both, on the same page or on
different pages. Both set `scheme-light` or `scheme-dark` on `<html>`, and `.dark` when dark (except in pure `attribute`
mode).

When the visitor picks something, or a script calls a `set*()` method of the controller, `theme-change` fires on
`document`:

```ts
document.addEventListener("theme-change", ({ detail }) => {
  // detail.scheme is the setting: "system", "light" or "dark".
  // The controller also sends detail.contrast, detail.variation and detail.family.
  const isDark = document.documentElement.classList.contains("scheme-dark");
});
```

It does not fire on page load, when the OS switches while the theme follows it, or for a choice made in another tab.

Other open tabs of the site follow a choice as soon as it is made.

### Browser color

Some browsers color their own bars with `<meta name="theme-color">`. Give a color for each scheme, and the tags follow the
visitor's choice in place of the OS:

```html
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#111111" />
```

With more themes than light and dark, put `theme-color` on `<theme-controller>`. It then adds a tag with the
`background.primary` color of the active theme, which goes before yours. Both happen when the element loads, not in the
script below.

## Preventing a flash of the wrong theme

The integration's `injectScript` puts a small inline script (about 1 kB) in `<head>`. Before the page paints, it sets on
`<html>` what the elements will set once they load:

- `scheme-light` or `scheme-dark`, `color-scheme`, and `.dark` (not with `applyMode: 'attribute'`)
- the `--theme-*` colors that `<theme-controller>` stored on the last visit
- with `applyMode: 'attribute'` or `'both'`, the theme data attributes

The same script is available directly:

```ts
import { generateThemeInitScript, themeInitScript } from "@sjohansson/astro-theme-toggle";

// Classes and stored colors
const basic = themeInitScript;

// Data attributes instead of `.dark` (attribute apply mode)
const withAttrs = generateThemeInitScript({
  applyAttribute: true,
  darkClass: false,
  attributeName: "data-theme",
  companions: true,
});
```

Two cases still change once the elements load:

- **First visit in `inline` mode.** No colors are stored yet. Give `--theme-*` default values in your CSS, or use
  `attribute` mode with your own stylesheet.
- **The OS switched between light and dark since the last visit.** Classes and the scheme and contrast attributes are
  right, but stored colors are skipped, and a theme id other than `light` or `dark` is the one from the last visit.

The script reads what the elements store in `localStorage`: `theme-resolved-colors`, and in attribute and both mode
`theme-attr-name`, `theme-attr-companions` and `theme-resolved-id`, `-family`, `-scheme`, `-contrast` and `-variation`.
The choices themselves are in `theme-family`, `theme-contrast`, `theme-variation` and the scheme in `theme-scheme` and
`theme-mode`, and in `theme` when it is `light` or `dark`. They are written when the visitor picks something, not on page
load.

### Content Security Policy

The elements work with `style-src 'self'`. The script above is inline, so `script-src` needs its hash. Build the hash from
the same string that is injected: `themeInitScript`, or `generateThemeInitScript()` with your options.

### Integration options

| Option                | Description                                          | Default        |
| --------------------- | ---------------------------------------------------- | -------------- |
| `injectScript`        | Add the script to every page                         | `false`        |
| `themes`              | Names of bundled families, and themes of your own    | `[]`           |
| `applyMode`           | `inline`, `attribute`, or `both`. Match `apply-mode` | `"inline"`     |
| `attributeName`       | Match `attribute-name`                               | `"data-theme"` |
| `attributeCompanions` | Match `attribute-companions`                         | `true`         |

The integration does not register the elements.

## Translating the text

`<theme-toggle>` takes `label`, and `<theme-controller>` takes `labels`, a JSON object. Leave out what should stay in
English:

```astro
---
import type { ThemeControllerLabels } from "@sjohansson/astro-theme-toggle";

const labels: ThemeControllerLabels = {
  trigger: "Tema", // the button
  menu: "Välj tema", // the menu
  // the groups
  family: "Tema",
  scheme: "Läge",
  contrast: "Kontrast",
  variation: "Färgseende",
  // the options
  system: "System",
  light: "Ljust",
  dark: "Mörkt",
  normal: "Normal",
  more: "Hög kontrast",
  protanopia: "Protanopi", // color-vision options go by their id
};
---

<theme-controller labels={JSON.stringify(labels)}></theme-controller>
```

Theme names come from `label` and `familyLabel` in your theme configurations.

## Custom themes

```ts
// src/themes.ts
import type { ThemeConfig } from "@sjohansson/astro-theme-toggle";

export const forestThemes: ThemeConfig[] = [
  {
    id: "forest-light",
    family: "forest",
    familyLabel: "Forest",
    scheme: "light",
    label: "Light",
    description: "Green on white",
    colors: {
      background: {
        primary: "#ffffff",
        secondary: "#f5f5f5",
        tertiary: "#e0e0e0",
      },
      foreground: {
        primary: "#000000",
        secondary: "#333333",
        tertiary: "#666666",
      },
      border: {
        default: "#cccccc",
        hover: "#999999",
        focus: "#0066cc",
      },
      interactive: {
        default: "#0066cc",
        hover: "#0052a3",
        active: "#003d7a",
        disabled: "#999999",
      },
      semantic: {
        success: "#00aa00",
        warning: "#ff8800",
        error: "#cc0000",
        info: "#0088cc",
      },
    },
  },
  // forest-dark, with the same family and scheme: "dark"
];
```

```js
// astro.config.mjs
import { forestThemes } from "./src/themes.ts";

themeToggle({ injectScript: true, themes: ["default", ...forestThemes] });
```

To give one element a list of its own, pass it as JSON: `themes={JSON.stringify(forestThemes)}`. That puts the themes in
the HTML of each page.

Give each family a light and a dark theme. Add `contrast: "more"` or `variation: "protanopia"` to a theme that is made for
high contrast or for a type of color vision. `allBundledThemes` has three families to start from: `kawaiiThemes`,
`lessIsMoreThemes`, and `seventiesThemes`.

## CSS custom properties

### Background Colors

- `--theme-bg-primary` - Primary background
- `--theme-bg-secondary` - Secondary background
- `--theme-bg-tertiary` - Tertiary background

### Foreground Colors

- `--theme-fg-primary` - Primary text
- `--theme-fg-secondary` - Secondary text
- `--theme-fg-tertiary` - Tertiary text

### Border Colors

- `--theme-border-default` - Default border
- `--theme-border-hover` - Hover state border
- `--theme-border-focus` - Focus state border

### Interactive Colors

- `--theme-interactive-default` - Default interactive elements
- `--theme-interactive-hover` - Hover state
- `--theme-interactive-active` - Active state
- `--theme-interactive-disabled` - Disabled state

### Semantic Colors

- `--theme-success` - Success messages
- `--theme-warning` - Warning messages
- `--theme-error` - Error messages
- `--theme-info` - Info messages

### Sizing

- `--theme-trigger-size` - Width/height of the trigger button (default `2.5rem`)
- `--theme-trigger-icon-size` - Trigger icon size (default: half of `--theme-trigger-size`, i.e. `1.25rem`). Set the trigger size alone and the icon scales with it, staying centred; override this to tune the icon independently.

```css
/* Shrink the whole trigger — the icon scales and stays centred automatically */
.theme-trigger {
  --theme-trigger-size: 1.75rem;
}
```

Classes: `.theme-trigger` (the button), `.theme-panel` (the menu), and `.theme-option-btn` (an option, `.active` when
picked).

## Accessibility

- `<theme-toggle>` is a button.
- `<theme-controller>` is a menu button. Enter, Space, or an arrow key opens it on the selected option. Arrow keys, Home,
  and End move between options, and Enter or Space picks one. The menu stays open so several can be changed. Escape
  closes it and returns to the button, and Tab closes it and moves on.
- Visible focus indicators
- Respects `prefers-color-scheme` and `prefers-contrast` media queries

## TypeScript

`ThemeConfig`, `ThemeColors`, `ThemeChangeDetail`, `ThemeControllerLabels`, and the other types are exported from
`@sjohansson/astro-theme-toggle`.

## Development

```bash
pnpm dev        # Rebuild on changes
pnpm test       # Run package tests
pnpm build      # Emit ESM and types to dist/
pnpm clean      # Remove build output
```
