/**
 * Starts the vendored tracker with the settings no other test uses and checks that it acts on each one. That shows
 * the camelCase keys in `window.umamiConfig` reach the tracker, and that the relay forwards the event types they
 * switch on. One tracker runs for the whole file.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, type Mock, vi } from "vitest";
import { getUmami, startUmami, type UmamiBeforeSend } from "../src/client";
import { createRelay } from "../src/relay";

const WEBSITE_ID = "930ef364-ec51-4ca5-b5af-2b09ca6a0a21";

let fetchMock: Mock;
let startUpCalls: unknown[][];

/** Lets pending promise callbacks and zero-delay timers run. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function sentEvents(calls: unknown[][] = fetchMock.mock.calls): { type: string; payload: Record<string, unknown> }[] {
  return calls.map(([, init]) => JSON.parse((init as RequestInit).body as string));
}

beforeAll(async () => {
  // A new Response per call: a body can be read once, and the error reporter retries when reading fails.
  fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  // The hook is named, not passed, as it has to be for the integration. It marks each payload with the event type.
  const hook: UmamiBeforeSend = (type, payload) => ({ ...payload, hooked: type });
  (window as Window & { umamiHook?: UmamiBeforeSend }).umamiHook = hook;

  startUmami({
    websiteId: WEBSITE_ID,
    autoPageview: false,
    distinctId: "user-42",
    saltRotation: "daily",
    performance: true,
    errors: true,
    release: "1.4.0",
    environment: "staging",
    fetchCredentials: "include",
    beforeSend: "umamiHook",
  });
  await tick();
  startUpCalls = [...fetchMock.mock.calls];
});

beforeEach(() => {
  fetchMock.mockClear();
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe("tracker settings in the browser", () => {
  it("identifies the visitor on load, sends no pageview, and applies the salt, credentials and named hook", () => {
    expect(sentEvents(startUpCalls)).toEqual([
      {
        type: "identify",
        payload: expect.objectContaining({
          website: WEBSITE_ID,
          id: "user-42",
          // saltRotation "daily" is the UTC date.
          salt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          hooked: "identify",
        }),
      },
    ]);
    expect(startUpCalls[0]?.[0]).toBe("/api/send");
    expect(startUpCalls[0]?.[1]).toMatchObject({ credentials: "include" });
  });

  it("reports a caught error with the release and environment, in a form the relay forwards", async () => {
    await getUmami()?.captureException(new TypeError("boom"), { tags: { area: "checkout" } });
    await tick();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/send");
    expect(init.credentials).toBe("include");
    const [report] = sentEvents();
    expect(report?.type).toBe("error");
    expect(report?.payload).toMatchObject({
      website: WEBSITE_ID,
      name: "TypeError",
      message: "boom",
      handled: true,
      release: "1.4.0",
      environment: "staging",
      tags: { area: "checkout" },
      id: "user-42",
      hooked: "error",
    });

    const forward = createRelay({ websiteId: WEBSITE_ID }).forward(init.body, {}, "203.0.113.9");
    expect(JSON.parse(forward?.body ?? "{}")).toMatchObject({
      type: "error",
      payload: { website: WEBSITE_ID, message: "boom", ip: "203.0.113.9" },
    });
  });

  it("sends Core Web Vitals when the page is left, in a form the relay forwards", async () => {
    window.dispatchEvent(new Event("pagehide"));
    await tick();

    expect(sentEvents()).toEqual([
      {
        type: "performance",
        payload: expect.objectContaining({ website: WEBSITE_ID, duration: expect.any(Number), hooked: "performance" }),
      },
    ]);
    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(createRelay({ websiteId: WEBSITE_ID }).forward(init.body, {})).not.toBeNull();
  });

  it("exposes the session", () => {
    expect(getUmami()?.getSession()).toMatchObject({ website: WEBSITE_ID });
  });
});
