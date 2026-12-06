---
"@sjohansson/astro-reactflow": minor
---

Support React Flow 13. The `@xyflow/react` peer range is now `^12.5.3 || ^13.0.0`.

- The resolved light/dark mode is set as a class on `.react-flow`. React Flow 13 removed the `colorMode` prop, and this works the same on 12 and 13.
- Focus mode fits the view with `"6.5%"` padding. React Flow 13 reads a bare number as pixels, so the old `0.15` would have left almost no margin.
- Hovered, selected and focused nodes keep React Flow's own shadows. React Flow 13 puts its styles in `@layer xyflow`, so the wrapper's node shadow would otherwise override them.
- The lowest supported React Flow 12 release is now 12.5.3 (was 12.3.5). Earlier releases either do not accept `%` padding or fit the view incorrectly.
- New `hideAttribution` prop. The React Flow attribution link now shows by default, as it does when you use React Flow directly; it was always hidden before. Pass `hideAttribution` to hide it.
- Node borders can now be set from CSS. The stylesheet used to set `--xy-node-border-color`, which React Flow never reads, so the documented `--arf-border` never reached nodes. Nodes now use the new `--arf-node-border-color`. Until it is set, they fall back to `--arf-border`, or the accent color for input and output nodes. Set it on the wrapper, a page ancestor or a single node's `className` to change every node type. This changes the default node outline from React Flow's near-black (light mode) to `--arf-border`.
