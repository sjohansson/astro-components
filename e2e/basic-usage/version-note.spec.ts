import { expect, test } from "../test";

test("opens from its button and closes with Escape", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Show version info" });
  const close = page.locator("version-note").getByRole("button");
  await expect(close).toBeHidden();

  await toggle.click();
  await expect(close).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");

  await close.focus();
  await page.keyboard.press("Escape");
  await expect(close).toBeHidden();
  await expect(toggle).toBeFocused();
});
