import { test as base, expect, type Page } from "@playwright/test";
export { expect };

// Errors from the render loop, shader compiler and local asset requests
// should fail the test which triggered them.
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (msg) => {
      if (
        msg.type() === "error" ||
        (msg.type() === "warning" &&
          (msg.text().startsWith("THREE.") ||
            msg.text().includes("GL_INVALID_")))
      )
        errors.push(msg.text());
    });
    page.on("response", (response) => {
      if (response.status() >= 400) errors.push(response.url());
    });

    await use(page);
    expect(errors).toEqual([]);
  },
});

// Use the browser's in-page renderer for tests which inspect GL calls in
// the page, simulate absent WebGL or deliberately lose a drawing context.
export async function inPageRenderer(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(
      HTMLCanvasElement.prototype,
      "transferControlToOffscreen",
      {
        configurable: true,
        value: undefined,
      },
    );
  });
}

export async function at(page: Page, stop: string) {
  const active = page.locator("#" + stop + " .pane");
  await expect(active).toBeVisible();
  await expect(active).toHaveCSS("opacity", "1");
}
export async function position(page: Page, p: number) {
  await page.evaluate((pos) => {
    const target =
      document.querySelectorAll<HTMLElement>("section.chapter")[
        Math.floor(pos)
      ];
    window.scrollTo(0, target.offsetTop + target.offsetHeight * (pos % 1));
  }, p);
}
