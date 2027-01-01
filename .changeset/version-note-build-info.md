---
"@sjohansson/astro-version-note": minor
---

Add `getBuildInfo()` in `@sjohansson/astro-version-note/build-info`. It finds the commit being built, the build time, and a link to the commit, from the variables GitHub Actions, GitLab CI, Vercel, Netlify, Cloudflare, and Azure Pipelines set, or from git. Spread it into `versionNoteHTML`.

The version can now be a link: pass `versionUrl` to `versionNoteHTML`, or set `version-url` on the element.
