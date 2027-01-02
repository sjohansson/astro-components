// @vitest-environment node
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it, vi } from "vitest";
import updateNotice, { type UpdateNoticeOptions } from "../src/integration";

function setup(options?: UpdateNoticeOptions, { command = "build", base = "/" } = {}) {
  const integration = updateNotice(options);
  const injectScript = vi.fn();
  // biome-ignore lint/suspicious/noExplicitAny: partial Astro hook context
  const hooks = integration.hooks as any;
  hooks["astro:config:setup"]({ command, config: { base }, injectScript, logger: { debug: vi.fn() } });
  const script = (stage: string): string | undefined => injectScript.mock.calls.find(([at]) => at === stage)?.[1];
  const check = /startUpdateCheck\((.*)\);/.exec(script("page") ?? "")?.[1];
  return { hooks, script, check: check ? JSON.parse(check) : undefined };
}

describe("update notice integration", () => {
  it("loads on the server", async () => {
    expect(typeof HTMLElement).toBe("undefined");
    expect(typeof (await import("../src/index")).registerUpdateNotice).toBe("function");
  });

  it("gives pages and the version file the same version", async () => {
    const { hooks, check, script } = setup();
    expect(script("page")).toContain("registerUpdateNotice();");
    expect(check).toEqual({ version: expect.stringMatching(/./), url: "/update-notice.json" });

    const dir = await mkdtemp(join(tmpdir(), "update-notice-"));
    await hooks["astro:build:done"]({ dir: pathToFileURL(dir + sep) });
    expect(JSON.parse(await readFile(join(dir, "update-notice.json"), "utf8"))).toEqual({ version: check.version });
    await rm(dir, { recursive: true });
  });

  it("passes the options on and respects the base path", () => {
    const options = { version: "f61f9f0", interval: 0, reloadOnNavigation: false };
    const expected = { ...options, url: "/docs/update-notice.json" };
    expect(setup(options, { base: "/docs" }).check).toEqual(expected);
    expect(setup(options, { base: "/docs/" }).check).toEqual(expected);
  });

  it.each(["build", "dev"])("leaves the styles out when asked to in %s", (command) => {
    expect(setup({}, { command }).script("page")).toContain("registerUpdateNotice();");
    expect(setup({ styles: false }, { command }).script("page")).toContain("registerUpdateNotice({ styles: false });");
  });

  it("only registers the element in dev", () => {
    const { check, script } = setup({}, { command: "dev" });
    expect(script("page")).toContain("registerUpdateNotice();");
    expect(check).toBeUndefined();
  });

  it.each([{ version: "" }, { interval: -1 }, { interval: Number.NaN }])("rejects %o", (options) => {
    expect(() => updateNotice(options)).toThrow("[@sjohansson/astro-update-notice]");
  });
});
