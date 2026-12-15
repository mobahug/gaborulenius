import { test, expect } from "./fixtures";

for (const [locale, url] of [
  ["en", "/#neural-case"],
  ["fi", "/fi.html?read#neural-case"],
]) {
  test(`the ${locale} research replay keeps the prompt fixed when swapping signals`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 790 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(url);
    const dialog = page.getByRole("dialog");
    const one = dialog.getByRole("radio", { name: "one" });
    const two = dialog.getByRole("radio", { name: "two" });
    const swap = dialog.getByRole("switch");
    const readout = dialog.locator("output");
    const percent = (value: string) =>
      locale === "fi" ? value.replace(".", ",") : value;
    await expect(one).toBeChecked();
    await expect(readout).toContainText(percent("94.5"));
    await swap.click();
    await expect(one).toBeChecked();
    await expect(readout).toContainText(percent("91.0"));
    await one.focus();
    await page.keyboard.press("ArrowRight");
    await expect(two).toBeChecked();
    await expect(swap).toBeChecked();
    await expect(readout).toContainText(percent("79.8"));
    await swap.press("Space");
    await expect(readout).toContainText(percent("95.0"));
    await expect(dialog.locator("ol li")).toHaveCount(3);
    await expect(dialog.locator(".replay")).toBeInViewport();
    expect(
      await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThan(2);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });
}

test("the trace is registered over the Explorer screen, then yields to the original photo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#about");
  await page.evaluate(() => (location.hash = "explorer"));
  const map = page.locator(".route-map");
  const photo = page.locator(".screen-front");
  await expect(map).toBeVisible();
  await expect(map).toHaveCSS("opacity", "1");
  const difference = async () =>
    page.evaluate(() => {
      const a = document.querySelector(".route-map")!.getBoundingClientRect();
      const b = document
        .querySelector(".screen-front")!
        .getBoundingClientRect();
      return Math.max(
        Math.abs(a.x - b.x),
        Math.abs(a.y - b.y),
        Math.abs(a.right - b.right),
        Math.abs(a.bottom - b.bottom),
      );
    });
  expect(await difference()).toBeLessThan(1.5);
  await page.setViewportSize({ width: 1366, height: 850 });
  await expect.poll(difference).toBeLessThan(1.5);
  await expect(map).toHaveCSS("opacity", "0", { timeout: 6100 });
  await expect(photo).toHaveAttribute("src", /map-tracking.webp$/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(map).toBeHidden();
  await page.locator(".phones").click();
  await expect(page.getByRole("dialog")).toHaveAttribute(
    "data-view",
    "explorer-details",
  );
});
