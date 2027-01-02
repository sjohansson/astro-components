import type { Page } from "@playwright/test";
import { expect, test } from "../test";

const MESSAGE = "A new version of this site is available.";

/** Stands in for a deploy: from here on, the version file names another build. */
async function deploy(page: Page) {
  await page.route("**/update-notice.json", (route) => route.fulfill({ json: { version: "next" } }));
}

/** Lets the time between two checks pass. */
async function wait(page: Page) {
  const answer = page.waitForResponse("**/update-notice.json");
  await page.clock.runFor("15:00");
  await answer;
}

/** Set on the window, so it is gone after a full page load and stays when a page is swapped in. */
const mark = (page: Page) => page.evaluate(() => Object.assign(window, { marked: true }));
const isMarked = (page: Page) => page.evaluate(() => "marked" in window);

test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

test("shows up after a deploy, and reloads when asked", async ({ page }) => {
  await page.goto("/");
  const notice = page.locator("update-notice");
  await wait(page);
  await expect(notice.getByRole("button")).toHaveCount(0);

  await deploy(page);
  await wait(page);
  await expect(notice.getByRole("status")).toHaveText(MESSAGE);
  await expect(notice.getByText(MESSAGE)).toBeInViewport({ ratio: 1 });

  await mark(page);
  await notice.getByRole("button", { name: "Reload" }).click();
  await expect.poll(() => isMarked(page)).toBe(false);
  await expect(notice.getByRole("button")).toHaveCount(0);
});

test("the example's button rolls the version forward", async ({ page }) => {
  await page.goto("/");
  const deployButton = page.getByRole("button", { name: "Deploy a new version" });
  const notice = page.locator("update-notice");
  await deployButton.click();
  await expect(notice.getByRole("status")).toHaveText(MESSAGE);

  // Another deploy brings a dismissed notice back.
  await notice.getByRole("button", { name: "Dismiss" }).click();
  await expect(notice.getByRole("button")).toHaveCount(0);
  await deployButton.click();
  await expect(notice.getByRole("status")).toHaveText(MESSAGE);
  await expect(page.locator("#page-version")).toHaveText("1");
  await expect(page.locator("#live-version")).toHaveText("3");

  await notice.getByRole("button", { name: "Reload" }).click();
  await expect(page.locator("#page-version")).toHaveText("3");
  await expect(notice.getByRole("button")).toHaveCount(0);
});

test("can be dismissed", async ({ page }) => {
  await page.goto("/");
  await deploy(page);
  await wait(page);
  const dismiss = page.getByRole("button", { name: "Dismiss" });
  await dismiss.click();
  await expect(dismiss).toBeHidden();
});

test("the next view transition after a deploy is a full page load", async ({ page }) => {
  await page.goto("/transitions/one/");
  await mark(page);
  await page.getByRole("link", { name: "Go to page two" }).click();
  await expect(page.getByRole("heading", { name: "Page two" })).toBeVisible();
  expect(await isMarked(page)).toBe(true);

  await deploy(page);
  await wait(page);
  await expect(page.getByText(MESSAGE)).toBeVisible();

  // Back stays with the router.
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Page one" })).toBeVisible();
  expect(await isMarked(page)).toBe(true);
  await expect(page.getByText(MESSAGE)).toBeVisible();

  await page.getByRole("link", { name: "Go to page two" }).click();
  await expect(page.getByRole("heading", { name: "Page two" })).toBeVisible();
  expect(await isMarked(page)).toBe(false);
});

test("keeps its look next to a reset and bare element rules", async ({ page }) => {
  await page.goto("/");
  const look = () =>
    page.locator("update-notice").evaluate((notice) => {
      notice.toggleAttribute("open", true);
      return [notice, ...notice.querySelectorAll("*")].map((element) => {
        const { padding, border, background, position, textTransform } = getComputedStyle(element);
        return { padding, border, background, position, textTransform };
      });
    });
  const before = await look();
  await page.addStyleTag({
    content: `* { margin: 0; padding: 0; border: 0; }
      button { padding: 2rem; background: red; text-transform: uppercase; }
      div, p { padding: 2rem; }`,
  });
  expect(await look()).toEqual(before);

  // A class of the site, and a property on the root, still win.
  await page.addStyleTag({
    content: ":root { --update-notice-background: rgb(0, 0, 255); } .update-notice__reload { padding: 9px; }",
  });
  await expect(page.locator(".update-notice")).toHaveCSS("background-color", "rgb(0, 0, 255)");
  await expect(page.locator(".update-notice__reload")).toHaveCSS("padding", "9px");
});
