import { adoptStyles } from "../../../../shared/dom/adopt-styles";
import { escapeHtml } from "../../../../shared/dom/escape-html";
import { SSRSafeHTMLElement } from "../../../../shared/dom/ssr-base";
import { filterThemesByPreset, groupByFamily } from "../theme-config";
import type { ThemeConfig, ThemePreset } from "../types";
import { onThemesRegistered, themesFor } from "./theme-registry";

/** "1 variant", "3 variants". */
function variantCount(count: number): string {
  return count === 1 ? "1 variant" : `${count} variants`;
}

/**
 * <theme-preview> — Renders a color palette grid for all theme tokens.
 *
 * Framework-agnostic Web Component. Generates static HTML — no interactivity.
 *
 * @attr {string} preset - 'basic' | 'accessible' | 'full'
 * @attr {string} family - Filter to a specific family ID
 * @attr {string} theme - Filter to a specific theme ID, or 'all'
 * @attr {string} families - Ids of the families to show, separated by spaces, in that order
 * @attr {string} themes - JSON string of ThemeConfig[], in place of the themes from `registerThemes()`
 */
export class ThemePreviewElement extends SSRSafeHTMLElement {
  /** Set once rendered. Attributes present from the start report a change each before that. */
  private ready = false;
  private stopRegistry: (() => void) | undefined;

  static get observedAttributes(): string[] {
    return ["preset", "family", "families", "theme", "themes"];
  }

  connectedCallback(): void {
    this.render();
    this.stopRegistry = onThemesRegistered(() => this.render());
    this.ready = true;
  }

  disconnectedCallback(): void {
    this.ready = false;
    this.stopRegistry?.();
  }

  attributeChangedCallback(_name: string, oldValue: string | null, newValue: string | null): void {
    if (this.ready && oldValue !== newValue) {
      this.render();
    }
  }

  private resolveThemes(): ThemeConfig[] {
    let themes = themesFor(this);

    const preset = this.getAttribute("preset");
    if (preset) {
      themes = filterThemesByPreset(themes, preset as ThemePreset);
    }

    const themeFilter = this.getAttribute("theme");
    if (themeFilter && themeFilter !== "all") {
      themes = themes.filter((t) => t.id === themeFilter);
    }

    return themes;
  }

  private renderColorItem(name: string, varName: string, color: string): string {
    const value = escapeHtml(color);
    return `
      <div class="tp-color-item">
        <div class="tp-color-swatch" data-color="${value}"></div>
        <div class="tp-color-info">
          <span class="tp-color-name">${name}</span>
          <code class="tp-color-var">${varName}</code>
          <span class="tp-color-value">${value}</span>
        </div>
      </div>
    `;
  }

  private renderThemeCard(config: ThemeConfig, showFamily: boolean): string {
    const title = !showFamily && config.familyLabel ? `${config.familyLabel} — ${config.label}` : config.label;

    return `
      <div class="tp-theme-card">
        <div class="tp-theme-header">
          <h3 class="tp-theme-name">${escapeHtml(title)}</h3>
          ${config.description ? `<p class="tp-theme-desc">${escapeHtml(config.description)}</p>` : ""}
        </div>
        <div class="tp-color-section">
          <h4 class="tp-section-title">Background</h4>
          <div class="tp-color-grid">
            ${this.renderColorItem("Primary", "--theme-bg-primary", config.colors.background.primary)}
            ${this.renderColorItem("Secondary", "--theme-bg-secondary", config.colors.background.secondary)}
            ${this.renderColorItem("Tertiary", "--theme-bg-tertiary", config.colors.background.tertiary)}
          </div>
        </div>
        <div class="tp-color-section">
          <h4 class="tp-section-title">Foreground</h4>
          <div class="tp-color-grid">
            ${this.renderColorItem("Primary", "--theme-fg-primary", config.colors.foreground.primary)}
            ${this.renderColorItem("Secondary", "--theme-fg-secondary", config.colors.foreground.secondary)}
            ${this.renderColorItem("Tertiary", "--theme-fg-tertiary", config.colors.foreground.tertiary)}
          </div>
        </div>
        <div class="tp-color-section">
          <h4 class="tp-section-title">Interactive</h4>
          <div class="tp-color-grid">
            ${this.renderColorItem("Default", "--theme-interactive-default", config.colors.interactive.default)}
            ${this.renderColorItem("Hover", "--theme-interactive-hover", config.colors.interactive.hover)}
          </div>
        </div>
        <div class="tp-color-section">
          <h4 class="tp-section-title">Semantic</h4>
          <div class="tp-color-grid">
            ${this.renderColorItem("Success", "--theme-success", config.colors.semantic.success)}
            ${this.renderColorItem("Warning", "--theme-warning", config.colors.semantic.warning)}
            ${this.renderColorItem("Error", "--theme-error", config.colors.semantic.error)}
            ${this.renderColorItem("Info", "--theme-info", config.colors.semantic.info)}
          </div>
        </div>
      </div>
    `;
  }

