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
