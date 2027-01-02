/** The HTML of <theme-controller>. */
import { escapeHtml } from "../../../../shared/dom/escape-html";
import type { ThemeConfig, ThemeControllerLabels, ThemeFamily } from "../types";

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

const ICONS = {
  system: `<rect x="2.5" y="3.5" width="15" height="11" rx="1.5" stroke="currentColor" stroke-width="1.5"/>
      <path d="M2.5 7.5h15" stroke="currentColor" stroke-width="1.5"/>
      <path d="M7 16.5h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`,
  light: `<circle cx="10" cy="10" r="4" stroke="currentColor" stroke-width="2"/>
        <path d="M10 2V4M10 16V18M18 10H16M4 10H2M15.66 4.34 14.24 5.76M5.76 14.24 4.34 15.66M15.66 15.66 14.24 14.24M5.76 5.76 4.34 4.34" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  dark: `<path d="M17 12.5A7.5 7.5 0 1 1 7.5 3a6 6 0 0 0 9.5 9.5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`,
  normal: `<circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5"/>`,
  // Half-filled circle, the universal "contrast" glyph.
  more: `<circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="2"/>
        <path d="M10 3a7 7 0 0 0 0 14z" fill="currentColor"/>`,
  // Eye, for a color-vision adaptation.
  variation: `<path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
      <circle cx="10" cy="10" r="2.5" fill="currentColor"/>`,
};

type Icon = keyof typeof ICONS;

export interface ControllerMarkupOptions {
  /** The `labels` attribute. */
  labels: string | null;
  showLabels: boolean;
  /** Families to pick from. One family needs no choice. */
  families: ThemeFamily[];
  contrast: boolean;
  /** Color-vision variations to pick from. */
  variations: string[];
}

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

function svg(icon: Icon, attributes = ""): string {
  return `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" ${attributes}>${ICONS[icon]}</svg>`;
}

/** One option of the menu. `image` is HTML, the rest is text. */
function option(axis: string, value: string, label: string, image: string, showLabel: boolean): string {
  const text = escapeHtml(label);
  return `<button type="button" class="theme-option-btn${axis === "family" ? " family-btn" : ""}" role="menuitemradio" tabindex="-1" aria-checked="false"
      data-${axis}-option="${escapeHtml(value)}" aria-label="${text}" title="${text}">
      ${image}
      ${showLabel ? `<span class="option-label">${text}</span>` : ""}
    </button>`;
}

/** A labelled group of options. */
function section(axis: string, label: string, options: string[]): string {
  const text = escapeHtml(label);
  return `<div class="panel-section${axis === "family" ? " family-section" : ""}" role="group" aria-label="${text}">
        <div class="section-label" aria-hidden="true">${text}</div>
        <div class="section-options">${options.join("")}</div>
      </div>`;
}

const titleCase = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);

export function controllerMarkup({
  labels,
  showLabels,
  families,
  contrast,
  variations,
}: ControllerMarkupOptions): string {
  const custom = parseLabels(labels);
  const text = { ...DEFAULT_LABELS, ...custom };
  const withIcon = (axis: string, value: string, label: string, icon: Icon): string =>
    option(axis, value, label, svg(icon, 'class="option-icon"'), showLabels);

  const sections: string[] = [];
  if (families.length > 1) {
    const options = families.map(({ id, label }) =>
      option(
        "family",
        id,
        label,
        `<span class="option-swatch" data-family-swatch="${escapeHtml(id)}"></span>`,
        showLabels,
      ),
    );
    sections.push(section("family", text.family, options));
  }
  sections.push(
    section("scheme", text.scheme, [
      withIcon("scheme", "system", text.system, "system"),
      withIcon("scheme", "light", text.light, "light"),
      withIcon("scheme", "dark", text.dark, "dark"),
    ]),
  );
  if (contrast) {
    sections.push(
      section("contrast", text.contrast, [
        withIcon("contrast", "system", text.system, "system"),
        withIcon("contrast", "normal", text.normal, "normal"),
        withIcon("contrast", "more", text.more, "more"),
      ]),
    );
  }
  if (variations.length > 0) {
    sections.push(
      section("variation", text.variation, [
        withIcon("variation", "normal", text.normal, "normal"),
        ...variations.map((id) =>
          withIcon("variation", id, (text as ThemeControllerLabels)[id] ?? titleCase(id), "variation"),
        ),
      ]),
    );
  }

  return `
      <div class="theme-controller-inner">
        <button type="button" class="theme-trigger" aria-label="${escapeHtml(text.trigger)}" aria-haspopup="menu" aria-expanded="false" data-theme-trigger>
          <span class="trigger-icon" data-trigger-icon="system">${svg("system")}</span>
          <span class="trigger-icon" data-trigger-icon="scheme-light">${svg("light")}</span>
          <span class="trigger-icon" data-trigger-icon="scheme-dark">${svg("dark")}</span>
        </button>
        <div class="theme-panel" role="menu" aria-label="${escapeHtml(text.menu)}">
          ${sections.join('<div class="panel-divider" role="separator"></div>')}
        </div>
      </div>
    `;
}

/** The color that stands for a family in the menu, from its plain light theme when it has one. */
export function familySwatchColor({ variants }: ThemeFamily): string {
  const light = variants.filter((theme) => theme.scheme === "light");
  const plain = light.find((theme) => (theme.contrast ?? "normal") === "normal" && !theme.variation);
  return (plain ?? light[0] ?? (variants[0] as ThemeConfig)).colors.interactive.default;
}
