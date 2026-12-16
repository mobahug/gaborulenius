import { at, test, expect } from "./fixtures";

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

for (const [width, height, url] of [
  [320, 568, "/fi.html#about"],
  [390, 844, "/#about"],
  [414, 741, "/fi.html#about"],
  [1366, 850, "/#about"],
] as const) {
  test(`The Explorer shows static app screenshots and opens the gallery at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(url);
    await at(page, "about");
    await page.evaluate(() => (location.hash = "explorer"));
    await at(page, "explorer");

    const phones = page.locator(".phones");
    await expect(phones).toBeInViewport();
    await expect(phones.locator(":scope > *")).toHaveCount(2);
    await expect(phones.locator("img.screen-front")).toHaveAttribute(
      "src",
      /map-tracking\.webp$/,
    );
    await expect(phones.locator("img.screen-back")).toHaveAttribute(
      "src",
      /log-type-picker\.webp$/,
    );
    await phones
      .locator("img")
      .evaluateAll((images: HTMLImageElement[]) =>
        Promise.all(images.map((image) => image.decode())),
      );
    if (width < height) {
      const gap = await phones.evaluate((el) => {
        const rect = (selector: string) =>
          document.querySelector(selector)!.getBoundingClientRect();
        const header = rect(".masthead").bottom;
        const copy = rect("#explorer .copy-block").top;
        return Math.min(
          ...Array.from(el.children, (image) => {
            const box = image.getBoundingClientRect();
            return Math.min(box.top - header, copy - box.bottom);
          }),
        );
      });
      expect(gap).toBeGreaterThan(0);
    }
    await phones.hover();
    expect(
      await phones.evaluate((el) => el.getAnimations({ subtree: true }).length),
    ).toBe(0);
    await phones.click();
    await expect(page.getByRole("dialog")).toHaveAttribute(
      "data-view",
      "explorer-details",
    );
  });
}
