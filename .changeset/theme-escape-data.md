---
"@sjohansson/astro-theme-toggle": patch
---

Show labels, descriptions, and ids from custom themes as text. A quote, `&`, or `<` in them used to break the markup of `<theme-controller>` and `<theme-preview>`, or be read as HTML. A `themes` attribute that is valid JSON but not an array now falls back to the default themes instead of throwing.
