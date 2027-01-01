---
"@sjohansson/astro-reactflow": patch
---

Fix PNG and SVG export. Exported images were missing all edges, showed the controls, minimap and export buttons, and were
cut off at the visible part of the diagram. They now show the whole diagram without the surrounding controls, use the
wrapper's background color (`--arf-surface`), and are named after the diagram `title`.
