import { expect, test } from "../test";

test("opens and closes on a Starlight page", async ({ page }) => {
  await page.goto("/");
  const panel = page.locator("version-note .version-note");
  await expect(panel).toBeHidden();
  await page.getByRole("button", { name: "Version", exact: true }).click();
  await expect(panel).toBeVisible();
  await expect(panel).toHaveCSS("display", "flex");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("is collapsed on a Starlight page", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("version-note .version-note")).toBeHidden();
  });
});
