/**
 * Starts the tracker with hooks given as names on `window`, as they have to be for the integration. The tracker allows
 * a single `init()`, so only the first test runs the real one.
 */
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import type { PlausibleOptions } from "../src/options";

type HookWindow = Window & { plausibleProps?: unknown; plausibleTransform?: unknown };

const OPTIONS: PlausibleOptions = {
  domain: "example.com",
  autoCapturePageviews: false,
  captureOnLocalhost: true,
  customProperties: "plausibleProps",
  transformRequest: "plausibleTransform",
};

let fetchMock: Mock;

async function start() {
  vi.resetModules();
  const { plausibleConfig } = await import("../src/options");
  const { startPlausible, track } = await import("../src/client");
  startPlausible(JSON.parse(JSON.stringify(plausibleConfig(OPTIONS))));
  return track;
}

const sent = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body));

beforeEach(() => {
  fetchMock = vi.fn(async () => new Response("ok", { status: 202 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  const w = window as HookWindow;
  delete w.plausibleProps;
  delete w.plausibleTransform;
  vi.doUnmock("@plausible-analytics/tracker");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("hooks named on window", () => {
  it("adds the properties and changes or drops the request", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const w = window as HookWindow;
    w.plausibleProps = (eventName: string) => ({ from: eventName });
    w.plausibleTransform = (payload: { n: string }) => (payload.n === "secret" ? null : { ...payload, hooked: true });

    const track = await start();
    track("signup", { props: { plan: "pro" } });
    track("secret", {});

    expect(sent()).toEqual([
      expect.objectContaining({ n: "signup", p: { from: "signup", plan: "pro" }, hooked: true }),
    ]);
  });

  it("warns about a missing function and starts the tracker without it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const init = vi.fn();
    vi.doMock("@plausible-analytics/tracker", () => ({ init, track: vi.fn(), DEFAULT_FILE_TYPES: [] }));

    await start();

    expect(warn).toHaveBeenCalledWith(expect.stringContaining("window.plausibleProps"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("window.plausibleTransform"));
    expect(init).toHaveBeenCalledWith({
      domain: "example.com",
      endpoint: "/api/event",
      autoCapturePageviews: false,
      captureOnLocalhost: true,
    });
  });
});
