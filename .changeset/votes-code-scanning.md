---
"@sjohansson/astro-votes": patch
---

- `voteButtonsHTML()` escapes the `up` and `down` counts. A JavaScript caller that passed a string could otherwise inject markup.
- The sync step trims trailing slashes from the Umami API URL without a regular expression, which took quadratic time on a URL ending in a long run of slashes.
