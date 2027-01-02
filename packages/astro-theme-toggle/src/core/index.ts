// Web Components

export {
  applyThemeColors,
  clearThemeColors,
  defaultThemes,
  filterThemesByPreset,
  generateThemeCSS,
  generateThemeStylesheet,
  getFamilyIds,
  groupByFamily,
  resolveAxes,
  resolveTheme,
  themeContrast,
  themeVariation,
} from "../theme-config";
export { allBundledThemes } from "../themes/index";
// Bundled theme families
export { kawaiiThemes } from "../themes/kawaii";
export { lessIsMoreThemes } from "../themes/less-is-more";
export { seventiesThemes } from "../themes/seventies";
// Re-export types and config so core consumers don't need a separate import
export type {
  ThemeApplyMode,
  ThemeAxis,
  ThemeCategory,
  ThemeChangeDetail,
  ThemeColors,
  ThemeConfig,
  ThemeContrast,
  ThemeContrastSetting,
  ThemeControllerLabels,
  ThemeControllerProps,
  ThemeFamily,
  ThemeIcon,
  ThemePreset,
  ThemeScheme,
  ThemeSchemeSetting,
  ToggleApplyMode,
} from "../types";
export {
  registerThemeController,
  ThemeControllerElement,
} from "./theme-controller";
// FOUC prevention
export { generateThemeInitScript, initTheme, type ThemeInitScriptOptions, themeInitScript } from "./theme-init";
export { registerThemePreview, ThemePreviewElement } from "./theme-preview";
export { getRegisteredThemes, registerThemes } from "./theme-registry";
export { registerThemeToggle, ThemeToggleElement } from "./theme-toggle";

import { registerThemeController } from "./theme-controller";
import { registerThemePreview } from "./theme-preview";
import { registerThemeToggle } from "./theme-toggle";

/**
 * Register all Web Components at once.
 * Call this once in your app entry point.
 *
 * @example
 * ```ts
 * import { registerAll } from '@sjohansson/astro-theme-toggle/core';
 * registerAll();
 * ```
 */
export function registerAll(): void {
  registerThemeToggle();
  registerThemeController();
  registerThemePreview();
}
