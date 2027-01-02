import { adoptStyles } from "../../../../shared/dom/adopt-styles";
import { SSRSafeHTMLElement } from "../../../../shared/dom/ssr-base";
import { applyThemeColors, clearThemeColors, themeColorValues } from "../theme-config";
import type {
  ThemeApplyMode,
  ThemeChangeDetail,
  ThemeConfig,
  ThemeContrastSetting,
  ThemeFamily,
  ThemeSchemeSetting,
} from "../types";
import { controllerMarkup, familySwatchColor } from "./controller-markup";
import { applyPanelLayout, placePanel } from "./controller-panel";
import { oneOf, ThemeSelection } from "./controller-selection";
import { CONTROLLER_STYLES } from "./controller-styles";
import { RootAttributes, toAttributeName } from "./root-attributes";
import { announceThemeChange, applyScheme, onChoiceInOtherTab, THEME_CHANGE_EVENT } from "./shared-state";
import { readStored, removeStored, writeStored } from "./storage";
import { applySchemeToThemeColor, ThemeColorMeta } from "./theme-color-meta";
import { STORED_COLORS_KEY, type StoredThemeColors } from "./theme-init";
import { awaitsThemes, onThemesRegistered, themesFor } from "./theme-registry";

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
 * @attr {string} themes - JSON string of ThemeConfig[], in place of the themes from `registerThemes()`
 * @attr {string} families - Ids of the families to offer, separated by spaces, in that order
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
 * @attr {boolean} theme-color - Color the browser around the page like the theme, with a
 *   <meta name="theme-color"> that holds its primary background.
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
  private readonly selection = new ThemeSelection();
  private isOpen = false;
  /** Set once rendered. Attributes present from the start report a change each before that. */
  private ready = false;
  private resizeTimer: ReturnType<typeof setTimeout> | undefined;
  /** Media queries we hold `change` listeners on, kept so they can be released. */
  private mediaQueries: MediaQueryList[] = [];
  private stopOtherTabs: (() => void) | undefined;
  private stopRegistry: (() => void) | undefined;
  private rootClasses: string[] = [];
  private readonly rootAttributes = new RootAttributes();
  private readonly themeColorMeta = new ThemeColorMeta();

  static get observedAttributes(): string[] {
    return [
      "preset",
      "expand-direction",
      "sections-direction",
      "expand-side",
      "show-labels",
      "label-position",
      "themes",
      "families",
      "labels",
      "family",
      "apply-mode",
      "attribute-name",
      "attribute-companions",
      "theme-color",
    ];
  }

  connectedCallback(): void {
    this.configure();
    this.render();
    this.selection.restore();
    this.applyCurrentSelection();
    this.bindEvents();

    document.addEventListener("astro:after-swap", this.reinit);
    document.addEventListener(THEME_CHANGE_EVENT, this.handleThemeChange);
    this.stopOtherTabs = onChoiceInOtherTab(this.reinit);
    this.stopRegistry = onThemesRegistered(this.update);
    this.ready = true;
  }

  disconnectedCallback(): void {
    this.ready = false;
    this.stopOtherTabs?.();
    this.stopRegistry?.();
    window.removeEventListener("load", this.update);
    this.themeColorMeta.set(undefined);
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
    if (this.ready && oldValue !== newValue) {
      this.update();
    }
  }

  /** Start over with the current attributes and themes. */
  private readonly update = (): void => {
    const focused = this.contains(document.activeElement) ? this.controlKey(document.activeElement) : undefined;
    this.configure();
    this.render();
    this.selection.restore();
    this.applyCurrentSelection();
    this.bindEvents();

    // The markup is new, so put back what the visitor was doing in the old one.
    if (this.isOpen) {
      this.showPanelState();
    }
    if (focused) {
      [...this.querySelectorAll("button")].find((btn) => this.controlKey(btn) === focused)?.focus();
    }
  };

  /** Tells one button of this element from another across renders. */
  private controlKey(control: Element | null): string {
    return JSON.stringify({ ...(control as HTMLElement | null)?.dataset });
  }

  // ── Configuration ──

  private configure(): void {
    this.selection.configure(themesFor(this), this.getAttribute("preset"));
  }

  /** The themes that the page needs are still to be registered. */
  private get isWaiting(): boolean {
    return awaitsThemes(this, readStored("theme-family"));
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

  /** Companions default ON — opt out with `attribute-companions="false"`. */
  private get attributeCompanions(): boolean {
    return this.getAttribute("attribute-companions") !== "false";
  }

  /** Apply, remember and announce a selection made by the visitor or through the public API. */
  private commitSelection(): void {
    this.applyCurrentSelection();
    this.selection.store({ family: !this.isWaiting });
    const { scheme, contrast, variation, family } = this.selection;
    announceThemeChange({ source: this, scheme, contrast, variation, family });
  }

  /** Another element on the page changed the theme. */
  private readonly handleThemeChange = (event: CustomEvent<ThemeChangeDetail>): void => {
    if (event.detail.source !== this) {
      this.selection.follow(event.detail);
      this.applyCurrentSelection();
    }
  };

  // ── Apply ──

  applyCurrentSelection(): void {
    const root = document.documentElement;
    const { theme: config, effectiveScheme: effScheme } = this.selection;
    const resolvedId = config?.id ?? "light";
    const familyId = config?.family ?? config?.id ?? this.selection.family;

    const mode = this.applyMode;

    applyScheme(effScheme);
    applySchemeToThemeColor(this.selection.scheme);
    // `.dark` follows along so class-based dark styles match, except in pure
    // attribute mode, which leaves that class to the site.
    if (mode !== "attribute") {
      root.classList.toggle("dark", effScheme === "dark");
    }
    this.updateTriggerIcon(effScheme);
    this.updateActiveStates();

    // The init script has put the stored theme on the page. Leave that, and what is stored for the next page, until
    // the themes are there. If they never come, the page falls back to the themes it has.
    if (this.isWaiting) {
      window.addEventListener("load", this.update, { once: true });
      return;
    }

    // Its own last classes too: those themes may not be in the list any more.
    root.classList.remove(
      ...this.rootClasses,
      ...this.selection.themes.map(({ id }) => `theme-${id}`),
      ...this.selection.families.map(({ id }) => `family-${id}`),
    );
    this.rootClasses = [`theme-${resolvedId}`, ...(familyId ? [`family-${familyId}`] : [])];
    root.classList.add(...this.rootClasses);
    this.themeColorMeta.set(this.hasAttribute("theme-color") ? config?.colors.background.primary : undefined);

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
      this.rootAttributes.apply(
        toAttributeName(this.getAttribute("attribute-name")),
        {
          id: resolvedId,
          family: familyId,
          scheme: effScheme,
          contrast: this.selection.effectiveContrast,
          variation: this.selection.effectiveVariation,
        },
        this.attributeCompanions,
      );
    } else {
      this.rootAttributes.remove();
    }
  }

  /** Show the trigger glyph for the active scheme, or the system glyph when fully system. */
  private updateTriggerIcon(effScheme: string): void {
    const allSystem = this.selection.scheme === "system" && this.selection.contrastFollowsSystem;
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
    sync("data-family-option", this.selection.family);
    sync("data-scheme-option", this.selection.scheme);
    sync("data-contrast-option", this.selection.contrast);
    sync("data-variation-option", this.selection.variation);
  }

  /** Set the theme's colors inline on <html>, and store them for the init script to replay before paint. */
  private applyColors(config: ThemeConfig): void {
    applyThemeColors(config.colors, document.documentElement);
    const stored: StoredThemeColors = { scheme: this.selection.effectiveScheme, vars: themeColorValues(config.colors) };
    if (this.selection.contrastFollowsSystem) {
      stored.systemContrast = this.selection.effectiveContrast;
    }
    writeStored(STORED_COLORS_KEY, JSON.stringify(stored));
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
    if (this.isOpen && this.inner) {
      placePanel(this.inner, this.expandSide);
    }
    this.querySelector(".theme-panel")?.classList.toggle("open", this.isOpen);
    this.querySelector("[data-theme-trigger]")?.setAttribute("aria-expanded", String(this.isOpen));
  }

  private closePanel(): void {
    if (!this.isOpen) {
      return;
    }
    this.isOpen = false;
    this.showPanelState();
  }

  private get inner(): HTMLElement | null {
    return this.querySelector<HTMLElement>(".theme-controller-inner");
  }

  private applyDirection(): void {
    if (this.inner) {
      applyPanelLayout(this.inner, {
        direction: this.expandDirection,
        sections: this.sectionsDirection,
        labels: this.labelPosition,
        side: this.expandSide,
        showLabels: this.showLabels,
      });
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

    // The panel stays open, so several axes can be adjusted in one go.
    for (const option of this.menuItems()) {
      option.addEventListener("click", () => this.pick(option.dataset), { passive: true });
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

  private pick({ familyOption, schemeOption, contrastOption, variationOption }: DOMStringMap): void {
    const { selection } = this;
    selection.family = familyOption || selection.family;
    selection.scheme = oneOf(schemeOption, ["system", "light", "dark"], selection.scheme);
    selection.contrast = oneOf(contrastOption, ["system", "normal", "more"], selection.contrast);
    selection.variation = variationOption || selection.variation;
    this.commitSelection();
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
      if (this.isOpen && this.inner) {
        placePanel(this.inner, this.expandSide);
      }
    }, 100);
  };

  private readonly handleSystemChange = (): void => {
    // Re-apply when either system-aware axis is following the OS.
    if (this.selection.scheme === "system" || this.selection.contrast === "system") {
      this.applyCurrentSelection();
    }
  };

  private readonly reinit = (): void => {
    this.selection.restore();
    this.applyCurrentSelection();
  };

  private initSwatches(): void {
    for (const swatch of this.querySelectorAll<HTMLElement>("[data-family-swatch]")) {
      const family = this.selection.families.find((f) => f.id === swatch.dataset["familySwatch"]);
      if (family) {
        swatch.style.backgroundColor = familySwatchColor(family);
      }
    }
  }

  // ── Render ──

  private render(): void {
    this.innerHTML = controllerMarkup({
      labels: this.getAttribute("labels"),
      showLabels: this.showLabels,
      families: this.selection.families,
      contrast: this.selection.hasContrast,
      variations: this.selection.hasVariation ? this.selection.variations : [],
    });
    adoptStyles(ThemeControllerElement.styles);
  }

  // ── Public API for programmatic theming ──

  /** Set the active family by ID. */
  setFamily(familyId: string): void {
    this.selection.family = familyId;
    this.commitSelection();
  }

  /** Set the scheme axis: 'system' | 'light' | 'dark'. */
  setScheme(scheme: ThemeSchemeSetting): void {
    this.selection.scheme = scheme;
    this.commitSelection();
  }

  /** Set the contrast axis: 'system' | 'normal' | 'more'. */
  setContrast(contrast: ThemeContrastSetting): void {
    this.selection.contrast = contrast;
    this.commitSelection();
  }

  /** Set the color-vision axis: 'normal' or a variation id (e.g. 'protanopia'). */
  setVariation(variation: string): void {
    this.selection.variation = variation || "normal";
    this.commitSelection();
  }

  /**
   * @deprecated Use `setScheme` / `setContrast` / `setVariation`. Parses the old
   * composite variant keys ('system', 'base-light', 'high-contrast-dark',
   * 'color-blind-protanopia-light') into the three axes for migration.
   */
  setVariant(variant: string): void {
    if (variant === "system") {
      this.selection.scheme = "system";
      this.selection.contrast = "system";
      this.selection.variation = "normal";
    } else {
      const parts = variant.split("-");
      const scheme = parts.at(-1);
      if (scheme === "light" || scheme === "dark") {
        this.selection.scheme = scheme;
      }
      const rest = parts.slice(0, -1).join("-");
      if (rest === "high-contrast") {
        this.selection.contrast = "more";
        this.selection.variation = "normal";
      } else if (rest.startsWith("color-blind-")) {
        this.selection.contrast = "normal";
        this.selection.variation = rest.slice("color-blind-".length);
      } else {
        this.selection.contrast = "normal";
        this.selection.variation = "normal";
      }
    }
    this.commitSelection();
  }

  /** Get all available theme configs. */
  getThemes(): ThemeConfig[] {
    return [...this.selection.themes];
  }

  /** Get all families. */
  getFamilies(): ThemeFamily[] {
    return [...this.selection.families];
  }

  static readonly styles = CONTROLLER_STYLES;
}

export function registerThemeController(): void {
  if (!customElements.get("theme-controller")) {
    customElements.define("theme-controller", ThemeControllerElement);
  }
}
