/** How often `saltRotation` starts new sessions. Weeks start on Sunday, and every period is in UTC. */
export type UmamiSaltRotation = "hourly" | "daily" | "weekly" | "monthly";

/** Credentials mode of the tracker's requests. */
export type UmamiFetchCredentials = "omit" | "include";

/**
 * Tracker settings. These are the `data-*` attributes of the Umami script tag, as the camelCase keys the tracker
 * reads from `window.umamiConfig` when it is bundled instead of loaded from a tag. Every attribute the vendored
 * tracker reads has a key here; `tests/tracker-settings.test.ts` fails when a tracker update adds one.
 */
export interface UmamiOptions {
  /** Website id from the Umami dashboard. */
  websiteId: string;

  /**
   * Where events go. The tracker posts to `<hostUrl>/api/send`. `/` sends them to your own domain, where the
   * relay from `astro-umami init` forwards them to Umami.
   * @default "/"
   */
  hostUrl?: string;

  /**
   * Start the tracker's automatic tracking: pageviews, `data-umami-event` clicks and, with `performance`, Core Web
   * Vitals. `false` turns all three off and leaves the `umami` API for sending data yourself.
   * @default true
   */
  autoTrack?: boolean;

  /**
   * Send a pageview on load and on every navigation. `false` keeps click tracking and `performance` running, for
   * sites that send their own pageviews with `umami.track()`.
   * @default true
   */
  autoPageview?: boolean;

  /** Only track on these hostnames. Default is every hostname. */
  domains?: string[];

  /**
   * Leave the query string out of tracked URLs.
   * @default false
   */
  excludeSearch?: boolean;

  /**
   * Leave the hash out of tracked URLs.
   * @default false
   */
  excludeHash?: boolean;

  /**
   * Respect the browser's Do Not Track setting.
   * @default false
   */
  doNotTrack?: boolean;

  /** A tag sent with every event. */
  tag?: string;

  /**
   * Identifies the visitor from the first request, like calling `umami.identify()` on load. At most 50 characters.
   * Use an internal id or a hash, not an email address. The integration bakes one value into every page, so a
   * per-visitor id needs `startUmami()` or `umami.identify()`.
   */
  distinctId?: string;

  /**
   * Added to the session salt, so changing it starts new sessions. It can split sessions but not merge them.
   * Self-hosted Umami needs `ENABLE_CLIENT_SALT`.
   */
  salt?: string;

  /**
   * Starts new sessions on a schedule by deriving the salt from the current UTC time. Ignored when `salt` is set.
   * Self-hosted Umami needs `ENABLE_CLIENT_SALT`.
   */
  saltRotation?: UmamiSaltRotation;

  /**
   * Collect Core Web Vitals (TTFB, FCP, LCP, CLS, INP) from visitors' browsers. Needs `autoTrack`; to send
   * pageviews yourself, turn off `autoPageview` instead.
   * @default false
   */
  performance?: boolean;

  /**
   * Report uncaught exceptions and unhandled promise rejections, and enable `umami.captureException()`. An error
   * report can be up to 48000 bytes, more than the relay accepts by default, so raise the relay's `maxBodyLength`
   * (`--max-body`) to 48000 with this.
   * @default false
   */
  errors?: boolean;

  /** Release or version reported with errors. At most 100 characters. Only used with `errors`. */
  release?: string;

  /**
   * Environment reported with errors. At most 50 characters. Only used with `errors`.
   * @default "production"
   */
  environment?: string;

  /**
   * Credentials mode of the tracker's requests. `include` sends cookies, for a proxy in front of the collection
   * endpoint that needs them.
   * @default "omit"
   */
  fetchCredentials?: UmamiFetchCredentials;

  /**
   * Name of a function on `window` that is called before each event is sent, as `(type, payload)`. It returns the
   * payload to send, or a falsy value to drop the event. Define it in a script that runs before the first event.
   * To pass the function itself, call `startUmami()` from `@sjohansson/astro-umami/client`.
   */
  beforeSend?: string;
}

export const DEFAULT_HOST_URL = "/";

const WEBSITE_ID_PATTERN = /^[\w-]{1,100}$/;
const TAG_PATTERN = /^[\w.-]{1,50}$/;
const IDENTIFIER_PATTERN = /^[A-Za-z_$][\w$]*$/;
const SALT_ROTATIONS: readonly string[] = ["hourly", "daily", "weekly", "monthly"];
const FETCH_CREDENTIALS: readonly string[] = ["omit", "include"];

const BOOLEAN_KEYS = [
  "autoTrack",
  "autoPageview",
  "excludeSearch",
  "excludeHash",
  "doNotTrack",
  "performance",
  "errors",
] as const;

type StringKey =
  "tag" | "distinctId" | "salt" | "saltRotation" | "release" | "environment" | "fetchCredentials" | "beforeSend";

const upTo = (max: number) => (value: string) => value.length > 0 && value.length <= max;
const oneOf = (values: readonly string[]) => (value: string) => values.includes(value);

/** Each string setting with the check its value has to pass and the rest of the error message when it does not. */
const STRING_CHECKS: readonly [key: StringKey, valid: (value: string) => boolean, message: string][] = [
  ["tag", (value) => TAG_PATTERN.test(value), "must be 1 to 50 letters, digits, '_', '.' or '-'."],
  ["distinctId", upTo(50), "must be 1 to 50 characters."],
  ["salt", (value) => value.length > 0, "must be a non-empty string."],
  ["saltRotation", oneOf(SALT_ROTATIONS), `must be one of ${SALT_ROTATIONS.join(", ")}.`],
  ["release", upTo(100), "must be 1 to 100 characters."],
  ["environment", upTo(50), "must be 1 to 50 characters."],
  ["fetchCredentials", oneOf(FETCH_CREDENTIALS), `must be one of ${FETCH_CREDENTIALS.join(", ")}.`],
  [
    "beforeSend",
    (value) => IDENTIFIER_PATTERN.test(value),
    "must be the name of a function on window. To pass the function itself, call startUmami().",
  ],
];

function fail(message: string): never {
  throw new Error(`[@sjohansson/astro-umami] ${message}`);
}

/**
 * Validates the options and returns the object the tracker reads from `window.umamiConfig`. Only keys that were
 * set are included, apart from `hostUrl`, which defaults to `/`.
 */
export function umamiConfig(options: UmamiOptions): Record<string, string | boolean | string[]> {
  if (typeof options?.websiteId !== "string" || !WEBSITE_ID_PATTERN.test(options.websiteId)) {
    fail("websiteId must be the website id from your Umami dashboard.");
  }
  const hostUrl = options.hostUrl ?? DEFAULT_HOST_URL;
  if (typeof hostUrl !== "string" || hostUrl.length === 0) fail("hostUrl must be a non-empty string.");

  const config: Record<string, string | boolean | string[]> = { websiteId: options.websiteId, hostUrl };

  for (const key of BOOLEAN_KEYS) {
    const value = options[key];
    if (value === undefined) continue;
    if (typeof value !== "boolean") fail(`${key} must be a boolean.`);
    config[key] = value;
  }
  if (options.domains !== undefined) {
    if (!Array.isArray(options.domains) || !options.domains.every((d) => typeof d === "string" && d.length > 0)) {
      fail("domains must be an array of hostnames.");
    }
    config["domains"] = options.domains;
  }
  for (const [key, valid, message] of STRING_CHECKS) {
    const value: unknown = options[key];
    if (value === undefined) continue;
    if (typeof value !== "string" || !valid(value)) fail(`${key} ${message}`);
    config[key] = value;
  }
  return config;
}
