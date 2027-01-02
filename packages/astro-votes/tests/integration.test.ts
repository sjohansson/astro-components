import { pathToFileURL } from "node:url";
import type { Plugin } from "vite";
import { describe, expect, it, vi } from "vitest";
import votesIntegration, { clientScript, STYLES_ID } from "../src/integration";
import { VOTE_BUTTONS_STYLES } from "../src/styles";

function runSetup(integration: ReturnType<typeof votesIntegration>) {
  const injectScript = vi.fn();
  const updateConfig = vi.fn();
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), label: "test", fork: vi.fn() };
  // biome-ignore lint/suspicious/noExplicitAny: partial Astro hook context
  (integration.hooks["astro:config:setup"] as any)({
    config: { root: pathToFileURL(`${process.cwd()}/`) },
    injectScript,
    updateConfig,
    logger,
  });
  return { injectScript, updateConfig };
}

describe("votes integration", () => {
  it("injects a page script that configures and registers the element", () => {
    const { injectScript } = runSetup(votesIntegration());
    expect(injectScript).toHaveBeenCalledWith("page", clientScript());
    expect(clientScript()).toContain('configureVotes({ transport: "umami", eventName: "vote" });');
    expect(clientScript()).toContain("registerVoteButtons({ injectStyles: false });");
  });

  it("passes options through", () => {
    const { injectScript } = runSetup(votesIntegration({ transport: "none", eventName: "rating" }));
    const page = injectScript.mock.calls.find(([stage]) => stage === "page");
    expect(page?.[1]).toContain('transport: "none", eventName: "rating"');
  });

  it("bundles the styles at build time, so server-rendered buttons are styled without JavaScript", () => {
    const { injectScript, updateConfig } = runSetup(votesIntegration());
    expect(injectScript).toHaveBeenCalledWith("page-ssr", `import "${STYLES_ID}";`);
    const plugin = updateConfig.mock.calls[0]?.[0].vite.plugins[0] as Plugin;
    const resolveId = plugin.resolveId as (id: string) => string | undefined;
    const load = plugin.load as (id: string) => string | undefined;
    const resolved = resolveId(STYLES_ID);
    expect(load(resolved ?? "")).toBe(VOTE_BUTTONS_STYLES);
    expect(resolveId("other.css")).toBeUndefined();
    expect(load("other.css")).toBeUndefined();
  });

  it("leaves the styles out when asked", () => {
    const { injectScript, updateConfig } = runSetup(votesIntegration({ styles: false }));
    expect(updateConfig).not.toHaveBeenCalled();
    expect(injectScript.mock.calls.map(([stage]) => stage)).toEqual(["page"]);
  });

  it("rejects bad options", () => {
    // biome-ignore lint/suspicious/noExplicitAny: deliberately invalid option
    expect(() => votesIntegration({ transport: "ga" as any })).toThrow(/Unknown transport/);
    expect(() => votesIntegration({ eventName: 'x"; alert(1); "' })).toThrow(/eventName/);
  });
});
