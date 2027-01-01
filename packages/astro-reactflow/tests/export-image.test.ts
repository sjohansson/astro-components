import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exportDiagram, exportFileName } from "../src/export-image";

const toPng = vi.fn();
const toSvg = vi.fn();

vi.mock("html-to-image", () => ({
  toPng: (...args: unknown[]) => toPng(...args),
  toSvg: (...args: unknown[]) => toSvg(...args),
}));

const bounds = { x: -50, y: 20, width: 600, height: 400 };

/** What the exporter saw: the copy is gone from the page once the export is done. */
let exported: { html: HTMLElement; connected: boolean; hidden: string | null | undefined };

const wrapper = (): HTMLElement => document.querySelector<HTMLElement>(".reactflow-wrapper") as HTMLElement;
const pane = (): HTMLElement => document.querySelector<HTMLElement>(".reactflow-pane") as HTMLElement;

const run = () => exportDiagram({ pane: pane(), bounds, format: "png", fallbackBackground: "#ffffff" });

beforeEach(() => {
  document.head.innerHTML = "<style>.react-flow__edge-path { stroke: rgb(1, 2, 3); }</style>";
  document.body.innerHTML = `
    <div class="reactflow-wrapper" style="background-color: rgb(9, 9, 9)">
      <div class="reactflow-pane">
        <div class="react-flow">
          <div class="react-flow__viewport" style="transform: translate(5px, 5px) scale(0.5)">
            <svg><path class="react-flow__edge-path" d="M0 0L1 1"></path></svg>
          </div>
          <div class="react-flow__panel react-flow__controls"></div>
          <div class="react-flow__panel react-flow__minimap"></div>
          <div class="react-flow__panel react-flow__attribution">React Flow</div>
        </div>
      </div>
    </div>`;
  const capture = (data: string) => async (element: HTMLElement) => {
    exported = {
      html: element.cloneNode(true) as HTMLElement,
      connected: element.isConnected,
      hidden: element.parentElement?.getAttribute("aria-hidden"),
    };
    return data;
  };
  toPng.mockReset().mockImplementation(capture("data:png"));
  toSvg.mockReset().mockImplementation(capture("data:svg"));
});

afterEach(() => {
  document.head.innerHTML = "";
  document.body.innerHTML = "";
});

describe("exportDiagram", () => {
  it("uses the exporter for the format", async () => {
    expect(await run()).toBe("data:png");
    expect(await exportDiagram({ pane: pane(), bounds, format: "svg", fallbackBackground: "#fff" })).toBe("data:svg");
  });

  it("leaves out the controls and minimap but keeps the attribution", async () => {
    await run();
    expect(exported.html.querySelector(".react-flow__controls")).toBeNull();
    expect(exported.html.querySelector(".react-flow__minimap")).toBeNull();
    expect(exported.html.querySelector(".react-flow__attribution")).not.toBeNull();
  });

  it("writes stylesheet edge styles inline, which html-to-image drops inside an svg", async () => {
    await run();
    const path = exported.html.querySelector<SVGElement>(".react-flow__edge-path");
    expect(path?.style.getPropertyValue("stroke")).toBe("rgb(1, 2, 3)");
  });

  it("moves the copy to the top left of the nodes at 100% zoom", async () => {
    await run();
    expect(exported.html.style.width).toBe("680px");
    expect(exported.html.style.height).toBe("480px");
    expect(exported.html.querySelector<HTMLElement>(".react-flow__viewport")?.style.transform).toBe(
      "translate(90px, 20px) scale(1)",
    );
  });

  it("does not change the visible diagram and removes the copy", async () => {
    const before = wrapper().outerHTML;
    await run();
    expect(exported.connected).toBe(true);
    expect(exported.hidden).toBe("true");
    expect(wrapper().outerHTML).toBe(before);
  });

  it("removes the copy when the export fails", async () => {
    const before = wrapper().outerHTML;
    toPng.mockRejectedValue(new Error("canvas tainted"));
    await expect(run()).rejects.toThrow("canvas tainted");
    expect(wrapper().outerHTML).toBe(before);
  });

  it("uses the wrapper background, or the fallback without one", async () => {
    await run();
    expect(toPng.mock.calls[0]?.[1]).toMatchObject({ backgroundColor: "rgb(9, 9, 9)" });
    wrapper().removeAttribute("style");
    await run();
    expect(toPng.mock.calls[1]?.[1]).toMatchObject({ backgroundColor: "#ffffff" });
  });
});

describe("exportFileName", () => {
  it.each([
    [undefined, "diagram.png"],
    ["", "diagram.png"],
    ["!!", "diagram.png"],
    ["  My Flow!  ", "my-flow.png"],
    ["Över & out", "över-out.png"],
  ])("turns %j into %s", (title, expected) => {
    expect(exportFileName(title, "png")).toBe(expected);
  });
});
