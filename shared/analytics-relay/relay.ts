/**
 * The part of the relay that astro-umami and astro-plausible have in common: reading and limiting the request,
 * finding the visitor IP, checking custom events against rules, and sending the result on. Each package adds how
 * its service names things, see `RelayService`.
 *
 * This is source, not a package. tsdown bundles it into both, so neither gets a dependency.
 */

/** Per property pattern that an event's data must match. Only the listed properties are forwarded. */
export type RelayRule = Record<string, RegExp | string>;

export interface RelayBaseOptions {
  /** The analytics host. */
  upstream?: string;

  /**
   * Largest request body accepted, in bytes.
   * @default 16384
   */
  maxBodyLength?: number;

  /**
   * Headers to read the visitor IP from, in order, when `handle` or `forward` is not given one. A client can send
   * any header, so list only the ones your platform sets: `["cf-connecting-ip"]` on Cloudflare.
   * @default DEFAULT_IP_HEADERS
   */
  ipHeaders?: string[];

  /**
   * Validation for custom events, by event name. An event with a rule is forwarded only if every listed property
   * is a string matching its pattern, and with only those properties. Events without a rule pass through as is.
   */
  events?: Record<string, RelayRule>;

  /**
   * How long to wait for the analytics service, in milliseconds. Without a limit a slow one keeps the function
   * running, and billed, until the platform stops it.
   * @default 10000
   */
  timeout?: number;

  /** Called when the analytics service cannot be reached or takes longer than `timeout`. */
  onError?: (error: unknown) => void;
}

/** Incoming request headers with lowercased names, as Node and most platforms give them. */
export type RelayHeaders = Record<string, string | string[] | undefined>;

export interface RelayForward {
  url: string;
  body: string;
  headers: Record<string, string>;
}

export interface RelayResult {
  status: number;
  contentType: string;
  body: string;
}

export interface Relay {
  /** Builds the upstream request, or null when the event is not for this relay or not valid. */
  forward(rawBody: unknown, headers: RelayHeaders, clientIp?: string): RelayForward | null;
  /** Sends a forward to the analytics service. Throws when it cannot be reached in time. */
  send(forward: RelayForward): Promise<RelayResult>;
  /** Handles a web standard request end to end. Pass the visitor IP when the platform gives it to you. */
  handle(request: Request, context?: { clientIp?: string }): Promise<Response>;
}

export const DEFAULT_MAX_BODY_LENGTH = 16 * 1024;
export const DEFAULT_TIMEOUT = 10_000;

/**
 * Platform headers that carry the visitor IP, most specific first. x-forwarded-for is last because proxies append to
 * it and some let the client seed it. The first header present wins, so on a platform that sets only one of these a
 * client can spoof the IP by sending one ranked above it; set `ipHeaders` there.
 */
export const DEFAULT_IP_HEADERS: readonly string[] = [
  "x-azure-clientip",
  "x-client-ip",
  "cf-connecting-ip",
  "x-nf-client-connection-ip",
  "x-real-ip",
  "x-forwarded-for",
];

function header(headers: RelayHeaders, name: string): string | undefined {
  const value = headers[name];
  return Array.isArray(value) ? value[0] : value;
}

/** Visitor IP from platform headers, without any port. Undefined when no header carries one. */
export function clientIp(headers: RelayHeaders, names: readonly string[] = DEFAULT_IP_HEADERS): string | undefined {
  for (const name of names) {
    const raw = header(headers, name)?.split(",")[0]?.trim();
    if (!raw) continue;
    const bracketed = /^\[(.+)\]:\d+$/.exec(raw);
    if (bracketed) return bracketed[1];
    const ipv4WithPort = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(raw);
    return ipv4WithPort ? ipv4WithPort[1] : raw;
  }
  return undefined;
}

function compileRules(packageName: string, events: Record<string, RelayRule> = {}): Map<string, [string, RegExp][]> {
  const compiled = new Map<string, [string, RegExp][]>();
  for (const [name, rule] of Object.entries(events)) {
    const entries = Object.entries(rule).map(([property, pattern]): [string, RegExp] => [
      property,
      // Drop g and y: they make test() stateful, and the rules are shared across requests.
      pattern instanceof RegExp ? new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, "")) : new RegExp(pattern),
    ]);
    if (entries.length === 0) throw new Error(`[${packageName}] Rule for event "${name}" lists no properties.`);
    compiled.set(name, entries);
  }
  return compiled;
}

/** Applies the rule for an event. Returns the data to forward, or null when the event is not valid. */
function applyRule(rules: [string, RegExp][], data: unknown): Record<string, string> | null {
  const source = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const kept: Record<string, string> = {};
  for (const [property, pattern] of rules) {
    const value = source[property];
    if (typeof value !== "string" || !pattern.test(value)) return null;
    kept[property] = value;
  }
  return kept;
}

const encoder = new TextEncoder();

