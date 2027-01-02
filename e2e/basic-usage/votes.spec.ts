import { expect, test } from "../test";

test("counts a vote, remembers it and takes it back", async ({ page }) => {
  await page.goto("/");
  const like = page.getByRole("button", { name: /^Like/ });
  await expect(like).toHaveText(/12/);

  await like.click();
  await expect(like).toHaveText(/13/);
  await expect(like).toHaveAttribute("aria-pressed", "true");

  await page.reload();
  await expect(like).toHaveText(/13/);
  await expect(like).toHaveAttribute("aria-pressed", "true");

  await like.click();
  await expect(like).toHaveText(/12/);
  await expect(like).toHaveAttribute("aria-pressed", "false");
});

for (const [colorScheme, text, background] of [
  ["light", "rgb(255, 255, 255)", "rgb(0, 0, 0)"],
  ["dark", "rgb(18, 18, 18)", "rgb(255, 255, 255)"],
] as const) {
  test(`a pressed button is readable in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    const like = page.getByRole("button", { name: /^Like/ });
    await like.click();
    await expect(like).toHaveAttribute("aria-pressed", "true");
    await expect(like).toHaveCSS("color", text);
    await expect(like).toHaveCSS("background-color", background);
  });
}
