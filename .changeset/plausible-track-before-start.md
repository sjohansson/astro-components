---
"@sjohansson/astro-plausible": patch
---

`track()` no longer throws when the tracker has not started, as in `astro dev`, where the integration leaves it out. It logs a console warning, ignores the event and calls `callback` without a result. The options argument is now optional, so `track("signup")` type checks.
