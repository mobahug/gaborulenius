import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test, expect, inPageRenderer, at, position } from "./fixtures";
import { stops } from "../../src/content/chapters";
test("the live world draws moving 3D geometry with no scenery plates", async ({
  page,
}) => {
  await inPageRenderer(page);
  const assets: string[] = [];
  const versions = new Map<string, string | null>();
  page.on("request", (r) => {
    const url = new URL(r.url());
    assets.push(url.pathname);
    if (url.pathname.endsWith(".glb"))
      versions.set(url.pathname, url.searchParams.get("v"));
  });
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const instances = gl.drawElementsInstanced;
    gl.drawElementsInstanced = function (...args) {
      const size = args[1] * args[4];
      Reflect.set(
        window,
        "maxSize",
        Math.max(size, Reflect.get(window, "maxSize") ?? 0),
      );
      return instances.apply(this, args);
    };
  });
  await page.goto("/");
  const stage = page.locator("canvas.stage");
  const models = [
    "macaw",
    "sardine",
    "turtle",
    "clownfish",
    "humpback",
    "hummingbird",
    "frog",
    "toucan",
    "conure",
    "brain",
    "dolphin",
    "butterflyfish",
    "idol",
    "parrotfish",
    "boulder",
    "colonies",
    "cliffs",
    "bracken",
    "moss",
    "outcrop",
    "ledge",
    "roots",
  ].map((id) => "/models/" + id + ".glb");
  await expect
    .poll(() => assets.filter((url) => url.endsWith(".glb")), {
      timeout: 15000,
    })
    .toEqual(expect.arrayContaining(models));
  // A returning visitor may have unrigged versions of the frog and
  // turtle cached under the original filenames.
  for (const path of models) {
    const sha = createHash("sha256")
      .update(await readFile("public" + path))
      .digest("hex");
    expect(versions.get(path), path).toBe(sha.slice(0, 12));
  }
  await expect(stage).toBeVisible({ timeout: 15000 });
  expect(
    assets.filter((path) =>
      /scene\/(ocean|lagoon|portrait|trail|bridge|gorge|reef|shore)\.webp/.test(
        path,
      ),
    ),
  ).toEqual([]);
  // The butterfly covers scene preparation, so no high-resolution
  // fallback poster should compete with the models on a normal visit.
  expect(assets.filter((path) => path.includes("/scene/stills/"))).toEqual([]);
  await expect(page.locator(".landscapes")).toBeHidden();
  await page.addStyleTag({
    content: ".tint,.edges,.masthead,.hud,.pane{opacity:0!important}",
  });
  for (const chapter of [0, 1, 2, 3, 4, 5, 6]) {
    await position(page, chapter);
    await page.waitForTimeout(540);
    const first = await page.screenshot({
      clip: { x: 120, y: 99, width: 1000, height: 500 },
    });
    await page.waitForTimeout(296);
    const second = await page.screenshot({
      clip: { x: 120, y: 99, width: 1000, height: 500 },
    });
    expect(first.equals(second), "animated scenery at chapter " + chapter).toBe(
      false,
    );
    const error = await stage.evaluate((canvas: HTMLCanvasElement) =>
      canvas.getContext("webgl2")!.getError(),
    );
    expect(error, "WebGL state at " + stops[chapter]).toBe(0);
  }
  expect(
    await page.evaluate(() => Reflect.get(window, "maxSize")),
  ).toBeGreaterThan(100000);
});

