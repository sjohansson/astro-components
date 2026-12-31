import { describe, expect, it } from "vitest";
import { DEFAULT_HOST_URL, type UmamiOptions, umamiConfig } from "../src/options";

const WEBSITE_ID = "930ef364-ec51-4ca5-b5af-2b09ca6a0a21";

describe("umamiConfig", () => {
  it("defaults hostUrl to the site itself and leaves unset keys out", () => {
    expect(umamiConfig({ websiteId: WEBSITE_ID })).toEqual({ websiteId: WEBSITE_ID, hostUrl: DEFAULT_HOST_URL });
  });

  it("passes the tracker settings through", () => {
    const options: Required<UmamiOptions> = {
      websiteId: WEBSITE_ID,
      hostUrl: "/stats",
      autoTrack: false,
      autoPageview: false,
      domains: ["example.com", "www.example.com"],
      excludeSearch: true,
      excludeHash: true,
      doNotTrack: true,
      tag: "beta",
      distinctId: "user-42",
      salt: "2026-campaign",
      saltRotation: "weekly",
      performance: true,
      errors: true,
      release: "1.4.0",
      environment: "staging",
      fetchCredentials: "include",
      beforeSend: "umamiBeforeSend",
    };
    expect(umamiConfig(options)).toEqual(options);
  });

  it("rejects bad values", () => {
    const bad = (options: Record<string, unknown>) => () => umamiConfig({ websiteId: WEBSITE_ID, ...options });

    expect(() => umamiConfig({ websiteId: "" })).toThrow(/websiteId/);
    expect(() => umamiConfig({ websiteId: 'x"; alert(1); "' })).toThrow(/websiteId/);
    expect(bad({ autoTrack: "no" })).toThrow(/autoTrack/);
    expect(bad({ autoPageview: 0 })).toThrow(/autoPageview/);
    expect(bad({ performance: "true" })).toThrow(/performance/);
    expect(bad({ errors: 1 })).toThrow(/errors/);
    expect(bad({ domains: "example.com" })).toThrow(/domains/);
    expect(bad({ hostUrl: "" })).toThrow(/hostUrl/);
    expect(bad({ tag: "has space" })).toThrow(/tag/);
    expect(bad({ distinctId: "" })).toThrow(/distinctId/);
    expect(bad({ distinctId: "x".repeat(51) })).toThrow(/distinctId/);
    expect(bad({ salt: "" })).toThrow(/salt/);
    expect(bad({ saltRotation: "yearly" })).toThrow(/saltRotation must be one of hourly, daily, weekly, monthly/);
    expect(bad({ release: "x".repeat(101) })).toThrow(/release/);
    expect(bad({ environment: "x".repeat(51) })).toThrow(/environment/);
    expect(bad({ fetchCredentials: "same-origin" })).toThrow(/fetchCredentials must be one of omit, include/);
    expect(bad({ beforeSend: "not a name" })).toThrow(/beforeSend/);
    // The integration serialises its options, so a function cannot get through it.
    expect(bad({ beforeSend: () => null })).toThrow(/beforeSend must be the name of a function on window/);
  });
});
