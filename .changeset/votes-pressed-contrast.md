---
"@sjohansson/astro-votes": patch
---

Fix the default colors of a pressed vote button, whose icon and count had the same color as the background. The default
of `--votes-accent` is now `CanvasText`. Sites that set both `--votes-accent` and `--votes-accent-fg` see no change.
