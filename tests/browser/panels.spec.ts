import { test, expect } from "./fixtures";
test("the project overview starts at its title and gallery links open the right photograph", async ({
  page,
}) => {
  await page.goto("/#home");
  await page.evaluate(() => (location.hash = "explorer-details"));
  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();
  expect(await panel.evaluate((el) => el.scrollTop)).toBe(0);
  await expect(panel.locator("h2")).toBeInViewport();
  await page.keyboard.press("Escape");
  await page.evaluate(() => (location.hash = "explorer-precision"));
  await expect(panel.locator("figcaption")).toContainText("06 / 12");
  await expect(panel.locator("figure")).toBeInViewport();
});

test("a slow Explorer screenshot keeps both arrows and the old image steady when skipping ahead", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#explorer-details");
  const gallery = page.locator("dialog .gallery");
  const next = gallery.locator(".next");
  const image = gallery.locator("img");
  await gallery.scrollIntoViewIfNeeded();
  await image.evaluate((el) => (el as HTMLImageElement).decode());
  const frame = () =>
    gallery.evaluate((el) => {
      const rect = (selector: string) =>
        el.querySelector(selector)!.getBoundingClientRect();
      return {
        arrows: [".prev", ".next"].map((s) => rect(s).y),
        height: rect("img").height,
        hasImage: el.querySelector("img")!.naturalWidth > 0,
        scrollTop: el.closest("dialog")!.scrollTop,
      };
    });
  const first = await frame();
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  const slow = "**/map-stopped.webp";
  await page.route(slow, async (route) => {
    await delayed;
    await route.continue();
  });
  try {
    await Promise.all([page.waitForRequest(slow), next.click()]);
    expect(await frame()).toEqual(first);
    await page.keyboard.press("ArrowRight");
    await expect(gallery).toContainText("03 / 12");
    expect(await frame()).toEqual(first);
  } finally {
    release();
  }
  await page.waitForLoadState("networkidle");
  await expect(image).toHaveAttribute("src", /home-active-expedition/);
  await expect(gallery).toContainText("03 / 12");
  expect(await frame()).toEqual(first);
});

test("reading panels follow the habitat and the short portfolio keeps warm paper", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#story");
  const panel = page.getByRole("dialog");
  const palette = async () => {
    await expect(panel).toBeVisible();
    return panel.evaluate((el) => {
      const paper = getComputedStyle(el);
      const heading = getComputedStyle(el.querySelector("h2")!);
      return {
        base: paper.getPropertyValue("--paper").trim(),
        title: heading.color,
        text: paper.color,
        clipped: el.scrollWidth > el.clientWidth + 1,
      };
    });
  };
  const bases = new Set<string>();
  for (const [section, view] of [
    ["about", "story"],
    ["explorer", "explorer-details"],
    ["neural", "neural-case"],
    ["experience", "timeline"],
    ["skills", "tools"],
  ]) {
    if (view !== "story")
      await page.evaluate((hash) => (location.hash = hash), view);
    await expect(page.locator("body")).toHaveAttribute("data-stop", section);
    await expect(panel).toHaveAttribute("data-view", view);
    const p = await palette();
    expect(p.clipped).toBe(false);
    bases.add(p.base);
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  }
  expect(bases.size).toBe(5);
  await page.goto("/?read#story");
  const paper = await palette();
  expect(bases.has(paper.base)).toBe(false);
  expect(paper.text).toBe("rgb(42, 37, 25)");
});

test("wildlife remains active alongside a desktop panel and rests when a phone panel covers it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const find = gl.getUniformLocation,
      scalar = gl.uniform1f;
    const clock = new WeakSet<WebGLUniformLocation>();
    gl.getUniformLocation = function (program, key) {
      const location = find.call(this, program, key);
      if (location && key === "seconds") clock.add(location);
      return location;
    };
    gl.uniform1f = function (location, value) {
      if (location && clock.has(location))
        Reflect.set(window, "paintedTime", value);
      scalar.call(this, location, value);
    };
  });
  const stamp = () =>
    page.evaluate(() => Number(Reflect.get(window, "paintedTime")));
  await page.goto("/#timeline");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.locator("canvas.stage")).toBeVisible({ timeout: 15000 });
  const start = await stamp();
  await expect.poll(stamp).toBeGreaterThan(start + 0.16);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(475);
  const stopped = await stamp();
  await page.waitForTimeout(325);
  expect(await stamp()).toEqual(stopped);
  await page.keyboard.press("Escape");
  await expect.poll(stamp).toBeGreaterThan(stopped + 0.11);
});
