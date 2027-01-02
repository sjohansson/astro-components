/**
 * FOUC (Flash of Unstyled Content) prevention.
 *
 * Applies the stored theme before the browser paints, so a page does not start
 * in the default theme and switch once the elements load. It has to run in
 * `<head>`, before the page content. In Astro, the integration's `injectScript`
 * option does that. Elsewhere, put the output of `generateThemeInitScript()` in
 * an inline `<script>`.
 *
 * It sets the same classes and `color-scheme` as <theme-toggle> and <theme-controller>, and replays
 * what they stored: data attributes, and the controller's inline colors.
 *
 * `initTheme()` and the generated script do the same thing. One is for bundled
 * code, the other is small enough to inline. `tests/theme-init.dom.test.ts` runs
 * both on the same states, so change them together.
 */

import { toAttributeName } from "./root-attributes";

/** Options for {@link generateThemeInitScript} and {@link initTheme}. */
export interface ThemeInitScriptOptions {
  /**
   * Also replay theme data attribute(s) before paint (for components using the
   * 'attribute' or 'both' apply mode).
   * @default false
   */
  applyAttribute?: boolean;
  /**
   * Set `.dark` on `<html>` when the theme is dark. Turn it off when your
   * components use the 'attribute' apply mode, which does not use that class.
   * @default true
   */
  darkClass?: boolean;
  /**
   * Fallback base attribute name when none has been persisted yet (first visit).
   * @default 'data-theme'
   */
  attributeName?: string;
  /**
   * Whether to set companion attributes (`-family`/`-scheme`/`-contrast`/
   * `-variation`) when no `theme-attr-companions` preference is persisted yet.
   * @default true
   */
  companions?: boolean;
}

/** Inline colors that <theme-controller> stored, with the OS-dependent state they belong to. */
export interface StoredThemeColors {
  scheme: string;
  /** Set when contrast follows the OS: the colors are only right for this contrast. */
  systemContrast?: string;
  /** CSS custom properties. */
  vars: Record<string, string>;
}

/** localStorage key for {@link StoredThemeColors}. */
export const STORED_COLORS_KEY = "theme-resolved-colors";

/** Apply the stored theme to `<html>`. Call it as early as possible. */
export function initTheme(options: ThemeInitScriptOptions = {}): void {
  const { applyAttribute = true, darkClass = true, attributeName, companions = true } = options;
  try {
    const root = document.documentElement;
    const get = (key: string): string | null => localStorage.getItem(key);
    const matches = (query: string): boolean => window.matchMedia(query).matches;

    const setting = get("theme-scheme") ?? get("theme-mode") ?? get("theme");
    const fixed = setting === "light" || setting === "dark";
    const scheme = fixed ? setting : matches("(prefers-color-scheme: dark)") ? "dark" : "light";
    const systemContrast = matches("(prefers-contrast: more)") ? "more" : "normal";

    root.classList.remove("scheme-light", "scheme-dark");
    root.classList.add(`scheme-${scheme}`);
    root.style.setProperty("color-scheme", scheme);
    if (darkClass) {
      root.classList.toggle("dark", scheme === "dark");
    }

    const colors = JSON.parse(get(STORED_COLORS_KEY) ?? "null") as StoredThemeColors | null;
    if (colors?.scheme === scheme && (colors.systemContrast ?? systemContrast) === systemContrast) {
      for (const [name, value] of Object.entries(colors.vars)) {
        root.style.setProperty(name, value);
      }
    }

    const base = get("theme-attr-name") ?? (attributeName ? toAttributeName(attributeName) : null);
    if (applyAttribute && base) {
      const set = (name: string, value: string | null): void => {
        if (value) {
          root.setAttribute(name, value);
        }
      };
      const id = get("theme-resolved-id");
      // The plain ids name the scheme, so they follow the OS as well.
      set(base, id === "light" || id === "dark" ? scheme : id);
      const stored = get("theme-attr-companions");
      if (stored === null ? companions : stored !== "0") {
        const contrast = get("theme-resolved-contrast");
        const followsSystem = (get("theme-contrast") ?? "system") === "system";
        set(`${base}-family`, get("theme-resolved-family"));
        set(`${base}-scheme`, scheme);
        // <theme-toggle> has no contrast and stores none. On a first visit nothing is known yet.
        if (contrast || !get("theme-attr-name")) {
          set(`${base}-contrast`, followsSystem ? systemContrast : contrast);
        }
        set(`${base}-variation`, get("theme-resolved-variation"));
      }
    }
  } catch {
    // Storage is blocked or holds something unexpected. The elements set the theme once they load.
  }
}

const INLINE_SCRIPT_ESCAPE_MAP: Record<string, string> = {
  "<": String.raw`\u003C`,
  ">": String.raw`\u003E`,
  "/": String.raw`\u002F`,
  "\\": String.raw`\\`,
  "\b": String.raw`\b`,
  "\f": String.raw`\f`,
  "\n": String.raw`\n`,
  "\r": String.raw`\r`,
  "\t": String.raw`\t`,
  "\0": String.raw`\0`,
  "\u2028": String.raw`\u2028`,
  "\u2029": String.raw`\u2029`,
};

function escapeUnsafeForInlineScript(value: string): string {
  return value.replace(/[<>/\\\b\f\n\r\t\0\u2028\u2029]/g, (ch) => INLINE_SCRIPT_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Build the FOUC-prevention script as an inline string, suitable for
 * server-side injection into `<head>`. Does the same as {@link initTheme}, except
 * that it leaves data attributes out unless `applyAttribute` is set.
 */
export function generateThemeInitScript(options: ThemeInitScriptOptions = {}): string {
  const { applyAttribute = false, darkClass = true, attributeName = "data-theme", companions = true } = options;
  const base = escapeUnsafeForInlineScript(JSON.stringify(toAttributeName(attributeName)));

  const body = [
    "var R=document.documentElement,C=R.classList;",
    "function g(k){return localStorage.getItem(k)}",
    "function q(k){return window.matchMedia(k).matches}",
    "var m=g('theme-scheme')||g('theme-mode')||g('theme');",
    "var s=m==='light'||m==='dark'?m:q('(prefers-color-scheme: dark)')?'dark':'light';",
    "var o=q('(prefers-contrast: more)')?'more':'normal';",
    "C.remove('scheme-light','scheme-dark');C.add('scheme-'+s);R.style.colorScheme=s;",
    darkClass ? "C.toggle('dark',s==='dark');" : "",
    `var c=JSON.parse(g('${STORED_COLORS_KEY}'));`,
    "if(c&&c.scheme===s&&(c.systemContrast||o)===o){for(var n in c.vars)R.style.setProperty(n,c.vars[n])}",
  ];

  if (applyAttribute) {
    body.push(
      `var B=g('theme-attr-name')||${base};`,
      "function a(n,v){if(v)R.setAttribute(B+n,v)}",
      "var i=g('theme-resolved-id');a('',i==='light'||i==='dark'?s:i);",
      `var p=g('theme-attr-companions');p=p===null?${companions}:p!=='0';`,
      "if(p){a('-family',g('theme-resolved-family'));a('-scheme',s);",
      "var r=g('theme-resolved-contrast');",
      "if(r||!g('theme-attr-name'))a('-contrast',(g('theme-contrast')||'system')==='system'?o:r);",
      "a('-variation',g('theme-resolved-variation'))}",
    );
  }

  return `(function(){try{${body.join("")}}catch(e){}})();`;
}

/** The default FOUC-prevention script, as an inline string. Equivalent to `generateThemeInitScript()`. */
export const themeInitScript = /* @__PURE__ */ generateThemeInitScript();
