const sheets = new Map<string, CSSStyleSheet>();

/**
 * Add CSS to the document once. Not a `<style>` element: a Content Security Policy without `'unsafe-inline'` blocks
 * those, and a view transition removes them from `<head>`.
 */
export function adoptStyles(css: string): void {
  let sheet = sheets.get(css);
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    sheets.set(css, sheet);
  }
  if (!document.adoptedStyleSheets.includes(sheet)) {
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }
}
