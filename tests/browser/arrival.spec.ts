import { test, expect, inPageRenderer, at } from "./fixtures";
import type { Page } from "@playwright/test";

async function pauseModel(page: Page) {
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  let waiting = false;
  await page.route("**/models/macaw.glb*", async (request) => {
    waiting = true;
    await gate;
    await request.continue();
  });
  return { waiting: () => waiting, resume };
}

test("the butterfly waits for real model progress and leaves with the first moving frame", async ({
  page,
}) => {
  const model = await pauseModel(page);
  const loader = page.getByRole("progressbar");
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect.poll(model.waiting).toBe(true);
    await expect(loader).toBeVisible();
    await expect(loader).toHaveAccessibleName("Loading the journey");
    await expect
      .poll(async () => Number(await loader.getAttribute("aria-valuenow")))
      .toBeGreaterThan(20);
    expect(Number(await loader.getAttribute("aria-valuenow"))).toBeLessThan(
      100,
    );
    await expect(page.locator("canvas.stage")).toBeHidden();
    const resting = await page.locator(".morpho").evaluate((el) => ({
      animations: el.getAnimations({ subtree: true }).length,
      dorsal: [...el.querySelectorAll("i")].every(
        (wing) => getComputedStyle(wing).transform === "none",
      ),
    }));
    expect(resting).toEqual({ animations: 0, dorsal: true });
  } finally {
    model.resume();
  }
  await expect(page.locator("canvas.stage")).toBeVisible({ timeout: 15000 });
  await expect(loader).toBeHidden();
  await at(page, "home");
  await expect(page.locator(".landscapes")).toBeHidden();
});

test("a data-saving visit can read the cover while its live forest and ocean finish loading", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
    }),
  );
  const files = new Set<string>();
  page.on("request", (r) => files.add(new URL(r.url()).pathname));
  const model = await pauseModel(page);
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect.poll(() => model.waiting()).toBe(true);
    await expect(page.locator("canvas.stage")).toBeHidden();
    await expect(page.locator("#arrival")).toHaveClass(/perched/, {
      timeout: 6500,
    });
    await at(page, "home");
    await expect(page.locator(".base-art")).toBeVisible();
    await expect(page.locator(".mode")).toBeVisible();
    expect(files.has("/compact/scene/stills/trail.webp")).toBe(true);
    expect(files.has("/scene/stills/trail.jpg")).toBe(false);
    expect(files.has("/compact/models/macaw.glb")).toBe(true);
    expect(files.has("/compact/scene/leaflets.webp")).toBe(true);
    await page.evaluate(() => {
      const stage = document.querySelector<HTMLCanvasElement>("canvas.stage")!;
      const cover = document.querySelector<HTMLElement>(".landscapes")!;
      const observe = () => {
        if (cover.hidden) return;
        const alpha = Number(getComputedStyle(stage).opacity);
        if (!stage.hidden && alpha > 0 && alpha < 1)
          Reflect.set(window, "blending", true);
        else requestAnimationFrame(observe);
      };
      observe();
    });
  } finally {
    model.resume();
  }
  await expect(page.locator("canvas.stage")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".landscapes")).toBeHidden();
  expect(await page.evaluate(() => Reflect.get(window, "blending"))).toBe(true);
  await page.locator(".navigation a[href='#experience']").click();
  await at(page, "experience");
  await expect(page.locator("canvas.stage")).toBeVisible({ timeout: 15000 });
  expect(files.has("/compact/models/humpback.glb")).toBe(true);
  expect(files.has("/models/humpback.glb")).toBe(false);
});

