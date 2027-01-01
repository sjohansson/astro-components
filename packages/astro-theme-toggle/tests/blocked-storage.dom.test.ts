import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { registerAll } from "../src/core";

/** Browsers throw from the `localStorage` getter itself when the visitor blocks site data. */
const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

const root = () => document.documentElement;
const click = (selector: string) => document.querySelector<HTMLElement>(selector)?.click();

beforeAll(() => {
  Object.defineProperty(globalThis, "localStorage", {
    get() {
      throw new DOMException("Access is denied for this document.", "SecurityError");
    },
    configurable: true,
  });
  registerAll();
});

afterAll(() => {
  if (original) {
    Object.defineProperty(globalThis, "localStorage", original);
  }
});

beforeEach(() => {
  document.body.innerHTML = "";
  root().className = "";
});

describe("with localStorage blocked", () => {
  it("<theme-toggle> toggles there and back", () => {
    document.body.innerHTML = "<theme-toggle></theme-toggle>";
    const before = root().classList.contains("dark");
    click("theme-toggle button");
    expect(root().classList.contains("dark")).toBe(!before);
    click("theme-toggle button");
    expect(root().classList.contains("dark")).toBe(before);
  });

  it("<theme-toggle> works in attribute mode", () => {
    document.body.innerHTML = '<theme-toggle apply-mode="attribute"></theme-toggle>';
    expect(root().getAttribute("data-theme")).toMatch(/^(light|dark)$/);
  });

  it("<theme-controller> opens its panel and applies a choice", () => {
    document.body.innerHTML = '<theme-controller apply-mode="both"></theme-controller>';
    click("[data-theme-trigger]");
    expect(document.querySelector(".theme-panel")?.classList.contains("open")).toBe(true);
    click('[data-scheme-option="dark"]');
    expect(root().classList.contains("scheme-dark")).toBe(true);
    // A view transition re-reads the stored preferences; the choice must survive it.
    document.dispatchEvent(new Event("astro:after-swap"));
    expect(root().classList.contains("scheme-dark")).toBe(true);
  });
});
