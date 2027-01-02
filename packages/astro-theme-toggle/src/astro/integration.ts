import type { AstroIntegration } from "astro";
import { generateThemeInitScript, themeInitScript } from "../core/theme-init";
import { themeColorValues } from "../theme-config";
import type { ThemeConfig } from "../types";

const PACKAGE = "@sjohansson/astro-theme-toggle";

/** Where each bundled family comes from. */
const BUNDLED = {
  default: { from: `${PACKAGE}/core`, name: "defaultThemes" },
  kawaii: { from: `${PACKAGE}/themes/kawaii`, name: "kawaiiThemes" },
  "less-is-more": { from: `${PACKAGE}/themes/less-is-more`, name: "lessIsMoreThemes" },
  seventies: { from: `${PACKAGE}/themes/seventies`, name: "seventiesThemes" },
} as const;

/** A theme family that comes with the package. */
export type BundledThemeFamily = keyof typeof BUNDLED;

export interface ThemeToggleOptions {
  /**
   * Whether to inject the theme initialization script globally.
   * This prevents FOUC by applying the stored theme before first paint.
   * @default false
   */
  injectScript?: boolean;
  /**
   * Apply mode the injected FOUC script should support. When 'attribute' or
   * 'both', the script also replays the persisted theme data attribute(s)
   * before paint.
   * @default 'inline'
   */
  applyMode?: "inline" | "attribute" | "both";
  /**
   * Base data attribute name used by your components (must match the
   * component's `attributeName`). Only relevant when `applyMode` is
   * 'attribute' or 'both'.
   * @default 'data-theme'
   */
  attributeName?: string;
  /**
   * Whether the injected script sets companion attributes (`-family`/`-scheme`/
   * `-contrast`/`-variation`) on a first visit, before any preference is persisted.
   * @default true
   */
  attributeCompanions?: boolean;
  /**
   * Themes for every `<theme-controller>` and `<theme-preview>` on the site: bundled families by name, and themes of
   * your own. They load from a cached script, so they are not in the HTML of each page.
   */
  themes?: Array<BundledThemeFamily | ThemeConfig>;
}

function checkTheme(entry: unknown, index: number): void {
  const problem = (text: string): Error => new Error(`[${PACKAGE}] themes[${index}] ${text}`);
  if (typeof entry === "string") {
    if (!Object.hasOwn(BUNDLED, entry)) {
      throw problem(`is "${entry}", which is not a bundled family. Use ${Object.keys(BUNDLED).join(", ")}.`);
    }
    return;
  }
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    throw problem("has to be the name of a bundled family or a theme object. Spread a list of themes with `...`.");
  }
  const theme = entry as ThemeConfig;
  if (!theme.id || typeof theme.id !== "string" || typeof theme.label !== "string") {
    throw problem("needs an `id` and a `label`.");
  }
  if (theme.scheme !== "light" && theme.scheme !== "dark") {
    throw problem(`("${theme.id}") needs \`scheme: "light"\` or \`scheme: "dark"\`.`);
  }
  let colors: unknown[] = [undefined];
  try {
    colors = Object.values(themeColorValues(theme.colors));
  } catch {
    // A group of colors is missing.
  }
  if (!colors.every((color) => typeof color === "string" && color)) {
    throw problem(`("${theme.id}") does not have all of the colors. See ThemeColors.`);
  }
}

/** Script that imports only the named families, so the others stay out of the build. */
function registerScript(themes: NonNullable<ThemeToggleOptions["themes"]>): string {
  const imports = new Set([`import { registerThemes } from "${PACKAGE}/core";`]);
  const entries = themes.map((theme) => {
    if (typeof theme !== "string") {
      return JSON.stringify(theme).replaceAll("<", String.raw`\u003C`);
    }
    const { from, name } = BUNDLED[theme];
    imports.add(`import { ${name} } from "${from}";`);
    return `...${name}`;
  });
  return `${[...imports].join("\n")}\nregisterThemes([${entries.join(", ")}]);`;
}

/**
 * Astro integration for the Theme Toggle component.
 *
 * @example
 * ```js
 * // astro.config.mjs
 * import themeToggle from '@sjohansson/astro-theme-toggle/integration';
 *
 * export default defineConfig({
 *   integrations: [themeToggle({ injectScript: true, themes: ["default", "kawaii"] })],
 * });
 * ```
 */
export default function themeToggleIntegration(options: ThemeToggleOptions = {}): AstroIntegration {
  const themes = options.themes ?? [];
  for (const [index, theme] of themes.entries()) {
    checkTheme(theme, index);
  }

  return {
    name: "@sjohansson/astro-theme-toggle",
    hooks: {
      "astro:config:setup": ({ logger, injectScript }) => {
        logger.info("Setting up Theme Toggle integration");

        if (options.injectScript) {
          const applyAttribute = options.applyMode === "attribute" || options.applyMode === "both";
          // Pure attribute mode does not use `.dark`.
          const script = applyAttribute
            ? generateThemeInitScript({
                applyAttribute: true,
                darkClass: options.applyMode !== "attribute",
                attributeName: options.attributeName ?? "data-theme",
                companions: options.attributeCompanions !== false,
              })
            : themeInitScript;
          injectScript("head-inline", script);
        }
        if (themes.length > 0) {
          injectScript("page", registerScript(themes));
        }
      },
      "astro:config:done": ({ config, logger }) => {
        logger.info("Theme Toggle integration configured");
        logger.debug(`Config base: ${config.base}`);
      },
    },
  };
}
