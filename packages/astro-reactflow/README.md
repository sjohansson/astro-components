# Astro React Flow

Drop-in React Flow diagrams for Astro 5, 6, and 7. Ships a feature-complete `ReactFlowWrapper` component — integrated title/description, fullscreen **focus mode**, minimap, background variants, automatic light/dark theming, and optional PNG/SVG export — plus an integration that auto-registers `@astrojs/react` and configures the Vite SSR settings React Flow needs.

## Installation

```bash
pnpm add @sjohansson/astro-reactflow @astrojs/react @xyflow/react react react-dom
```

> If you already have `@astrojs/react` configured, the integration detects it and skips re-registration.

## Usage

### 1. Register the integration

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import reactFlow from "@sjohansson/astro-reactflow/integration";

export default defineConfig({
  integrations: [reactFlow()],
});
```

That's it — no need to manually add `react()` to your integrations. The React renderer is auto-registered.

The component brings its own stylesheets (React Flow's and the wrapper's, about 25 kB), and Astro links them only on the
pages that render a diagram. Before version 0.7 the integration put them on every page. If a diagram ever shows up
unstyled, with an empty canvas, set `injectStyles: true` to get that behavior back, or import them on the page yourself:

```astro
---
import '@xyflow/react/dist/style.css';
import '@sjohansson/astro-reactflow/styles.css';
---
```

### 2. Use the component

```astro
---
import { ReactFlowWrapper } from '@sjohansson/astro-reactflow';
---

<ReactFlowWrapper
  client:visible
  title="Basic Process Flow"
  nodes={[
    { id: '1', type: 'input', label: 'Start', position: { x: 250, y: 0 } },
    { id: '2', label: 'Process Data', position: { x: 250, y: 100 } },
    { id: '3', type: 'output', label: 'Complete', position: { x: 250, y: 200 } },
  ]}
  edges={[
    { id: 'e1-2', source: '1', target: '2', animated: true },
    { id: 'e2-3', source: '2', target: '3' },
  ]}
  description="A simple linear process flow from start to completion."
  showMiniMap={true}
  height={450}
