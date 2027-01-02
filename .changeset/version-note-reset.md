---
"@sjohansson/astro-version-note": patch
---

Tailwind's reset, and resets like it, no longer remove the padding and bottom margin of the panel. Those two now sit
outside the `version-note` cascade layer. If you change them from a layer of your own, move that rule out of the layer.