test("a visitor can dismiss a slow first load, and the 3D scene still starts", async ({
  page,
}) => {
  const model = await pauseModel(page);
  const loader = page.getByRole("progressbar");
  try {
    await page.goto("/?lang=fi", { waitUntil: "domcontentloaded" });
    await expect(loader).toBeVisible();
    await expect(loader).toHaveAccessibleName("Ladataan matkaa");
    await page.keyboard.press("Escape");
    await expect(loader).toBeHidden();
    await at(page, "home");
    await expect(page.locator(".landscapes")).toBeVisible();
    await expect
      .poll(() =>
        page
          .locator(".base-art")
          .first()
          .evaluate((el) => (el as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
  } finally {
    model.resume();
  }
  await expect(page.locator("canvas.stage")).toBeVisible({ timeout: 15000 });
  await expect(loader).toBeHidden();
});

test("the reader, still mode, incoming details and fallback never wait behind a loader", async ({
  page,
}) => {
  await inPageRenderer(page);
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  for (const url of ["/?read", "/#neural", "/"]) {
    await page.goto(url);
    await expect(page.getByRole("progressbar")).toBeHidden();
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("progressbar")).toBeHidden();
  await at(page, "home");
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test(
    "the morpho waits on the name and hands off to the trail on " +
      (viewport.width > 700 ? "pointer movement" : "scroll"),
    async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/");
      const butterfly = page.locator("#arrival .morpho");
      await expect(page.locator("canvas.stage")).toBeVisible({
        timeout: 15000,
      });
      await expect(page.locator("#arrival.perched")).toHaveCount(1, {
        timeout: 4900,
      });
      const position = await page.locator(".display-name").evaluate((name) => {
        const range = new Range();
        range.setStart(name.firstChild!, 0);
        range.setEnd(name.firstChild!, 5);
        const title = range.getBoundingClientRect();
        const wings = document
          .querySelector(".morpho")!
          .getBoundingClientRect();
        return {
          across: (wings.left + wings.width * 0.5 - title.left) / title.width,
          up: (wings.top + wings.height * 0.5 - title.top) / title.height,
        };
      });
      expect(position.across).toBeGreaterThan(0);
      expect(position.across).toBeLessThan(1);
      expect(position.up).toBeGreaterThan(-0.25);
      expect(position.up).toBeLessThan(0.36);
      await expect(butterfly).toBeVisible();
      if (viewport.width > 700) await page.mouse.move(512, 157);
      else await page.evaluate(() => window.scrollBy(0, 83));
      await expect(butterfly).toHaveCount(0, { timeout: 3000 });
      await expect(page.locator("canvas.stage")).toBeVisible();
    },
  );
}

test("scrolling immediately still lets the canopy fade in behind the butterfly", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const landing = document.querySelector("#arrival.landing");
      if (!landing) return;
      observer.disconnect();
      window.scrollBy(0, 284);
      const start = performance.now();
      new MutationObserver((_, done) => {
        if (landing.isConnected) return;
        done.disconnect();
        const duration = performance.now() - start;
        document.body.setAttribute("data-fade", String(duration));
      }).observe(document.body, { childList: true });
    });
    observer.observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
  });
  await page.goto("/");
  await page.waitForSelector("body[data-fade]");
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(80);
  const duration = Number(await page.locator("body").getAttribute("data-fade"));
  expect(duration).toBeGreaterThan(515);
});

test("the two wings mirror the same stroke through the entire approach", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForSelector("#arrival.landing");
  const angles = await page.locator(".morpho").evaluate((el) => {
    const wings = Array.from(el.querySelectorAll("i"));
    // Measure both projected hinges, not just the named CSS animation.
    // Pausing both on identical times also works on a throttled renderer.
    const beats = wings.map((w) => w.getAnimations()[0]);
    const start = beats.map((b) => Number(b.startTime));
    for (const beat of beats) beat.pause();
    const samples = Array.from({ length: 24 }, (_, j) => {
      for (const beat of beats) beat.currentTime = j * 10;
      return wings.map((w) => {
        const base = new DOMMatrix(
          getComputedStyle(w.parentElement!).transform,
        );
        const hinge = new DOMMatrix(getComputedStyle(w).transform);
        const world = base.multiply(hinge);
        return [world.m11, world.m13];
      });
    });
    return { samples, start };
  });
  expect(angles.start[1]).toBeCloseTo(angles.start[0], 1);
  let travel = 0;
  for (const [a, b] of angles.samples) {
    expect(a[0] + b[0]).toBeCloseTo(0, 4);
    expect(a[1] - b[1]).toBeCloseTo(0, 4);
    travel = Math.max(travel, Math.abs(a[1]));
  }
  expect(travel).toBeGreaterThan(0.9);
});
