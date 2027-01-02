import type { Page } from "@playwright/test";
import { expect, test } from "../test";

/** Opens the notice, and waits for it to be on screen. */
async function open(page: Page) {
  const notice = page.locator("update-notice");
  await notice.evaluate((element) => element.toggleAttribute("open", true));
  await expect(notice.getByRole("status")).toBeInViewport({ ratio: 1 });
  return notice;
}

for (const path of ["/", "/tailwind/"]) {
  test(`keeps its padding and borders on ${path}`, async ({ page }) => {
    await page.goto(path);
    const notice = await open(page);
    await expect(notice).toHaveCSS("position", "fixed");
    const box = notice.locator(".update-notice");
    await expect(box).toHaveCSS("padding", "10px 14px");
    await expect(box).toHaveCSS("border-top-width", "1px");
    const reload = notice.getByRole("button", { name: "Reload" });
    await expect(reload).toHaveCSS("padding", "2px 8px");
    await expect(reload).toHaveCSS("border-top-width", "1px");
    await expect(reload).toHaveCSS("border-top-color", "rgb(249, 250, 251)");
  });
}

test("Tailwind utilities on the element win", async ({ page }) => {
  await page.goto("/tailwind/");
  const notice = await open(page);
  expect((await notice.boundingBox())?.x).toBe(32);
  await expect(notice.locator(".update-notice")).not.toHaveCSS("background-color", "rgb(31, 41, 55)");
});

test("is styled under a Content Security Policy without inline styles", async ({ page }) => {
  await page.route("/tailwind/", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: { ...response.headers(), "content-security-policy": "style-src 'self'" },
    });
  });
  await page.goto("/tailwind/");
  await expect((await open(page)).locator(".update-notice")).toHaveCSS("padding", "10px 14px");
});
