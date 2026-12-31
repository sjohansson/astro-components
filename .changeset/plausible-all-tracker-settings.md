---
"@sjohansson/astro-plausible": minor
---

Make every setting of the Plausible tracker usable from the integration: `transformRequest` and `customProperties` take the name of a function on `window`. `DEFAULT_FILE_TYPES` is exported for adding to the tracked file types, along with the `CustomPropertyValue` and `PlausibleEventRevenue` types. `plausibleConfig()` now returns `PlausibleOptions`, where these two can be names, instead of the tracker's own config type.
