/**
 * <theme-toggle> — Simple light/dark toggle button.
 *
 * Framework-agnostic Web Component. Works in any HTML page. Follows the OS
 * preference, also when it changes, until the visitor clicks; the choice is then
 * stored and used from there on. Shares that choice with <theme-controller>.
 *
 * @fires theme-change - On `document`, when the visitor clicks.
 *
 * @example
 * ```html
 * <script type="module" src="@sjohansson/astro-theme-toggle/core"></script>
 * <theme-toggle></theme-toggle>
 * ```
 *
 * @attr {string} apply-mode - 'class' | 'attribute' | 'both' (default: 'class').
 *   How the active light/dark theme is reflected on <html>: the `.dark` class,
 *   a data attribute, or both.
 * @attr {string} attribute-name - Base data attribute name (default: 'data-theme').
 *   Coerced to start with 'data-'. Used when apply-mode is 'attribute' or 'both'.
 * @attr {string} attribute-companions - 'false' to disable the derived
 *   data-*-scheme companion attribute (default: enabled).
 * @attr {string} label - Name of the button (default: 'Toggle theme').
 */
import { adoptStyles } from "../../../../shared/dom/adopt-styles";
import { escapeHtml } from "../../../../shared/dom/escape-html";
import { SSRSafeHTMLElement } from "../../../../shared/dom/ssr-base";
import { clearThemeColors } from "../theme-config";
import type { ThemeChangeDetail, ThemeScheme, ThemeSchemeSetting, ToggleApplyMode } from "../types";
import { RootAttributes, toAttributeName } from "./root-attributes";
import {
  announceThemeChange,
  applyScheme,
  onChoiceInOtherTab,
  readSchemeSetting,
  THEME_CHANGE_EVENT,
  writeSchemeSetting,
} from "./shared-state";
import { readStored } from "./storage";
import { applySchemeToThemeColor } from "./theme-color-meta";
import { STORED_COLORS_KEY } from "./theme-init";

export class ThemeToggleElement extends SSRSafeHTMLElement {
  private button: HTMLButtonElement | null = null;
  private sunIcon: SVGElement | null = null;
  private moonIcon: SVGElement | null = null;
  private readonly rootAttributes = new RootAttributes();
  /** What the visitor picked on this page, for when it cannot be stored. */
  private choice: ThemeSchemeSetting = "system";
  private stopOtherTabs: (() => void) | undefined;
  /** Kept so the listener can be released: matchMedia() returns a new object each call. */
  private systemQuery: MediaQueryList | undefined;

  static get observedAttributes(): string[] {
    return ["apply-mode", "attribute-name", "attribute-companions", "label"];
  }

  connectedCallback(): void {
    this.render();
    this.button = this.querySelector("button");
    this.sunIcon = this.querySelector(".sun-icon");
    this.moonIcon = this.querySelector(".moon-icon");
    this.applyTheme(this.getTheme());

    this.button?.addEventListener("click", this.handleClick);
    // Support Astro View Transitions if available
    document.addEventListener("astro:after-swap", this.reinit);
    document.addEventListener(THEME_CHANGE_EVENT, this.handleThemeChange);
    this.stopOtherTabs = onChoiceInOtherTab(this.reinit);
    this.systemQuery = window.matchMedia("(prefers-color-scheme: dark)");
    this.systemQuery.addEventListener("change", this.handleSystemChange);
  }

  disconnectedCallback(): void {
    this.stopOtherTabs?.();
    this.button?.removeEventListener("click", this.handleClick);
    document.removeEventListener("astro:after-swap", this.reinit);
    document.removeEventListener(THEME_CHANGE_EVENT, this.handleThemeChange);
    this.systemQuery?.removeEventListener("change", this.handleSystemChange);
    this.systemQuery = undefined;
  }

  attributeChangedCallback(name: string): void {
    if (name === "label") {
      this.button?.setAttribute("aria-label", this.label);
      this.button?.querySelector(".sr-only")?.replaceChildren(this.label);
    } else if (this.isConnected) {
      this.applyTheme(this.getTheme());
    }
  }

  private get applyMode(): ToggleApplyMode {
    const mode = this.getAttribute("apply-mode");
    return mode === "attribute" || mode === "both" ? mode : "class";
  }

  /** Companions default ON — opt out with `attribute-companions="false"`. */
  private get attributeCompanions(): boolean {
    return this.getAttribute("attribute-companions") !== "false";
  }

