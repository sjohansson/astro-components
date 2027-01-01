---
"@sjohansson/astro-theme-toggle": patch
"@sjohansson/astro-version-note": patch
"@sjohansson/astro-votes": patch
---

Take the SSR-safe element base and the HTML escaping from one shared source instead of a copy in each package. They are still bundled into each package, so nothing changes for sites that use them.
