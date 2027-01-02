/** The data attributes on <html> that describe the active theme, as <theme-toggle> and <theme-controller> set them. */
import { removeStored, writeStored } from "./storage";

const COMPANIONS = ["family", "scheme", "contrast", "variation"] as const;

/** An axis the element does not have stays out. Its attribute is then removed, in case another element left one. */
export interface RootAttributeState {
  /** Id of the resolved theme, the value of the base attribute. */
  id: string;
  scheme: string;
  family?: string;
  contrast?: string;
  variation?: string;
}

/** Name of the base attribute for an `attribute-name`, which may lack the `data-` in front. */
export function toAttributeName(name: string | null | undefined): string {
  const raw = name || "data-theme";
  return raw.startsWith("data-") ? raw : `data-${raw}`;
}

function setOrRemove(name: string, value: string | undefined): void {
  const root = document.documentElement;
  if (value) {
    root.setAttribute(name, value);
  } else {
    root.removeAttribute(name);
  }
}

export class RootAttributes {
  /** Base name in use. Undefined when this element set no attributes, which then may belong to the site. */
  private base: string | undefined;

  /** Set the attributes, and store them for the init script to replay before paint. */
  apply(base: string, state: RootAttributeState, companions: boolean): void {
    if (this.base !== base) {
      this.remove();
    }
    this.base = base;

    setOrRemove(base, state.id);
    writeStored("theme-attr-name", base);
    writeStored("theme-resolved-id", state.id);
    writeStored("theme-attr-companions", companions ? "1" : "0");

    for (const axis of COMPANIONS) {
      // Normal color vision sets no attribute.
      const value = axis === "variation" && state.variation === "normal" ? undefined : state[axis];
      setOrRemove(`${base}-${axis}`, companions ? value : undefined);
      if (value) {
        writeStored(`theme-resolved-${axis}`, value);
      } else {
        removeStored(`theme-resolved-${axis}`);
      }
    }
  }

  /** Remove the attributes set by `apply()`. */
  remove(): void {
    if (!this.base) {
      return;
    }
    setOrRemove(this.base, undefined);
    for (const axis of COMPANIONS) {
      setOrRemove(`${this.base}-${axis}`, undefined);
    }
    this.base = undefined;
  }
}