  private get label(): string {
    return this.getAttribute("label") || "Toggle theme";
  }

  private readonly reinit = (): void => {
    this.button = this.querySelector("button");
    this.sunIcon = this.querySelector(".sun-icon");
    this.moonIcon = this.querySelector(".moon-icon");
    this.applyTheme(this.getTheme());
  };

  private readonly handleClick = (): void => {
    const scheme = this.getTheme() === "dark" ? "light" : "dark";
    this.choice = scheme;
    writeSchemeSetting(scheme);
    this.applyTheme(scheme);
    announceThemeChange({ source: this, scheme });
  };

  /** Another element on the page changed the theme. */
  private readonly handleThemeChange = (event: CustomEvent<ThemeChangeDetail>): void => {
    const { source, scheme } = event.detail;
    if (source !== this) {
      this.choice = scheme;
      this.applyTheme(this.getTheme());
    }
  };

  /** Re-apply when the OS switches. A choice by the visitor wins, see getTheme(). */
  private readonly handleSystemChange = (): void => {
    this.applyTheme(this.getTheme());
  };

  private get setting(): ThemeSchemeSetting {
    return readSchemeSetting() ?? this.choice;
  }

  private getTheme(): ThemeScheme {
    const { setting } = this;
    if (setting !== "system") {
      return setting;
    }
    if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  }

  private applyTheme(theme: ThemeScheme): void {
    const root = document.documentElement;
    const isDark = theme === "dark";
    const mode = this.applyMode;

    applyScheme(theme);
    applySchemeToThemeColor(this.setting);

    // The init script replays the colors a controller stored on another page. Nothing
    // on this page would update them, so drop them.
    if (readStored(STORED_COLORS_KEY) !== null && !document.querySelector("theme-controller")) {
      clearThemeColors(root);
    }

    // `.dark` class — kept for 'class' and 'both' modes.
    if (mode === "class" || mode === "both") {
      root.classList.toggle("dark", isDark);
    } else {
      root.classList.remove("dark");
    }

    // Data attribute(s) — set for 'attribute' and 'both' modes.
    if (mode === "attribute" || mode === "both") {
      // A controller sets the same attributes with the full theme id, so leave them to it.
      if (!document.querySelector('theme-controller:is([apply-mode="attribute"], [apply-mode="both"])')) {
        // A scheme is all it has, so what a controller left for the other axes goes away.
        this.rootAttributes.apply(
          toAttributeName(this.getAttribute("attribute-name")),
          { id: theme, scheme: theme },
          this.attributeCompanions,
        );
      }
    } else {
      this.rootAttributes.remove();
    }

    // Icon state is independent of apply mode.
    this.sunIcon?.classList.toggle("hidden", isDark);
    this.moonIcon?.classList.toggle("hidden", !isDark);
  }

  private render(): void {
    const label = escapeHtml(this.label);
    this.innerHTML = `
      <button type="button" aria-label="${label}">
        <span class="sr-only">${label}</span>
        <svg class="sun-icon" width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="10" cy="10" r="4" stroke="currentColor" stroke-width="2"></circle>
          <path d="M10 2V4M10 16V18M18 10H16M4 10H2M15.657 4.343L14.243 5.757M5.757 14.243L4.343 15.657M15.657 15.657L14.243 14.243M5.757 5.757L4.343 4.343" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path>
        </svg>
        <svg class="moon-icon hidden" width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M17 12.5A7.5 7.5 0 1 1 7.5 3a6 6 0 0 0 9.5 9.5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"></path>
        </svg>
      </button>
    `;

    adoptStyles(ThemeToggleElement.styles);
  }

  static readonly styles = `
    theme-toggle button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0.5rem;
      border: none;
      background: transparent;
      border-radius: 0.375rem;
      cursor: pointer;
      color: inherit;
      transition: background-color 0.2s;
    }
    theme-toggle button:hover {
      background-color: rgba(0, 0, 0, 0.1);
    }
    .dark theme-toggle button:hover {
      background-color: rgba(255, 255, 255, 0.1);
    }
    theme-toggle .sun-icon,
    theme-toggle .moon-icon {
      width: 1.25rem;
      height: 1.25rem;
    }
    theme-toggle .hidden {
      display: none;
    }
    theme-toggle .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border-width: 0;
    }
  `;
}

export function registerThemeToggle(): void {
  if (!customElements.get("theme-toggle")) {
    customElements.define("theme-toggle", ThemeToggleElement);
  }
}
