/**
 * The relay forwards tracker events from your domain to Umami. It is written against the web standard Request
 * and Response, so it runs anywhere fetch does: an Astro endpoint, Cloudflare, Netlify, Vercel, or through the
 * `swaHandler` adapter, Azure Static Web Apps managed functions.
 *
 * It checks the website id so the endpoint only relays for your sites, puts the visitor's IP and user agent into
 * the payload (otherwise Umami would record the relay's own), caps the body size, and can validate custom events.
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
  /** Website id, or ids when one relay serves several sites. Events for other ids are rejected. */
  websiteId: string | string[];

  /**
   * The Umami host. Events are posted to `<upstream>/api/send`. Self-hosted: `https://umami.example.com`.
   * @default "https://gateway.umami.is"
   */
  upstream?: string;
}

const PACKAGE_NAME = "@sjohansson/astro-umami";
export const DEFAULT_UPSTREAM = "https://gateway.umami.is";
const FORWARDED_HEADERS = ["x-umami-cache", "x-umami-website-id", "x-umami-hostname"];

export function createRelay(options: RelayOptions): Relay {
  const websiteIds = requireIds(PACKAGE_NAME, "websiteId", options.websiteId);

  return buildRelay(
    {
      packageName: PACKAGE_NAME,
      url: endpoint(options.upstream ?? DEFAULT_UPSTREAM, "/api/send"),
      defaultContentType: "application/json",
      forward(event, { visitorIp, userAgent, header, check }) {
        const payload = (event as { payload?: Record<string, unknown> } | null)?.payload;
        if (!payload || typeof payload !== "object" || typeof payload["website"] !== "string") return null;
        if (!websiteIds.has(payload["website"])) return null;

        if (typeof payload["name"] === "string") {
          const data = check(payload["name"], payload["data"]);
          if (data === null) return null;
          if (data) payload["data"] = data;
        }

        // Never trust an ip sent by the browser.
        delete payload["ip"];
        if (visitorIp) payload["ip"] = visitorIp;
        if (userAgent) payload["userAgent"] = userAgent;

        const headers: Record<string, string> = {};
        for (const name of FORWARDED_HEADERS) {
          const value = header(name);
          if (value) headers[name] = value;
        }
        return { body: event, headers };
      },
    },
    options,
  );
}

/**
 * Adapter for Azure Static Web Apps managed functions (Node, `function.json` model). `astro-umami init` writes a
 * function that uses this.
 */
export function swaHandler(relay: Relay): (context: SwaContext, req: SwaRequest) => Promise<void> {
  return swaHandlerFor("Umami", relay);
}