  private render(): void {
    const themes = this.resolveThemes();
    const families = groupByFamily(themes);
    const showFamilyHeaders = families.length > 1;

    const html = families
      .map(
        (fam) => `
        <div class="tp-family-group">
          ${
            showFamilyHeaders
              ? `<div class="tp-family-header">
                  <h3 class="tp-family-name">${escapeHtml(fam.label)}</h3>
                  <span class="tp-family-count">${variantCount(fam.variants.length)}</span>
                </div>`
              : ""
          }
          <div class="tp-theme-grid">
            ${fam.variants.map((v) => this.renderThemeCard(v, showFamilyHeaders)).join("")}
          </div>
        </div>
      `,
      )
      .join("");

    this.innerHTML = `
      <div class="tp-preview">
        <h2 class="tp-preview-title">Theme Color Palette</h2>
        <p class="tp-preview-desc">
          Preview of color tokens across theme families and variants.
          These colors are available as CSS custom properties in your application.
        </p>
        ${html}
      </div>
    `;

    // Set from script: a Content Security Policy blocks `style` attributes in markup.
    for (const swatch of this.querySelectorAll<HTMLElement>(".tp-color-swatch")) {
      swatch.style.backgroundColor = swatch.dataset["color"] ?? "";
    }

    adoptStyles(ThemePreviewElement.styles);
  }

  static readonly styles = `
    theme-preview {
      display: block;
      --tp-bg: var(--theme-bg-primary, #ffffff);
      --tp-surface: var(--theme-bg-secondary, #f8f9fa);
      --tp-code-bg: var(--theme-bg-tertiary, #e9ecef);
      --tp-fg: var(--theme-fg-primary, #212529);
      --tp-muted: var(--theme-fg-secondary, #495057);
      --tp-border: var(--theme-border-default, #dee2e6);
    }
    /* Dark without the colors of a controller, so with a toggle or data attributes. */
    :is(.dark, .scheme-dark) theme-preview {
      --tp-bg: var(--theme-bg-primary, #212529);
      --tp-surface: var(--theme-bg-secondary, #343a40);
      --tp-code-bg: var(--theme-bg-tertiary, #495057);
      --tp-fg: var(--theme-fg-primary, #f8f9fa);
      --tp-muted: var(--theme-fg-secondary, #dee2e6);
      --tp-border: var(--theme-border-default, #495057);
    }
    .tp-preview { padding: 2rem; background: var(--tp-bg); border-radius: 0.5rem; }
    .tp-preview-title { font-size: 1.875rem; font-weight: 700; margin-bottom: 0.5rem; color: var(--tp-fg); }
    .tp-preview-desc { font-size: 1rem; color: var(--tp-muted); margin-bottom: 2rem; }
    .tp-family-group { margin-bottom: 2.5rem; }
    .tp-family-group:last-child { margin-bottom: 0; }
    .tp-family-header { display: flex; align-items: baseline; gap: 0.75rem; margin-bottom: 1rem; padding-bottom: 0.5rem; border-bottom: 2px solid var(--tp-border); }
    .tp-family-name { font-size: 1.5rem; font-weight: 700; color: var(--tp-fg); margin: 0; }
    .tp-family-count { font-size: 0.875rem; color: var(--tp-muted); }
    .tp-theme-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 2rem; }
    .tp-theme-card { border: 1px solid var(--tp-border); border-radius: 0.5rem; padding: 1.5rem; background: var(--tp-surface); }
    .tp-theme-header { margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 2px solid var(--tp-border); }
    .tp-theme-name { font-size: 1.25rem; font-weight: 600; margin-bottom: 0.25rem; color: var(--tp-fg); }
    .tp-theme-desc { font-size: 0.875rem; color: var(--tp-muted); margin: 0; }
    .tp-color-section { margin-bottom: 1.5rem; }
    .tp-color-section:last-child { margin-bottom: 0; }
    .tp-section-title { font-size: 0.875rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--tp-muted); margin-bottom: 0.75rem; }
    .tp-color-grid { display: grid; gap: 0.75rem; }
    .tp-color-item { display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem; background: var(--tp-bg); border: 1px solid var(--tp-border); border-radius: 0.375rem; }
    .tp-color-swatch { width: 3rem; height: 3rem; border-radius: 0.25rem; border: 1px solid var(--tp-border); flex-shrink: 0; }
    .tp-color-info { display: flex; flex-direction: column; gap: 0.125rem; min-width: 0; }
    .tp-color-name { font-size: 0.875rem; font-weight: 500; color: var(--tp-fg); }
    .tp-color-var { font-size: 0.75rem; font-family: "Courier New", monospace; color: var(--tp-fg); background: var(--tp-code-bg); padding: 0.125rem 0.375rem; border-radius: 0.25rem; align-self: flex-start; }
    .tp-color-value { font-size: 0.75rem; font-family: "Courier New", monospace; color: var(--tp-muted); }
  `;
}

export function registerThemePreview(): void {
  if (!customElements.get("theme-preview")) {
    customElements.define("theme-preview", ThemePreviewElement);
  }
}
