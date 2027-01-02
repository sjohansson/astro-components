# @sjohansson/astro-theme-toggle

## 0.5.0

### Minor Changes

- 0ca2f14: Let the browser follow the theme:
  - `<theme-toggle>`, `<theme-controller>` and the init script set `color-scheme` on `<html>`, so scrollbars, form controls and `light-dark()` match the theme. It is an inline style, so it wins over `color-scheme` for `:root` or `html` in your CSS.
  - `<meta name="theme-color">` tags with a `prefers-color-scheme` media query follow the visitor's choice.
  - `<theme-controller theme-color>` colors the browser with the background of the active theme.
  - `<theme-preview>` follows the active theme. It was always light.
- cec2b7d: Choose themes by name in the integration: `themeToggle({ themes: ["default", "kawaii", myTheme] })`. They load from a cached script, where the `themes` attribute puts all of them in the HTML of every page, and families that are not named stay out of the build. Without the integration, call `registerThemes()`. The new `families` attribute of `<theme-controller>` and `<theme-preview>` offers some of them. The `themes` attribute works as before.

### Patch Changes

- d42798a: Style the elements under a strict Content Security Policy. Their CSS is now added through `document.adoptedStyleSheets` in place of a `<style>` element in `<head>`, so `style-src` needs no `'unsafe-inline'`. As before, it comes after the styles in `<head>`, so a rule that overrides a default has to be more specific, such as `theme-controller .theme-trigger`. Needs Chrome 99, Firefox 101, Safari 16.4 or newer.
- a6850db: Split the code of `<theme-controller>` into smaller files, and share the code for data attributes with `<theme-toggle>`. No change in behavior.

## 0.4.0

### Minor Changes

- cb73a5b: `<theme-controller>` now works as the menu it tells screen readers it is. Opening it moves focus to the selected option, arrow keys, Home, and End move between options, Escape closes it and returns to the button, and Tab closes it and moves on. Options are no longer separate tab stops, and each group of options has a name.
- 93066a4: Picking a theme now updates the other open tabs of the site at once. They used to keep the old theme until the next page load.
- 57471b6: Fix the flash of the wrong theme that `injectScript` is there to prevent. The script only set a class when the theme
  followed the OS. It now also applies an explicit light or dark choice, sets `.dark`, and replays the colors that
  `<theme-controller>` used last, so pages no longer start light for a visitor who picked dark.

  `generateThemeInitScript()` and `initTheme()` take a new `darkClass` option (default `true`). Turn it off when your
  components use the `attribute` apply mode; the integration does that for you.
- 4e0fc97: The text in the elements can be translated. `<theme-controller>` takes a `labels` attribute with a JSON object, and `<theme-toggle>` takes `label`. Anything left out stays in English. The `ThemeControllerLabels` type lists the keys.
- 95cea44: Share one theme between `<theme-toggle>` and `<theme-controller>`. They kept separate choices and set different classes, so
  using both could show a light toggle on a dark page. They now read and store the same scheme, stay in step on one page, and
  both set `scheme-light` / `scheme-dark` and `.dark` on `<html>` (`.dark` not in pure `attribute` mode). The controller did
  not set `.dark` before, so class-based dark styles such as Tailwind's now follow it.

  New: a `theme-change` event on `document` when the visitor picks a theme, and the types `ThemeChangeDetail`,
  `ThemeSchemeSetting` and `ThemeContrastSetting`. The controller no longer stores its defaults on the first visit.

### Patch Changes

- a28fcd0: Take the SSR-safe element base and the HTML escaping from one shared source instead of a copy in each package. They are still bundled into each package, so nothing changes for sites that use them.
- 8a5b7c0: Show labels, descriptions, and ids from custom themes as text. A quote, `&`, or `<` in them used to break the markup of `<theme-controller>` and `<theme-preview>`, or be read as HTML. A `themes` attribute that is valid JSON but not an array now falls back to the default themes instead of throwing.
- a2fc774: Let `<theme-toggle>` follow the operating system until the visitor picks a theme. It stored the OS preference as a choice on
  the first visit, so the site never changed with the OS again. It now stores a theme only on click, and also reacts when the
  OS switches while the page is open. Visitors with a value stored by an earlier version keep it until they click.
- 70f9634: Keep the `<theme-controller>` panel on the page when the button is near the left edge. It always grew to the left, so its options were cut off there.
- 8547e7d: Rewrite the README around the elements the package has. It described `<ThemeToggle />` and `<ThemeController />` Astro components that no longer exist, and a theme format that the controller does not read.
- d77f4ca: `<theme-controller>` and `<theme-preview>` render once when they load, instead of once more for every attribute on the tag. Changing an attribute while the controller's panel is open no longer closes it on screen while the element thinks it is still open, which made the next click on the button do nothing. Focus stays where it was.
- 23cef06: Keep `<theme-toggle>` and `<theme-controller>` working when the browser blocks `localStorage`. Both threw an error there and
  their buttons did nothing. The theme now changes as usual, and is forgotten on the next page load.
- 4c8a141: Point `main` and `types` at the same entry as `exports`. Tools that ignore `exports` were given the `/core` entry instead of the default one.

## 0.3.3

### Patch Changes

- 5d72a3b: Fix `<theme-controller>` leaking global listeners when it is removed from the DOM.

  `disconnectedCallback` released the `astro:after-swap` and outside-click listeners but left the `window` `resize` listener and both `matchMedia` `change` listeners attached. Under Astro view transitions every navigation swaps the element out, so removed controllers stayed reachable and kept writing their theme classes onto `<html>` — a system scheme change could be applied by a controller that is no longer on the page.

  `disconnectedCallback` now detaches all of them. The `MediaQueryList` objects are retained when subscribing, since `matchMedia()` returns a fresh instance per call and `removeEventListener` on a different one would not detach. `bindEvents` also drops any previous `resize` registration before re-adding, so an attribute change away from `expand-direction="auto"` no longer leaves the listener behind.

## 0.3.2

### Patch Changes

- d626f72: bump dependencies, update examples to Astro 7
- 624201f: Widen the `astro` peer dependency range to `^5.0.0 || ^6.0.0 || ^7.0.0` so the packages install cleanly on Astro 5, 6, and 7. The integrations only use long-stable Astro APIs (`AstroIntegration`, the `astro:config:setup`/`astro:config:done` hooks, `logger`, `updateConfig`, and `vite` config), so no code changes are required.

  `@sjohansson/astro-reactflow` also widens its `@astrojs/react` peer range to `^4.0.0 || ^5.0.0` (v4 supports Astro 5, v5 supports Astro 6/7) so the Astro 5 path is satisfiable.

## 0.3.1

### Patch Changes

- 3a98a97: Fix missing contrast persistence management in theme controller, leading to contrast issues on devices

## 0.3.0

### Minor Changes

- 1c33403: Update Theme toggle trigger icon size approach to better support consumer size controls

## 0.2.0

### Minor Changes

- 3a9b74d: Fix missing color-blind adjusted theme options
- 3a9b74d: Add Theming showcase with attribute configuration and separate css files
- 3a9b74d: Add data-attribute theming for css use

## 0.1.1

### Patch Changes

- 33a8377: Set up a shared Astro-friendly build scaffold, add type-safe stubs for `.astro` files, and refresh package docs to keep each component publish-ready on its own.
