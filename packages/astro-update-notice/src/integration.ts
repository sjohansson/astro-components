import { writeFile } from "node:fs/promises";
import type { AstroIntegration } from "astro";
import type { UpdateCheckOptions } from "./check";

export interface UpdateNoticeOptions extends Pick<UpdateCheckOptions, "interval" | "reloadOnNavigation"> {
  /**
   * Version of this build. Visitors see the notice when it differs from the one they loaded. The default is new for
   * every build. Pass the commit to leave out rebuilds of the same code, such as a nightly one.
   */
  version?: string;

  /**
   * Bundle the default styles into every page at build time. Set to false to bring your own styles instead.
   * @default true
   */
  styles?: boolean;
}

/** Written to the root of the built site. */
export const VERSION_FILE = "update-notice.json";

/** The client script injected on every page. Without `check`, as in dev, it only registers the element. */
export function clientScript(check?: UpdateCheckOptions): string {
  const lines = [
    `import { registerUpdateNotice${check ? ", startUpdateCheck" : ""} } from "@sjohansson/astro-update-notice";`,
    "registerUpdateNotice();",
  ];
  if (check) lines.push(`startUpdateCheck(${JSON.stringify(check)});`);
  return lines.join("\n");
}

/**
 * Astro integration for `<update-notice>`. Registers the element on every page, bundles its styles, writes the version
 * of the build to `update-notice.json`, and has open pages check that file.
 *
 * @example
 * ```js
 * // astro.config.mjs
 * import updateNotice from "@sjohansson/astro-update-notice/integration";
 *
 * export default defineConfig({
 *   integrations: [updateNotice()],
 * });
 * ```
 */
export default function updateNoticeIntegration(options: UpdateNoticeOptions = {}): AstroIntegration {
  const { interval, reloadOnNavigation, styles = true, version = Date.now().toString(36) } = options;
  if (typeof version !== "string" || version === "") {
    throw new Error("[@sjohansson/astro-update-notice] version must be a non-empty string.");
  }
  if (interval !== undefined && !(Number.isFinite(interval) && interval >= 0)) {
    throw new Error("[@sjohansson/astro-update-notice] interval must be a number of milliseconds, 0 or more.");
  }

  return {
    name: "@sjohansson/astro-update-notice",
    hooks: {
      "astro:config:setup": ({ command, config, injectScript, logger }) => {
        if (styles) injectScript("page-ssr", 'import "@sjohansson/astro-update-notice/styles.css";');
        if (command !== "build") {
          injectScript("page", clientScript());
          return;
        }
        const check: UpdateCheckOptions = { version, url: `${config.base.replace(/\/$/, "")}/${VERSION_FILE}` };
        if (interval !== undefined) check.interval = interval;
        if (reloadOnNavigation !== undefined) check.reloadOnNavigation = reloadOnNavigation;
        injectScript("page", clientScript(check));
        logger.debug(`Checking ${check.url} for updates of version ${version}`);
      },
      "astro:build:done": async ({ dir }) => {
        await writeFile(new URL(VERSION_FILE, dir), `${JSON.stringify({ version })}\n`);
      },
    },
  };
}