/>
```

The diagram is in the HTML of the page, so it shows before React loads, and without JavaScript. The `client:` directive
decides what happens after that:

| Directive                                      | Result                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------ |
| `client:visible`, `client:idle`, `client:load` | In the HTML, and pans, zooms, and gets its buttons once React has loaded |
| none                                           | In the HTML only. No JavaScript is sent for it                           |
| `client:only="react"`                          | Not in the HTML. Needed when a prop can only be made in the browser      |

`client:visible` suits most pages.

Text is not measured when the page is built. Nodes are taken to be 150 by 40 px, so give a node with a long label a
`width` and `height`, or its edges are off until React has loaded. The diagram is fitted to `height` and a width of 800 px.
If yours is much narrower, set `initialWidth`.

## API

### Integration options

| Option              | Type      | Default | Description                                                                                         |
| ------------------- | --------- | ------- | --------------------------------------------------------------------------------------------------- |
| `configureSsr`      | `boolean` | `true`  | Add `@xyflow/react` to Vite's `ssr.noExternal` so React Flow bundles correctly during SSR builds.   |
| `autoRegisterReact` | `boolean` | `true`  | Auto-add `@astrojs/react` if it isn't in the consumer's `integrations` array.                       |
| `injectStyles`      | `boolean` | `false` | Put the React Flow and wrapper stylesheets on every page. Not needed in a normal setup — see above. |

If `autoRegisterReact` is disabled and `@astrojs/react` is not present, the integration throws a clear error at config-load time instead of failing later with `NoMatchingRenderer`.

### Component props

| Prop                 | Type                                  | Default          | Description                                                                |
| -------------------- | ------------------------------------- | ---------------- | -------------------------------------------------------------------------- |
| `nodes`              | `DiagramNode[]`                       | —                | Nodes to render (see shape below).                                         |
| `edges`              | `DiagramEdge[]`                       | —                | Edges to render (see shape below).                                         |
| `title`              | `string`                              | —                | Title rendered in a header bar above the diagram.                          |
| `description`        | `string`                              | —                | Description rendered in a footer bar below the diagram.                    |
| `width`              | `number \| string`                    | `"100%"`         | Container width. Numbers are px; strings pass through.                     |
| `height`             | `number \| string`                    | `400`            | Container height. Numbers are px; strings pass through.                    |
| `initialWidth`       | `number`                              | `800`            | Width in px to fit to at build time, when `width` is not a number.         |
| `initialHeight`      | `number`                              | `400`            | The same for `height`.                                                     |
| `showMiniMap`        | `boolean`                             | `false`          | Show the minimap (input/output nodes are color-coded).                     |
| `miniMapSize`        | `MiniMapSize`                         | `"md"` (200×150) | Minimap dimensions (see [`MiniMapSize`](#minimapsize) below).              |
| `showControls`       | `boolean`                             | `true`           | Show the zoom/pan controls.                                                |
| `backgroundVariant`  | `"dots" \| "lines" \| "cross"`        | `"dots"`         | Background pattern.                                                        |
| `allowFocusMode`     | `boolean`                             | `true`           | Show the expand button that opens fullscreen focus mode (Esc to exit).     |
| `interactive`        | `boolean`                             | `false`          | Allow dragging, connecting, and selecting nodes/edges.                     |
| `fitView`            | `boolean`                             | `true`           | Fit the diagram to the viewport on load.                                   |
| `defaultMarkerEnd`   | `"arrow" \| "arrowclosed" \| boolean` | `false`          | Default arrowhead for all edges.                                           |
| `defaultStrokeWidth` | `number`                              | `2`              | Default edge stroke width.                                                 |
| `colorMode`          | `"auto" \| "light" \| "dark"`         | `"auto"`         | `"auto"` follows the host page's theme; pass `"light"`/`"dark"` to pin it. |
| `className`          | `string`                              | —                | Extra classes on the outer wrapper.                                        |
| `style`              | `CSSProperties`                       | —                | Extra inline styles on the outer wrapper.                                  |
| `enableExport`       | `boolean`                             | `false`          | Show PNG / SVG export buttons (see [Export](#export)).                     |
| `hideAttribution`    | `boolean`                             | `false`          | Hide the React Flow attribution link (see [Attribution](#attribution)).    |

When you render `ReactFlowWrapper` from your own React component, a static diagram follows changes to `nodes` and `edges`.
An `interactive` diagram uses them as its starting point and then keeps what the visitor moved or connected; change its
React `key` to start over.

#### `DiagramNode`

```ts
interface DiagramNode {
  id: string;
  type?: "default" | "input" | "output" | "group" | string;
  label: string; // hoisted to React Flow's data.label
  position: { x: number; y: number };
  style?: CSSProperties;
  className?: string;
  width?: number; // px; set both on nodes with long labels
  height?: number;
  parentId?: string;
  extent?: "parent";
}
```

#### `DiagramEdge`

```ts
interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  type?: "default" | "straight" | "step" | "smoothstep" | "bezier"; // default: smoothstep
  animated?: boolean;
  style?: CSSProperties;
  markerEnd?: "arrow" | "arrowclosed" | boolean; // overrides defaultMarkerEnd
  strokeWidth?: number; // overrides defaultStrokeWidth
}
```

#### `MiniMapSize`

```ts
type MiniMapPreset = "sm" | "md" | "lg"; // 120×90, 200×150, 320×240 (4:3)
type MiniMapDimension = number | string; // px number, or a "%" of the pane
type MiniMapSize = MiniMapPreset | number | { width: MiniMapDimension; height: MiniMapDimension };
```

Pass `miniMapSize` to resize the minimap. Omitting it keeps React Flow's default 200×150, so existing usage is unchanged.

```astro
<ReactFlowWrapper client:visible showMiniMap miniMapSize="lg" {...} />          <!-- preset -->
<ReactFlowWrapper client:visible showMiniMap miniMapSize={160} {...} />          <!-- width px, 4:3 height -->
<ReactFlowWrapper client:visible showMiniMap miniMapSize={{ width: 240, height: 180 }} {...} />  <!-- px -->
<ReactFlowWrapper client:visible showMiniMap miniMapSize={{ width: '25%', height: '20%' }} {...} /> <!-- % of pane -->
```

- A **number** sets the width in px; the height follows the default 4:3 ratio.
- A **`"%"` string** is measured against the diagram pane and tracked with a `ResizeObserver`, so the minimap rescales with the container and in focus mode. (React Flow needs numeric dimensions internally, so percentages are converted to px for you.)

## Theming

`colorMode="auto"` (the default) resolves light/dark from the host page and re-evaluates when the theme changes. It checks `<html>` for any of: a `dark` or `scheme-dark` class, `data-theme-scheme="dark"`, or a `data-theme` value containing `"dark"` — falling back to the OS `prefers-color-scheme`. This works out of the box with [`@sjohansson/astro-theme-toggle`](https://www.npmjs.com/package/@sjohansson/astro-theme-toggle), Tailwind's `.dark`, and most attribute-based theme systems. Pass `colorMode="light"` or `colorMode="dark"` to pin it.

The component ships self-contained light/dark styles via overridable CSS custom properties on `.reactflow-wrapper` (imported by the component, and available as the `@sjohansson/astro-reactflow/styles.css` export). Override them to match your site:

| Variable                  | Purpose                                    |
| ------------------------- | ------------------------------------------ |
| `--arf-surface`           | Diagram canvas background                  |
| `--arf-chrome-surface`    | Title/description/control surfaces         |
| `--arf-text`              | Body text / node text / edge stroke        |
| `--arf-heading`           | Title text                                 |
| `--arf-border`            | Borders and node outlines                  |
| `--arf-node-border-color` | Node outlines (defaults to `--arf-border`) |
| `--arf-button-hover-bg`   | Button hover background                    |
| `--arf-input-accent`      | `input` node border + connection line      |
| `--arf-output-accent`     | `output` node border                       |

```css
/* Map the wrapper onto your own design tokens */
.reactflow-wrapper {
  --arf-surface: var(--my-surface-color);
  --arf-chrome-surface: var(--my-chrome-color);
  --arf-border: var(--my-border-color);
}
```

Node outlines use `--arf-node-border-color`. While it is unset, `input` nodes use `--arf-input-accent`, `output` nodes
use `--arf-output-accent`, and all other nodes use `--arf-border`. Once you set it, it applies to every node type. Set it
(or plain `border-color`) on the wrapper, on a page ancestor, or on one node through its `className`:

```css
/* All nodes in every diagram, input and output nodes included */
.reactflow-wrapper {
  --arf-node-border-color: #94a3b8;
}

