---
"@sjohansson/astro-theme-toggle": patch
---

Point `main` and `types` at the same entry as `exports`. Tools that ignore `exports` were given the `/core` entry instead of the default one.
