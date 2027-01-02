/** What is picked in <theme-controller>: a family and three axes, and the theme they lead to. */
import { groupByFamily, resolveAxes, resolveTheme } from "../theme-config";
import type {
  ThemeChangeDetail,
  ThemeConfig,
  ThemeContrast,
  ThemeContrastSetting,
  ThemeFamily,
  ThemePreset,
  ThemeScheme,
  ThemeSchemeSetting,
} from "../types";
import { readSchemeSetting, writeSchemeSetting } from "./shared-state";
import { readStored, writeStored } from "./storage";

/** Return `value` when it is one of `allowed`, else `fallback`. */
export function oneOf<T extends string>(value: string | null | undefined, allowed: readonly T[], fallback: T): T {
  return value != null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

const matches = (query: string): boolean => window.matchMedia?.(query).matches;

export class ThemeSelection {
  themes: ThemeConfig[] = [];
  families: ThemeFamily[] = [];
  /** Distinct color-vision variations across the themes. */
  variations: string[] = [];
  /** The preset offers the axis, and a theme uses it. */
  hasContrast = false;
  hasVariation = false;

  family = "";
  // "system" follows the OS. Color vision has no OS signal, so it is explicit.
  scheme: ThemeSchemeSetting = "system";
  contrast: ThemeContrastSetting = "system";
  variation = "normal";

  /**
   * Set what there is to pick from. The preset gates the axes, not the themes: all variants of a family stay, so
   * resolution can reach any combination.
   */
  configure(themes: ThemeConfig[], preset: string | null): void {
    const axes = resolveAxes(oneOf<ThemePreset>(preset, ["basic", "accessible", "full"], "basic"));
    this.themes = themes;
    this.families = groupByFamily(themes);
    this.variations = [...new Set(themes.flatMap((theme) => theme.variation || []))];
    this.hasContrast = axes.includes("contrast") && themes.some((theme) => theme.contrast === "more");
    this.hasVariation = axes.includes("variation") && this.variations.length > 0;
  }

  /** Read the stored choice. Without one, keep the current: storage may be blocked. */
  restore(): void {
    this.family = readStored("theme-family") || this.family;
    if (!this.hasFamily(this.family)) {
      this.family = this.families[0]?.id || "default";
    }
    this.scheme = readSchemeSetting() ?? this.scheme;
    this.contrast = oneOf(readStored("theme-contrast") ?? this.contrast, ["system", "normal", "more"], "system");
    const variation = readStored("theme-variation") || this.variation;
    this.variation = this.knowsVariation(variation) ? variation : "normal";
  }

  /** Remember the choice. Without `family`, a stored family stays. */
  store({ family }: { family: boolean }): void {
    if (family) {
      writeStored("theme-family", this.family);
    }
    writeStored("theme-contrast", this.contrast);
    writeStored("theme-variation", this.variation);
    writeSchemeSetting(this.scheme);
  }

  /** Take over what another element picked, as far as the themes here allow. */
  follow({ scheme, contrast, variation, family }: ThemeChangeDetail): void {
    this.scheme = scheme;
    this.contrast = contrast ?? this.contrast;
    if (variation && this.knowsVariation(variation)) {
      this.variation = variation;
    }
    if (family && this.hasFamily(family)) {
      this.family = family;
    }
  }

  get effectiveScheme(): ThemeScheme {
    if (this.scheme !== "system") {
      return this.scheme;
    }
    return matches("(prefers-color-scheme: dark)") ? "dark" : "light";
  }

  /** Without a contrast control the OS decides. The stored choice stays, for when the control is back. */
  get effectiveContrast(): ThemeContrast {
    if (this.hasContrast && this.contrast !== "system") {
      return this.contrast;
    }
    return matches("(prefers-contrast: more)") ? "more" : "normal";
  }

  get contrastFollowsSystem(): boolean {
    return !this.hasContrast || this.contrast === "system";
  }

  get effectiveVariation(): string {
    return this.hasVariation ? this.variation : "normal";
  }

  /** The theme for the selection, or the nearest one. See `resolveTheme()`. */
  get theme(): ThemeConfig | undefined {
    const family = this.families.find(({ id }) => id === this.family) ?? this.families[0];
    return family && resolveTheme(family, this.effectiveScheme, this.effectiveContrast, this.effectiveVariation);
  }

  private hasFamily(id: string): boolean {
    return this.families.some((family) => family.id === id);
  }

  private knowsVariation(id: string): boolean {
    return id === "normal" || this.variations.includes(id);
  }
}
