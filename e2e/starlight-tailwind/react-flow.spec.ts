import { expect, test } from "../test";

test("a diagram keeps its layout between Starlight's text", async ({ page }) => {
  await page.goto("/");
  const diagram = page.locator(".reactflow-wrapper");
  const png = diagram.getByRole("button", { name: /PNG/ });
  await expect(png).toBeVisible();
  const [left, right] = [await png.boundingBox(), await diagram.getByRole("button", { name: /SVG/ }).boundingBox()];
  expect(left?.y).toBe(right?.y);
  for (const part of [".reactflow-pane", ".react-flow__nodes", '.react-flow__node[data-id="2"]']) {
    await expect(diagram.locator(part)).toHaveCSS("margin-top", "0px");
  }
});
