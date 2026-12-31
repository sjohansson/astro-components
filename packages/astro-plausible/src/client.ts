/**
 * Browser side. Starts the official Plausible tracker (the `@plausible-analytics/tracker` package, bundled into the
 * site) pointed at the relay on your own domain.
 */
import {
  init,
  type PlausibleConfig,
  type PlausibleEventOptions,
  track as trackerTrack,
} from "@plausible-analytics/tracker";
import { type PlausibleOptions, plausibleConfig } from "./options";

export type { CustomProperties, PlausibleEventOptions, PlausibleRequestPayload } from "@plausible-analytics/tracker";

export interface PlausibleClientOptions extends Omit<PlausibleOptions, "customProperties"> {
  /** Custom properties for every event, or a function of the event name that returns them. */
  customProperties?: PlausibleConfig["customProperties"];
  /** Change or drop a request before it is sent. Return null to drop it. */
  transformRequest?: PlausibleConfig["transformRequest"];
}

let started = false;

/**
 * Starts the tracker. The first call wins; later calls do nothing, so it is safe in a script that runs on every
 * page. The tracker itself allows a single `init()`.
 */
export function startPlausible(options: PlausibleClientOptions): void {
  if (started || typeof window === "undefined") return;
  started = true;

  const { customProperties, transformRequest, ...rest } = options;
  const config = plausibleConfig(
    typeof customProperties === "function" || customProperties === undefined ? rest : { ...rest, customProperties },
  );
  if (typeof customProperties === "function") config.customProperties = customProperties;
  if (transformRequest) config.transformRequest = transformRequest;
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