test("load shedding resizes the 3D passes without clearing the display canvas", async ({
  page,
}) => {
  await inPageRenderer(page);
  await page.setViewportSize({ width: 800, height: 500 });
  await page.goto("/#experience");
  const stage = page.locator("canvas.stage");
  await stage.waitFor({ state: "visible" });
  const result = await stage.evaluate(async (element) => {
    // Run the simulation on a 25 Hz clock. Record the actual viewports used
    // by WebGL, regardless of how quickly this browser can draw a frame.
    const canvas = element as HTMLCanvasElement;
    const gl = canvas.getContext("webgl2")!;
    const sizes = new Set<string>(),
      display = new Set<string>();
    const viewport = gl.viewport.bind(gl);
    gl.viewport = (x, y, w, h) => {
      sizes.add(w + "x" + h);
      display.add(canvas.width + "x" + canvas.height);
      viewport(x, y, w, h);
    };
    const next = requestAnimationFrame.bind(window);
    let elapsed = performance.now();
    window.requestAnimationFrame = (cb) => next(() => cb((elapsed += 40)));
    for (let i = 0; i < 42; i++) await new Promise(next);
    return { views: [...sizes], display: [...display] };
  });
  expect(result.display).toEqual(["800x500"]);
  expect(result.views).toContain("800x500");
  expect(
    result.views.some((size) =>
      ["672x420", "560x350", "472x295"].includes(size),
    ),
  ).toBe(true);
});

test("rotation keeps the last phone frame until the replacement is drawn", async ({
  page,
}) => {
  await inPageRenderer(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#experience");
  const stage = page.locator("canvas.stage");
  await stage.waitFor({ state: "visible" });
  await at(page, "experience");
  const sizes = await stage.evaluate(async (element) => {
    const canvas = element as HTMLCanvasElement;
    const gl = canvas.getContext("webgl2")!;
    const size = () => [canvas.width, canvas.height];
    const original = size();
    const resize = (w: number, h: number) => {
      Object.defineProperties(window, {
        innerWidth: { configurable: true, value: w },
        innerHeight: { configurable: true, value: h },
      });
      window.dispatchEvent(new Event("resize"));
    };
    // Some compositors publish a transient 1x1 surface during rotation.
    resize(1, 1);
    await new Promise(requestAnimationFrame);
    const transient = size();
    resize(844, 390);
    const pending = size();
    await new Promise(requestAnimationFrame);
    const row = new Uint8Array(4 * canvas.width);
    gl.readPixels(
      0,
      canvas.height >> 1,
      canvas.width,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      row,
    );
    const lit = row.some((v, i) => i % 4 !== 3 && v > 0);
    return { original, transient, pending, drawn: size(), lit };
  });
  expect(sizes.transient).toEqual(sizes.original);
  expect(sizes.pending).toEqual(sizes.original);
  expect(sizes.drawn).toEqual([844, 390]);
  expect(sizes.lit).toBe(true);
});

test("successive layouts before one paint keep the chapter unless the visitor navigates", async ({
  page,
}) => {
  await page.goto("/#experience");
  await at(page, "experience");
  const positions = await page.evaluate(() => {
    // Rotation and browser chrome can reflow the scroll track twice
    // before requestAnimationFrame records the first adjusted position.
    const chapters = document.querySelectorAll<HTMLElement>(".chapter");
    const resize = (height: number) => {
      for (const section of chapters)
        if (section.id !== "contact") section.style.height = height + "px";
      window.dispatchEvent(new Event("resize"));
      return scrollY;
    };
    const first = resize(1740);
    const second = resize(1920);
    window.scrollTo(0, 1000);
    const afterScroll = resize(2010);
    return { first, second, afterScroll };
  });
  expect(positions).toEqual({ first: 6960, second: 7680, afterScroll: 1000 });
});

test("a link to a new chapter during rotation takes priority over an old scroll anchor", async ({
  page,
}) => {
  await page.goto("/#skills");
  await at(page, "skills");
  const location = await page.evaluate(() => {
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 844,
    });
    for (const section of document.querySelectorAll<HTMLElement>(
      ".chapter:not(.contact)",
    ))
      section.style.height = "2180px";
    const destination = document.getElementById("neural")!.offsetTop;
    window.scrollTo(0, destination);
    window.dispatchEvent(new Event("resize"));
    return { destination, y: scrollY };
  });
  expect(location.y).toBe(location.destination);
  await at(page, "neural");
});

