---
"@sjohansson/astro-reactflow": patch
---

Focus mode now covers the page wherever the diagram sits. Inside an element with a transform it was confined to that element, and anything with a higher `z-index` showed on top. It is announced as a dialog with the diagram's title, and Tab stays inside it instead of moving into the page behind.
