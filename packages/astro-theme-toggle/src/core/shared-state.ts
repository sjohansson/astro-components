/**
 * What <theme-toggle> and <theme-controller> have in common: one stored scheme
 * setting, one set of classes on <html>, and an event that tells the other
 * elements on the page about a change.
 */
import type { ThemeChangeDetail, ThemeScheme, ThemeSchemeSetting } from "../types";
import { readStored, removeStored, writeStored } from "./storage";

/** Dispatched on `document` when the visitor or a script picks a theme. */
export const THEME_CHANGE_EVENT = "theme-change" as const;

const isSchemeSetting = (value: string | null): value is ThemeSchemeSetting =>
  value === "system" || value === "light" || value === "dark";

/** The stored scheme setting, or null when the visitor has not picked one or storage is blocked. */
export function readSchemeSetting(): ThemeSchemeSetting | null {
  // `theme` is the only key that <theme-toggle> wrote in earlier versions.
  const stored = readStored("theme-scheme") ?? readStored("theme-mode") ?? readStored("theme");
  return isSchemeSetting(stored) ? stored : null;
}

/** Store the scheme setting under every key that the elements, the init script and site scripts read. */
export function writeSchemeSetting(setting: ThemeSchemeSetting): void {
  writeStored("theme-scheme", setting);
  writeStored("theme-mode", setting);
  // Site scripts expect `light` or `dark` here, or nothing when the theme follows the OS.
  if (setting === "system") {
    removeStored("theme");
  } else {
    writeStored("theme", setting);
  }
}

const CHOICE_KEYS = ["theme-scheme", "theme-mode", "theme", "theme-family", "theme-contrast", "theme-variation"];

/**
 * Call back when another tab stores a theme choice. The browser sends `storage` only to other tabs, and only the
 * keys of a choice count, so applying it here does not bounce back. Returns a function that stops listening.
 */
export function onChoiceInOtherTab(callback: () => void): () => void {
  const listener = ({ key }: StorageEvent): void => {
    if (key && CHOICE_KEYS.includes(key)) {
      callback();
    }
  };
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}

/**
 * Reflect the scheme on <html>: a `scheme-light` or `scheme-dark` class, and `color-scheme`, which scrollbars, form
 * controls and the blank page follow.
 */
export function applyScheme(scheme: ThemeScheme): void {
  const { classList, style } = document.documentElement;
  style.setProperty("color-scheme", scheme);
  classList.toggle("scheme-light", scheme === "light");
  classList.toggle("scheme-dark", scheme === "dark");
}

export function announceThemeChange(detail: ThemeChangeDetail): void {
  document.dispatchEvent(new CustomEvent<ThemeChangeDetail>(THEME_CHANGE_EVENT, { detail }));
}