/* A single node: { id: "db", label: "Database", className: "node-db", ... } */
.node-db {
  --arf-node-border-color: #f59e0b;
}
```

The resolved mode is also reflected as `data-color-mode="light" | "dark"` on `.reactflow-wrapper`, so you can target it from your own CSS. In the HTML from the server it is `"auto"`, and the stylesheet finds the theme by the same signals.

## Export

With `enableExport`, two buttons download the diagram as PNG or SVG. The image always shows the whole diagram at 100% zoom,
also when the visitor has zoomed or panned, and leaves out the controls, minimap and buttons. The background is the
computed background color of the wrapper (`--arf-surface` by default). The file is named after `title`, or `diagram` without
one. The export code is downloaded on the first click.

## Accessibility

- The diagram is a figure named after `title`, so give it one. Nodes are read as text, and edges as "Start to Process",
  followed by their label.
- Node and edge names follow the order of your `nodes` and `edges`, so list them in reading order.
- In a static diagram only the buttons are tab stops. With `interactive`, nodes and edges are too, and can be selected
  and moved with the keyboard.
- Focus mode is a dialog. Tab stays inside it, and Escape closes it.
- Without JavaScript the diagram shows, unless it uses `client:only`. Panning, zooming, and the buttons need JavaScript.

## Attribution

React Flow shows a small "React Flow" link in the corner of every diagram, and the wrapper keeps it by default. Pass
`hideAttribution` to remove it, as you would with React Flow's own `proOptions={{ hideAttribution: true }}`. React Flow
asks that you only hide it with a [React Flow Pro](https://reactflow.dev/pro) subscription, and logs a reminder in
development when it is hidden.

```astro
<ReactFlowWrapper client:visible hideAttribution nodes={nodes} edges={edges} />
```

## Development

```bash
pnpm dev    # rebuild on changes
pnpm test   # run package tests
pnpm build  # emit ESM + .d.ts to dist/
pnpm clean  # remove build output
```

All React, React Flow, and `@astrojs/react` deps are peer-based — consumers bring their own versions. Supported ranges: `astro` 5, 6, or 7; `@astrojs/react` 4, 5, 6, or 7; `react`/`react-dom` 19; `@xyflow/react` 12 (12.5.3 or later) or 13.
