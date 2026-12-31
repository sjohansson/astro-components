/**
 * Browser side. Starts the vendored Umami tracker with config from a function call instead of script tag
 * attributes, so the tracker ships inside the site's own bundle.
 */
import runTracker from "../vendor/umami.js?fn";
import { type UmamiOptions, umamiConfig } from "./options";

/**
 * Umami's `beforeSend` hook. Return the payload to send, or a falsy value to drop the event. `type` is `event`,
 * `identify`, `performance` or, with `errors` on, `error`.
 */
export type UmamiBeforeSend = (
  type: string,
  payload: Record<string, unknown>,
) => Record<string, unknown> | null | undefined | Promise<Record<string, unknown> | null | undefined>;

export interface UmamiClientOptions extends Omit<UmamiOptions, "beforeSend"> {
  /** Called before each event is sent. The function, or the name of one on `window`. */
  beforeSend?: UmamiBeforeSend | string;
}

/** Details for one `captureException()` call. `release` and `environment` override the tracker settings. */
export interface UmamiErrorOptions {
  release?: string;
  environment?: string;
  /** Up to 20 tags. Keys that look like credentials (`password`, `token`, `email`, ...) are dropped. */
  tags?: Record<string, unknown>;
  /** Up to 5 strings that group this error with others, in place of Umami's own grouping. */
  fingerprint?: string[];
}

/** The `window.umami` object the tracker creates. */
export interface Umami {
  track: (...args: unknown[]) => Promise<unknown>;
  identify: (...args: unknown[]) => Promise<unknown>;
  /** The website id and the session token from Umami's last response. */
  getSession: () => { cache?: string; website: string };
  /** Reports an error you caught yourself. Does nothing unless the tracker was started with `errors: true`. */
  captureException: (error: unknown, options?: UmamiErrorOptions) => Promise<void>;
}

type UmamiWindow = Window & { umami?: Umami; umamiConfig?: Record<string, unknown> };

let started = false;

/**
 * Starts the tracker. The first call wins; later calls do nothing, so it is safe in a script that runs on every
 * page. Anything already on `window.umamiConfig` is kept, so a page can set `beforeSend` itself before this runs.
 */
export function startUmami(options: UmamiClientOptions): void {
  if (started || typeof window === "undefined") return;
  started = true;

  const { beforeSend, ...tracker } = options;
  // A name is validated with the other settings. A function is handed to the tracker as it is.
  const named = typeof beforeSend === "string" ? { beforeSend } : {};
  const hook = typeof beforeSend === "function" ? { beforeSend } : {};
  const w = window as UmamiWindow;
  w.umamiConfig = { ...umamiConfig({ ...tracker, ...named }), ...hook, ...w.umamiConfig };
  runTracker();
}

/** The tracker, once `startUmami` has run. Undefined before that and on the server. */
export function getUmami(): Umami | undefined {
  return typeof window === "undefined" ? undefined : (window as UmamiWindow).umami;
}
