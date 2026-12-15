import { test, expect, inPageRenderer, at, position } from "./fixtures";
import { EMAIL } from "../../src/content/seo";

test("chapter links work when styles arrive after the entry script", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // WebKit can execute the module before the stylesheet is ready. Make
  // the stylesheet non-blocking in Chromium to reproduce this ordering.
  await page.route("/?lang=fi", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      'rel="stylesheet"',
      `rel="stylesheet" media="print" onload="this.media='all'"`,
    );
    await route.fulfill({ response, body });
  });
  const parsed = page.waitForEvent("domcontentloaded");
  await page.route("**/*.css", async (route) => {
    await parsed;
    await route.continue();
  });
  await page.goto("/?lang=fi#experience");
  await at(page, "experience");
  await page.locator(".position").click();
  await page.locator('dialog a[href="#home"]').click();
  await at(page, "home");
  await page.locator(".position").click();
  await page.locator('dialog a[href="#experience"]').click();
  await at(page, "experience");
});

test("no WebGL still has working scenery, navigation and portfolio content", async ({
  page,
}) => {
  await inPageRenderer(page);
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/#experience");
  await expect(page.locator("body")).toHaveClass(/static-art/);
  await at(page, "experience");
  await expect(page.locator("canvas.stage")).toBeHidden();
  await expect(page.locator("img.whales")).toHaveCSS("opacity", "1");
  await expect
    .poll(() =>
      page
        .locator("img.whales")
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.locator('[data-open="work"]').click();
  await expect(page.getByRole("dialog")).toContainText(
    "Lifecare Patient Insights",
  );
  await page.keyboard.press("Escape");
  await position(page, 5);
  await at(page, "skills");
  await expect(page.locator("img.jellyfish")).toHaveCSS("opacity", "1");
  await page.setViewportSize({ width: 390, height: 844 });
  await position(page, 3);
  await at(page, "neural");
  await expect
    .poll(() =>
      page
        .locator("img.fish")
        .evaluate((el) => (el as HTMLImageElement).currentSrc),
    )
    .toContain("fish-mobile.jpg");
  for (const [stop, name] of [
    [2.58, "arch"],
    [5.525, "surfacing"],
  ] as const) {
    await position(page, stop);
    const cover = page.locator(`img.${name}`);
    await expect(cover).toHaveCSS("opacity", "1");
    await expect
      .poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    await expect
      .poll(() => cover.evaluate((img: HTMLImageElement) => img.currentSrc))
      .toContain(`${name}-mobile.jpg`);
  }
});

test("the document can be read with scripting turned off", async ({
  browser,
}) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    baseURL: "http://127.0.0.1:4183",
  });
  await page.goto("/");
  await expect(page.locator(".reader h1")).toHaveText("Gábor Ulenius");
  await expect(page.locator(".reader")).toContainText(EMAIL);
  await page.close();
});

test("one bad model can’t disable the remaining 3D world", async ({ page }) => {
  let requests = 0;
  await page.route("**/models/frog.glb*", async (route) => {
    requests++;
    await route.fulfill({
      status: 200,
      body: "not a model",
      contentType: "model/gltf-binary",
    });
  });
  await page.goto("/");
  await expect(page.locator("canvas.stage")).toBeVisible();
  expect(requests).toBe(2);
  await position(page, 4);
  await at(page, "experience");
  await expect(page.locator(".landscapes")).toBeHidden();
});

for (const [texture, fallback, live, index] of [
  ["sand", "experience", "home", 4],
  ["soil", "home", "experience", 0],
] as const) {
  test(
    "a damaged " + texture + " texture only affects its own habitat",
    async ({ page }) => {
      const canvas = page.locator("canvas.stage");
      const stills = page.locator(".landscapes");
      await page.route("**/materials/" + texture + ".webp", (route) =>
        route.fulfill({
          status: 200,
          body: "corrupt image",
          contentType: "image/webp",
        }),
      );
      await page.goto("/");
      await position(page, 4 - index);
      await at(page, live);
      await expect(canvas).toBeVisible({ timeout: 15000 });
      await position(page, index);
      await at(page, fallback);
      await expect(stills).toBeVisible();
      await expect(
        stills.locator(index === 4 ? "img.whales" : 'img[src$="/trail.jpg"]'),
      ).toHaveCSS("opacity", "1");
      await position(page, 4 - index);
      await at(page, live);
      await expect(canvas).toBeVisible();
      await expect(stills).toBeHidden();
    },
  );
}

test("losing the graphics context preserves the visitor’s place", async ({
  page,
}) => {
  await inPageRenderer(page);
  await page.goto("/#experience");
  await expect(page.locator("canvas.stage")).toBeVisible();
  await page.locator("canvas.stage").evaluate((canvas) => {
    const gl = (canvas as HTMLCanvasElement).getContext("webgl2");
    const loss = gl?.getExtension("WEBGL_lose_context");
    if (loss) loss.loseContext();
    else
      canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
  });
  await expect(page.locator("canvas.stage")).toBeHidden();
  await expect(page.locator(".landscapes img.whales")).toHaveCSS(
    "opacity",
    "1",
  );
  await at(page, "experience");
  await page.locator(".onward").click();
  await at(page, "skills");
});

for (const [url, first, model, destination, p] of [
  ["/", "home", "humpback", "experience", 4],
  ["/#experience", "experience", "macaw", "home", 0],
] as const) {
  test(
    first + " stays live when a later scene is still loading",
    async ({ page }) => {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      let waiting = false;
      await page.route("**/models/" + model + ".glb*", async (r) => {
        waiting = true;
        await gate;
        await r.continue();
      });
      try {
        await page.goto(url, { waitUntil: "domcontentloaded" });
        await at(page, first);
        await expect(page.locator("canvas.stage")).toBeVisible({
          timeout: 15000,
        });
        await expect.poll(() => waiting).toBe(true);
        await expect(page.locator(".landscapes")).toBeHidden();
        await position(page, p);
        await at(page, destination);
        await expect(page.locator(".landscapes")).toBeVisible();
      } finally {
        release();
      }
      await expect(page.locator("canvas.stage")).toBeVisible({
        timeout: 15000,
      });
      await at(page, destination);
      await expect(page.locator(".landscapes")).toBeHidden();
    },
  );
}
