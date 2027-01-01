---
"@sjohansson/astro-theme-toggle": patch
---

Keep `<theme-toggle>` and `<theme-controller>` working when the browser blocks `localStorage`. Both threw an error there and
their buttons did nothing. The theme now changes as usual, and is forgotten on the next page load.
