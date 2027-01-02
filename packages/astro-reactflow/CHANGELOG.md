# @sjohansson/astro-reactflow

## 0.8.0

### Minor Changes

- 4d5e5c6: Diagrams are in the HTML of the page when used with `client:visible`, `client:idle`, `client:load` or no directive, so they show before React loads and without JavaScript. Without a directive, no JavaScript is sent for the diagram. New: `width` and `height` on a node, for labels that do not fit the usual size, and `initialWidth` and `initialHeight` on the component, for the size to fit to at build time. `client:only="react"` works as before.

### Patch Changes

- ff61dc2: `injectStyles` now also reaches pages that other integrations inject, such as every Starlight page.
- adda3d7: Starlight's spacing for text no longer shifts the nodes, edges and buttons of a diagram in a docs page.

## 0.7.0

### Minor Changes

- 010af18: Make diagrams make sense to screen readers. The diagram is a figure named after its title, and each connection is named after the nodes it joins ("Start to Process") instead of their ids ("Edge from 1 to 2"). In static diagrams, nodes and edges are no longer tab stops: there was nothing to do with them, yet they were announced with instructions for selecting and moving them.
- 1d5e563: Load the diagram stylesheets only on pages with a diagram. The integration put about 25 kB of CSS on every page of the
  site; `injectStyles` is now off by default, and Astro links the component's own stylesheets where it is used. No change is
  needed in your site. If you relied on the React Flow CSS on pages without `ReactFlowWrapper`, set `injectStyles: true`.

### Patch Changes

- 5700324: Keep Tab inside focus mode also when it is pressed right as a zoom button reaches its limit, before the browser has moved focus.
- fdf1e07: Fix PNG and SVG export. Exported images were missing all edges, showed the controls, minimap and export buttons, and were
  cut off at the visible part of the diagram. They now show the whole diagram without the surrounding controls, use the
  wrapper's background color (`--arf-surface`), and are named after the diagram `title`.
- 349f5c8: Keep Tab inside focus mode after zooming to the limit with the keyboard. The zoom button is disabled there and loses focus, and Shift+Tab then moved to the page behind the diagram.
- 7c3c4a7: Focus mode now covers the page wherever the diagram sits. Inside an element with a transform it was confined to that element, and anything with a higher `z-index` showed on top. It is announced as a dialog with the diagram's title, and Tab stays inside it instead of moving into the page behind.
- 099f5f6: Load `html-to-image` on the first PNG or SVG export instead of with the component. Pages with a diagram no longer
  download it unless a visitor exports.
- 01cd74e: Show changes to the `nodes` prop on static diagrams. Only `edges` updated before. This matters when `ReactFlowWrapper` is
  used inside another React component. Interactive diagrams still keep their own state after the first render.
- d97d361: Keep the page's own `overflow` on `<body>`. Removing a diagram from the page always cleared it, even when focus mode was
  never opened, which could undo the scroll lock of an open dialog. Focus mode now restores the value it found.

## 0.6.1

### Patch Changes

- 9bc4383: Focus mode no longer plays its zoom-in animation when the visitor prefers reduced motion.

## 0.6.0

### Minor Changes

- 564e509: Support React Flow 13. The `@xyflow/react` peer range is now `^12.5.3 || ^13.0.0`.
  - The resolved light/dark mode is set as a class on `.react-flow`. React Flow 13 removed the `colorMode` prop, and this works the same on 12 and 13.
  - Focus mode fits the view with `"6.5%"` padding. React Flow 13 reads a bare number as pixels, so the old `0.15` would have left almost no margin.
  - Hovered, selected and focused nodes keep React Flow's own shadows. React Flow 13 puts its styles in `@layer xyflow`, so the wrapper's node shadow would otherwise override them.
  - The lowest supported React Flow 12 release is now 12.5.3 (was 12.3.5). Earlier releases either do not accept `%` padding or fit the view incorrectly.
  - New `hideAttribution` prop. The React Flow attribution link now shows by default, as it does when you use React Flow directly; it was always hidden before. Pass `hideAttribution` to hide it.
  - Node borders can now be set from CSS. The stylesheet used to set `--xy-node-border-color`, which React Flow never reads, so the documented `--arf-border` never reached nodes. Nodes now use the new `--arf-node-border-color`. Until it is set, they fall back to `--arf-border`, or the accent color for input and output nodes. Set it on the wrapper, a page ancestor or a single node's `className` to change every node type. This changes the default node outline from React Flow's near-black (light mode) to `--arf-border`.

## 0.5.2

### Patch Changes

- d3ffc52: Widen the `@astrojs/react` peer dependency range to `^4.0.0 || ^5.0.0 || ^6.0.0 || ^7.0.0` so the
  package installs cleanly alongside `@astrojs/react` v7.

  The integration only relies on `@astrojs/react` registering under the name `@astrojs/react` and
  exposing a default export that returns an Astro integration when called with no arguments. v7 keeps
  that contract. Its breaking change, removing the `babel` option in favour of Vite's Rolldown/Oxc
  pipeline, does not affect this package because auto-registration never passes options.

  Previously, consumers on `@astrojs/react` v7 got an unmet peer dependency warning from
  `pnpm peers check` even though the integration worked.

