export type ExportFormat = "png" | "svg";

/** Area of the diagram that holds all nodes, in flow coordinates. */
export interface ExportBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExportImageOptions {
  /** The `.reactflow-pane` element of the diagram. It is copied, never changed. */
  pane: HTMLElement;
  bounds: ExportBounds;
  format: ExportFormat;
  /** Used when the wrapper has no computed background, for example without the stylesheet. */
  fallbackBackground: string;
}

/** Space around the nodes, wide enough for edges that route around them. */
const EXPORT_PADDING = 40;

/** Properties that stylesheets set on edges, arrowheads and the background pattern. */
const SVG_STYLE_PROPERTIES = [
  "color",
  "display",
  "dominant-baseline",
  "fill",
  "fill-opacity",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "opacity",
  "stroke",
  "stroke-dasharray",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-opacity",
  "stroke-width",
  "text-anchor",
  "visibility",
] as const;

/** html-to-image copies an `<svg>` as is and drops what stylesheets do inside it, so write that inline. */
const inlineSvgStyles = (root: HTMLElement): void => {
  for (const element of root.querySelectorAll<SVGElement>("svg *")) {
    const computed = getComputedStyle(element);
    for (const property of SVG_STYLE_PROPERTIES) {
      const value = computed.getPropertyValue(property);
      if (value) {
        element.style.setProperty(property, value);
      }
    }
  }
};

/** File name for an export: the diagram title in kebab case, or `diagram`. */
export const exportFileName = (title: string | undefined, format: ExportFormat): string => {
  const slug = (title ?? "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
  return `${slug || "diagram"}.${format}`;
};

/**
 * Render the whole diagram to a data URL, whatever part of it is in view. Works on
 * an off-screen copy next to the pane, where the same styles and theme tokens apply,
 * so the visible diagram does not move.
 */
export const exportDiagram = async ({
  pane,
  bounds,
  format,
  fallbackBackground,
}: ExportImageOptions): Promise<string> => {
  // Loaded on the first export so that pages with a diagram do not pay for it.
  const { toPng, toSvg } = await import("html-to-image");
  const exportFunction = format === "png" ? toPng : toSvg;

  const width = Math.ceil(bounds.width + EXPORT_PADDING * 2);
  const height = Math.ceil(bounds.height + EXPORT_PADDING * 2);

  const copy = pane.cloneNode(true) as HTMLElement;
  copy.style.width = `${width}px`;
  copy.style.height = `${height}px`;
  // Controls, mini-map and buttons are all panels. So is the attribution, which stays unless it is hidden.
  for (const panel of copy.querySelectorAll(".react-flow__panel:not(.react-flow__attribution)")) {
    panel.remove();
  }
  const viewport = copy.querySelector<HTMLElement>(".react-flow__viewport");
  if (viewport) {
    viewport.style.transform = `translate(${EXPORT_PADDING - bounds.x}px, ${EXPORT_PADDING - bounds.y}px) scale(1)`;
  }

  const stage = document.createElement("div");
  stage.inert = true;
  stage.setAttribute("aria-hidden", "true");
  stage.style.cssText = "position: fixed; top: 0; left: -100000px;";
  stage.append(copy);

  const parent = pane.parentElement ?? document.body;
  parent.append(stage);
  try {
    inlineSvgStyles(copy);
    const backgroundColor = getComputedStyle(parent).backgroundColor || fallbackBackground;
    return await exportFunction(copy, { backgroundColor, width, height });
  } finally {
    stage.remove();
  }
};
