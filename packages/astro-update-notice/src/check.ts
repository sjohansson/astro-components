/**
 * Finds out that a newer build of the site is live. Every build writes its version to a small JSON file; a page that
 * stays open compares that with the version it was built with.
 */

export interface UpdateCheckOptions {
  /** Version this page was built with. */
  version: string;
  /** Where the live version is: JSON with a `version` string. */
  url: string;
  /**
   * Milliseconds between checks while the tab is visible. `0` checks only when the visitor comes back to the tab.
   * @default 900000 (15 minutes)
   */
  interval?: number;
  /**
   * With Astro's `<ClientRouter />`, load the next page in full once an update is available, so scripts of the old
   * build do not run on pages of the new one.
   * @default true
   */
  reloadOnNavigation?: boolean;
}

export interface UpdateAvailableDetail {
  /** Version this page was built with. */
  current: string;
  /** Version that is live now. */
  latest: string;
}

export interface UpdateCheck {
  /** Check now. Resolves when done; an update is announced with the `update-available` event. */
  check(): Promise<void>;
  /** Stop checking. */
  stop(): void;
}

/** Fired on `document`, once, when a newer build is live. */
export const UPDATE_AVAILABLE_EVENT = "update-available";

export const DEFAULT_INTERVAL = 15 * 60_000;

/** Switching between tabs does not check more often than this. */
const MIN_GAP = 60_000;

/** The part of Astro's `astro:before-preparation` event used here. */
interface BeforePreparationEvent extends Event {
  navigationType?: string;
  formData?: FormData;
}

let available: UpdateAvailableDetail | undefined;
let running: UpdateCheck | undefined;

/** The update that was found, if any. */
export function getAvailableUpdate(): UpdateAvailableDetail | undefined {
  return available;
}

async function fetchVersion(url: string, signal: AbortSignal): Promise<string | undefined> {
  try {
    const response = await fetch(url, { cache: "no-store", signal });
    if (!response.ok) return undefined;
    const { version } = (await response.json()) as { version?: unknown };
    return typeof version === "string" && version !== "" ? version : undefined;
  } catch {
    // Offline, blocked, or not JSON. The next check tries again.
    return undefined;
  }
}

/** Start checking for a newer build. Calling it again replaces the previous check. */
export function startUpdateCheck(options: UpdateCheckOptions): UpdateCheck {
  const { version, url, interval = DEFAULT_INTERVAL, reloadOnNavigation = true } = options;
  running?.stop();
  available = undefined;

  const controller = new AbortController();
  const { signal } = controller;
  let lastCheck = Date.now();
  let pending: Promise<void> | undefined;

  const run = async (): Promise<void> => {
    lastCheck = Date.now();
    const latest = await fetchVersion(url, signal);
    if (signal.aborted || latest === undefined || latest === version) return;
    clearInterval(timer);
    available = { current: version, latest };
    document.dispatchEvent(
      new CustomEvent<UpdateAvailableDetail>(UPDATE_AVAILABLE_EVENT, { detail: { ...available } }),
    );
  };
  const check = async (): Promise<void> => {
    if (available || signal.aborted) return;
    pending ??= run().finally(() => {
      pending = undefined;
    });
    await pending;
  };
  /** Nothing to wait for: the result is an event, and failures are left to the next check. */
  const checkIfVisible = (): void => {
    if (document.visibilityState === "visible") void check();
  };

  const timer = interval > 0 ? setInterval(checkIfVisible, interval) : undefined;
  document.addEventListener(
    "visibilitychange",
    () => {
      if (Date.now() - lastCheck >= MIN_GAP) checkIfVisible();
    },
    { signal },
  );
  // Vite fires this when a script or stylesheet of this build is gone, which is what a deploy does on many hosts.
  window.addEventListener("vite:preloadError", () => void check(), { signal });

  if (reloadOnNavigation) {
    document.addEventListener(
      "astro:before-preparation",
      (event: BeforePreparationEvent) => {
        // Cancelling makes the router load the page the normal way. Not for back and forward: the address has changed
        // by then, and assigning it again loads nothing when it ends in a #hash. Nor for a form, whose data would be lost.
        if (available && event.navigationType !== "traverse" && !event.formData) event.preventDefault();
      },
      { signal },
    );
  }

  const handle: UpdateCheck = {
    check,
    stop() {
      clearInterval(timer);
      controller.abort();
    },
  };
  running = handle;
  return handle;
}