## 0.5.1

### Patch Changes

- 1f29e51: Stop Vite warning `Failed to resolve dependency: use-sync-external-store/shim/with-selector` on dev start in pnpm projects. The integration no longer lists the shim in `optimizeDeps.include`; pre-bundling `@xyflow/react` already bundles it.

## 0.5.0

### Minor Changes

- e90566d: Fix diagrams rendering as an empty box, and expose the stylesheet as a public export.

  `<ReactFlowWrapper>` must be used with `client:only="react"`, which keeps it out of Astro's server module graph — and that is where Astro collects each page's CSS from. The stylesheet the component imports was therefore silently dropped from the build. Without `.reactflow-pane { flex: 1 1 auto; min-height: 0 }` the pane collapsed to `0px`, so React Flow rendered its nodes and edges into a zero-height box and the diagram looked empty.
  - The integration now injects the React Flow and wrapper stylesheets at `page-ssr`, so the CSS reaches the build. Opt out with `injectStyles: false`.
  - Added a `@sjohansson/astro-reactflow/styles.css` export for manual imports. Previously the stylesheet was emitted under a content-hashed name and was not reachable through the `exports` map at all, so there was no way to import it by hand.
  - The stylesheet is now built to a stable `dist/styles.css` instead of `dist/assets/styles-<hash>.css`.

## 0.4.2

### Patch Changes

- 76c5ebe: Widen the `@astrojs/react` peer dependency range to `^4.0.0 || ^5.0.0 || ^6.0.0` so the
  package installs cleanly alongside the React renderer used by Astro 7 projects.

  `@astrojs/react` v6 declares no `astro` peer and exposes the same integration surface this
  package relies on — the `astro:config:setup` hook checks for an integration named
  `@astrojs/react` and, when absent, resolves the module from the consumer's project root and
  calls its default export. That contract is unchanged across v4, v5, and v6 (all three declare
  identical `react`/`react-dom`/`@types` peers), so no code changes are required.

  Previously, consumers on `@astrojs/react` v6 got an unmet peer dependency warning even though
  the integration worked correctly at build and runtime.

## 0.4.1

### Patch Changes

- d626f72: bump dependencies, update examples to Astro 7
- 624201f: Widen the `astro` peer dependency range to `^5.0.0 || ^6.0.0 || ^7.0.0` so the packages install cleanly on Astro 5, 6, and 7. The integrations only use long-stable Astro APIs (`AstroIntegration`, the `astro:config:setup`/`astro:config:done` hooks, `logger`, `updateConfig`, and `vite` config), so no code changes are required.

  `@sjohansson/astro-reactflow` also widens its `@astrojs/react` peer range to `^4.0.0 || ^5.0.0` (v4 supports Astro 5, v5 supports Astro 6/7) so the Astro 5 path is satisfiable.

## 0.4.0

### Minor Changes

- d037816: Add a `miniMapSize` prop to `ReactFlowWrapper` for sizing the minimap. Accepts a named preset (`"sm"` | `"md"` | `"lg"`), a single number (width in px; height follows the default 4:3 ratio), or an explicit `{ width, height }` where each value is pixels (`number`) or a percentage of the diagram pane (`string`, e.g. `"25%"`). Percentage sizes are converted to px and tracked with a `ResizeObserver`, so they follow container and focus-mode resizes. Omitting the prop keeps React Flow's default 200×150 minimap, so existing usage is unchanged.

## 0.3.0

### Minor Changes

- 107844d: Feature uplift for `ReactFlowWrapper`, bringing it to parity with a richer reference diagram component.

  **Breaking:** `nodes`/`edges` now use a friendly shape. Nodes take a top-level `label` (hoisted to `data.label`) instead of `data: { label }`, and edges accept `markerEnd`/`strokeWidth` shorthands. Migrate `{ id, position, data: { label } }` to `{ id, label, position }`.

  New features:
  - Integrated `title` (header bar) and `description` (footer bar).
  - Fullscreen **focus mode** with an expand button, Esc-to-exit, and viewport save/restore (`allowFocusMode`, default on).
  - Minimap with color-coded input/output nodes (`showMiniMap`).
  - Background variants `dots` | `lines` | `cross` (`backgroundVariant`).
  - `showControls`, `interactive`, and `fitView` toggles.
  - Per-edge and diagram-level arrowheads and stroke width (`defaultMarkerEnd`, `defaultStrokeWidth`).
  - Automatic light/dark theming via `colorMode="auto"` (follows the sibling theme-toggle, Tailwind `.dark`, `data-theme`, and `prefers-color-scheme`), with `colorMode="light"|"dark"` override.
  - Self-contained, overridable styling through `--arf-*` CSS custom properties.

  The PNG/SVG export feature is retained as opt-in `enableExport` and now follows the resolved light/dark background.

## 0.2.0

### Minor Changes

- 3a9b74d: Add export feature

## 0.1.1

### Patch Changes

- 33a8377: Set up a shared Astro-friendly build scaffold, add type-safe stubs for `.astro` files, and refresh package docs to keep each component publish-ready on its own.
