import { escapeHtml } from "../../../../shared/dom/escape-html";
import { SSRSafeHTMLElement } from "../../../../shared/dom/ssr-base";
import {
  applyThemeColors,
  clearThemeColors,
  groupByFamily,
  parseThemes,
  resolveAxes,
  resolveTheme,
  themeColorValues,
} from "../theme-config";
import type {
  ThemeApplyMode,
  ThemeAxis,
  ThemeChangeDetail,
  ThemeConfig,
  ThemeContrastSetting,
  ThemeControllerLabels,
  ThemeFamily,
  ThemePreset,
  ThemeSchemeSetting,
} from "../types";
import {
  announceThemeChange,
  applySchemeClasses,
  onChoiceInOtherTab,
  readSchemeSetting,
  THEME_CHANGE_EVENT,
  writeSchemeSetting,
} from "./shared-state";
import { readStored, removeStored, writeStored } from "./storage";
import { STORED_COLORS_KEY, type StoredThemeColors } from "./theme-init";

/** The explicit label position, or the default for the panel direction: below when horizontal, right when vertical. */
function effectiveLabelPosition(labelPos: string, direction: string): string {
  if (labelPos === "above" || labelPos === "below" || labelPos === "left" || labelPos === "right") {
    return labelPos;
  }
  return direction === "horizontal" ? "below" : "right";
}

