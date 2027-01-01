---
"@sjohansson/astro-reactflow": patch
---

Keep the page's own `overflow` on `<body>`. Removing a diagram from the page always cleared it, even when focus mode was
never opened, which could undo the scroll lock of an open dialog. Focus mode now restores the value it found.
