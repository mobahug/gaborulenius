import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { preview } from "vite";
import { identity } from "./brand.mjs";
import passages from "../src/scene/crossings.json" with { type: "json" };

const only = process.argv
  .find((arg) => arg.startsWith("--only="))
  ?.slice(7)
  .split(",");
const include = (name) => !only || only.includes(name);

const afterPaint = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );

// The tiny copy travels in the stylesheet so a slow connection
// still paints the opening landscape along with the first text.
async function saveCover(page, capture, suffix) {
  const data = await page.evaluate(
    async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width / 14);
      canvas.height = Math.round(image.height / 14);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/webp", 0.62).split(",")[1];
    },
    "data:image/jpeg;base64," + capture.toString("base64"),
  );
  await writeFile(
    `src/styles/cover/trail${suffix}.webp`,
    Buffer.from(data, "base64"),
  );
}

// Render the actual WebGL scenes for browsers without a WebGL 2 context.
// Capturing the reduced-motion pose makes these reproducible across runs.
const server = await preview({ preview: { host: "127.0.0.1", port: 4184 } });
let browser;
try {
  browser = await chromium.launch({
    channel:
      process.env.PLAYWRIGHT_CHANNEL || (process.env.CI ? undefined : "chrome"),
    args: ["--enable-unsafe-swiftshader"],
  });
  const baseURL = server.resolvedUrls.local[0];
  const frames = new Map();
  await mkdir("src/styles/cover", { recursive: true });
  for (const [suffix, viewport] of [
    ["", { width: 1600, height: 960 }],
    ["-mobile", { width: 780, height: 1688 }],
  ]) {
    const page = await browser.newPage({ viewport, reducedMotion: "reduce" });
    await page.goto(baseURL);
    await page.locator("canvas.stage").waitFor({ state: "visible" });
    await page.waitForLoadState("networkidle");
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images]
          .filter((el) => el.loading !== "lazy")
          .map((el) => el.decode()),
      );
    });
    await page.addStyleTag({
      content: ".masthead,.hud{display:none!important}",
    });
    if (!suffix && !only) {
      await page.setViewportSize({ width: 1200, height: 630 });
      await afterPaint(page);
      await identity(page, frames);
      if (process.argv.includes("--brand")) {
        await page.close();
        break;
      }
      await page.setViewportSize(viewport);
    }
    await page.addStyleTag({
      content: ".pane,.tint,.edges{display:none!important}",
    });
    // Use the same route as the navigation and the loading screen.
    const chapters = await page
      .locator("section.chapter")
      .evaluateAll((sections) =>
        sections.map((section) => [section.id, section.dataset.scene]),
      );
    if (!chapters.length) throw Error("No chapters found");
    for (const [id, name] of chapters) {
      if (!/^[a-z-]+$/.test(name) || !name)
        throw Error("Unknown scene for " + id);
      await page.evaluate(
        (stop) => document.getElementById(stop).scrollIntoView(),
        id,
      );
      await page.waitForFunction(
        (stop) => document.body.dataset.stop === stop,
        id,
      );
      await page.locator("canvas.stage").waitFor({ state: "visible" });
      await afterPaint(page);
      if (!include(name)) continue;
      const capture = await page.screenshot({ type: "jpeg", quality: 89 });
      frames.set(`scene/stills/${name}${suffix}.jpg`, capture);
      if (id === "home") await saveCover(page, capture, suffix);
    }
    // Both habitats are loaded. The public reduced-motion layout stops
    // at whole chapters, so ask the same worker to draw the two in-between
    // views directly. No capture controls ship in the production site.
    for (const { name, at } of passages) {
      if (!include(name)) continue;
      const stage = page
        .workers()
        .find((worker) => worker.url().includes("stage.worker"));
      if (!stage) throw Error("No running WebGL worker for " + name);
      await stage.evaluate((p) => {
        const frame = {
          p,
          time: 0,
          still: true,
          pointerX: 0,
          pointerY: 0,
          activity: 0,
        };
        self.dispatchEvent(
          new MessageEvent("message", {
            data: { kind: "draw", update: { frame } },
          }),
        );
      }, at);
      await afterPaint(page);
      const capture = await page.screenshot({ type: "jpeg", quality: 80 });
      frames.set(`scene/stills/${name}${suffix}.jpg`, capture);
    }
    await page.close();
  }
  await mkdir("public/scene/stills", { recursive: true });
  for (const [path, data] of frames) {
    await writeFile("public/" + path, data);
    console.log(path, Math.round(data.length / 1024), "KiB");
  }
} finally {
  await browser?.close();
  await server.close();
}
