---
"@sjohansson/astro-reactflow": patch
---

Show changes to the `nodes` prop on static diagrams. Only `edges` updated before. This matters when `ReactFlowWrapper` is
used inside another React component. Interactive diagrams still keep their own state after the first render.
