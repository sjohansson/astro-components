// @vitest-environment node
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ReactFlowWrapper, {
  type DiagramEdge,
  type DiagramNode,
  type ReactFlowWrapperProps,
} from "../src/ReactFlowWrapper";
import { estimatePaneSize } from "../src/server-layout";

/** With the real React Flow, in Node: what ends up in the HTML of a page. */

const nodes: DiagramNode[] = [
  { id: "1", type: "input", label: "Start", position: { x: 0, y: 0 } },
  { id: "2", label: "Process", position: { x: 0, y: 100 }, width: 200, height: 60 },
  { id: "3", type: "output", label: "End", position: { x: 0, y: 200 }, style: { width: 100 } },
];
const edges: DiagramEdge[] = [
  { id: "a", source: "1", target: "2", type: "straight", label: "yes" },
  { id: "b", source: "2", target: "3", type: "straight", markerEnd: true },
];
const html = (props: Partial<ReactFlowWrapperProps> = {}) =>
  renderToString(<ReactFlowWrapper title="Flow" nodes={nodes} edges={edges} {...props} />);
const paths = (markup: string) =>
  [...markup.matchAll(/ d="([^"]+)"[^>]*class="react-flow__edge-path"/g)].map((m) => m[1]);

describe("the HTML from the server", () => {
  it("has every node, edge and label", () => {
    const markup = html({ description: "How it goes" });
    for (const text of ["Flow", "Start", "Process", "End", "yes", "How it goes"]) expect(markup).toContain(`>${text}<`);
    expect(markup).toContain('aria-label="Start to Process: yes"');
    expect(markup).toContain("react-flow__arrowhead");
  });

  it("draws the edges between the middle of the sides, for the size of each node", () => {
    // Half a handle, 3px, outside the node. The nodes are 150 by 40, 200 by 60, and 100 by 40.
    expect(paths(html())).toEqual(["M 75,43L 100,97", "M 100,163L 50,197"]);
  });

  it("gives a node the size from its props", () => {
    expect(html()).toMatch(/width:200px;height:60px[^>]*data-id="2"/);
  });

  it("leaves out what needs JavaScript to work", () => {
    const markup = html({ showMiniMap: true, enableExport: true });
    expect(markup).not.toContain("<button");
    expect(markup).not.toContain("react-flow__minimap");
  });

  it("has no tab stops in a static diagram", () => {
    expect(html()).not.toContain("tabindex");
    expect(html({ interactive: true })).toContain("tabindex");
  });

  it("leaves auto color mode to the CSS, and renders an explicit one", () => {
    expect(html()).toContain('data-color-mode="auto"');
    expect(html({ colorMode: "dark" })).toContain('data-color-mode="dark"');
  });

  it("fits the diagram to the expected size", () => {
    const scale = (props: Partial<ReactFlowWrapperProps>) => Number(/scale\(([\d.]+)\)/.exec(html(props))?.[1]);
    expect(scale({ height: 200 })).toBeLessThan(scale({ height: 400 }));
    expect(scale({ initialWidth: 150 })).toBeLessThan(scale({}));
    expect(html({ fitView: false })).toContain("translate(0px,0px) scale(1)");
  });

  it("hides the attribution when asked", () => {
    expect(html()).toContain("react-flow__attribution");
    expect(html({ hideAttribution: true })).not.toContain("react-flow__attribution");
  });
});

describe("estimatePaneSize", () => {
  const options = { initialWidth: 800, initialHeight: 400, hasTitle: false, hasDescription: false };

  it("uses numbers, and the expected size for anything else", () => {
    expect(estimatePaneSize({ ...options, width: 500, height: 300 })).toEqual({ width: 498, height: 298 });
    expect(estimatePaneSize({ ...options, width: "100%", height: "50vh" })).toEqual({ width: 798, height: 398 });
  });

  it("leaves room for the bars, and never ends at nothing", () => {
    const withBars = { ...options, width: "100%", hasTitle: true, hasDescription: true };
    expect(estimatePaneSize({ ...withBars, height: 400 }).height).toBeLessThan(340);
    expect(estimatePaneSize({ ...withBars, height: 20 }).height).toBe(1);
  });
});
