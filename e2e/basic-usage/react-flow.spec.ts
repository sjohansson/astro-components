import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "../test";

/** The diagram hydrates on its own time, so wait for its content. */
async function openDiagram(page: Page) {
  await page.goto("/");
  const diagram = page.locator(".reactflow-wrapper");
  await expect(diagram.getByText("Process Data")).toBeVisible();
  return diagram;
}

test("has names for the diagram and its connections", async ({ page }) => {
  const diagram = await openDiagram(page);
  await expect(page.getByRole("figure", { name: "Basic Process Flow" })).toBeVisible();
  await expect(diagram.getByLabel("Start to Process Data")).toBeAttached();
  await expect(diagram.getByLabel("Process Data to End")).toBeAttached();
});

test("follows the page theme", async ({ page }) => {
  const diagram = await openDiagram(page);
  await expect(diagram.locator(".react-flow")).not.toHaveClass(/dark/);
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await expect(diagram.locator(".react-flow")).toHaveClass(/dark/);
});

test("focus mode covers the page and keeps Tab inside", async ({ page }) => {
  const diagram = await openDiagram(page);
  // Whatever the page does, nothing may end up on top. A transform also breaks `position: fixed` inside it.
  await page.evaluate(() => {
    const island = document.querySelector<HTMLElement>("astro-island");
    if (island) Object.assign(island.style, { display: "block", transform: "translateX(30px)" });
    const banner = document.createElement("button");
    banner.textContent = "Banner";
    banner.style.cssText = "position:fixed;inset:300px auto auto 300px;width:200px;height:100px;z-index:99999";
    document.body.append(banner);
  });

  await diagram.getByRole("button", { name: "Enter focus mode" }).click();
  const dialog = page.getByRole("dialog", { name: "Basic Process Flow" });
  await expect(dialog).toBeVisible();
  const viewport = page.viewportSize();
  await expect.poll(() => dialog.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
  expect(await dialog.evaluate((element) => element.contains(document.elementFromPoint(400, 350)))).toBe(true);

  // Fitting the diagram ends at the zoom limit. Before that, the button could still be disabled under the focus.
  await expect(dialog.getByRole("button", { name: "Zoom In" })).toBeDisabled();
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  }

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("figure", { name: "Basic Process Flow" })).toBeVisible();
});

test("focus mode keeps focus when a zoom button reaches its limit", async ({ page }) => {
  const diagram = await openDiagram(page);
  await diagram.getByRole("button", { name: "Enter focus mode" }).click();
  const dialog = page.getByRole("dialog", { name: "Basic Process Flow" });
  await expect(dialog).toBeVisible();

  const zoomIn = dialog.getByRole("button", { name: "Zoom In" });
  // Fitting the diagram ends at the limit, so step back from it first.
  await expect(zoomIn).toBeDisabled();
  await dialog.getByRole("button", { name: "Zoom Out" }).click();
  await expect(zoomIn).toBeEnabled();
  await zoomIn.focus();
  // Not `zoomIn.press()`: that sends the key to whatever has focus when the button is already disabled.
  while (await zoomIn.isEnabled()) await page.keyboard.press("Enter");
  await page.keyboard.press("Shift+Tab");
  expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
});

test("loads the export code on the first export only", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "script") scripts.push(request.url());
  });
  const diagram = await openDiagram(page);
  await page.waitForLoadState("networkidle");
  const before = scripts.length;

  const pngDownload = page.waitForEvent("download");
  await diagram.getByRole("button", { name: "Export as PNG" }).click();
  const png = await readFile(await (await pngDownload).path());
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect(scripts.length).toBe(before + 1);

  const svgDownload = page.waitForEvent("download");
  await diagram.getByRole("button", { name: "Export as SVG" }).click();
  const svg = await readFile(await (await svgDownload).path(), "utf8");
  for (const label of ["Start", "Process Data", "End"]) expect(svg).toContain(label);
  expect(scripts.length).toBe(before + 1);
});
