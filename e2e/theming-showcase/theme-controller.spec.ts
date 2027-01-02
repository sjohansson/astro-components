import { expect, recordFirstPaint, test } from "../test";

test("works from the keyboard", async ({ page }) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Toggle theme menu" });
  const menu = page.getByRole("menu");
  const options = page.getByRole("menuitemradio");

  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await expect(page.locator('[role="menuitemradio"][aria-checked="true"]').first()).toBeFocused();

  await page.keyboard.press("End");
  await expect(options.last()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(options.first()).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("the chosen colors are there before the first paint of the next page", async ({ page }) => {
  const firstPaint = await recordFirstPaint(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle theme menu" }).click();
  await page.locator('[data-family-option="kawaii"]').click();
  await page.locator('[data-scheme-option="dark"]').click();
  const chosen = await page.locator("html").getAttribute("style");
  expect(chosen).toContain("--");

  await page.reload();
  const { classes, style } = await firstPaint();
  expect(classes).toContain("scheme-dark");
  expect(style).toBe(await page.evaluate(() => document.documentElement.style.cssText));
  expect(style).not.toBe("");
});

for (const side of ["left", "right"] as const) {
  test(`the menu stays on the page at the ${side} edge`, async ({ page }) => {
    await page.goto("/");
    const controller = page.locator("theme-controller");
    await controller.evaluate((element, edge) => {
      element.style.cssText = `position:fixed;top:8px;${edge}:8px`;
    }, side);
    await page.getByRole("button", { name: "Toggle theme menu" }).click();

    const box = await page.getByRole("menu").boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  });
}

test("the elements are styled under a Content Security Policy that blocks inline styles", async ({ page }) => {
  await page.route("/", async (route) => {
    const response = await route.fetch();
    // The example inlines some of its own CSS. The nonce allows that, and nothing that script adds.
    const body = (await response.text()).replaceAll("<style", '<style nonce="example"');
    await route.fulfill({
      response,
      body,
      headers: { ...response.headers(), "content-security-policy": "style-src 'self' 'nonce-example'" },
    });
  });
  await page.goto("/");

  await expect(page.locator(".theme-trigger")).toHaveCSS("border-radius", "8px");
  await expect(page.getByRole("menu")).toBeHidden();
  const swatch = page.locator(".tp-color-swatch").nth(1);
  await expect(swatch).toHaveCSS("background-color", "rgb(248, 249, 250)");
});

test("the browser color and the preview follow the theme", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle theme menu" }).click();
  await page.locator('[data-scheme-option="dark"]').click();

  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#212529");
  await expect(page.locator(".tp-preview")).toHaveCSS("background-color", "rgb(33, 37, 41)");
  await expect(page.locator(".tp-preview-title")).toHaveCSS("color", "rgb(248, 249, 250)");
});

test("the themes are in a script, not in the page", async ({ page, request }) => {
  const html = await (await request.get("/")).text();
  expect(html).not.toContain("kawaii-light");

  await page.goto("/");
  await expect(page.locator("[data-family-option]")).toHaveCount(4);
  await expect(page.locator("theme-preview .tp-family-name")).toHaveCount(4);
});
