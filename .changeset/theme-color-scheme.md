---
"@sjohansson/astro-theme-toggle": minor
---

Let the browser follow the theme:

- `<theme-toggle>`, `<theme-controller>` and the init script set `color-scheme` on `<html>`, so scrollbars, form controls and `light-dark()` match the theme. It is an inline style, so it wins over `color-scheme` for `:root` or `html` in your CSS.
- `<meta name="theme-color">` tags with a `prefers-color-scheme` media query follow the visitor's choice.
- `<theme-controller theme-color>` colors the browser with the background of the active theme.
- `<theme-preview>` follows the active theme. It was always light.
