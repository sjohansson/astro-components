import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { registerAll, type ThemeChangeDetail, type ThemeControllerElement } from "../src/core";

/** <theme-toggle> and <theme-controller> on one page: one stored choice, one look. */

const store = new Map<string, string>();
const root = () => document.documentElement;
const has = (name: string) => root().classList.contains(name);
const click = (selector: string) => document.querySelector<HTMLElement>(selector)?.click();
const controller = () => document.querySelector("theme-controller") as ThemeControllerElement;
const checkedScheme = () =>
  document.querySelector('[data-scheme-option][aria-checked="true"]')?.getAttribute("data-scheme-option");

const changes: ThemeChangeDetail[] = [];
const record = (event: CustomEvent<ThemeChangeDetail>) => changes.push(event.detail);

beforeAll(() => {
  Object.defineProperty(globalThis, "localStorage", {
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    },
    configurable: true,
  });
  registerAll();
});

beforeEach(() => {
  store.clear();
  changes.length = 0;
  for (const { name } of [...root().attributes]) {
    root().removeAttribute(name);
  }
  document.body.innerHTML = "";
  document.addEventListener("theme-change", record);
});

afterEach(() => {
  document.removeEventListener("theme-change", record);
});

describe("toggle and controller on one page", () => {
  it("moves the controller when the toggle is clicked", () => {
    document.body.innerHTML = "<theme-toggle></theme-toggle><theme-controller></theme-controller>";
    expect(checkedScheme()).toBe("system");
    click("theme-toggle button");
    expect(checkedScheme()).toBe("dark");
    expect([has("dark"), has("scheme-dark"), has("scheme-light")]).toEqual([true, true, false]);
  });

  it("moves the toggle when the controller changes", () => {
    document.body.innerHTML = "<theme-toggle></theme-toggle><theme-controller></theme-controller>";
    click('[data-scheme-option="dark"]');
    expect(has("dark")).toBe(true);
    expect(document.querySelector("theme-toggle .sun-icon")?.classList.contains("hidden")).toBe(true);
    click("theme-toggle button");
    expect(has("dark")).toBe(false);
    expect(checkedScheme()).toBe("light");
  });

  it("keeps two controllers in step on every axis", () => {
    document.body.innerHTML =
      '<theme-controller preset="full"></theme-controller><theme-controller preset="full"></theme-controller>';
    const [first, second] = document.querySelectorAll("theme-controller");
    first?.querySelector<HTMLElement>('[data-contrast-option="more"]')?.click();
    expect(second?.querySelector('[data-contrast-option="more"]')?.getAttribute("aria-checked")).toBe("true");
  });

  it("leaves the data attributes to a controller that sets them", () => {
    document.body.innerHTML =
      '<theme-controller apply-mode="attribute"></theme-controller><theme-toggle apply-mode="attribute"></theme-toggle>';
    click("theme-toggle button");
    expect(root().getAttribute("data-theme-scheme")).toBe("dark");
    expect(root().getAttribute("data-theme-family")).toBe("default");
  });
});

describe("the stored choice", () => {
  it("is shared across pages that use different elements", () => {
    document.body.innerHTML = "<theme-toggle></theme-toggle>";
    click("theme-toggle button");
    document.body.innerHTML = "<theme-controller></theme-controller>";
    expect(checkedScheme()).toBe("dark");

    click('[data-scheme-option="light"]');
    document.body.innerHTML = "<theme-toggle></theme-toggle>";
    expect(has("dark")).toBe(false);
  });

  it("is read from the key that earlier versions of the toggle wrote", () => {
    store.set("theme", "dark");
    document.body.innerHTML = "<theme-controller></theme-controller>";
    expect(checkedScheme()).toBe("dark");
  });

  it("clears the plain `theme` key when the theme follows the OS again", () => {
    document.body.innerHTML = "<theme-controller></theme-controller>";
    controller().setScheme("dark");
    expect(store.get("theme")).toBe("dark");
    controller().setScheme("system");
    expect(store.has("theme")).toBe(false);
    expect(store.get("theme-scheme")).toBe("system");
  });

  it("is not written before the visitor picks something", () => {
    document.body.innerHTML = "<theme-toggle></theme-toggle><theme-controller></theme-controller>";
    // The resolved colors are only a cache for the init script.
    expect([...store.keys()]).toEqual(["theme-resolved-colors"]);
  });

  it("ignores a value it does not know", () => {
    store.set("theme", "sepia");
    document.body.innerHTML = "<theme-controller></theme-controller>";
    expect(checkedScheme()).toBe("system");
  });
});

describe("theme-change", () => {
  it("fires once per click, with what was picked", () => {
    document.body.innerHTML = "<theme-toggle></theme-toggle><theme-controller></theme-controller>";
    expect(changes).toEqual([]);
    click("theme-toggle button");
    expect(changes).toEqual([{ source: document.querySelector("theme-toggle"), scheme: "dark" }]);
  });

  it("carries every axis from the controller", () => {
    document.body.innerHTML = "<theme-controller></theme-controller>";
    controller().setContrast("more");
    expect(changes).toEqual([
      { source: controller(), scheme: "system", contrast: "more", variation: "normal", family: "default" },
    ]);
  });
});

describe("a choice in another tab", () => {
  const storeElsewhere = (key: string, value: string) => {
    store.set(key, value);
    window.dispatchEvent(Object.assign(new Event("storage"), { key, newValue: value }));
  };

  it("is applied by both elements, without announcing it here", () => {
    document.body.innerHTML = '<theme-toggle></theme-toggle><theme-controller preset="full"></theme-controller>';
    storeElsewhere("theme-contrast", "more");
    storeElsewhere("theme-scheme", "dark");

    expect(has("dark")).toBe(true);
    expect(checkedScheme()).toBe("dark");
    expect(document.querySelector('[data-contrast-option="more"]')?.getAttribute("aria-checked")).toBe("true");
    expect(document.querySelector("theme-toggle .sun-icon")?.classList.contains("hidden")).toBe(true);
    expect(changes).toEqual([]);
  });

  it("ignores other keys, and stops with the element", () => {
    document.body.innerHTML = "<theme-toggle></theme-toggle>";
    store.set("theme-scheme", "dark");
    storeElsewhere("cart", "1");
    expect(has("dark")).toBe(false);
    document.body.innerHTML = "";
    storeElsewhere("theme-scheme", "dark");
    expect(has("dark")).toBe(false);
  });
});
