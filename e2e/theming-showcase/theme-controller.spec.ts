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
