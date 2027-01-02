import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { registerAll, type ThemeControllerElement } from "../src/core";
import { defaultThemes } from "../src/theme-config";

const store = new Map<string, string>();
const LIGHT = "(prefers-color-scheme: light)";
const DARK = "(prefers-color-scheme: dark)";
const background = (id: string) => defaultThemes.find((theme) => theme.id === id)?.colors.background.primary;

const colorScheme = () => document.documentElement.style.getPropertyValue("color-scheme");
const metas = () => [...document.head.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
const media = () => metas().map((meta) => meta.getAttribute("media"));
const colors = () => metas().map((meta) => meta.content);
const controller = () => document.querySelector("theme-controller") as ThemeControllerElement;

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
  document.body.innerHTML = "";
  document.head.innerHTML = "";
  document.documentElement.removeAttribute("style");
  store.clear();
});

describe("color-scheme on <html>", () => {
  it("follows the toggle", () => {
    document.body.innerHTML = "<theme-toggle></theme-toggle>";
    expect(colorScheme()).toBe("light");
    document.querySelector("button")?.click();
    expect(colorScheme()).toBe("dark");
  });

  it("follows the controller, also in attribute mode", () => {
    document.body.innerHTML = '<theme-controller apply-mode="attribute"></theme-controller>';
    controller().setScheme("dark");
    expect(colorScheme()).toBe("dark");
  });
});

describe("theme-color tags of the site, one per scheme", () => {
  beforeEach(() => {
    document.head.innerHTML =
      `<meta name="theme-color" media="${LIGHT}" content="#fff"><meta name="theme-color" media="${DARK}" content="#111">` +
      '<meta name="theme-color" media="print" content="#222"><meta name="theme-color" content="#333">';
  });

  it("are left to the OS until the visitor picks a scheme", () => {
    document.body.innerHTML = "<theme-toggle></theme-toggle>";
    expect(media()).toEqual([LIGHT, DARK, "print", null]);
  });

  it("follow the scheme that was picked, and the OS again after that", () => {
    document.body.innerHTML = "<theme-controller></theme-controller>";
    controller().setScheme("dark");
    expect(media()).toEqual(["not all", "all", "print", null]);
    controller().setScheme("light");
    expect(media()).toEqual(["all", "not all", "print", null]);
    controller().setScheme("system");
    expect(media()).toEqual([LIGHT, DARK, "print", null]);
  });

  it("follow the toggle", () => {
    document.body.innerHTML = "<theme-toggle></theme-toggle>";
    document.querySelector("button")?.click();
    expect(media().slice(0, 2)).toEqual(["not all", "all"]);
  });
});

describe("<theme-controller theme-color>", () => {
  it("adds no tag without the attribute", () => {
    document.body.innerHTML = "<theme-controller></theme-controller>";
    expect(metas()).toHaveLength(0);
  });

  it("puts the background of the theme in a tag before those of the site", () => {
    document.head.innerHTML = '<meta name="theme-color" content="#123456">';
    document.body.innerHTML = "<theme-controller theme-color></theme-controller>";
    expect(colors()).toEqual([background("light"), "#123456"]);
    controller().setScheme("dark");
    expect(colors()).toEqual([background("dark"), "#123456"]);
  });

  it("puts the tag back after a view transition replaced <head>", () => {
    document.body.innerHTML = "<theme-controller theme-color></theme-controller>";
    document.head.innerHTML = "";
    document.dispatchEvent(new Event("astro:after-swap"));
    expect(colors()).toEqual([background("light")]);
  });

  it("removes the tag with the attribute, and with the element", () => {
    document.body.innerHTML = "<theme-controller theme-color></theme-controller>";
    controller().removeAttribute("theme-color");
    expect(metas()).toHaveLength(0);
    controller().setAttribute("theme-color", "");
    expect(metas()).toHaveLength(1);
    controller().remove();
    expect(metas()).toHaveLength(0);
  });
});
