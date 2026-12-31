/** `track` before and after the tracker starts. The tracker allows a single `init()`, so this is one test. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { startPlausible, track } from "../src/client";

describe("track", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("ignores events until the tracker has started, then sends them", () => {
    const fetchMock = vi.fn(async () => new Response("ok", { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const callback = vi.fn();

    expect(() => track("early")).not.toThrow();
    track("early", { callback });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"early"'));
    expect(callback).toHaveBeenCalledExactlyOnceWith();
    expect(fetchMock).not.toHaveBeenCalled();

    startPlausible({ domain: "example.com", autoCapturePageviews: false, captureOnLocalhost: true });
    track("signup");
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      "/api/event",
      expect.objectContaining({ body: expect.stringContaining('"n":"signup"') }),
    );
  });
});
