---
"@sjohansson/astro-theme-toggle": minor
---

Choose themes by name in the integration: `themeToggle({ themes: ["default", "kawaii", myTheme] })`. They load from a cached script, where the `themes` attribute puts all of them in the HTML of every page, and families that are not named stay out of the build. Without the integration, call `registerThemes()`. The new `families` attribute of `<theme-controller>` and `<theme-preview>` offers some of them. The `themes` attribute works as before.
