import { describe, expect, it, vi } from "vitest";
import type { ThemeToggleOptions } from "../src/astro/integration";
import themeToggleIntegration from "../src/astro/integration";
import { defaultThemes } from "../src/theme-config";
import type { ThemeConfig } from "../src/types";

/** Minimal stand-in for Astro's integration logger. */
function fakeLogger() {
  return { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), label: "test", fork: vi.fn() };
}

/** Run astro:config:setup and report what, if anything, was injected. */
function runSetup(options?: ThemeToggleOptions) {
  const logger = fakeLogger();
  const injectScript = vi.fn();
  // biome-ignore lint/suspicious/noExplicitAny: partial Astro hook context
  (themeToggleIntegration(options).hooks["astro:config:setup"] as any)({ logger, injectScript });
  const script = injectScript.mock.calls[0]?.[1] as string | undefined;
  return { logger, injectScript, script };
}

describe("ThemeToggle Astro Integration", () => {
  it("should export integration function", () => {
    expect(themeToggleIntegration).toBeDefined();
    expect(typeof themeToggleIntegration).toBe("function");
  });

  it("should return valid Astro integration", () => {
    const result = themeToggleIntegration();
    expect(result.name).toBe("@sjohansson/astro-theme-toggle");
    expect(result.hooks).toBeDefined();
    expect(result.hooks["astro:config:setup"]).toBeDefined();
    expect(result.hooks["astro:config:done"]).toBeDefined();
  });

  it("should accept options", () => {
    const result = themeToggleIntegration({ injectScript: true });
    expect(result.name).toBe("@sjohansson/astro-theme-toggle");
  });

  it("should work without options", () => {
    const result = themeToggleIntegration();
    expect(result.name).toBe("@sjohansson/astro-theme-toggle");
  });
});

describe("ThemeToggle Astro Integration hooks", () => {
  it("logs setup and injects nothing by default", () => {
    const { logger, injectScript } = runSetup();
    expect(logger.info).toHaveBeenCalledWith("Setting up Theme Toggle integration");
    expect(injectScript).not.toHaveBeenCalled();
  });

  it("injects the scheme-class FOUC script into head-inline when injectScript is set", () => {
    const { injectScript, script } = runSetup({ injectScript: true });
    expect(injectScript).toHaveBeenCalledTimes(1);
    expect(injectScript.mock.calls[0]?.[0]).toBe("head-inline");
    expect(script).toContain("theme-mode");
    // Inline (default) apply mode replays no data attributes.
    expect(script).not.toContain("theme-attr-name");
  });

  it("injects an attribute-replaying script for applyMode 'attribute'", () => {
    const { script } = runSetup({ injectScript: true, applyMode: "attribute" });
    expect(script).toContain("theme-attr-name");
    expect(script).toContain("data-theme");
  });

  it("injects an attribute-replaying script for applyMode 'both'", () => {
    const { script } = runSetup({ injectScript: true, applyMode: "both" });
    expect(script).toContain("theme-attr-name");
  });

  it("sets .dark before paint, except in pure attribute mode", () => {
    expect(runSetup({ injectScript: true }).script).toContain("'dark',s==='dark'");
    expect(runSetup({ injectScript: true, applyMode: "both" }).script).toContain("'dark',s==='dark'");
    expect(runSetup({ injectScript: true, applyMode: "attribute" }).script).not.toContain("'dark',s==='dark'");
  });

  it("honors a custom attributeName", () => {
    const { script } = runSetup({ injectScript: true, applyMode: "attribute", attributeName: "data-palette" });
    expect(script).toContain("data-palette");
  });

  it("disables companion attributes when attributeCompanions is false", () => {
    const { script } = runSetup({ injectScript: true, applyMode: "attribute", attributeCompanions: false });
    expect(script).toContain("p===null?false:");
  });

  it("keeps companion attributes on by default", () => {
    const { script } = runSetup({ injectScript: true, applyMode: "attribute" });
    expect(script).toContain("p===null?true:");
  });

  it("logs the config base on astro:config:done", () => {
    const logger = fakeLogger();
    // biome-ignore lint/suspicious/noExplicitAny: partial Astro hook context
    (themeToggleIntegration().hooks["astro:config:done"] as any)({ logger, config: { base: "/docs" } });
    expect(logger.info).toHaveBeenCalledWith("Theme Toggle integration configured");
    expect(logger.debug).toHaveBeenCalledWith("Config base: /docs");
  });
});

describe("the themes option", () => {
  const custom = { ...(defaultThemes[0] as ThemeConfig), id: "mine", family: "mine", label: "</script>" };

  it("registers the named families and the custom themes in order, and imports nothing else", () => {
    const { injectScript, script } = runSetup({ themes: ["kawaii", custom, "default"] });
    expect(injectScript).toHaveBeenCalledTimes(1);
    expect(injectScript.mock.calls[0]?.[0]).toBe("page");
    expect(script).toContain('import { kawaiiThemes } from "@sjohansson/astro-theme-toggle/themes/kawaii";');
    expect(script).toMatch(/registerThemes\(\[\.\.\.kawaiiThemes, \{"id":"mine".*\}, \.\.\.defaultThemes\]\);$/);
    expect(script).not.toContain("seventies");
    expect(script).not.toContain("</script>");
  });

  it("names every bundled family with an export that exists", async () => {
    const { script } = runSetup({ themes: ["default", "kawaii", "less-is-more", "seventies"] });
    const exported = { ...(await import("../src/core")), ...(await import("../src/themes")) };
    const names = [...(script ?? "").matchAll(/\.\.\.(\w+)/g)].map(([, name]) => name);
    expect(names).toHaveLength(4);
    for (const name of names) {
      expect(exported).toHaveProperty(name as string);
    }
  });

  it.each([
    [
      "an unknown name",
      "kawai",
      /"kawai", which is not a bundled family. Use default, kawaii, less-is-more, seventies/,
    ],
    ["a list", [custom], /Spread a list/],
    ["a theme without an id", { ...custom, id: "" }, /needs an `id`/],
    ["a theme without a scheme", { ...custom, scheme: undefined }, /\("mine"\) needs `scheme/],
    ["a theme without colors", { ...custom, colors: undefined }, /all of the colors/],
    ["a theme with a missing color", { ...custom, colors: { ...custom.colors, semantic: {} } }, /all of the colors/],
  ])("fails the build for %s", (_case, theme, message) => {
    expect(() => themeToggleIntegration({ themes: ["default", theme as ThemeConfig] })).toThrow(message);
  });
});
