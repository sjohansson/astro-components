import { test as base, expect, type Page } from "@playwright/test";

/** Playwright's `test`, failing when the page throws or logs an error. */
export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      page.on("console", (message) => {
        // The examples have no favicon.
        if (message.type() === "error" && !message.location().url.endsWith("/favicon.ico")) errors.push(message.text());
      });
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

/** Classes and inline styles on `<html>` when `<body>` starts, so before the first paint. Call before loading a page. */
export async function recordFirstPaint(page: Page): Promise<() => Promise<{ classes: string; style: string }>> {
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (!document.body) return;
      const root = document.documentElement;
      Object.assign(window, { firstPaint: { classes: root.className, style: root.style.cssText } });
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  return () =>
    page.evaluate(() => (window as unknown as { firstPaint: { classes: string; style: string } }).firstPaint);
}

export { expect };
