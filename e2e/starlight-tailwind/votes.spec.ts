import { expect, test } from "../test";

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("vote buttons are styled on a Starlight page", async ({ page }) => {
    await page.goto("/");
    const buttons = page.locator("vote-buttons .vote-buttons");
    await expect(buttons).toHaveCSS("display", /flex/);
    await expect(buttons.locator("button").first()).toHaveCSS("padding", "4px 12px");
    await expect(buttons.locator(".vote-buttons__label").first()).toHaveCSS("position", "absolute");
  });
});

test("vote buttons between Starlight's text line up", async ({ page }) => {
  await page.goto("/");
  const buttons = page.locator('vote-buttons[item="in-content"]').getByRole("button");
  const [like, dislike] = [await buttons.first().boundingBox(), await buttons.last().boundingBox()];
  expect(like?.y).toBe(dislike?.y);
  expect(like?.height).toBe(dislike?.height);
});
