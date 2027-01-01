/** astro-umami - writes the relay that forwards tracker events to Umami. */
import { createRelayCli } from "../../../shared/analytics-relay/cli";
import { DEFAULT_UPSTREAM } from "./relay";

export { type CliContext, parseRules, type ScaffoldFile } from "../../../shared/analytics-relay/cli";

export const { main, swaFiles, fail } = createRelayCli({
  command: "astro-umami",
  packageName: "@sjohansson/astro-umami",
  service: "Umami",
  defaultUpstream: DEFAULT_UPSTREAM,
  functionName: "send",
  configPlaceholder: "__ASTRO_UMAMI_RELAY_CONFIG__",
  site: {
    flag: "website-id",
    value: "id",
    env: "UMAMI_WEBSITE_ID",
    configKey: "websiteId",
    label: "website id",
    help: "Umami website id",
  },
  moduleUrl: import.meta.url,
});
