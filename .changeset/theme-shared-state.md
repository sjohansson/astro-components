---
"@sjohansson/astro-theme-toggle": minor
---

Share one theme between `<theme-toggle>` and `<theme-controller>`. They kept separate choices and set different classes, so
using both could show a light toggle on a dark page. They now read and store the same scheme, stay in step on one page, and
both set `scheme-light` / `scheme-dark` and `.dark` on `<html>` (`.dark` not in pure `attribute` mode). The controller did
not set `.dark` before, so class-based dark styles such as Tailwind's now follow it.

New: a `theme-change` event on `document` when the visitor picks a theme, and the types `ThemeChangeDetail`,
`ThemeSchemeSetting` and `ThemeContrastSetting`. The controller no longer stores its defaults on the first visit.
