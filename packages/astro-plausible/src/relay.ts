/**
 * The relay forwards tracker events from your domain to Plausible. It is written against the web standard Request
 * and Response, so it runs anywhere fetch does: an Astro endpoint, Cloudflare, Netlify, Vercel, or through the
 * `swaHandler` adapter, Azure Static Web Apps managed functions.
 *
 * It checks the domain so the endpoint only relays for your sites, passes the visitor's IP in `X-Forwarded-For`
 * and their user agent (Plausible drops events without a real visitor IP), caps the body size, and can validate
 * custom events.
 */

import {
  buildRelay,
  endpoint,
  type Relay,
  type RelayBaseOptions,
  requireIds,
  type SwaContext,
  type SwaRequest,
  swaHandlerFor,
} from "../../../shared/analytics-relay/relay";

export {
  clientIp,
  DEFAULT_IP_HEADERS,
  DEFAULT_MAX_BODY_LENGTH,
  DEFAULT_TIMEOUT,
  type Relay,
  type RelayForward,
  type RelayHeaders,
  type RelayResult,
  type RelayRule,
  type SwaContext,
  type SwaRequest,
} from "../../../shared/analytics-relay/relay";

export interface RelayOptions extends RelayBaseOptions {
  /** Site domain as entered in Plausible, or several when one relay serves several sites. */
  domain: string | string[];

  /**
   * The Plausible host. Events are posted to `<upstream>/api/event`. Self-hosted: `https://plausible.example.com`.
   * @default "https://plausible.io"
   */
  upstream?: string;
}

const PACKAGE_NAME = "@sjohansson/astro-plausible";
export const DEFAULT_UPSTREAM = "https://plausible.io";
const PROPS_ALIASES = ["m", "meta", "props"];

export function createRelay(options: RelayOptions): Relay {
  const domains = requireIds(PACKAGE_NAME, "domain", options.domain);

  return buildRelay(
    {
      packageName: PACKAGE_NAME,
      url: endpoint(options.upstream ?? DEFAULT_UPSTREAM, "/api/event"),
      defaultContentType: "text/plain",
      forward(body, { visitorIp, check }) {
        if (!body || typeof body !== "object" || Array.isArray(body)) return null;
        const event = body as Record<string, unknown>;
        if (typeof event["d"] !== "string" || !domains.has(event["d"])) return null;
        const name = event["n"];
        if (typeof name !== "string" || name.length === 0) return null;

        const props = check(name, event["p"]);
        if (props === null) return null;
        if (props) {
          // Plausible also takes props as m, meta or props, and reads m and meta before p.
          for (const alias of PROPS_ALIASES) delete event[alias];
          event["p"] = props;
        }
        return { body: event, headers: visitorIp ? { "x-forwarded-for": visitorIp } : {} };
      },
    },
    options,
  );
}

/**
 * Adapter for Azure Static Web Apps managed functions (Node, `function.json` model). `astro-plausible init` writes a
 * function that uses this.
 */
export function swaHandler(relay: Relay): (context: SwaContext, req: SwaRequest) => Promise<void> {
  return swaHandlerFor("Plausible", relay);
}
