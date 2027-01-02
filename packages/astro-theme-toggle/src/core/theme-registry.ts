/** The themes of the site, kept in script so they do not have to be in the HTML of every page. */
import { defaultThemes, getFamilyIds, parseThemes } from "../theme-config";
import type { ThemeConfig } from "../types";

let registered: ThemeConfig[] = [];
const listeners = new Set<() => void>();

/**
 * Offer themes to every `<theme-controller>` and `<theme-preview>` without a `themes` attribute, in place of the
 * default themes. Themes add up over several calls. A theme with the id of an earlier one replaces it.
 */
export function registerThemes(themes: readonly ThemeConfig[]): void {
  const byId = new Map(registered.map((theme) => [theme.id, theme]));
  for (const theme of themes) {
    byId.set(theme.id, theme);
  }
  registered = [...byId.values()];
  for (const listener of listeners) {
    listener();
  }
}

/** The registered themes, empty when there are none. */
export function getRegisteredThemes(): ThemeConfig[] {
  return [...registered];
}

/** Call back when themes are registered. Returns a function that stops listening. */
export function onThemesRegistered(callback: () => void): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

const familyOf = (theme: ThemeConfig): string => theme.family ?? theme.id;
const familiesAttribute = (element: Element): string[] =>
  (element.getAttribute("families") ?? "").split(/\s+/).filter(Boolean);

/**
 * True when the element, or what the visitor picked before, names a family that is not there, and a script may still
 * register it. Nothing should be decided on the default themes then.
 */
export function awaitsThemes(element: Element, storedFamily: string | null): boolean {
  if (document.readyState === "complete" || registered.length > 0 || parseThemes(element.getAttribute("themes"))) {
    return false;
  }
  const family = element.getAttribute("family");
  const wanted = family ? [family] : familiesAttribute(element);
  if (!family && storedFamily) {
    wanted.push(storedFamily);
  }
  const known = getFamilyIds(defaultThemes);
  return wanted.some((id) => !known.includes(id));
}

/**
 * The themes for an element: its `themes` attribute, else the registered ones, else the defaults. `family` then keeps
 * one family, or `families` keeps several, in that order.
 */
export function themesFor(element: Element): ThemeConfig[] {
  const themes =
    parseThemes(element.getAttribute("themes")) ?? (registered.length > 0 ? getRegisteredThemes() : [...defaultThemes]);

  const family = element.getAttribute("family");
  if (family) {
    return themes.filter((theme) => familyOf(theme) === family);
  }

  const ids = familiesAttribute(element);
  if (ids.length === 0) {
    return themes;
  }
  const known = getFamilyIds(themes);
  const unknown = ids.filter((id) => !known.includes(id));
  if (unknown.length > 0 && !awaitsThemes(element, null)) {
    console.warn(`<${element.localName}> has no theme family "${unknown.join('", "')}". It has: ${known.join(", ")}.`);
  }
  const picked = [...new Set(ids)].flatMap((id) => themes.filter((theme) => familyOf(theme) === id));
  return picked.length > 0 ? picked : themes;
}
