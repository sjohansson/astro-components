import { expect, test } from "../test";

test.use({ javaScriptEnabled: false });

test("server-rendered elements are styled without JavaScript", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("version-note").getByRole("button")).toBeHidden();
  await expect(page.locator(".vote-buttons")).toBeVisible();
  await expect(page.locator(".vote-buttons")).toHaveCSS("display", /flex/);
});
