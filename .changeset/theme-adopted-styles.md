---
"@sjohansson/astro-theme-toggle": patch
---

Style the elements under a strict Content Security Policy. Their CSS is now added through `document.adoptedStyleSheets` in place of a `<style>` element in `<head>`, so `style-src` needs no `'unsafe-inline'`. As before, it comes after the styles in `<head>`, so a rule that overrides a default has to be more specific, such as `theme-controller .theme-trigger`. Needs Chrome 99, Firefox 101, Safari 16.4 or newer.
