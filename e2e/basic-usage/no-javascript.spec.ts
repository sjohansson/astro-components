import { expect, test } from "../test";

test.use({ javaScriptEnabled: false });

test("server-rendered elements are styled without JavaScript", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("version-note").getByRole("button")).toBeHidden();
  await expect(page.locator(".vote-buttons")).toBeVisible();
  await expect(page.locator(".vote-buttons")).toHaveCSS("display", /flex/);
});

for (const width of [1280, 600]) {
  test(`a diagram shows without JavaScript, in the middle of a page ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/diagram/static");
    const diagram = page.locator(".reactflow-wrapper");
    for (const text of ["Order placed", "In stock?", "Ship", "Back order", "yes", "no"]) {
      await expect(diagram.getByText(text, { exact: true })).toBeVisible();
    }
    await expect(diagram.locator(".react-flow__edge-path")).toHaveCount(3);
    await expect(diagram.locator("button, [tabindex]")).toHaveCount(0);

    const pane = await diagram.locator(".reactflow-pane").boundingBox();
    const top = await diagram.getByText("Order placed").boundingBox();
    const bottom = await diagram.getByText("Ship").boundingBox();
    if (!pane || !top || !bottom) throw new Error("No layout");
    expect(Math.abs(top.x + top.width / 2 - (pane.x + pane.width / 2))).toBeLessThan(2);
    expect(top.y).toBeGreaterThanOrEqual(pane.y);
    expect(bottom.y + bottom.height).toBeLessThanOrEqual(pane.y + pane.height);
  });
}
