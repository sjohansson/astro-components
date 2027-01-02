import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

type Hooks = AstroIntegration["hooks"];
type SetupContext = Parameters<NonNullable<Hooks["astro:config:setup"]>>[0];
type RoutesContext = Parameters<NonNullable<Hooks["astro:routes:resolved"]>>[0];

/** Vite ids have forward slashes on every OS. */
const toPosix = (path: string): string => path.replaceAll("\\", "/");

/**
 * Links stylesheets on every page at build time. Astro's `page-ssr` scripts reach the files in `src/pages`, but not
 * the pages that an integration injects, such as all of Starlight's: Astro picks the pages before it has resolved
 * those. This adds the same imports to them.
 *
 * @param name Package name without the scope, for the names of the Vite plugin and its module.
 * @param imports Import statements, resolved from the root of the site.
 */
export function pageStyles(name: string, imports: string) {
  const id = `virtual:${name}/injected-page-styles`;
  const injectedPages = new Set<string>();
  let root = "";

  return {
    /** Call from `astro:config:setup`. */
    setup({ config, injectScript, updateConfig }: Pick<SetupContext, "config" | "injectScript" | "updateConfig">) {
      root = fileURLToPath(config.root);
      injectScript("page-ssr", imports);
      updateConfig({
        vite: {
          plugins: [
            {
              name: `${name}-injected-page-styles`,
              enforce: "post",
              // A module of its own: an import in the page itself would resolve from the package that the page is in.
              resolveId: (source: string) => (source === id ? `\0${id}` : undefined),
              load: (source: string) => (source === `\0${id}` ? imports : undefined),
              transform: (code: string, source: string, options?: { ssr?: boolean | undefined }) =>
                options?.ssr && injectedPages.has(toPosix(source))
                  ? { code: `import "${id}";${code}`, map: null }
                  : undefined,
            },
          ],
        },
      });
    },

    /** Call from `astro:routes:resolved`. */
    routesResolved({ routes }: Pick<RoutesContext, "routes">) {
      injectedPages.clear();
      for (const { type, origin, entrypoint } of routes) {
        if (type === "page" && origin !== "project") injectedPages.add(toPosix(resolve(root, entrypoint)));
      }
    },
  };
}
