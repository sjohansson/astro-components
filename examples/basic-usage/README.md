# Basic Usage Example

This example demonstrates every package in one Astro site.

## Setup

```bash
# From the repository root
cd examples/basic-usage
pnpm install
pnpm dev
```

## What's included

- **Theme toggle**: dark and light mode, applied before the page paints
- **Version note**: collapsible panel with the commit and build time
- **Update notice**: tells open tabs about a new deploy, also on two pages with view transitions. A button
  rolls the version forward to show it, in `pnpm dev` too
- **Vote buttons**: with no analytics behind them, so the page logs each vote instead
- **React Flow**: a diagram with a minimap and focus mode
- **Umami and Plausible**: configured but switched off, as the example has no relay

## Key files

- [`astro.config.mjs`](./astro.config.mjs): the integrations and their options
- [`src/pages/index.astro`](./src/pages/index.astro): every component on one page
- [`src/layouts/Layout.astro`](./src/layouts/Layout.astro): the base layout and its dark mode colors

## Learn more

- [Integration Guide](../../docs/INTEGRATION_GUIDE.md)
- The README of each package
