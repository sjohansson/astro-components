import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerUpdateNotice, startUpdateCheck, type UpdateCheck, UpdateNoticeElement } from "../src/index";

let update: UpdateCheck;

beforeEach(() => {
  registerUpdateNotice();
  registerUpdateNotice();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ version: "b" })),
  );
  update = startUpdateCheck({ version: "a", url: "/update-notice.json" });
});

afterEach(() => {
  update.stop();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function mount(attributes = "") {
  document.body.innerHTML = `<update-notice ${attributes}></update-notice>`;
  const element = document.querySelector("update-notice") as UpdateNoticeElement;
  const button = (name: string) => element.querySelector(`[data-update-${name}]`) as HTMLButtonElement;
  return { element, status: () => element.querySelector('[role="status"]')?.textContent, button };
}

describe("<update-notice>", () => {
  it("is empty for screen readers and the keyboard until there is an update", async () => {
    const { element, status, button } = mount();
    expect(element).toBeInstanceOf(UpdateNoticeElement);
    expect(status()).toBe("");
    expect(button("reload").hidden).toBe(true);

    await update.check();
    expect(element.open).toBe(true);
    expect(status()).toBe("A new version of this site is available.");
    expect(button("reload").hidden).toBe(false);
  });

  it("reloads only when asked", async () => {
    const reload = vi.spyOn(window.location, "reload").mockImplementation(() => {});
    const { element, button } = mount();
    await update.check();
    element.querySelector("p")?.click();
    expect(reload).not.toHaveBeenCalled();
    button("reload").click();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("stays dismissed when a view transition replaces it", async () => {
    const { element, button } = mount();
    await update.check();
    button("dismiss").click();
    expect(element.open).toBe(false);
    expect(mount().element.open).toBe(false);
  });

  it("opens on a page that is swapped in after the update was found", async () => {
    await update.check();
    expect(mount().element.open).toBe(true);
  });

  it("shows its labels as text, and follows changes", () => {
    const { element, status, button } = mount('open message="Ny &lt;b&gt;version" reload-label="Ladda &lt;b&gt;om"');
    expect(status()).toBe("Ny <b>version");
    expect(button("reload").textContent).toBe("Ladda <b>om");
    element.setAttribute("dismiss-label", 'St"äng');
    expect(button("dismiss").getAttribute("aria-label")).toBe('St"äng');
    expect(status()).toBe("Ny <b>version");
    expect(element.querySelector("b")).toBeNull();
  });

  it("adds its styles once, and not when asked not to", () => {
    expect(document.adoptedStyleSheets).toHaveLength(1);
    vi.spyOn(customElements, "get").mockReturnValue(undefined);
    const define = vi.spyOn(customElements, "define").mockImplementation(() => {});
    registerUpdateNotice({ styles: false });
    expect(define).toHaveBeenCalledTimes(1);
    expect(document.adoptedStyleSheets).toHaveLength(1);
  });

  it("stops listening once removed", async () => {
    const { element } = mount();
    element.remove();
    await update.check();
    expect(element.open).toBe(false);
  });
});
