// @vitest-environment node
/**
 * Keeps `UmamiOptions` in step with the vendored tracker. The tracker reads each setting through one helper, as
 * `helper("host-url")`, so the settings it knows can be listed from the script itself. When a tracker update adds
 * or removes one, this fails: add the option to `UmamiOptions` and `umamiConfig`, the README table and the list
 * below, or drop it from them.
 */
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { type UmamiOptions, umamiConfig } from "../src/options";

/** Every option set, so `umamiConfig` returns every key it can produce. */
const ALL_OPTIONS: Required<UmamiOptions> = {
  websiteId: "930ef364-ec51-4ca5-b5af-2b09ca6a0a21",
  hostUrl: "/",
  autoTrack: true,
  autoPageview: true,
  domains: ["example.com"],
  excludeSearch: false,
  excludeHash: false,
  doNotTrack: false,
  tag: "tag",
  distinctId: "id",
  salt: "salt",
  saltRotation: "daily",
  performance: false,
  errors: false,
  release: "1.0.0",
  environment: "production",
  fetchCredentials: "omit",
  beforeSend: "hook",
};

const kebab = (key: string) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** The settings the tracker reads, as the attribute names without the `data-` prefix. */
async function trackerSettings(): Promise<string[]> {
  const source = await readFile(new URL("../vendor/umami.js", import.meta.url), "utf8");
  // The helper's name is minified, so find it by the one setting that is always read.
  const helper = /([\w$]+)\("website-id"\)/.exec(source)?.[1];
  if (!helper) throw new Error("The tracker no longer reads website-id the way this test expects.");
  const escaped = helper.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const calls = source.matchAll(new RegExp(`(?<![\\w$])${escaped}\\("([a-z-]+)"\\)`, "g"));
  return [...new Set([...calls].map((call) => call[1] ?? ""))].sort((a, b) => a.localeCompare(b));
}

describe("tracker settings", () => {
  it("has an option for every setting the vendored tracker reads, and no others", async () => {
    const options = Object.keys(umamiConfig(ALL_OPTIONS))
      .map(kebab)
      .sort((a, b) => a.localeCompare(b));

    expect(options).toEqual(await trackerSettings());
  });
});