test("the shore stays anchored when a rotation clamps scroll before layout", async ({
  page,
}) => {
  await page.goto("/#contact");
  await at(page, "contact");
  const positions = await page.evaluate(() => {
    const resize = (width: number, height: number, span: number) => {
      Object.defineProperties(window, {
        innerWidth: { configurable: true, value: width },
        innerHeight: { configurable: true, value: height },
      });
      document
        .querySelectorAll<HTMLElement>(".chapter:not(.contact)")
        .forEach((section) => (section.style.height = span + "px"));
      window.dispatchEvent(new Event("resize"));
      return scrollY;
    };
    // WebKit can fit the taller window against the previous page height
    // before resolving the new viewport units on the chapters.
    window.scrollTo(0, document.documentElement.scrollHeight - 900);
    const tall = resize(1440, 900, 2700);
    // Chromium can clamp to an intermediate landscape height and only
    // report the final portrait size to the page.
    window.scrollTo(0, 7020);
    const portrait = resize(390, 844, 2110);
    window.dispatchEvent(new WheelEvent("wheel", { deltaY: -120 }));
    window.scrollTo(0, 1000);
    const manual = resize(844, 390, 1170);
    return { tall, portrait, manual };
  });
  expect(positions).toEqual({ tall: 16200, portrait: 12660, manual: 1000 });
});

test("sliding browser bars resize the drawing buffer only after settling", async ({
  page,
}) => {
  await inPageRenderer(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#experience");
  const stage = page.locator("canvas.stage");
  await expect(stage).toBeVisible();
  await at(page, "experience");
  const start = await stage.evaluate((el) => {
    const canvas = el as HTMLCanvasElement;
    const gl = canvas.getContext("webgl2")!;
    const original = canvas.height;
    const sizes: number[] = [];
    const height = window.innerHeight;
    // Simulate an address bar sliding over the visual viewport while the
    // section heights, measured in small viewport units, remain constant.
    for (let i = 1; i <= 8; i++) {
      Object.defineProperty(window, "innerHeight", {
        configurable: true,
        value: height - 10 * i,
      });
      window.dispatchEvent(new Event("resize"));
      sizes.push(canvas.height);
    }
    return { depth: gl.getContextAttributes()?.depth, original, sizes };
  });
  expect(start.depth).toBe(false);
  expect(start.sizes).toEqual(Array(8).fill(start.original));
  await expect
    .poll(() => stage.evaluate((el) => (el as HTMLCanvasElement).height))
    .toBe(764);
  await at(page, "experience");
});

test("a visitor can play, stop, resume and override the guided journey", async ({
  page,
}) => {
  await page.goto("/?tour");
  await expect(page.locator("canvas.stage")).toBeVisible();
  const stop = page.locator(".stop-tour");
  await expect(stop).toBeVisible();
  await expect(page.locator(".audio-toggle")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(1);
  await page.mouse.wheel(0, 89);
  await expect(stop).toBeHidden();
  await position(page, 2.44);
  await page.locator(".position").click();
  await page.locator(".start-tour").click();
  await expect(stop).toBeVisible();
  const before = await page.evaluate(() => scrollY);
  await expect
    .poll(() => page.evaluate(() => scrollY))
    .toBeGreaterThan(before + 35);
  await stop.click();
  await expect(stop).toBeHidden();
  await expect(page.locator(".onward")).toBeFocused();
  const paused = await page.evaluate(() => scrollY);
  await page.waitForTimeout(330);
  expect(await page.evaluate(() => scrollY)).toBe(paused);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?tour");
  await expect(stop).toBeHidden();
  await page.locator(".position").click();
  await expect(page.locator(".tour-trigger")).toBeHidden();
  await expect(page.locator(".start-tour")).toBeHidden();
  await expect(page.locator("button.motion")).toHaveText("Resume motion");
});

test("the play control continues from a phone viewport, sound stays optional and a tap returns control", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?lang=fi#experience");
  await at(page, "experience");
  await expect(page.locator("canvas.stage")).toBeVisible();
  const play = page.locator(".tour-trigger");
  const stop = page.locator(".stop-tour");
  await expect(play).toBeVisible();
  // These controls stay over the moving scene for the whole journey.
  // Avoid re-blurring the background below them on every frame.
  const filters = await page
    .locator(".masthead .mode, .hud :is(.tour-dial, .sound-dial, .stop-tour)")
    .evaluateAll((buttons) =>
      buttons.map((el) => getComputedStyle(el).backdropFilter),
    );
  expect(filters).toEqual(["none", "none", "none", "none"]);
  const top = await page.evaluate(() => scrollY);
  await play.click();
  await expect(play).toBeHidden();
  await expect(stop).toBeFocused();
  await expect
    .poll(() => page.evaluate(() => scrollY))
    .toBeGreaterThan(top + 10);
  await expect(page.locator(".audio-toggle")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.mouse.click(55, 160);
  await expect(play).toBeVisible();
  await expect(stop).toBeHidden();
  const left = await page.evaluate(() => scrollY);
  await page.waitForTimeout(330);
  expect(await page.evaluate(() => scrollY)).toBe(left);
});

test("a long jump bypasses the story and a short glide gives way to manual scrolling", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".navigation [href='#skills']").click();
  await at(page, "skills");
  const bottom = await page
    .locator("#contact")
    .evaluate((el) => (el as HTMLElement).offsetTop);
  await page.locator(".onward").click();
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, -95);
  await page.waitForTimeout(160);
  const y = await page.evaluate(() => scrollY);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => scrollY)).toBe(y);
  expect(y).toBeLessThan(bottom);
});

