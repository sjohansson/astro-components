import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_INTERVAL,
  getAvailableUpdate,
  startUpdateCheck,
  UPDATE_AVAILABLE_EVENT,
  type UpdateCheck,
} from "../src/check";

const url = "/update-notice.json";
const fetchMock = vi.fn();
const onUpdate = vi.fn();
const live = (version: unknown) => fetchMock.mockImplementation(async () => Response.json({ version }));

let running: UpdateCheck;
const start = (options = {}) => {
  running = startUpdateCheck({ version: "a", url, ...options });
  return running;
};

function setVisibility(state: DocumentVisibilityState) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
  document.dispatchEvent(new Event("visibilitychange"));
}

/** What Astro's router dispatches before it fetches the next page. True when the router may go on. */
function navigate(detail: { navigationType?: string; formData?: FormData } = { navigationType: "push" }) {
  return document.dispatchEvent(Object.assign(new Event("astro:before-preparation", { cancelable: true }), detail));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  document.addEventListener(UPDATE_AVAILABLE_EVENT, onUpdate);
  live("a");
});

afterEach(() => {
  running.stop();
  document.removeEventListener(UPDATE_AVAILABLE_EVENT, onUpdate);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
  onUpdate.mockReset();
});

describe("startUpdateCheck", () => {
  it("asks for the live version past the browser cache, and stays quiet while it is the same", async () => {
    await start().check();
    expect(fetchMock).toHaveBeenCalledWith(url, expect.objectContaining({ cache: "no-store" }));
    expect(onUpdate).not.toHaveBeenCalled();
    expect(getAvailableUpdate()).toBeUndefined();
  });

  it("announces another version once, then stops checking", async () => {
    live("b");
    const { check } = start();
    await Promise.all([check(), check()]);
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate.mock.calls[0]?.[0].detail).toEqual({ current: "a", latest: "b" });
    expect(getAvailableUpdate()).toEqual({ current: "a", latest: "b" });

    await check();
    await vi.advanceTimersByTimeAsync(DEFAULT_INTERVAL * 2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["an error page", async () => new Response("", { status: 404 })],
    ["something that is not JSON", async () => new Response("<!doctype html>")],
    ["JSON without a version", async () => Response.json({})],
    ["a version that is not text", async () => Response.json({ version: 2 })],
    ["no answer", async () => Promise.reject(new TypeError("offline"))],
  ])("ignores %s and tries again later", async (_name, answer) => {
    fetchMock.mockImplementationOnce(answer);
    live("b");
    const { check } = start();
    await check();
    expect(onUpdate).not.toHaveBeenCalled();
    await check();
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it("checks on a timer, but not in a hidden tab", async () => {
    start();
    expect(fetchMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(DEFAULT_INTERVAL);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    setVisibility("hidden");
    await vi.advanceTimersByTimeAsync(DEFAULT_INTERVAL);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("checks when the visitor comes back, at most once a minute", async () => {
    start({ interval: 0 });
    setVisibility("visible");
    expect(fetchMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(DEFAULT_INTERVAL);
    expect(fetchMock).not.toHaveBeenCalled();
    setVisibility("visible");
    setVisibility("visible");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("checks at once when a file of this build is gone", () => {
    start();
    window.dispatchEvent(new Event("vite:preloadError"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does nothing after stop, also for an answer on its way", async () => {
    live("b");
    const { check, stop } = start();
    const pending = check();
    stop();
    await pending;
    await check();
    window.dispatchEvent(new Event("vite:preloadError"));
    await vi.advanceTimersByTimeAsync(DEFAULT_INTERVAL);
    expect(onUpdate).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("replaces the previous check", async () => {
    start();
    start();
    await vi.advanceTimersByTimeAsync(DEFAULT_INTERVAL);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("view transitions", () => {
  it("loads the next page in full once an update is available", async () => {
    const { check } = start();
    expect(navigate()).toBe(true);
    live("b");
    await check();
    expect(navigate()).toBe(false);
    expect(navigate({ navigationType: "replace" })).toBe(false);
  });

  it("leaves back, forward and form submissions to the router", async () => {
    live("b");
    await start().check();
    expect(navigate({ navigationType: "traverse" })).toBe(true);
    expect(navigate({ navigationType: "push", formData: new FormData() })).toBe(true);
  });

  it("can be turned off", async () => {
    live("b");
    await start({ reloadOnNavigation: false }).check();
    expect(navigate()).toBe(true);
  });
});
