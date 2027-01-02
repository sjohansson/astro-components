import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { generateThemeInitScript, initTheme, registerAll, type ThemeInitScriptOptions } from "../src/core";

/**
 * The init script has to leave <html> as the elements will set it, or the page
 * flashes. These tests compare the two, and initTheme() with the inline script.
 */

const store = new Map<string, string>();
const os = { dark: false, contrast: false };
const root = () => document.documentElement;

const resetRoot = () => {
  for (const { name } of [...root().attributes]) {
    root().removeAttribute(name);
  }
};

/** Everything a stylesheet can see on <html>. */
const look = () => ({
  attributes: Object.fromEntries(
    [...root().attributes].filter(({ name }) => name.startsWith("data-")).map(({ name, value }) => [name, value]),
  ),
  dark: root().classList.contains("dark"),
  schemes: [...root().classList].filter((name) => name.startsWith("scheme-")),
  colorScheme: root().style.getPropertyValue("color-scheme"),
  background: root().style.getPropertyValue("--theme-bg-primary"),
});

const runInline = (options?: ThemeInitScriptOptions) => {
  new Function(generateThemeInitScript(options))();
};

beforeAll(() => {
  Object.defineProperty(globalThis, "localStorage", {
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    },
    configurable: true,
  });
  Object.defineProperty(window, "matchMedia", {
    value: (query: string) => ({
      matches: query.includes("contrast") ? os.contrast : os.dark,
      addEventListener() {},
      removeEventListener() {},
    }),
    configurable: true,
  });
  registerAll();
});

beforeEach(() => {
  store.clear();
  os.dark = false;
  os.contrast = false;
  document.body.innerHTML = "";
  resetRoot();
});

describe("a reload looks the same before and after the elements load", () => {
  const cases: { name: string; html: string; pick?: string; options: ThemeInitScriptOptions }[] = [
    { name: "toggle, nothing picked", html: "<theme-toggle></theme-toggle>", options: {} },
    { name: "toggle, clicked", html: "<theme-toggle></theme-toggle>", pick: "theme-toggle button", options: {} },
    {
      name: "toggle in attribute mode, clicked",
      html: '<theme-toggle apply-mode="attribute"></theme-toggle>',
      pick: "theme-toggle button",
      options: { applyAttribute: true, darkClass: false },
    },
    { name: "controller, nothing picked", html: "<theme-controller></theme-controller>", options: {} },
    {
      name: "controller, dark",
      html: "<theme-controller></theme-controller>",
      pick: '[data-scheme-option="dark"]',
      options: {},
    },
    {
      name: "controller, high contrast",
      html: '<theme-controller preset="full" apply-mode="both"></theme-controller>',
      pick: '[data-contrast-option="more"]',
      options: { applyAttribute: true },
    },
  ];

  for (const dark of [false, true]) {
    it.each(cases)(`OS ${dark ? "dark" : "light"}: $name`, ({ html, pick, options }) => {
      os.dark = dark;
      document.body.innerHTML = html;
      if (pick) {
        document.querySelector<HTMLElement>(pick)?.click();
      }
      const settled = look();
      document.body.innerHTML = "";

      resetRoot();
      runInline(options);
      expect(look()).toEqual(settled);

      resetRoot();
      initTheme(options);
      expect(look()).toEqual(settled);
    });
  }
});

describe("stored colors", () => {
  it("are skipped when the OS has switched since", () => {
    document.body.innerHTML = "<theme-controller></theme-controller>";
    document.body.innerHTML = "";
    os.dark = true;
    resetRoot();
    runInline();
    expect(look()).toMatchObject({ dark: true, background: "" });
    initTheme();
    expect(look()).toMatchObject({ dark: true, background: "" });
  });

  it("are skipped when the OS contrast has changed since", () => {
    document.body.innerHTML = "<theme-controller></theme-controller>";
    document.body.innerHTML = "";
    os.contrast = true;
    resetRoot();
    runInline();
    expect(look().background).toBe("");
    initTheme();
    expect(look().background).toBe("");
  });

  it("are dropped by the toggle on a page without a controller", () => {
    document.body.innerHTML = "<theme-controller></theme-controller>";
    document.body.innerHTML = "";
    resetRoot();
    runInline();
    expect(look().background).not.toBe("");
    document.body.innerHTML = "<theme-toggle></theme-toggle>";
    expect(look().background).toBe("");
  });

  it("are not kept in attribute mode", () => {
    document.body.innerHTML = "<theme-controller></theme-controller>";
    document.body.innerHTML = '<theme-controller apply-mode="attribute"></theme-controller>';
    expect(store.has("theme-resolved-colors")).toBe(false);
  });
});

it("replays an id that names the scheme for the current OS scheme", () => {
  document.body.innerHTML = '<theme-toggle apply-mode="attribute"></theme-toggle>';
  document.body.innerHTML = "";
  os.dark = true;
  resetRoot();
  runInline({ applyAttribute: true });
  expect(root().getAttribute("data-theme")).toBe("dark");
});
