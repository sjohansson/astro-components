import { expect, recordFirstPaint, test } from "../test";

const DARK = /(^| )dark( |$)/;

test("the choice is applied before the first paint of the next page", async ({ page }) => {
  const firstPaint = await recordFirstPaint(page);
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveClass(DARK);

  await page.getByRole("button", { name: "Toggle theme" }).click();
  await expect(page.locator("html")).toHaveClass(DARK);

  await page.reload();
  expect((await firstPaint()).classes).toMatch(DARK);
});

test("follows the OS until the visitor picks a theme", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Toggle theme" });
  await expect(toggle).toBeVisible();

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(DARK);

  await toggle.click();
  await expect(page.locator("html")).not.toHaveClass(DARK);
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(DARK);
});

test("a choice in one tab reaches the others", async ({ page, context }) => {
  const other = await context.newPage();
  await other.goto("/");
  await page.goto("/");

  await page.getByRole("button", { name: "Toggle theme" }).click();
  await expect(other.locator("html")).toHaveClass(DARK);
});

test("works when the browser blocks storage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get: () => {
        throw new DOMException("Denied", "SecurityError");
      },
    });
  });
  await page.goto("/");

  await page.getByRole("button", { name: "Toggle theme" }).click();
  await expect(page.locator("html")).toHaveClass(DARK);
});
