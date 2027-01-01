/** astro-plausible - writes the relay that forwards tracker events to Plausible. */
import { createRelayCli } from "../../../shared/analytics-relay/cli";
import { DEFAULT_UPSTREAM } from "./relay";

export { type CliContext, parseRules, type ScaffoldFile } from "../../../shared/analytics-relay/cli";

export const { main, swaFiles, fail } = createRelayCli({
  command: "astro-plausible",
  packageName: "@sjohansson/astro-plausible",
  service: "Plausible",
  defaultUpstream: DEFAULT_UPSTREAM,
  functionName: "event",
  configPlaceholder: "__ASTRO_PLAUSIBLE_RELAY_CONFIG__",
  site: {
    flag: "domain",
    value: "domain",
    env: "PLAUSIBLE_DOMAIN",
    configKey: "domain",
    label: "domain",
    help: "Site domain as entered in Plausible",
  },
  moduleUrl: import.meta.url,
});