/** Reads a request body as text, or returns null as soon as it grows past `limit` bytes. */
async function readBody(request: Request, limit: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

function headersToRecord(headers: Headers): RelayHeaders {
  const record: RelayHeaders = {};
  headers.forEach((value, name) => {
    record[name.toLowerCase()] = value;
  });
  return record;
}

/** What a service can use to turn the tracker's event into the upstream request. */
export interface ForwardContext {
  visitorIp: string | undefined;
  userAgent: string | undefined;
  /** A header of the incoming request. */
  header(name: string): string | undefined;
  /**
   * Applies the rule for a custom event to its data. Returns the data to forward, null when the event breaks the
   * rule, and undefined when there is no rule for it.
   */
  check(eventName: string, data: unknown): Record<string, string> | null | undefined;
}

export interface RelayService {
  /** For error messages. */
  packageName: string;
  /** Full URL that events are posted to. */
  url: string;
  /** Content type of the answer when the service does not send one. */
  defaultContentType: string;
  /** Checks the parsed event and returns what to send on, or null to reject it. May change `event`. */
  forward(event: unknown, context: ForwardContext): { body: unknown; headers?: Record<string, string> } | null;
}

/** The ids an option holds, as a set. Throws when there is none. */
export function requireIds(packageName: string, option: string, value: string | string[]): Set<string> {
  const ids = new Set(Array.isArray(value) ? value : [value]);
  if (ids.size === 0 || [...ids].some((id) => typeof id !== "string" || id.length === 0)) {
    throw new Error(`[${packageName}] ${option} is required.`);
  }
  return ids;
}

/** `<host><path>`, whether or not the host ends with a slash. */
export function endpoint(host: string, path: string): string {
  return `${host.replace(/\/$/, "")}${path}`;
}

export function buildRelay(service: RelayService, options: RelayBaseOptions): Relay {
  const maxBodyLength = options.maxBodyLength ?? DEFAULT_MAX_BODY_LENGTH;
  const timeout = options.timeout ?? DEFAULT_TIMEOUT;
  const rules = compileRules(service.packageName, options.events);
  const ipHeaders = options.ipHeaders?.map((name) => name.toLowerCase()) ?? DEFAULT_IP_HEADERS;

  const relay: Relay = {
    forward(rawBody, headers, ip) {
      if (typeof rawBody !== "string" || rawBody.length === 0) return null;
      // A UTF-16 code unit is at least one UTF-8 byte, so the length check spares encoding a body that is far too big.
      if (rawBody.length > maxBodyLength || encoder.encode(rawBody).length > maxBodyLength) return null;

      let event: unknown;
      try {
        event = JSON.parse(rawBody);
      } catch {
        return null;
      }

      const userAgent = header(headers, "user-agent");
      const result = service.forward(event, {
        visitorIp: ip ?? clientIp(headers, ipHeaders),
        userAgent,
        header: (name) => header(headers, name),
        check(eventName, data) {
          const rule = rules.get(eventName);
          return rule && applyRule(rule, data);
        },
      });
      if (!result) return null;

      return {
        url: service.url,
        body: JSON.stringify(result.body),
        headers: {
          "content-type": "application/json",
          ...(userAgent ? { "user-agent": userAgent } : {}),
          ...result.headers,
        },
      };
    },

    async send(forward) {
      const res = await fetch(forward.url, {
        method: "POST",
        headers: forward.headers,
        body: forward.body,
        // Also covers reading the response below.
        signal: AbortSignal.timeout(timeout),
      });
      return {
        status: res.status,
        contentType: res.headers.get("content-type") ?? service.defaultContentType,
        body: await res.text(),
      };
    },

    async handle(request, context = {}) {
      if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
      const length = Number(request.headers.get("content-length"));
      if (length > maxBodyLength) return new Response(null, { status: 413 });

      // Content-Length can be missing (chunked) or wrong, so the limit also applies while reading.
      const body = await readBody(request, maxBodyLength);
      if (body === null) return new Response(null, { status: 413 });

      const forward = relay.forward(body, headersToRecord(request.headers), context.clientIp);
      if (!forward) return new Response(null, { status: 400 });

      try {
        const result = await relay.send(forward);
        return new Response(result.body, {
          status: result.status,
          headers: { "content-type": result.contentType, "cache-control": "no-store" },
        });
      } catch (error) {
        options.onError?.(error);
        return new Response(null, { status: 502 });
      }
    },
  };
  return relay;
}

/** The subset of the Azure Functions v3 context the adapter uses. */
export interface SwaContext {
  log: { warn(message: string): void };
  res?: { status: number; headers?: Record<string, string>; body?: string };
}

export interface SwaRequest {
  rawBody?: unknown;
  headers?: RelayHeaders;
}

/**
 * Adapter for Azure Static Web Apps managed functions (Node, `function.json` model).
 */
export function swaHandlerFor(service: string, relay: Relay): (context: SwaContext, req: SwaRequest) => Promise<void> {
  return async (context, req) => {
    const forward = relay.forward(req.rawBody, req.headers ?? {});
    if (!forward) {
      context.res = { status: 400 };
      return;
    }
    try {
      const result = await relay.send(forward);
      context.res = {
        status: result.status,
        headers: { "content-type": result.contentType, "cache-control": "no-store" },
        body: result.body,
      };
    } catch (error) {
      context.log.warn(`${service} forward failed: ${error}`);
      context.res = { status: 502 };
    }
  };
}
