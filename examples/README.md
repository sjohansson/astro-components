# Examples

This directory contains example projects demonstrating how to use the Astro components.

## Available Examples

### [Basic Usage](./basic-usage)

Every package in one Astro site: theme toggle, version note, vote buttons, a React Flow diagram, and the Umami and
Plausible integrations (switched off).

### [Theming Showcase](./theming-showcase)

`<theme-controller>` with its bundled themes applied as inline custom properties.

### [Theming Showcase with Attributes](./theming-showcase-attributes)

The same themes applied through data attributes, with the colors in the site's own CSS.

### [Starlight and Tailwind](./starlight-tailwind)

The update notice, the version note, vote buttons and a diagram in a Starlight site with Tailwind 4, and the notice on a
page with Tailwind only.

## Running Examples

Each example is a standalone Astro project that uses workspace references to the packages.

### Prerequisites

From the repository root:

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build
```

### Running an Example

```bash
# Navigate to the example
cd examples/basic-usage

# Start dev server
pnpm dev
```

Visit `http://localhost:4321` to see the example in action.

## Creating Your Own Example

1. Create a new directory in `examples/`
2. Set up a standard Astro project
3. Reference the packages using workspace protocol:

```json
{
  "dependencies": {
    "@sjohansson/astro-theme-toggle": "workspace:*"
  }
}
```

1. Add your example to the workspace by including it in the root `pnpm-workspace.yaml`

## Testing Examples

Examples serve multiple purposes:

- **Documentation**: Show real-world usage
- **Testing**: Verify integrations work correctly
- **Development**: Test changes during development

## Learn More

- [Integration Guide](../docs/INTEGRATION_GUIDE.md) - How to use each package in an Astro site
- [Repository guide](../AGENTS.md) - Layout, conventions, and how packages are built