/** Return `value` when it is one of `allowed`, else `fallback`. */
function oneOf<T extends string>(value: string | null | undefined, allowed: readonly T[], fallback: T): T {
  return value != null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

const DEFAULT_LABELS = {
  trigger: "Toggle theme menu",
  menu: "Theme selection",
  family: "Theme",
  scheme: "Scheme",
  contrast: "Contrast",
  variation: "Color vision",
  system: "System",
  light: "Light",
  dark: "Dark",
  normal: "Normal",
  more: "High contrast",
};

/** The `labels` attribute: a JSON object of strings. Anything else is ignored. */
function parseLabels(json: string | null): ThemeControllerLabels {
  try {
    const parsed: unknown = JSON.parse(json ?? "{}");
    const entries = Object.entries(parsed ?? {}).filter(([, text]) => typeof text === "string" && text);
    return Object.fromEntries(entries);
  } catch {
    return {};
  }
}

/** The literal axis state reflected onto `<html>` and persisted for FOUC replay. */
interface ThemeAttrState {
  id: string;
  family: string;
  scheme: string;
  contrast: string;
  variation: string;
}

/**
 * <theme-controller> — Multi-theme selector with family and variant support.
 *
 * Framework-agnostic Web Component. Works in any HTML page.
 *
 * @example
 * ```html
 * <theme-controller preset="accessible" show-labels></theme-controller>
 * ```
 *
 * @attr {string} preset - 'basic' | 'accessible' | 'full' (default: 'basic').
 *   Progressive disclosure of axis controls: basic = scheme only;
 *   accessible = + contrast; full = + color-vision.
 * @attr {string} expand-direction - 'horizontal' | 'vertical' | 'auto' (default: 'auto')
 *   Controls how the option buttons inside each section flow.
 * @attr {string} sections-direction - 'horizontal' | 'vertical' | 'auto' (default: 'auto')
 *   When several sections (Theme / Scheme / Contrast / Color-vision) are shown,
 *   controls whether they sit side-by-side ('horizontal') or stacked
 *   ('vertical'). 'auto' stacks them vertically so each section's row can
 *   grow horizontally independently.
 * @attr {string} expand-side - 'auto' | 'start' | 'end' (default: 'auto')
 *   Which side of the trigger the panel opens toward. 'end' = right (horizontal)
 *   or below (vertical); 'start' = left or above. 'auto' picks the side with
 *   the most room when the panel opens.
 * @attr {boolean} show-labels - Show text labels next to icons
 * @attr {string} label-position - 'auto' | 'below' | 'above' | 'right' | 'left'
 *   (default: 'auto'). Where the label sits relative to the icon when
 *   `show-labels` is enabled. 'auto' = 'below' in horizontal expand, 'right'
 *   in vertical expand.
 * @attr {string} themes - JSON string of ThemeConfig[]
 * @attr {string} labels - JSON string of ThemeControllerLabels, to translate the menu
 * @attr {string} family - Restrict to a single family by id (variant-only UI)
 * @attr {string} apply-mode - 'inline' | 'attribute' | 'both' (default: 'inline').
 *   How the active theme is reflected on <html>: inline CSS custom properties,
 *   data attribute(s), or both. Classes are always set regardless.
 * @attr {string} attribute-name - Base data attribute name (default: 'data-theme').
 *   Coerced to start with 'data-'. Used when apply-mode is 'attribute' or 'both'.
 * @attr {string} attribute-companions - 'false' to disable the derived
 *   data-*-family / data-*-scheme / data-*-contrast / data-*-variation
 *   companion attributes (default: enabled).
 *
 * The panel is a menu: arrow keys, Home and End move between options, Enter or
 * Space picks one, Escape or Tab closes it.
 *
 * @fires theme-change - On `document`, when the visitor picks an option or a `set*()` method is called.
 *
 * @cssprop --theme-controller-label-font-size - Label text size (default 0.75rem)
 * @cssprop --theme-controller-label-font-family - Label font family (default inherit)
 * @cssprop --theme-controller-label-font-weight - Label font weight (default 500)
 * @cssprop --theme-controller-label-color - Label text color (default inherit)
 * @cssprop --theme-controller-label-letter-spacing - Label letter spacing (default normal)
 * @cssprop --theme-controller-label-line-height - Label line height (default 1.2)
 */
export class ThemeControllerElement extends SSRSafeHTMLElement {
  private themes: ThemeConfig[] = [];
  private families: ThemeFamily[] = [];
  private hasMultipleFamilies = false;
  private isOpen = false;
  /** Set once rendered. Attributes present from the start report a change each before that. */
  private ready = false;
  private currentFamily = "";
  // Three independent selection axes. "system" follows the OS where a signal
  // exists (scheme, contrast); color-vision has no OS signal so it is explicit.
  private currentScheme: ThemeSchemeSetting = "system";
  private currentContrast: ThemeContrastSetting = "system";
  private currentVariation = "normal";
  private resizeTimer: ReturnType<typeof setTimeout> | undefined;
  /** Media queries we hold `change` listeners on, kept so they can be released. */
  private mediaQueries: MediaQueryList[] = [];
  private stopOtherTabs: (() => void) | undefined;
  /** Last data-attribute base name applied, so we can clean it up if it changes. */
  private lastAttributeName: string | undefined;

  static get observedAttributes(): string[] {
    return [
      "preset",
      "expand-direction",
      "sections-direction",
      "expand-side",
      "show-labels",
      "label-position",
      "themes",
      "labels",
      "family",
      "apply-mode",
      "attribute-name",
      "attribute-companions",
    ];
  }

  connectedCallback(): void {
    this.resolveThemes();
    this.render();
    this.restorePreferences();
    this.applyCurrentSelection();
    this.bindEvents();

    document.addEventListener("astro:after-swap", this.reinit);
    document.addEventListener(THEME_CHANGE_EVENT, this.handleThemeChange);
    this.stopOtherTabs = onChoiceInOtherTab(this.reinit);
    this.ready = true;
  }

  disconnectedCallback(): void {
    this.ready = false;
    this.stopOtherTabs?.();
    this.isOpen = false;
    document.removeEventListener("astro:after-swap", this.reinit);
    document.removeEventListener(THEME_CHANGE_EVENT, this.handleThemeChange);
    document.removeEventListener("click", this.handleOutsideClick);
    this.removeEventListener("keydown", this.handleKeydown);
    window.removeEventListener("resize", this.handleResize);
    for (const mq of this.mediaQueries) {
      mq.removeEventListener("change", this.handleSystemChange);
    }
    this.mediaQueries = [];
    if (this.resizeTimer) {
      clearTimeout(this.resizeTimer);
    }
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (!this.ready || oldValue === newValue) {
      return;
    }
    const focused = this.contains(document.activeElement) ? this.controlKey(document.activeElement) : undefined;
    this.resolveThemes();
    this.render();
    this.restorePreferences();
    this.applyCurrentSelection();
    this.bindEvents();

    // The markup is new, so put back what the visitor was doing in the old one.
    if (this.isOpen) {
      this.showPanelState();
    }
    if (focused) {
      [...this.querySelectorAll("button")].find((btn) => this.controlKey(btn) === focused)?.focus();
    }
  }

  /** Tells one button of this element from another across renders. */
  private controlKey(control: Element | null): string {
    return JSON.stringify({ ...(control as HTMLElement | null)?.dataset });
  }

  // ── Configuration ──

  private resolveThemes(): void {
    const source = parseThemes(this.getAttribute("themes"));

    // The preset no longer filters the theme list — it gates which axis
    // controls are shown (see `enabledAxes`). All of a family's variants stay
    // available so resolution can reach any combination.
    const family = this.getAttribute("family");
    const filtered = family ? source.filter((t) => (t.family ?? t.id) === family) : source;

    this.themes = filtered;
    this.families = groupByFamily(this.themes);
    this.hasMultipleFamilies = this.families.length > 1;
  }

  private get expandDirection(): string {
    return this.getAttribute("expand-direction") || "auto";
  }

  private get sectionsDirection(): string {
    return this.getAttribute("sections-direction") || "auto";
  }

  private get labelPosition(): string {
    return this.getAttribute("label-position") || "auto";
  }

  private get expandSide(): string {
    return this.getAttribute("expand-side") || "auto";
  }

  private get showLabels(): boolean {
    return this.hasAttribute("show-labels");
  }

  private get applyMode(): ThemeApplyMode {
    const mode = this.getAttribute("apply-mode");
    return mode === "attribute" || mode === "both" ? mode : "inline";
  }

  /** Base data-attribute name, coerced to start with `data-`. */
  private get attributeName(): string {
    const raw = this.getAttribute("attribute-name") || "data-theme";
    return raw.startsWith("data-") ? raw : `data-${raw}`;
  }

  /** Companions default ON — opt out with `attribute-companions="false"`. */
  private get attributeCompanions(): boolean {
    return this.getAttribute("attribute-companions") !== "false";
  }

  // ── Derived axis state ──

  private get preset(): ThemePreset {
    return oneOf(this.getAttribute("preset"), ["basic", "accessible", "full"] as const, "basic");
  }

  /** Axes enabled by the current preset (scheme is always enabled). */
  private get enabledAxes(): ThemeAxis[] {
    return resolveAxes(this.preset);
  }

  private get currentFamilyObj(): ThemeFamily | undefined {
    return this.families.find((f) => f.id === this.currentFamily) ?? this.families[0];
  }

  /** Contrast control shown when the preset enables it AND a theme uses it. */
  private get showContrastControl(): boolean {
    return this.enabledAxes.includes("contrast") && this.themes.some((t) => (t.contrast ?? "normal") === "more");
  }

  /** Color-vision control shown when the preset enables it AND a theme uses it. */
  private get showVariationControl(): boolean {
    return this.enabledAxes.includes("variation") && this.themes.some((t) => !!t.variation);
  }

  /** Distinct color-vision variations across the loaded themes. */
  private get variations(): string[] {
    const seen = new Set<string>();
    for (const t of this.themes) {
      if (t.variation) {
        seen.add(t.variation);
      }
    }
    return Array.from(seen);
  }

  private effectiveScheme(): "light" | "dark" {
    return this.currentScheme === "system" ? this.getSystemScheme() : this.currentScheme;
  }

  private effectiveContrast(): "normal" | "more" {
    // Hidden contrast control → follow system, without overwriting the stored
    // value (re-enabling the control restores the user's choice).
    const c = this.showContrastControl ? this.currentContrast : "system";
    return c === "system" ? this.getSystemContrast() : c;
  }

  private effectiveVariation(): string {
    return this.showVariationControl ? this.currentVariation : "normal";
  }

  // ── Preferences ──

  private restorePreferences(): void {
    // Without a stored value, keep the current one: storage may be blocked.
    // Family
    this.currentFamily = readStored("theme-family") || this.currentFamily;
    if (!this.families.some((f) => f.id === this.currentFamily)) {
      this.currentFamily = this.families[0]?.id || "default";
    }
    // Axes — validate against allow-lists; any stale legacy value resets.
    this.currentScheme = readSchemeSetting() ?? this.currentScheme;
    // Contrast was persisted by storePreferences() but never restored here, so it
    // fell back to the OS prefers-contrast on every reinit / view transition —
    // flipping to high-contrast on devices that report increased contrast.
    this.currentContrast = oneOf(
      readStored("theme-contrast") ?? this.currentContrast,
      ["system", "normal", "more"],
      "system",
    );
    const v = readStored("theme-variation") || this.currentVariation;
    this.currentVariation = v === "normal" || this.variations.includes(v) ? v : "normal";
  }

  private storePreferences(): void {
    writeStored("theme-family", this.currentFamily);
    writeStored("theme-contrast", this.currentContrast);
    writeStored("theme-variation", this.currentVariation);
    writeSchemeSetting(this.currentScheme);
  }

  /** Apply, remember and announce a selection made by the visitor or through the public API. */
  private commitSelection(): void {
    this.applyCurrentSelection();
    this.storePreferences();
    announceThemeChange({
      source: this,
      scheme: this.currentScheme,
      contrast: this.currentContrast,
      variation: this.currentVariation,
      family: this.currentFamily,
    });
  }

  /** Another element on the page changed the theme. */
  private readonly handleThemeChange = (event: CustomEvent<ThemeChangeDetail>): void => {
    const { source, scheme, contrast, variation, family } = event.detail;
    if (source === this) {
      return;
    }
    this.currentScheme = scheme;
    this.currentContrast = contrast ?? this.currentContrast;
    if (variation === "normal" || (variation && this.variations.includes(variation))) {
      this.currentVariation = variation;
    }
    if (family && this.families.some((f) => f.id === family)) {
      this.currentFamily = family;
    }
    this.applyCurrentSelection();
  };

  // ── System preference ──

  private getSystemScheme(): "light" | "dark" {
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  private getSystemContrast(): "normal" | "more" {
    return window.matchMedia?.("(prefers-contrast: more)").matches ? "more" : "normal";
  }

  // ── Theme resolution ──

  /**
   * Resolve the active (family, scheme, contrast, variation) selection to a
   * concrete theme. Hidden axes are already neutralized via the `effective*`
   * helpers; `resolveTheme` then falls back when a combination has no authored
   * palette (see its docs).
   */
  private resolvedTheme(): ThemeConfig | undefined {
    const fam = this.currentFamilyObj;
    if (!fam) {
      return this.themes[0];
    }
    return resolveTheme(fam, this.effectiveScheme(), this.effectiveContrast(), this.effectiveVariation());
  }

  // ── Apply ──

  applyCurrentSelection(): void {
    const root = document.documentElement;
    const config = this.resolvedTheme();
    const effScheme = this.effectiveScheme();
    const effContrast = this.effectiveContrast();
    const effVariation = this.effectiveVariation();
    const resolvedId = config?.id ?? "light";
    const familyId = config?.family ?? config?.id ?? this.currentFamily;

    // Classes (always set, every mode)
    for (const t of this.themes) {
      root.classList.remove(`theme-${t.id}`);
    }
    root.classList.add(`theme-${resolvedId}`);
    applySchemeClasses(effScheme);
    for (const fam of this.families) {
      root.classList.remove(`family-${fam.id}`);
    }
    if (familyId) {
      root.classList.add(`family-${familyId}`);
    }

    const mode = this.applyMode;

    // `.dark` follows along so class-based dark styles match, except in pure
    // attribute mode, which leaves that class to the site.
    if (mode !== "attribute") {
      root.classList.toggle("dark", effScheme === "dark");
    }

    // Inline custom properties — cleared in pure attribute mode so stale inline
    // vars don't beat attribute-driven CSS.
    if (mode === "inline" || mode === "both") {
      if (config) {
        this.applyColors(config);
      }
    } else {
      clearThemeColors(root);
      removeStored(STORED_COLORS_KEY);
    }

    // Data attributes — emitted from the literal effective axis state, so a
    // combined selector matches even when `data-theme` fell back to a palette
    // that doesn't itself exercise the combination.
    if (mode === "attribute" || mode === "both") {
      this.applyDataAttributes({
        id: resolvedId,
        family: familyId,
        scheme: effScheme,
        contrast: effContrast,
        variation: effVariation,
      });
    } else {
      this.removeDataAttributes();
    }

    this.updateTriggerIcon(effScheme);
    this.updateActiveStates();
  }

  /** Show the trigger glyph for the active scheme, or the system glyph when fully system. */
  private updateTriggerIcon(effScheme: string): void {
    const allSystem =
      this.currentScheme === "system" && (!this.showContrastControl || this.currentContrast === "system");
    const want = allSystem ? "system" : `scheme-${effScheme}`;
    for (const icon of this.querySelectorAll<HTMLElement>("[data-trigger-icon]")) {
      icon.style.display = icon.dataset["triggerIcon"] === want ? "block" : "none";
    }
  }

  private updateActiveStates(): void {
    const sync = (attr: string, value: string): void => {
      for (const btn of this.querySelectorAll(`[${attr}]`)) {
        const on = btn.getAttribute(attr) === value;
        btn.classList.toggle("active", on);
        btn.setAttribute("aria-checked", String(on));
      }
    };
    sync("data-family-option", this.currentFamily);
    sync("data-scheme-option", this.currentScheme);
    sync("data-contrast-option", this.currentContrast);
    sync("data-variation-option", this.currentVariation);
  }

  /** Set the theme's colors inline on <html>, and store them for the init script to replay before paint. */
  private applyColors(config: ThemeConfig): void {
    applyThemeColors(config.colors, document.documentElement);
    const stored: StoredThemeColors = { scheme: this.effectiveScheme(), vars: themeColorValues(config.colors) };
    if (!this.showContrastControl || this.currentContrast === "system") {
      stored.systemContrast = this.effectiveContrast();
    }
    writeStored(STORED_COLORS_KEY, JSON.stringify(stored));
  }

  /**
   * Reflect the active selection as data attribute(s) on <html>: the resolved
   * theme id plus optional companions for family, scheme, contrast, and
   * variation. The scheme/contrast/variation values are the literal effective
   * axis state, not derived from the resolved palette. Cleans up a
   * previously-used base name if it changed.
   */
  private applyDataAttributes(state: ThemeAttrState): void {
    const root = document.documentElement;
    const base = this.attributeName;

    // If the configured name changed at runtime, remove the old attributes first.
    if (this.lastAttributeName && this.lastAttributeName !== base) {
      this.removeAttributeSet(this.lastAttributeName);
    }

    root.setAttribute(base, state.id);
    if (this.attributeCompanions) {
      root.setAttribute(`${base}-family`, state.family);
      root.setAttribute(`${base}-scheme`, state.scheme);
      root.setAttribute(`${base}-contrast`, state.contrast);
      // Variation only when active (normal vision sets no attribute).
      if (state.variation && state.variation !== "normal") {
        root.setAttribute(`${base}-variation`, state.variation);
      } else {
        root.removeAttribute(`${base}-variation`);
      }
    } else {
      root.removeAttribute(`${base}-family`);
      root.removeAttribute(`${base}-scheme`);
      root.removeAttribute(`${base}-contrast`);
      root.removeAttribute(`${base}-variation`);
    }

    this.lastAttributeName = base;
    this.storeAttributeState(base, state);
  }

  /**
   * Remove data attribute(s) this component previously set. No-ops when the
   * component never set any (so default `inline` mode never touches a
   * `data-theme` a consumer may own for unrelated reasons).
   */
  private removeDataAttributes(): void {
    if (!this.lastAttributeName) {
      return;
    }
    this.removeAttributeSet(this.lastAttributeName);
    this.lastAttributeName = undefined;
  }

  /** Remove a base attribute and its companions. */
  private removeAttributeSet(base: string): void {
    const root = document.documentElement;
    root.removeAttribute(base);
    root.removeAttribute(`${base}-family`);
    root.removeAttribute(`${base}-scheme`);
    root.removeAttribute(`${base}-contrast`);
    root.removeAttribute(`${base}-variation`);
  }

  /**
   * Persist the resolved attribute state so the FOUC init script can replay it
   * before paint without needing the theme list. Generic keys, shared with
   * <theme-toggle>.
   */
  private storeAttributeState(base: string, state: ThemeAttrState): void {
    writeStored("theme-attr-name", base);
    writeStored("theme-resolved-id", state.id);
    writeStored("theme-resolved-family", state.family);
    writeStored("theme-resolved-scheme", state.scheme);
    writeStored("theme-resolved-contrast", state.contrast);
    if (state.variation && state.variation !== "normal") {
      writeStored("theme-resolved-variation", state.variation);
    } else {
      removeStored("theme-resolved-variation");
    }
    writeStored("theme-attr-companions", this.attributeCompanions ? "1" : "0");
  }

  // ── Panel ──

  private togglePanel(): void {
    this.isOpen = !this.isOpen;
    this.showPanelState();
    if (this.isOpen) {
      (this.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]') ?? this.menuItems()[0])?.focus();
    }
  }

  private menuItems(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
  }

  /** Keyboard support for the menu, as in the ARIA menu button pattern. */
  private readonly handleKeydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const { key } = event;
    if (!this.isOpen) {
      if (key === "ArrowDown" || key === "ArrowUp") {
        event.preventDefault();
        this.togglePanel();
      }
      return;
    }
    if (key === "Escape") {
      event.preventDefault();
      this.closePanel();
      this.querySelector<HTMLElement>("[data-theme-trigger]")?.focus();
      return;
    }
    if (key === "Tab") {
      // Options are not tab stops, so leave from the trigger: Tab goes on to
      // what follows the element, Shift+Tab to what precedes it.
      this.querySelector<HTMLElement>("[data-theme-trigger]")?.focus();
      this.closePanel();
      return;
    }

    const items = this.menuItems();
    const index = items.indexOf(document.activeElement as HTMLElement);
    const targets: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowRight: index + 1,
      ArrowUp: index < 0 ? -1 : index - 1,
      ArrowLeft: index < 0 ? -1 : index - 1,
      Home: 0,
      End: -1,
    };
    const target = targets[key];
    if (target !== undefined) {
      event.preventDefault();
      items.at(target % items.length)?.focus();
    }
  };

  /** Reflect `isOpen` on the panel and the trigger. */
  private showPanelState(): void {
    if (this.isOpen) {
      this.resolveSide();
    }
    this.querySelector(".theme-panel")?.classList.toggle("open", this.isOpen);
    this.querySelector("[data-theme-trigger]")?.setAttribute("aria-expanded", String(this.isOpen));
  }

  /**
   * Decide which side of the trigger the panel should open toward.
   * Honors an explicit `expand-side` attribute; otherwise measures available
   * viewport space along the active axis and flips when the natural side
   * would clip.
   */
  private resolveSide(): void {
    const inner = this.querySelector<HTMLElement>(".theme-controller-inner");
    const trigger = this.querySelector<HTMLElement>("[data-theme-trigger]");
    const panel = this.querySelector<HTMLElement>(".theme-panel");
    if (!inner || !trigger || !panel) {
      return;
    }

    const triggerRect = trigger.getBoundingClientRect();
    // Panel is visibility:hidden but laid out — measurable.
    const panelRect = panel.getBoundingClientRect();

    // A panel above or below lines up with the trigger's right edge and grows
    // to the left. Near the left edge of the page it has to go the other way.
    const roomLeft = triggerRect.right;
    const roomRight = window.innerWidth - triggerRect.left;
    inner.dataset["align"] = panelRect.width <= roomLeft || roomLeft >= roomRight ? "end" : "start";

    const explicit = this.expandSide;
    let side: "start" | "end";
    if (explicit === "start" || explicit === "end") {
      side = explicit;
    } else {
      const axis = inner.dataset["direction"] === "horizontal" ? "horizontal" : "vertical";
      const gap = 6; // matches CSS 0.375rem offset
      if (axis === "horizontal") {
        const roomEnd = window.innerWidth - triggerRect.right - gap;
        const roomStart = triggerRect.left - gap;
        side = panelRect.width <= roomEnd || roomEnd >= roomStart ? "end" : "start";
      } else {
        const roomEnd = window.innerHeight - triggerRect.bottom - gap;
        const roomStart = triggerRect.top - gap;
        side = panelRect.height <= roomEnd || roomEnd >= roomStart ? "end" : "start";
      }
    }
    inner.dataset["side"] = side;
  }

  private closePanel(): void {
    if (!this.isOpen) {
      return;
    }
    this.isOpen = false;
    this.showPanelState();
  }

  // ── Direction ──

  private applyDirection(): void {
    const dir = this.expandDirection;
    let effective: string;
    if (dir === "horizontal" || dir === "vertical") {
      effective = dir;
    } else {
      effective = window.innerWidth > 768 ? "vertical" : "horizontal";
    }

    const sectionsDir = this.sectionsDirection;
    // 'auto' defaults to stacking sections vertically — keeps each section's
    // option row free to grow horizontally without sections fighting for width.
    const effectiveSections = sectionsDir === "horizontal" || sectionsDir === "vertical" ? sectionsDir : "vertical";

    const effectiveLabelPos = effectiveLabelPosition(this.labelPosition, effective);

    const explicitSide = this.expandSide;
    const initialSide = explicitSide === "start" ? "start" : "end";

    const inner = this.querySelector<HTMLElement>(".theme-controller-inner");
    if (inner) {
      inner.dataset["direction"] = effective;
      inner.dataset["sectionsDirection"] = effectiveSections;
      inner.dataset["labelPosition"] = effectiveLabelPos;
      // Set a baseline side; auto-detection runs again when the panel opens.
      inner.dataset["side"] ??= initialSide;
      if (this.showLabels) {
        inner.dataset["showLabels"] = "";
      } else {
        delete inner.dataset["showLabels"];
      }
    }
  }

  // ── Events ──

  private bindEvents(): void {
    // Trigger
    this.querySelector("[data-theme-trigger]")?.addEventListener(
      "click",
      () => {
        this.togglePanel();
      },
      { passive: true },
    );

    // Family clicks
    for (const btn of this.querySelectorAll<HTMLElement>("[data-family-option]")) {
      btn.addEventListener(
        "click",
        () => {
          this.currentFamily = btn.dataset["familyOption"] || this.currentFamily;
          this.commitSelection();
        },
        { passive: true },
      );
    }

    // Axis clicks — scheme / contrast / color-vision. Each is independent and
    // leaves the panel open so several axes can be adjusted in one go.
    for (const btn of this.querySelectorAll<HTMLElement>("[data-scheme-option]")) {
      btn.addEventListener(
        "click",
        () => {
          this.currentScheme = oneOf(btn.dataset["schemeOption"], ["system", "light", "dark"], this.currentScheme);
          this.commitSelection();
        },
        { passive: true },
      );
    }
    for (const btn of this.querySelectorAll<HTMLElement>("[data-contrast-option]")) {
      btn.addEventListener(
        "click",
        () => {
          this.currentContrast = oneOf(
            btn.dataset["contrastOption"],
            ["system", "normal", "more"],
            this.currentContrast,
          );
          this.commitSelection();
        },
        { passive: true },
      );
    }
    for (const btn of this.querySelectorAll<HTMLElement>("[data-variation-option]")) {
      btn.addEventListener(
        "click",
        () => {
          this.currentVariation = btn.dataset["variationOption"] || this.currentVariation;
          this.commitSelection();
        },
        { passive: true },
      );
    }

    this.addEventListener("keydown", this.handleKeydown);

    // Outside click
    document.addEventListener("click", this.handleOutsideClick);

    // Resize for auto direction and/or auto side detection. bindEvents() also
    // runs on attribute changes, so drop any previous registration first —
    // the axes may no longer be 'auto'.
    window.removeEventListener("resize", this.handleResize);
    if (this.expandDirection === "auto" || this.expandSide === "auto") {
      window.addEventListener("resize", this.handleResize);
    }

    // System theme changes. matchMedia() hands back a fresh MediaQueryList each
    // call, so keep the ones we subscribe to — removeEventListener on a
    // different instance would not detach us.
    if (window.matchMedia && this.mediaQueries.length === 0) {
      for (const query of ["(prefers-color-scheme: dark)", "(prefers-contrast: more)"]) {
        const mq = window.matchMedia(query);
        mq.addEventListener("change", this.handleSystemChange);
        this.mediaQueries.push(mq);
      }
    }

    // Init direction
    this.applyDirection();

    // Init family swatches
    this.initSwatches();
  }

  private readonly handleOutsideClick = (e: Event): void => {
    if (!this.contains(e.target as Node)) {
      this.closePanel();
    }
  };

  private readonly handleResize = (): void => {
    clearTimeout(this.resizeTimer);
    this.resizeTimer = setTimeout(() => {
      this.applyDirection();
      if (this.isOpen) {
        this.resolveSide();
      }
    }, 100);
  };

  private readonly handleSystemChange = (): void => {
    // Re-apply when either system-aware axis is following the OS.
    if (this.currentScheme === "system" || this.currentContrast === "system") {
      this.applyCurrentSelection();
    }
  };

  private readonly reinit = (): void => {
    this.restorePreferences();
    this.applyCurrentSelection();
  };

  private initSwatches(): void {
    for (const swatch of this.querySelectorAll<HTMLElement>("[data-family-swatch]")) {
      const fam = this.families.find((f) => f.id === swatch.dataset["familySwatch"]);
      if (!fam) {
        continue;
      }
      const lightVariant =
        fam.variants.find((v) => v.scheme === "light" && (v.contrast ?? "normal") === "normal" && !v.variation) ??
        fam.variants.find((v) => v.scheme === "light") ??
        (fam.variants[0] as ThemeConfig);
      swatch.style.backgroundColor = lightVariant.colors.interactive.default;
    }
  }

  // ── SVG helpers ──

  private systemIconSvg(): string {
    return `<rect x="2.5" y="3.5" width="15" height="11" rx="1.5" stroke="currentColor" stroke-width="1.5"/>
      <path d="M2.5 7.5h15" stroke="currentColor" stroke-width="1.5"/>
      <path d="M7 16.5h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`;
  }

  private schemeIconSvg(scheme: "light" | "dark"): string {
    return scheme === "light"
      ? `<circle cx="10" cy="10" r="4" stroke="currentColor" stroke-width="2"/>
        <path d="M10 2V4M10 16V18M18 10H16M4 10H2M15.66 4.34 14.24 5.76M5.76 14.24 4.34 15.66M15.66 15.66 14.24 14.24M5.76 5.76 4.34 4.34" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`
      : `<path d="M17 12.5A7.5 7.5 0 1 1 7.5 3a6 6 0 0 0 9.5 9.5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`;
  }

  private contrastIconSvg(value: ThemeContrastSetting): string {
    if (value === "system") {
      return this.systemIconSvg();
    }
    if (value === "more") {
      // Half-filled circle — the universal "contrast" glyph.
      return `<circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="2"/>
        <path d="M10 3a7 7 0 0 0 0 14z" fill="currentColor"/>`;
    }
    return `<circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5"/>`;
  }

  private variationIconSvg(value: string): string {
    if (value === "normal") {
      return `<circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5"/>`;
    }
    // Eye glyph for a color-vision adaptation.
    return `<path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
      <circle cx="10" cy="10" r="2.5" fill="currentColor"/>`;
  }

  private svgWrap(inner: string, attrs = ""): string {
    return `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" ${attrs}>${inner}</svg>`;
  }

  /** Build one axis option button. */
  private optionButton(attr: string, rawValue: string, rawLabel: string, iconSvg: string): string {
    const value = escapeHtml(rawValue);
    const label = escapeHtml(rawLabel);
    return `<button type="button" class="theme-option-btn" role="menuitemradio" tabindex="-1" aria-checked="false"
      ${attr}="${value}" aria-label="${label}" title="${label}">
      ${this.svgWrap(iconSvg, 'class="option-icon"')}
      ${this.showLabels ? `<span class="option-label">${label}</span>` : ""}
    </button>`;
  }

  /** Build a labelled section wrapping a row of option buttons. */
  private panelSection(rawLabel: string, optionsHtml: string, extraClass = ""): string {
    const label = escapeHtml(rawLabel);
    return `<div class="panel-section ${extraClass}" role="group" aria-label="${label}">
        <div class="section-label" aria-hidden="true">${label}</div>
        <div class="section-options">${optionsHtml}</div>
      </div>`;
  }

  private titleCase(value: string): string {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  // ── Render ──

  private render(): void {
    const text = { ...DEFAULT_LABELS, ...parseLabels(this.getAttribute("labels")) };

    // Fixed trigger glyphs keyed on the active scheme (or system).
    const triggerGlyphs: Array<[string, string]> = [
      ["system", this.systemIconSvg()],
      ["scheme-light", this.schemeIconSvg("light")],
      ["scheme-dark", this.schemeIconSvg("dark")],
    ];
    const triggerIcons = triggerGlyphs
      .map(([key, svg]) => `<span class="trigger-icon" data-trigger-icon="${key}">${this.svgWrap(svg)}</span>`)
      .join("");

    const sections: string[] = [];

    // Family (only when more than one family is loaded)
    if (this.hasMultipleFamilies) {
      const familyButtons = this.families
        .map((fam) => {
          const id = escapeHtml(fam.id);
          const label = escapeHtml(fam.label);
          return `<button type="button" class="theme-option-btn family-btn" role="menuitemradio" tabindex="-1" aria-checked="false"
              data-family-option="${id}" aria-label="${label}" title="${label}">
              <span class="option-swatch" data-family-swatch="${id}"></span>
              ${this.showLabels ? `<span class="option-label">${label}</span>` : ""}
            </button>`;
        })
        .join("");
      sections.push(this.panelSection(text.family, familyButtons, "family-section"));
    }

    // Scheme (always)
    const schemeButtons = [
      this.optionButton("data-scheme-option", "system", text.system, this.systemIconSvg()),
      this.optionButton("data-scheme-option", "light", text.light, this.schemeIconSvg("light")),
      this.optionButton("data-scheme-option", "dark", text.dark, this.schemeIconSvg("dark")),
    ].join("");
    sections.push(this.panelSection(text.scheme, schemeButtons));

    // Contrast (gated)
    if (this.showContrastControl) {
      const contrastButtons = [
        this.optionButton("data-contrast-option", "system", text.system, this.contrastIconSvg("system")),
        this.optionButton("data-contrast-option", "normal", text.normal, this.contrastIconSvg("normal")),
        this.optionButton("data-contrast-option", "more", text.more, this.contrastIconSvg("more")),
      ].join("");
      sections.push(this.panelSection(text.contrast, contrastButtons));
    }

    // Color-vision (gated)
    if (this.showVariationControl) {
      const labelFor = (id: string): string => (text as ThemeControllerLabels)[id] ?? this.titleCase(id);
      const variationButtons = [
        this.optionButton("data-variation-option", "normal", text.normal, this.variationIconSvg("normal")),
        ...this.variations.map((v) =>
          this.optionButton("data-variation-option", v, labelFor(v), this.variationIconSvg(v)),
        ),
      ].join("");
      sections.push(this.panelSection(text.variation, variationButtons));
    }

    const panelContent = sections.join('<div class="panel-divider" role="separator"></div>');

    this.innerHTML = `
      <div class="theme-controller-inner">
        <button type="button" class="theme-trigger" aria-label="${escapeHtml(text.trigger)}" aria-haspopup="menu" aria-expanded="false" data-theme-trigger>
          ${triggerIcons}
        </button>
        <div class="theme-panel" role="menu" aria-label="${escapeHtml(text.menu)}">
          ${panelContent}
        </div>
      </div>
    `;

    // Inject styles once
    if (!document.getElementById("theme-controller-styles")) {
      const style = document.createElement("style");
      style.id = "theme-controller-styles";
      style.textContent = ThemeControllerElement.styles;
      document.head.appendChild(style);
    }
  }

  // ── Public API for programmatic theming ──

  /** Set the active family by ID. */
  setFamily(familyId: string): void {
    this.currentFamily = familyId;
    this.commitSelection();
  }

  /** Set the scheme axis: 'system' | 'light' | 'dark'. */
  setScheme(scheme: ThemeSchemeSetting): void {
    this.currentScheme = scheme;
    this.commitSelection();
  }

  /** Set the contrast axis: 'system' | 'normal' | 'more'. */
  setContrast(contrast: ThemeContrastSetting): void {
    this.currentContrast = contrast;
    this.commitSelection();
  }

  /** Set the color-vision axis: 'normal' or a variation id (e.g. 'protanopia'). */
  setVariation(variation: string): void {
    this.currentVariation = variation || "normal";
    this.commitSelection();
  }

  /**
   * @deprecated Use `setScheme` / `setContrast` / `setVariation`. Parses the old
   * composite variant keys ('system', 'base-light', 'high-contrast-dark',
   * 'color-blind-protanopia-light') into the three axes for migration.
   */
  setVariant(variant: string): void {
    if (variant === "system") {
      this.currentScheme = "system";
      this.currentContrast = "system";
      this.currentVariation = "normal";
    } else {
      const parts = variant.split("-");
      const scheme = parts.at(-1);
      if (scheme === "light" || scheme === "dark") {
        this.currentScheme = scheme;
      }
      const rest = parts.slice(0, -1).join("-");
      if (rest === "high-contrast") {
        this.currentContrast = "more";
        this.currentVariation = "normal";
      } else if (rest.startsWith("color-blind-")) {
        this.currentContrast = "normal";
        this.currentVariation = rest.slice("color-blind-".length);
      } else {
        this.currentContrast = "normal";
        this.currentVariation = "normal";
      }
    }
    this.commitSelection();
  }

  /** Get all available theme configs. */
  getThemes(): ThemeConfig[] {
    return [...this.themes];
  }

  /** Get all families. */
  getFamilies(): ThemeFamily[] {
    return [...this.families];
  }

  static readonly styles = `
    theme-controller {
      display: inline-flex;
    }
    .theme-controller-inner {
      position: relative;
      display: inline-flex;
    }
    .theme-trigger {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--theme-trigger-size, 2.5rem);
      height: var(--theme-trigger-size, 2.5rem);
      padding: 0;
      border: 1px solid var(--theme-border-default, #dee2e6);
      border-radius: 0.5rem;
      background: var(--theme-bg-primary, #ffffff);
      color: var(--theme-fg-primary, #212529);
      cursor: pointer;
      transition: background 0.2s, border-color 0.2s, box-shadow 0.2s;
      z-index: 2;
      position: relative;
    }
    .theme-trigger:hover {
      background: var(--theme-bg-secondary, #f8f9fa);
      border-color: var(--theme-border-hover, #adb5bd);
    }
    .theme-trigger:focus-visible {
      outline: 2px solid var(--theme-border-focus, #0d6efd);
      outline-offset: 2px;
    }
    .trigger-icon {
      display: none;
      flex-shrink: 0;
      line-height: 0;
    }
    .trigger-icon svg {
      /*
      Scale the icon with the trigger instead of leaning on the SVG's intrinsic
      20px attributes, so consumers who resize the trigger keep a centred,
      proportional icon. Defaults to half the trigger (1.25rem / 20px at the
      2.5rem default — unchanged). --theme-trigger-icon-size overrides the icon
      size independently of the trigger.
      */
      width: var(--theme-trigger-icon-size, calc(var(--theme-trigger-size, 2.5rem) * 0.5));
      height: var(--theme-trigger-icon-size, calc(var(--theme-trigger-size, 2.5rem) * 0.5));
    }
    .theme-panel {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      position: absolute;
      z-index: 1;
      opacity: 0;
      visibility: hidden;
      transition: opacity 0.2s ease, visibility 0.2s ease, transform 0.2s ease;
      background: var(--theme-bg-primary, #ffffff);
      border: 1px solid var(--theme-border-default, #dee2e6);
      border-radius: 0.5rem;
      padding: 0.375rem;
      box-shadow: 0 4px 12px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04);
      width: max-content;
      max-width: calc(100vw - 1rem);
      align-items: stretch;
    }
    .theme-panel.open {
      opacity: 1;
      visibility: visible;
      /* Visible at once, or the option could not take focus on opening. */
      transition: opacity 0.2s ease, transform 0.2s ease;
    }
    /* Vertical expand: end = below trigger, start = above trigger */
    [data-direction="vertical"][data-side="end"] .theme-panel {
      top: calc(100% + 0.375rem);
      right: 0;
      transform: translateY(-0.5rem);
    }
    [data-direction="vertical"][data-side="end"] .theme-panel.open {
      transform: translateY(0);
    }
    [data-direction="vertical"][data-side="start"] .theme-panel {
      bottom: calc(100% + 0.375rem);
      right: 0;
      transform: translateY(0.5rem);
    }
    [data-direction="vertical"][data-side="start"] .theme-panel.open {
      transform: translateY(0);
    }
    [data-direction="vertical"][data-align="start"] .theme-panel {
      right: auto;
      left: 0;
    }
    /* Horizontal expand: end = right of trigger, start = left of trigger */
    [data-direction="horizontal"][data-side="end"] .theme-panel {
      top: 50%;
      left: calc(100% + 0.375rem);
      transform: translateY(-50%) translateX(-0.5rem);
    }
    [data-direction="horizontal"][data-side="end"] .theme-panel.open {
      transform: translateY(-50%) translateX(0);
    }
    [data-direction="horizontal"][data-side="start"] .theme-panel {
      top: 50%;
      right: calc(100% + 0.375rem);
      transform: translateY(-50%) translateX(0.5rem);
    }
    [data-direction="horizontal"][data-side="start"] .theme-panel.open {
      transform: translateY(-50%) translateX(0);
    }
    /* Arrangement of family/mode sections inside the panel */
    [data-sections-direction="vertical"] .theme-panel {
      flex-direction: column;
    }
    [data-sections-direction="horizontal"] .theme-panel {
      flex-direction: row;
      align-items: stretch;
    }
    .panel-section {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      min-width: 0;
    }
    [data-sections-direction="horizontal"] .panel-section {
      flex: 0 1 auto;
    }
    .section-label {
      font-size: 0.625rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--theme-fg-tertiary, #6c757d);
      padding: 0 0.25rem;
    }
    .section-options {
      display: flex;
      gap: 0.25rem;
    }
    /* Option flow follows expand-direction */
    [data-direction="vertical"] .section-options {
      flex-direction: column;
      align-items: stretch;
    }
    [data-direction="horizontal"] .section-options {
      flex-direction: row;
      align-items: stretch;
    }
    /* In simple (single-family) mode, buttons sit directly under .theme-panel */
    [data-direction="vertical"] .theme-panel > .theme-option-btn {
      align-self: stretch;
    }
    .panel-divider {
      background: var(--theme-border-default, #dee2e6);
      flex-shrink: 0;
    }
    [data-sections-direction="vertical"] .panel-divider {
      height: 1px;
      width: auto;
      margin: 0.125rem 0;
    }
    [data-sections-direction="horizontal"] .panel-divider {
      width: 1px;
      height: auto;
      margin: 0 0.125rem;
      align-self: stretch;
    }
    .theme-option-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.375rem;
      min-width: 2.25rem;
      min-height: 2.25rem;
      padding: 0.25rem 0.375rem;
      border: 1px solid transparent;
      border-radius: 0.375rem;
      background: transparent;
      color: var(--theme-fg-primary, #212529);
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s, color 0.15s;
      flex-shrink: 0;
    }
    /* Without labels keep the original compact square shape */
    .theme-controller-inner:not([data-show-labels]) .theme-option-btn {
      width: 2.25rem;
      height: 2.25rem;
      padding: 0;
    }
    /* With labels, let buttons grow to fit text content */
    [data-show-labels] .theme-option-btn {
      width: auto;
      height: auto;
    }
    /* Label position relative to icon */
    [data-show-labels][data-label-position="below"] .theme-option-btn {
      flex-direction: column;
      gap: 0.25rem;
      padding: 0.375rem 0.5rem;
    }
    [data-show-labels][data-label-position="above"] .theme-option-btn {
      flex-direction: column-reverse;
      gap: 0.25rem;
      padding: 0.375rem 0.5rem;
    }
    [data-show-labels][data-label-position="right"] .theme-option-btn {
      flex-direction: row;
      justify-content: flex-start;
      padding: 0.375rem 0.625rem;
    }
    [data-show-labels][data-label-position="left"] .theme-option-btn {
      flex-direction: row-reverse;
      justify-content: flex-start;
      padding: 0.375rem 0.625rem;
    }
    .theme-option-btn:hover {
      background: var(--theme-bg-secondary, #f8f9fa);
      border-color: var(--theme-border-default, #dee2e6);
    }
    .theme-option-btn:focus-visible {
      outline: 2px solid var(--theme-border-focus, #0d6efd);
      outline-offset: 1px;
    }
    .theme-option-btn.active {
      background: var(--theme-interactive-default, #0d6efd);
      color: #ffffff;
      border-color: var(--theme-interactive-default, #0d6efd);
    }
    .theme-option-btn.active:hover {
      background: var(--theme-interactive-hover, #0b5ed7);
      border-color: var(--theme-interactive-hover, #0b5ed7);
    }
    .option-icon {
      flex-shrink: 0;
    }
    .option-label {
      font-size: var(--theme-controller-label-font-size, 0.75rem);
      font-family: var(--theme-controller-label-font-family, inherit);
      font-weight: var(--theme-controller-label-font-weight, 500);
      color: var(--theme-controller-label-color, inherit);
      letter-spacing: var(--theme-controller-label-letter-spacing, normal);
      line-height: var(--theme-controller-label-line-height, 1.2);
      white-space: nowrap;
    }
    .option-swatch {
      width: 1rem;
      height: 1rem;
      border-radius: 50%;
      border: 1.5px solid var(--theme-border-default, #dee2e6);
      flex-shrink: 0;
    }
    .family-btn.active .option-swatch {
      border-color: #ffffff;
    }
  `;
}

export function registerThemeController(): void {
  if (!customElements.get("theme-controller")) {
    customElements.define("theme-controller", ThemeControllerElement);
  }
}
