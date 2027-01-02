import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Plugin } from "vite";
import { describe, expect, it, vi } from "vitest";
import versionNoteIntegration, { CLIENT_SCRIPT, STYLES_ID } from "../src/integration";
import { VERSION_NOTE_STYLES } from "../src/styles";

function runSetup(integration: ReturnType<typeof versionNoteIntegration>) {
  const injectScript = vi.fn();
  const updateConfig = vi.fn();
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), label: "test", fork: vi.fn() };
  // biome-ignore lint/suspicious/noExplicitAny: partial Astro hook context
  (integration.hooks["astro:config:setup"] as any)({
    config: { root: pathToFileURL(`${resolve("site")}/`) },
    injectScript,
    updateConfig,
    logger,
  });
  return { injectScript, updateConfig };
}

describe("version note integration", () => {
  it("is named after the package", () => {
    expect(versionNoteIntegration().name).toBe("@sjohansson/astro-version-note");
  });

  it("registers the element without runtime style injection", () => {
    const { injectScript } = runSetup(versionNoteIntegration());

    expect(injectScript).toHaveBeenCalledWith("page", CLIENT_SCRIPT);
    expect(CLIENT_SCRIPT).toContain('from "@sjohansson/astro-version-note"');
    expect(CLIENT_SCRIPT).toContain("registerVersionNote({ injectStyles: false });");
  });

  it("bundles the default styles through a virtual module", () => {
    const { injectScript, updateConfig } = runSetup(versionNoteIntegration());

    expect(injectScript).toHaveBeenCalledWith("page-ssr", `import "${STYLES_ID}";`);
    const plugin = updateConfig.mock.calls[0]?.[0].vite.plugins[0] as Plugin;
    const resolveId = plugin.resolveId as (id: string) => string | undefined;
    const load = plugin.load as (id: string) => string | undefined;
    const resolved = resolveId(STYLES_ID);
    expect(resolved).toBe(`\0${STYLES_ID}`);
    expect(load(resolved ?? "")).toBe(VERSION_NOTE_STYLES);
    expect(resolveId("other.css")).toBeUndefined();
  });

  it("adds the styles to pages that other integrations inject", () => {
    const integration = versionNoteIntegration();
    const { updateConfig } = runSetup(integration);
    const routes = [
      { type: "page", origin: "external", entrypoint: "../node_modules/starlight/index.astro" },
      { type: "page", origin: "project", entrypoint: "src/pages/index.astro" },
      { type: "endpoint", origin: "external", entrypoint: "../node_modules/starlight/data.js" },
    ];
    // biome-ignore lint/suspicious/noExplicitAny: partial Astro hook context
    (integration.hooks["astro:routes:resolved"] as any)({ routes });

    const plugins: Plugin[] = updateConfig.mock.calls.flatMap(([update]) => update.vite.plugins);
    // biome-ignore lint/suspicious/noExplicitAny: the hooks are plain functions here
    const plugin = plugins.find((candidate) => candidate.transform) as any;
    const run = (path: string, ssr = true) =>
      plugin.transform("code", resolve(path).replaceAll("\\", "/"), { ssr })?.code;
    const code = run("node_modules/starlight/index.astro");
    const id = /^import "(.+)";code$/.exec(code)?.[1];
    expect(plugin.load(plugin.resolveId(id))).toBe(`import "${STYLES_ID}";`);
    expect(run("node_modules/starlight/index.astro", false)).toBeUndefined();
    expect(run("node_modules/starlight/data.js")).toBeUndefined();
    expect(run("site/src/pages/index.astro")).toBeUndefined();
  });

  it("leaves the styles out when asked", () => {
    const { injectScript, updateConfig } = runSetup(versionNoteIntegration({ styles: false }));

    expect(updateConfig).not.toHaveBeenCalled();
    expect(injectScript).toHaveBeenCalledTimes(1);
    expect(injectScript).toHaveBeenCalledWith("page", CLIENT_SCRIPT);
  });
});
