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

test("keeps the space around the panel next to a reset", async ({ page }) => {
  await page.goto("/");
  const panel = page.locator("version-note .version-note");
  const reset = "* { margin: 0; padding: 0; border: 0 solid; }";
  // In layers above the one of the note, as Tailwind does it.
  await page.addStyleTag({ content: `@layer base { ${reset} } @layer utilities { button { padding: 4px; } }` });
  await expect(panel).toHaveCSS("padding", "8px 0px");
  await expect(panel).toHaveCSS("margin", "0px 0px 8px");
  await expect(panel.getByRole("button", { includeHidden: true })).toHaveCSS("padding", "4px");

  await page.addStyleTag({ content: reset });
  await expect(panel).toHaveCSS("padding", "8px 0px");

  // A class of the site still wins.
  await page.addStyleTag({ content: ".version-note { padding: 3px; }" });
  await expect(panel).toHaveCSS("padding", "3px");
});
