import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import type { AstroIntegration } from "astro";
import { pageStyles } from "../../../shared/astro/page-styles";

export interface ReactFlowOptions {
  /**
   * Whether to configure React Flow for proper SSR handling.
   * @default true
   */
  configureSsr?: boolean;
  /**
   * Automatically register `@astrojs/react` if it isn't already in the
   * consumer's `integrations` array. Disable to manage the React renderer
   * yourself.
   * @default true
   */
  autoRegisterReact?: boolean;
  /**
   * Inject the diagram stylesheets (about 25 kB) into every page, with or
   * without a diagram.
   *
   * Not needed in a normal setup: the component imports its own stylesheets, and
   * Astro links them on the pages that render it, `client:only` included. Turn
   * this on only if a diagram shows up unstyled, for example when something
   * between your page and the component hides it from Astro.
   *
   * @default false
   */
  injectStyles?: boolean;
}

/**
 * Astro integration for React Flow components.
 *
 * Registers `@astrojs/react` automatically when missing and applies the Vite
 * SSR settings React Flow needs. Throws a clear error at config-load time if
 * `@astrojs/react` is not installed, instead of failing later with the cryptic
 * `NoMatchingRenderer` runtime error.
 *
 * @example
 * ```js
 * // astro.config.mjs
 * import reactFlow from '@sjohansson/astro-reactflow/integration';
 *
 * export default defineConfig({
 *   integrations: [reactFlow()],
 * });
 * ```
 */
export default function reactFlowIntegration(options: ReactFlowOptions = {}): AstroIntegration {
  const { configureSsr = true, autoRegisterReact = true, injectStyles = false } = options;
  // Bare specifiers, resolved from the consumer's project: `@xyflow/react` is a peer dependency there, and `styles.css`
  // is a public export of this package.
  const pageStylesheet = pageStyles(
    "astro-reactflow",
    `import "@xyflow/react/dist/style.css";
import "@sjohansson/astro-reactflow/styles.css";`,
  );

  return {
    name: "@sjohansson/astro-reactflow",
    hooks: {
      "astro:config:setup": async ({ config, updateConfig, injectScript, logger }) => {
        const hasReact = config.integrations.some((i) => i.name === "@astrojs/react");

        if (!hasReact) {
          if (!autoRegisterReact) {
            throw new Error(
              "[@sjohansson/astro-reactflow] @astrojs/react is required but not registered. " +
                "Add `react()` to your integrations or enable `autoRegisterReact`.",
            );
          }

          // Resolve `@astrojs/react` from the consumer's project root, not from
          // this package's own node_modules — under pnpm's strict isolation the
          // peer is only linked into the consumer's tree.
          const consumerRequire = createRequire(new URL("./package.json", config.root));
          let reactModulePath: string;
          try {
            reactModulePath = consumerRequire.resolve("@astrojs/react");
          } catch {
            throw new Error(
              "[@sjohansson/astro-reactflow] Missing peer dependency `@astrojs/react`. " +
                "Install it with: pnpm add @astrojs/react react react-dom",
            );
          }

          const reactModule = (await import(pathToFileURL(reactModulePath).href)) as {
            default: () => AstroIntegration;
          };
          updateConfig({ integrations: [reactModule.default()] });
          logger.info("Auto-registered @astrojs/react");
        }

        if (injectStyles) pageStylesheet.setup({ config, injectScript, updateConfig });

        if (configureSsr) {
          updateConfig({
            vite: {
              ssr: {
                noExternal: ["@xyflow/react", "@sjohansson/astro-reactflow"],
              },
              optimizeDeps: {
                // Pre-bundling React Flow also bundles what it imports, including
                // (in React Flow 12) Zustand's CJS `use-sync-external-store` shim, so the browser never
                // sees a CJS module. Do not list the shim separately: under pnpm it
                // is not resolvable from the consumer root and Vite warns on every
                // dev start.
                include: ["@xyflow/react"],
              },
            },
          });
        }
      },
      "astro:routes:resolved": pageStylesheet.routesResolved,
    },
  };
}
