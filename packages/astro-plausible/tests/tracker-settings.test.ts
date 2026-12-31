// @vitest-environment node
/**
 * Keeps `PlausibleOptions` in step with the tracker package. The settings it knows are listed from the
 * `PlausibleConfig` interface in its type declarations. When a tracker update adds or removes one, this fails: add the
 * option to `PlausibleOptions` and `plausibleConfig`, the README table and the list below, or drop it from them.
 */
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { type PlausibleOptions, plausibleConfig } from "../src/options";

/** Every option set, so `plausibleConfig` returns every key it can produce. */
const ALL_OPTIONS: Required<PlausibleOptions> = {
  domain: "example.com",
  endpoint: "/api/event",
  autoCapturePageviews: true,
  hashBasedRouting: false,
  outboundLinks: false,
  fileDownloads: false,
  formSubmissions: false,
  captureOnLocalhost: false,
  logging: true,
  customProperties: { tier: "pro" },
  transformRequest: "hook",
  bindToWindow: true,
};

async function trackerSettings(): Promise<string[]> {
  const url = new URL("../node_modules/@plausible-analytics/tracker/plausible.d.ts", import.meta.url);
  const source = (await readFile(url, "utf8")).replaceAll("\r\n", "\n");
  const body = /export interface PlausibleConfig \{\n(.*?)\n\}/s.exec(source)?.[1];
  if (!body) throw new Error("The tracker no longer declares PlausibleConfig the way this test expects.");
  // Members are indented by two spaces; anything nested or in a comment does not match.
  return [...body.matchAll(/^ {2}(\w+)\??:/gm)].map((match) => match[1] ?? "");
}

describe("tracker settings", () => {
  it("has an option for every setting of the tracker, and no others", async () => {
    const byName = (a: string, b: string) => a.localeCompare(b);
    expect(Object.keys(plausibleConfig(ALL_OPTIONS)).sort(byName)).toEqual((await trackerSettings()).sort(byName));
  });
});
