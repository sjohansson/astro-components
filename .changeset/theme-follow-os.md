---
"@sjohansson/astro-theme-toggle": patch
---

Let `<theme-toggle>` follow the operating system until the visitor picks a theme. It stored the OS preference as a choice on
the first visit, so the site never changed with the OS again. It now stores a theme only on click, and also reacts when the
OS switches while the page is open. Visitors with a value stored by an earlier version keep it until they click.
