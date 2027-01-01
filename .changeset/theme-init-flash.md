---
"@sjohansson/astro-theme-toggle": minor
---

Fix the flash of the wrong theme that `injectScript` is there to prevent. The script only set a class when the theme
followed the OS. It now also applies an explicit light or dark choice, sets `.dark`, and replays the colors that
`<theme-controller>` used last, so pages no longer start light for a visitor who picked dark.

`generateThemeInitScript()` and `initTheme()` take a new `darkClass` option (default `true`). Turn it off when your
components use the `attribute` apply mode; the integration does that for you.
