import { PerspectiveCamera } from "three";
import type { Page } from "@playwright/test";
import { surfaceView } from "../../src/world/route";
import { test, expect } from "./fixtures";

type Area = { x: number; y: number; width: number; height: number };
async function readScene(page: Page, clip: Area) {
  const shot = await page.screenshot({ clip });
  return page.evaluate(async (data) => {
    const im = new Image();
    im.src = "data:image/png;base64," + data;
    await im.decode();
    const canvas = document.createElement("canvas");
    const w = (canvas.width = im.width),
      h = (canvas.height = im.height);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(im, 0, 0);
    const raw = ctx.getImageData(0, 0, w, h).data;
    let cyan = 0;
    const rows = Array.from({ length: h }, (_, j) => {
      let sum = 0;
      for (let x = 0; x < w; x++) {
        const i = 4 * (w * j + x);
        const r = raw[i],
          g = raw[i + 1],
          b = raw[i + 2];
        if (b - r > 85 && g - r > 50) cyan++;
        sum += (r + 2 * g + b) / 4;
      }
      return sum / w;
    });
    return { rows, cyan };
  }, shot.toString("base64"));
}

for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  test(`the open sea meets the sky at eye level at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/#contact");
    await expect(page.locator("canvas.stage")).toBeVisible({ timeout: 15000 });
    // The address and copy control must stand alone against the warm
    // sea. A bright blue wing used to cover the top of the control.
    const button = page.locator("#contact .copy");
    await expect(button).toBeInViewport();
    const rect = (await button.boundingBox())!;
    const perch = await readScene(page, {
      x: Math.floor(rect.x + rect.width * 0.5 - 36),
      y: Math.floor(rect.y - 60),
      width: 72,
      height: 72,
    });
    expect(perch.cyan).toBeLessThan(8);
    await page.addStyleTag({
      content: ".tint,.edges,.masthead,.hud,.pane{opacity:0!important}",
    });
    const camera = new PerspectiveCamera(55, width / height);
    surfaceView(camera, {
      p: 6,
      time: 0,
      still: true,
      pointerX: 0,
      pointerY: 0,
      activity: 0,
    });
    const half = height / 2;
    const focal = half / Math.tan((camera.fov * Math.PI) / 360);
    const y = half + focal * Math.tan(camera.rotation.x);
    // Look through open water, between the sun's path and the return cliffs.
    const phone = width < height;
    const left = width / 2 - focal * (phone ? 0.138 : 0.275);
    const right = width / 2 - focal * (phone ? 0.08 : 0.159);
    const top = Math.floor(y - focal * 0.02);
    const { rows: line } = await readScene(page, {
      x: Math.floor(left),
      y: top,
      width: Math.floor(right - left),
      height: Math.ceil(0.045 * focal),
    });
    const at = (s: number) => line[Math.floor(y - top + s * focal)];
    // The old final mesh row sat 0.0124 radians below level. It left a
    // stripe of sky below the horizon, then a sudden step to dark water.
    const change = at(-0.007) - at(0.007);
    expect(change).toBeGreaterThan(7);
    expect(Math.abs(at(0.01) - at(0.015))).toBeLessThan(16);
  });
}
