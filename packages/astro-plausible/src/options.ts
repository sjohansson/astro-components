import type { CustomProperties } from "@plausible-analytics/tracker";

/**
 * Tracker settings that can be written down as JSON, one for every key of the tracker's `init()` config. The two that
 * can be functions there take the name of a function on `window`; `startPlausible()` also takes the function itself.
 */
export interface PlausibleOptions {
  /** Your site's domain, as entered in Plausible. */
  domain: string;

  /**
   * Where events go. `/api/event` is the relay from `astro-plausible init` on your own domain. Set the full
   * Plausible URL, `https://plausible.io/api/event`, to skip the relay.
   * @default "/api/event"
   */
  endpoint?: string;

  /**
   * Send a pageview on load and on history navigation.
   * @default true
   */
  autoCapturePageviews?: boolean;

  /**
   * Track `#` paths as separate pages.
   * @default false
   */
  hashBasedRouting?: boolean;

  /**
   * Track clicks on links to other sites.
   * @default false
   */
  outboundLinks?: boolean;

  /**
   * Track file downloads, with Plausible's default file types or the ones given.
   * @default false
   */
  fileDownloads?: boolean | { fileExtensions: string[] };

  /**
   * Track form submissions.
   * @default false
   */
  formSubmissions?: boolean;

  /**
   * Also track on localhost.
   * @default false
   */
  captureOnLocalhost?: boolean;

  /**
   * Log ignored events to the console.
   * @default true
   */
  logging?: boolean;

  /**
   * Custom properties added to every event, or the name of a function on `window` that is called with the event name
   * and returns them. Define the function in a script that runs before the tracker starts.
   */
  customProperties?: CustomProperties | string;

  /**
   * Name of a function on `window` that is called with each request payload before it is sent. It returns the payload
   * to send, or a falsy value to drop the event. Define it in a script that runs before the tracker starts.
   */
  transformRequest?: string;

  /**
   * Expose the tracker as `window.plausible`. Plausible's installation check looks for it.
   * @default true
   */
  bindToWindow?: boolean;
}

export const DEFAULT_ENDPOINT = "/api/event";

const DOMAIN_PATTERN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*(\/[\w.-]+)*$/i;
const IDENTIFIER_PATTERN = /^[A-Za-z_$][\w$]*$/;
const BOOLEAN_KEYS = [
  "autoCapturePageviews",
  "hashBasedRouting",
  "outboundLinks",
  "formSubmissions",
  "captureOnLocalhost",
  "logging",
  "bindToWindow",
] as const;

function fail(message: string): never {
  throw new Error(`[@sjohansson/astro-plausible] ${message}`);
}

function isFileDownloads(value: unknown): value is PlausibleOptions["fileDownloads"] {
  if (typeof value === "boolean") return true;
  return (
    typeof value === "object" && value !== null && Array.isArray((value as { fileExtensions?: unknown }).fileExtensions)
  );
}

function isFunctionName(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER_PATTERN.test(value);
}

function isCustomProperties(value: unknown): value is CustomProperties {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((v) => ["string", "number", "boolean"].includes(typeof v))
  );
}

/**
 * Validates the options and returns them with `endpoint` filled in. Only keys that were set are included. Function
 * names stay names; `startPlausible()` turns them into functions for the tracker's `init()`.
 */
export function plausibleConfig(options: PlausibleOptions): PlausibleOptions {
  if (typeof options?.domain !== "string" || options.domain.length > 253 || !DOMAIN_PATTERN.test(options.domain)) {
    fail("domain must be the site domain as entered in Plausible, like example.com.");
  }
  const endpoint = options.endpoint ?? DEFAULT_ENDPOINT;
  if (typeof endpoint !== "string" || endpoint.length === 0) fail("endpoint must be a non-empty string.");

  const config: PlausibleOptions = { domain: options.domain, endpoint };

  for (const key of BOOLEAN_KEYS) {
    const value = options[key];
    if (value === undefined) continue;
    if (typeof value !== "boolean") fail(`${key} must be a boolean.`);
    config[key] = value;
  }
  if (options.fileDownloads !== undefined) {
    if (!isFileDownloads(options.fileDownloads)) fail("fileDownloads must be a boolean or { fileExtensions: [...] }.");
    config.fileDownloads = options.fileDownloads;
  }
  if (options.customProperties !== undefined) {
    if (!isCustomProperties(options.customProperties) && !isFunctionName(options.customProperties)) {
      fail(
        "customProperties must be an object of strings, numbers and booleans, or the name of a function on window. To pass the function itself, call startPlausible().",
      );
    }
    config.customProperties = options.customProperties;
  }
  if (options.transformRequest !== undefined) {
    if (!isFunctionName(options.transformRequest)) {
      fail(
        "transformRequest must be the name of a function on window. To pass the function itself, call startPlausible().",
      );
    }
    config.transformRequest = options.transformRequest;
  }
  return config;
}
