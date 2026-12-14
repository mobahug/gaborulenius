import { test, expect, at } from "./fixtures";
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
  } finally {
    model.resume();
  }
  await expect(page.locator("canvas.stage")).toBeVisible({ timeout: 15000 });
  await expect(loader).toBeHidden();
  await at(page, "home");
  await expect(page.locator(".landscapes")).toBeHidden();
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
