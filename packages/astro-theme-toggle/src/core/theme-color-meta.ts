/** Keeps `<meta name="theme-color">`, which colors the browser around the page, in step with the theme. */
import type { ThemeSchemeSetting } from "../types";

const SCHEME_QUERY = /^\s*\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)\s*$/i;

/**
 * Sites give a color per scheme with `media="(prefers-color-scheme: dark)"`, which only knows the OS. Once the visitor
 * picks a scheme, make the tag for that scheme the one that matches. Other tags are left alone.
 */
export function applySchemeToThemeColor(setting: ThemeSchemeSetting): void {
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const media = meta.dataset["schemeMedia"] ?? meta.getAttribute("media") ?? "";
    const scheme = SCHEME_QUERY.exec(media)?.[1]?.toLowerCase();
    if (scheme) {
      meta.dataset["schemeMedia"] = media;
      const picked = scheme === setting ? "all" : "not all";
      meta.setAttribute("media", setting === "system" ? media : picked);
    }
  }
}

/** A tag of its own, for a color that only script knows. */
export class ThemeColorMeta {
  private meta: HTMLMetaElement | undefined;

  /** Set the color, or remove the tag without one. */
  set(color: string | undefined): void {
    if (!color) {
      this.meta?.remove();
      this.meta = undefined;
      return;
    }
    this.meta ??= document.createElement("meta");
    this.meta.name = "theme-color";
    this.meta.content = color;
    // The browser takes the first tag that matches. A view transition takes the tag out of <head>.
    if (!this.meta.isConnected) {
      document.head.prepend(this.meta);
    }
  }
}
