---
"@sjohansson/astro-reactflow": minor
---

Load the diagram stylesheets only on pages with a diagram. The integration put about 25 kB of CSS on every page of the
site; `injectStyles` is now off by default, and Astro links the component's own stylesheets where it is used. No change is
needed in your site. If you relied on the React Flow CSS on pages without `ReactFlowWrapper`, set `injectStyles: true`.