test("WebGL journey traverses the surface in both directions", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("canvas.stage")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Gábor Ulenius",
  );
  await expect(page.locator("video")).toHaveCount(0);
  const firstStep = await page
    .locator("#about")
    .evaluate((el) => (el as HTMLElement).offsetTop);
  await page.mouse.wheel(0, firstStep);
  await at(page, "about");
  for (const p of [2, 2.5, 3, 4, 5, 5.51, 6, 5, 4, 3, 2, 1, 0]) {
    await position(page, p);
    if (Number.isInteger(p)) await at(page, stops[p]);
    else await page.waitForTimeout(330);
    await expect(page.locator("canvas.stage")).toBeVisible();
  }
  await expect(page.locator(".audio-toggle")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

test("menu, motion preference, heading links and keyboard travel", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".onward").click();
  await at(page, "about");
  await page.locator(".position").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Pause motion" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-still", "");
  await dialog.locator('a[href="#skills"]').click();
  await at(page, "skills");
  await page.keyboard.press("PageDown");
  await at(page, "contact");
  await page.locator(".onward").click();
  await at(page, "home");
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await at(page, "explorer");
  await page.keyboard.press("ArrowRight");
  await at(page, "neural");
  await page.keyboard.press("ArrowLeft");
  await at(page, "explorer");
});

test("the longer walk preserves each anchor when switching to compact reduced motion travel", async ({
  page,
}) => {
  await page.goto("/#experience");
  await at(page, "experience");
  const distance = () =>
    page
      .locator("#contact")
      .evaluate((el) => (el as HTMLElement).offsetTop / innerHeight);
  const wide = await distance();
  expect(wide).toBeGreaterThan(17);
  expect(wide).toBeLessThan(19);
  await page.setViewportSize({ width: 390, height: 844 });
  await at(page, "experience");
  const phone = await distance();
  expect(phone).toBeGreaterThan(14);
  expect(phone).toBeLessThan(16);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(distance).toBeCloseTo(6, 1);
  await at(page, "experience");
  await page.keyboard.press("PageUp");
  await at(page, "neural");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(distance).toBeCloseTo(phone, 1);
  await at(page, "neural");
  const drift = await page
    .locator("#neural")
    .evaluate((el) => el.getBoundingClientRect().top);
  expect(Math.abs(drift)).toBeLessThan(2);
});
