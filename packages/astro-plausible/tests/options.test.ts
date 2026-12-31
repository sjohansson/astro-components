import { describe, expect, it } from "vitest";
import { DEFAULT_ENDPOINT, plausibleConfig } from "../src/options";

describe("plausibleConfig", () => {
  it("defaults the endpoint to the relay on the site and leaves unset keys out", () => {
    expect(plausibleConfig({ domain: "example.com" })).toEqual({ domain: "example.com", endpoint: DEFAULT_ENDPOINT });
  });

  it("passes the tracker settings through", () => {
    const options = {
      domain: "example.com/docs",
      endpoint: "/stats/api/event",
      autoCapturePageviews: false,
      hashBasedRouting: true,
      outboundLinks: true,
      fileDownloads: { fileExtensions: ["pdf"] },
      formSubmissions: true,
      captureOnLocalhost: true,
      logging: false,
      customProperties: { tier: "pro", beta: true, build: 42 },
      transformRequest: "plausibleTransform",
      bindToWindow: false,
    };
    expect(plausibleConfig(options)).toEqual(options);
    expect(plausibleConfig({ domain: "example.com", fileDownloads: true }).fileDownloads).toBe(true);
    expect(plausibleConfig({ domain: "example.com", customProperties: "plausibleProps" }).customProperties).toBe(
      "plausibleProps",
    );
  });

  it("rejects bad values", () => {
    expect(() => plausibleConfig({ domain: "" })).toThrow(/domain/);
    expect(() => plausibleConfig({ domain: "https://example.com" })).toThrow(/domain/);
    expect(() => plausibleConfig({ domain: 'x"; alert(1); "' })).toThrow(/domain/);
    expect(() => plausibleConfig({ domain: "example.com", endpoint: "" })).toThrow(/endpoint/);
    expect(() => plausibleConfig({ domain: "example.com", outboundLinks: "yes" as never })).toThrow(/outboundLinks/);
    expect(() => plausibleConfig({ domain: "example.com", fileDownloads: ["pdf"] as never })).toThrow(/fileDownloads/);
    expect(() => plausibleConfig({ domain: "example.com", customProperties: { nested: {} } as never })).toThrow(
      /customProperties/,
    );
    expect(() => plausibleConfig({ domain: "example.com", customProperties: "a.b" })).toThrow(/customProperties/);
    expect(() => plausibleConfig({ domain: "example.com", transformRequest: "" })).toThrow(/transformRequest/);
    // JSON would drop a function without a word, so the integration has to refuse it.
    expect(() => plausibleConfig({ domain: "example.com", transformRequest: (() => null) as never })).toThrow(
      /startPlausible/,
    );
  });
});
