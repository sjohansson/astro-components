---
"@sjohansson/astro-reactflow": minor
---

Diagrams are in the HTML of the page when used with `client:visible`, `client:idle`, `client:load` or no directive, so they show before React loads and without JavaScript. Without a directive, no JavaScript is sent for the diagram. New: `width` and `height` on a node, for labels that do not fit the usual size, and `initialWidth` and `initialHeight` on the component, for the size to fit to at build time. `client:only="react"` works as before.
