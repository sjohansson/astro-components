---
"@sjohansson/astro-umami": minor
---

Add the tracker settings that were missing, so every `data-*` attribute of the Umami script has an option: `autoPageview`, `distinctId`, `salt`, `saltRotation`, `performance`, `errors`, `release`, `environment`, `fetchCredentials`, and `beforeSend` as the name of a function on `window` (which makes the hook usable from the integration). The `Umami` type gains `getSession()` and `captureException()`.
