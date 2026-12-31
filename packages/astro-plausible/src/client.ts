/**
 * Browser side. Starts the official Plausible tracker (the `@plausible-analytics/tracker` package, bundled into the
 * site) pointed at the relay on your own domain.
 */
import {
  type CustomProperties,
  init,
  type PlausibleConfig,
  type PlausibleEventOptions,
  track as trackerTrack,
} from "@plausible-analytics/tracker";
import { type PlausibleOptions, plausibleConfig } from "./options";

export type {
  CustomProperties,
  CustomPropertyValue,
  PlausibleEventOptions,
  PlausibleEventRevenue,
  PlausibleRequestPayload,
} from "@plausible-analytics/tracker";
export { DEFAULT_FILE_TYPES } from "@plausible-analytics/tracker";

type CustomPropertiesHook = Extract<PlausibleConfig["customProperties"], (eventName: string) => unknown>;
type TransformRequestHook = NonNullable<PlausibleConfig["transformRequest"]>;

export interface PlausibleClientOptions extends Omit<PlausibleOptions, "customProperties" | "transformRequest"> {
  /** Custom properties for every event, or a function of the event name that returns them, or its name on `window`. */
  customProperties?: PlausibleOptions["customProperties"] | CustomPropertiesHook;
  /** Change or drop a request before it is sent. Return null to drop it. The function, or its name on `window`. */
  transformRequest?: TransformRequestHook | string;
}

let started = false;

/** Looks up a hook given as a name on `window`. Anything else is returned as it is. */
function resolveHook<T>(hook: T | string | undefined): T | undefined {
  if (typeof hook !== "string") return hook;
  const value = (window as unknown as Record<string, unknown>)[hook];
  if (typeof value === "function") return value as T;
  console.warn(`[@sjohansson/astro-plausible] window.${hook} is not a function, so it is ignored.`);
  return undefined;
}

/**
 * Starts the tracker. The first call wins; later calls do nothing, so it is safe in a script that runs on every
 * page. The tracker itself allows a single `init()`.
 */
export function startPlausible(options: PlausibleClientOptions): void {
  if (started || typeof window === "undefined") return;
  started = true;

  const { customProperties, transformRequest, ...rest } = options;
  // Names and plain properties are validated with the other settings. Functions go to the tracker as they are.
  const json: PlausibleOptions = { ...rest };
  if (customProperties !== undefined && typeof customProperties !== "function")
    json.customProperties = customProperties;
  if (transformRequest !== undefined && typeof transformRequest !== "function")
    json.transformRequest = transformRequest;
  const { customProperties: _properties, transformRequest: _transform, ...settings } = plausibleConfig(json);

  const config: PlausibleConfig = settings;
  const properties = resolveHook<CustomProperties | CustomPropertiesHook>(customProperties);
  if (properties) config.customProperties = properties;
  const transform = resolveHook<TransformRequestHook>(transformRequest);
  if (transform) config.transformRequest = transform;
  init(config);
}

/**
 * Tracks an event. Before `startPlausible` has run, as in `astro dev` where the integration leaves the tracker out,
 * the event is ignored the way the tracker ignores others: a console warning, and `callback` without a result. The
 * tracker's own `track` throws there.
 */
export function track(eventName: string, options: PlausibleEventOptions = {}): void {
  if (started) {
    trackerTrack(eventName, options);
    return;
  }
  console.warn(`[@sjohansson/astro-plausible] Ignoring event "${eventName}": the tracker is not started.`);
  options.callback?.();
}
