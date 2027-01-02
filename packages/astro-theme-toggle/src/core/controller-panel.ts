/** Where the panel of <theme-controller> goes. The CSS reads the result from data attributes on the inner element. */

export interface PanelLayout {
  /** The `expand-direction` attribute. */
  direction: string;
  /** The `sections-direction` attribute. */
  sections: string;
  /** The `label-position` attribute. */
  labels: string;
  /** The `expand-side` attribute. */
  side: string;
  showLabels: boolean;
}

const LABEL_POSITIONS = ["above", "below", "left", "right"];
/** Space between the trigger and the panel, 0.375rem in the CSS. */
const GAP = 6;

/** Write the layout to the inner element, with `auto` worked out from the width of the page. */
export function applyPanelLayout(inner: HTMLElement, layout: PanelLayout): void {
  const { direction, sections, labels, side } = layout;
  const auto = window.innerWidth > 768 ? "vertical" : "horizontal";
  const effective = direction === "horizontal" || direction === "vertical" ? direction : auto;

  inner.dataset["direction"] = effective;
  // Stacked sections let the option row of each one grow on its own.
  inner.dataset["sectionsDirection"] = sections === "horizontal" ? "horizontal" : "vertical";
  inner.dataset["labelPosition"] = LABEL_POSITIONS.includes(labels)
    ? labels
    : effective === "horizontal"
      ? "below"
      : "right";
  // A start value. placePanel() measures when the panel opens.
  inner.dataset["side"] ??= side === "start" ? "start" : "end";
  inner.toggleAttribute("data-show-labels", layout.showLabels);
}

/** After the trigger when the panel fits there, or when there is no more room before it. */
function sideWithRoom(size: number, before: number, after: number): "start" | "end" {
  return size <= after - GAP || after >= before ? "end" : "start";
}

/** Pick the side of the trigger that the panel opens to, and the edge it lines up with. */
export function placePanel(inner: HTMLElement, side: string): void {
  const trigger = inner.querySelector<HTMLElement>("[data-theme-trigger]");
  const panel = inner.querySelector<HTMLElement>(".theme-panel");
  if (!trigger || !panel) {
    return;
  }
  const button = trigger.getBoundingClientRect();
  // The closed panel is invisible, but laid out.
  const { width, height } = panel.getBoundingClientRect();

  // A panel above or below lines up with the trigger's right edge and grows
  // to the left. Near the left edge of the page it has to go the other way.
  const roomLeft = button.right;
  const roomRight = window.innerWidth - button.left;
  inner.dataset["align"] = width <= roomLeft || roomLeft >= roomRight ? "end" : "start";

  if (side === "start" || side === "end") {
    inner.dataset["side"] = side;
  } else if (inner.dataset["direction"] === "horizontal") {
    inner.dataset["side"] = sideWithRoom(width, button.left, window.innerWidth - button.right);
  } else {
    inner.dataset["side"] = sideWithRoom(height, button.top, window.innerHeight - button.bottom);
  }
}
