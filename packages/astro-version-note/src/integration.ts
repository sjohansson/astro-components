import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { VERSION_NOTE_STYLES } from "./styles";

export interface VersionNoteOptions {
  /**
   * Bundle the default styles into every page at build time. Set to false to bring your own styles instead.
   * @default true
   */
  styles?: boolean;
}

export const STYLES_ID = "virtual:astro-version-note.css";
const RESOLVED_STYLES_ID = `\0${STYLES_ID}`;

/** The client script injected on every page. The styles are bundled or left out, never injected at runtime. */
export const CLIENT_SCRIPT = [
  'import { registerVersionNote } from "@sjohansson/astro-version-note";',
  "registerVersionNote({ injectStyles: false });",
].join("\n");

/** Vite ids have forward slashes on every OS. */
const toPosix = (path: string): string => path.replaceAll("\\", "/");

/**
 * Astro integration for `<version-note>`. Registers the element on every page and bundles its styles, so the panel
 * is styled (and collapsed) before any script runs.
 *
 * @example
 * ```js
 * // astro.config.mjs
 * import versionNote from "@sjohansson/astro-version-note/integration";
 *
 * export default defineConfig({
 *   integrations: [versionNote()],
 * });
 * ```
 */
export default function versionNoteIntegration(options: VersionNoteOptions = {}): AstroIntegration {
  const styles = options.styles ?? true;
  let root = "";
  /** Files of the pages that other integrations add, such as Starlight's. Astro's `page-ssr` scripts miss them. */
  const injectedPages = new Set<string>();

  return {
    name: "@sjohansson/astro-version-note",
    hooks: {
      "astro:config:setup": ({ config, injectScript, updateConfig, logger }) => {
        root = fileURLToPath(config.root);
        if (styles) {
          updateConfig({
            vite: {
              plugins: [
                {
                  name: "astro-version-note-styles",
                  resolveId: (id: string) => (id === STYLES_ID ? RESOLVED_STYLES_ID : undefined),
                  load: (id: string) => (id === RESOLVED_STYLES_ID ? VERSION_NOTE_STYLES : undefined),
                },
                {
                  name: "astro-version-note-injected-pages",
                  enforce: "post",
                  transform: (code: string, id: string, options?: { ssr?: boolean | undefined }) =>
                    options?.ssr && injectedPages.has(toPosix(id))
                      ? { code: `import "${STYLES_ID}";${code}`, map: null }
                      : undefined,
                },
              ],
            },
          });
          injectScript("page-ssr", `import "${STYLES_ID}";`);
        }
        injectScript("page", CLIENT_SCRIPT);
        logger.debug(`Version note registered${styles ? " with bundled styles" : " without styles"}`);
      },
      "astro:routes:resolved": ({ routes }) => {
        injectedPages.clear();
        for (const { type, origin, entrypoint } of routes) {
          if (type === "page" && origin !== "project") injectedPages.add(toPosix(resolve(root, entrypoint)));
        }
      },
    },
  };
}
