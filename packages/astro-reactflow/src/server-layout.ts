/**
 * What React Flow measures in the browser, worked out from the props. With it, nodes and edges are in the HTML that the
 * server renders. In the browser the real measurements replace it.
 */
import { type Node, Position } from "@xyflow/react";

/** Width of the built-in node types, and the height of one with a single line of text. */
const NODE_WIDTH = 150;
const NODE_HEIGHT = 40;
/** React Flow's handles are 6px squares, centered on the edge of the node. */
const HANDLE = 6;
/** Height of the title and description bars, with one line of text. */
const TITLE_BAR = 37;
const DESCRIPTION_BAR = 33;
const BORDER = 1;

interface SizedNode {
  width?: number | undefined;
  height?: number | undefined;
  style?: { width?: unknown; height?: unknown } | undefined;
}

const asNumber = (value: unknown): number | undefined => (typeof value === "number" ? value : undefined);

/** The size a node asks for, or the usual one. */
export function estimateNodeSize({ width, height, style }: SizedNode): { width: number; height: number } {
  return {
    width: width ?? asNumber(style?.width) ?? NODE_WIDTH,
    height: height ?? asNumber(style?.height) ?? NODE_HEIGHT,
  };
}

/** Add the size and the connection points that the browser has yet to measure. Without them, no fit and no edges. */
export function withEstimates(node: Node): Node {
  const { width, height } = estimateNodeSize({ ...node, ...node.measured });
  const handle = (type: "source" | "target") => ({
    type,
    position: type === "source" ? Position.Bottom : Position.Top,
    x: (width - HANDLE) / 2,
    y: (type === "source" ? height : 0) - HANDLE / 2,
    width: HANDLE,
    height: HANDLE,
  });
  const handles: NonNullable<Node["handles"]> = [];
  if (node.type !== "input" && node.type !== "group") handles.push(handle("target"));
  if (node.type !== "output" && node.type !== "group") handles.push(handle("source"));
  return { ...node, initialWidth: width, initialHeight: height, handles };
}

export interface PaneOptions {
  width: number | string;
  height: number | string;
  /** Used when the width or height is not a number. */
  initialWidth: number;
  initialHeight: number;
  hasTitle: boolean;
  hasDescription: boolean;
}

/** The size of the area that the diagram is fitted to. */
export function estimatePaneSize(options: PaneOptions): { width: number; height: number } {
  const bars = (options.hasTitle ? TITLE_BAR : 0) + (options.hasDescription ? DESCRIPTION_BAR : 0);
  const width = asNumber(options.width) ?? options.initialWidth;
  const height = asNumber(options.height) ?? options.initialHeight;
  return { width: Math.max(width - 2 * BORDER, 1), height: Math.max(height - 2 * BORDER - bars, 1) };
}
