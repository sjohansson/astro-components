import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThemeControllerElement } from "../src/core";
import { defaultThemes } from "../src/theme-config";
import { kawaiiThemes } from "../src/themes/kawaii";
import { seventiesThemes } from "../src/themes/seventies";

const store = new Map<string, string>();
const root = () => document.documentElement;

/** Themes stay registered for the life of the page, so every test gets the modules anew, and the elements a new name. */
let core: typeof import("../src/core");
let run = 0;
let controllerTag = "";
let previewTag = "";

const mount = (tag: string, attributes = ""): HTMLElement => {
  document.body.innerHTML = `<${tag} ${attributes}></${tag}>`;
  return document.body.firstElementChild as HTMLElement;
};
const offered = (element: HTMLElement) => (element as ThemeControllerElement).getFamilies().map(({ id }) => id);
const background = () => root().style.getPropertyValue("--theme-bg-primary");
const storedBackground = () =>
  JSON.parse(store.get("theme-resolved-colors") ?? "null")?.vars["--theme-bg-primary"] as string | undefined;
const primary = (themes: typeof defaultThemes, id: string) =>
  themes.find((theme) => theme.id === id)?.colors.background.primary;

function loading(state: DocumentReadyState): void {
  vi.spyOn(document, "readyState", "get").mockReturnValue(state);
}

beforeEach(async () => {
  Object.defineProperty(globalThis, "localStorage", {
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    },
    configurable: true,
  });
  store.clear();
  document.body.innerHTML = "";
  root().removeAttribute("style");
  root().removeAttribute("class");
  vi.resetModules();
  core = await import("../src/core");
  run += 1;
  controllerTag = `theme-controller-${run}`;
  previewTag = `theme-preview-${run}`;
  customElements.define(controllerTag, core.ThemeControllerElement);
  customElements.define(previewTag, core.ThemePreviewElement);
});

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("registerThemes", () => {
  it("adds themes, and replaces one with the same id in its place", () => {
    core.registerThemes(kawaiiThemes);
    const [first] = kawaiiThemes;
    const changed = { ...first, label: "Changed" } as (typeof kawaiiThemes)[number];
    core.registerThemes([...seventiesThemes, changed]);

    const registered = core.getRegisteredThemes();
    expect(registered).toHaveLength(kawaiiThemes.length + seventiesThemes.length);
    expect(registered[0]).toBe(changed);
  });
});

describe("the themes of an element", () => {
  it("are the defaults when none are registered", () => {
    expect(offered(mount(controllerTag))).toEqual(["default"]);
  });

  it("are the registered ones, and the attribute wins over them", () => {
    core.registerThemes([...kawaiiThemes, ...seventiesThemes]);
    expect(offered(mount(controllerTag))).toEqual(["kawaii", "seventies"]);
    expect(offered(mount(controllerTag, `themes='${JSON.stringify(defaultThemes)}'`))).toEqual(["default"]);
  });

  it("are picked and ordered by families, which family wins over", () => {
    core.registerThemes([...defaultThemes, ...kawaiiThemes, ...seventiesThemes]);
    expect(offered(mount(controllerTag, 'families="seventies default"'))).toEqual(["seventies", "default"]);
    expect(offered(mount(controllerTag, 'families="seventies default" family="kawaii"'))).toEqual(["kawaii"]);
  });

  it("leave out unknown families with a warning, and are all there when nothing is left", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    core.registerThemes([...defaultThemes, ...kawaiiThemes]);
    expect(offered(mount(controllerTag, 'families="nope kawaii"'))).toEqual(["kawaii"]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"nope"'));
    expect(offered(mount(controllerTag, 'families="nope"'))).toEqual(["default", "kawaii"]);
  });

  it("show in the preview, also when they come later", () => {
    const preview = mount(previewTag);
    expect(preview.querySelectorAll(".tp-theme-card")).toHaveLength(defaultThemes.length);
    core.registerThemes([...kawaiiThemes, ...seventiesThemes]);
    expect(preview.querySelectorAll(".tp-family-name")).toHaveLength(2);
    preview.setAttribute("families", "kawaii");
    expect(preview.querySelectorAll(".tp-theme-card")).toHaveLength(kawaiiThemes.length);
  });
});

describe("themes that are registered after the element connected", () => {
  it("keep the menu open and the focus where it was", () => {
    const element = mount(controllerTag);
    element.querySelector<HTMLElement>("[data-theme-trigger]")?.click();
    element.querySelector<HTMLElement>('[data-scheme-option="dark"]')?.focus();
    core.registerThemes([...defaultThemes, ...kawaiiThemes]);

    expect(element.querySelector(".theme-panel")?.classList.contains("open")).toBe(true);
    expect((document.activeElement as HTMLElement).dataset["schemeOption"]).toBe("dark");
    expect(offered(element)).toEqual(["default", "kawaii"]);
  });

  it("leave no class behind of a theme that is not in the list any more", () => {
    mount(controllerTag);
    expect(root().classList.contains("theme-light")).toBe(true);
    core.registerThemes(kawaiiThemes);
    expect([...root().classList].filter((name) => /^(theme|family)-/.test(name))).toEqual([
      "theme-kawaii-light",
      "family-kawaii",
    ]);
  });

  it("do not change the stored choice, or what the init script put on the page", () => {
    store.set("theme-family", "kawaii");
    store.set("theme-resolved-colors", JSON.stringify({ scheme: "light", vars: { "--theme-bg-primary": "#abcdef" } }));
    core.initTheme();
    loading("interactive");

    const element = mount(controllerTag) as ThemeControllerElement;
    expect(background()).toBe("#abcdef");
    expect(storedBackground()).toBe("#abcdef");

    // Picking something in that time does not lose the family either.
    element.setScheme("dark");
    expect(store.get("theme-family")).toBe("kawaii");

    core.registerThemes([...defaultThemes, ...kawaiiThemes]);
    expect(background()).toBe(primary(kawaiiThemes, "kawaii-dark"));
    expect(storedBackground()).toBe(primary(kawaiiThemes, "kawaii-dark"));
    expect(store.get("theme-family")).toBe("kawaii");
  });

  it("are given up on when the page has loaded without them", () => {
    store.set("theme-family", "kawaii");
    loading("interactive");
    mount(controllerTag);
    expect(background()).toBe("");

    loading("complete");
    window.dispatchEvent(new Event("load"));
    expect(background()).toBe(primary(defaultThemes, "light"));
  });

  it("are not waited for when the element only needs the default themes", () => {
    loading("interactive");
    mount(controllerTag, 'families="default"');
    expect(background()).toBe(primary(defaultThemes, "light"));
  });
});
