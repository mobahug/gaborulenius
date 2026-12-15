import { test, expect, at, inPageRenderer, position } from "./fixtures";

test("a separate renderer draws both habitats while the page owns navigation", async ({
  page,
}) => {
  const launched = page.waitForEvent("worker", { timeout: 8000 });
  await page.goto("/");
  const worker = await launched;
  const canvas = page.locator("canvas.stage");
  await expect(canvas).toBeVisible({ timeout: 15000 });
  expect(
    await canvas.evaluate((el: HTMLCanvasElement) => {
      try {
        el.getContext("webgl2");
        return false;
      } catch (error) {
        return (error as DOMException).name === "InvalidStateError";
      }
    }),
  ).toBe(true);
  await worker.evaluate(() => {
    const draw = WebGL2RenderingContext.prototype.drawElements;
    const record = { count: 0, error: 0 };
    Reflect.set(self, "samples", record);
    WebGL2RenderingContext.prototype.drawElements = function (...args) {
      draw.apply(this, args);
      record.count++;
      record.error ||= this.getError();
    };
  });
  const samples = () =>
    worker.evaluate(
      () => Reflect.get(self, "samples") as { count: number; error: number },
    );
  for (const [id, index] of [
    ["home", 0],
    ["experience", 4],
    ["contact", 6],
  ] as const) {
    await position(page, index);
    await at(page, id);
    await expect(canvas).toBeVisible({ timeout: 15000 });
    const start = (await samples()).count;
    await expect
      .poll(async () => (await samples()).count)
      .toBeGreaterThan(start + 35);
    expect((await samples()).error).toBe(0);
  }
  await page.locator(".position").click();
  await page.locator('dialog a[href="#explorer"]').click();
  await at(page, "explorer");
  await expect(canvas).toBeVisible();
  // The actual WebGL context now lives in a different global scope.
  // Losing it must never leave the reading controls over a blank surface.
  await worker.evaluate(() => {
    const gl = WebGL2RenderingContext.prototype;
    const draw = gl.drawElements;
    gl.drawElements = function (...args) {
      gl.drawElements = draw;
      draw.apply(this, args);
      const lost = this.getExtension("WEBGL_lose_context");
      if (lost) lost.loseContext();
      else
        this.canvas.dispatchEvent(
          new Event("webglcontextlost", { cancelable: true }),
        );
    };
  });
  await expect(page.locator("body")).toHaveClass(/static-art/);
  await expect(page.locator(".landscapes")).toBeVisible();
  await at(page, "explorer");
  await page.locator(".onward").click();
  await at(page, "neural");
});

test("the first dolphin breaches without linking shaders at the shore", async ({
  page,
}) => {
  const launched = page.waitForEvent("worker");
  await page.goto("/");
  const worker = await launched;
  const stage = page.locator("canvas.stage");
  await expect(stage).toBeVisible({ timeout: 15000 });
  // Start on land so the sunset scene is prepared before the marine rigs.
  await position(page, 5);
  await at(page, "skills");
  await expect(stage).toBeVisible({ timeout: 15000 });
  await worker.evaluate(() => {
    const gl = WebGL2RenderingContext.prototype;
    const link = gl.linkProgram;
    const trace = { elapsed: 0, links: 0 };
    Reflect.set(self, "sunset", trace);
    let start: number | undefined;
    self.addEventListener("message", ({ data }) => {
      if (data.kind !== "draw") return;
      const { time, p }: { time: number; p: number } = data.update.frame;
      if (p < 5.99) return;
      start ??= time;
      trace.elapsed = time - start;
    });
    gl.linkProgram = function (program) {
      trace.links++;
      link.call(this, program);
    };
  });
  await position(page, 6);
  await at(page, "contact");
  const trace = () =>
    worker.evaluate(
      () => Reflect.get(self, "sunset") as { elapsed: number; links: number },
    );
  // Use animation time so the test also covers slower software renderers.
  await expect
    .poll(async () => (await trace()).elapsed, { timeout: 12500 })
    .toBeGreaterThan(2.5);
  expect((await trace()).links).toBe(0);
});

test("if a browser blocks worker creation, the original interactive canvas remains available", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.Worker = new Proxy(Worker, {
      construct() {
        throw new DOMException("Worker disabled", "SecurityError");
      },
    });
  });
  await page.goto("/#experience");
  await at(page, "experience");
  const canvas = page.locator("canvas.stage");
  await expect(canvas).toBeVisible({ timeout: 15000 });
  expect(
    await canvas.evaluate((el: HTMLCanvasElement) =>
      Boolean(el.getContext("webgl2")),
    ),
  ).toBe(true);
  await expect(page.locator(".landscapes")).toBeHidden();
});

test("a driver with serial shader linking can start underwater and return to land", async ({
  page,
}) => {
  await inPageRenderer(page);
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    gl.getExtension = new Proxy(gl.getExtension, {
      apply(target, context, args) {
        return args[0] === "KHR_parallel_shader_compile"
          ? null
          : Reflect.apply(target, context, args);
      },
    });
  });
  await page.goto("/#experience");
  const stage = page.locator("canvas.stage");
  await at(page, "experience");
  await expect(stage).toBeVisible({ timeout: 15000 });
  await position(page, 1);
  await at(page, "about");
  await expect(stage).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".landscapes")).toBeHidden();
});

test("a busy renderer receives the latest scroll position and a single resize after it catches up", async ({
  page,
}) => {
  const opening = page.waitForEvent("worker");
  await page.goto("/#home");
  const worker = await opening;
  const canvas = page.locator("canvas.stage");
  await expect(canvas).toBeVisible({ timeout: 15000 });
  // Hold a real paint acknowledgement. Scroll and resize events must
  // still update the portfolio immediately without queuing stale draws.
  await worker.evaluate(() => {
    const post = self.postMessage;
    self.postMessage = new Proxy(post, {
      apply(target, scope, args) {
        if (args[0].kind !== "paint") return Reflect.apply(target, scope, args);
        Reflect.set(self, "resume", () => {
          self.postMessage = post;
          Reflect.apply(target, scope, args);
        });
      },
    });
    const arrivals: { p: number; width: number }[] = [];
    Reflect.set(self, "received", arrivals);
    self.addEventListener("message", ({ data }) => {
      if (data.kind === "draw")
        arrivals.push({
          p: data.update.frame.p,
          width: data.update.resize?.size.width,
        });
    });
  });
  await expect
    .poll(() => worker.evaluate(() => Boolean(Reflect.get(self, "resume"))))
    .toBe(true);
  await page.setViewportSize({ width: 840, height: 720 });
  await position(page, 1);
  await at(page, "about");
  await page.setViewportSize({ width: 390, height: 844 });
  await position(page, 2);
  await at(page, "explorer");
  const count = await worker.evaluate(() => {
    const list = Reflect.get(self, "received") as unknown[];
    Reflect.set(self, "receivedBefore", list.length);
    Reflect.get(self, "resume")();
    return list.length;
  });
  expect(count).toBeLessThanOrEqual(1);
  await expect
    .poll(() =>
      worker.evaluate(() => {
        const last = Reflect.get(self, "received")[
          Reflect.get(self, "receivedBefore")
        ];
        return last?.width === 390 && Math.abs(last.p - 2) < 0.15;
      }),
    )
    .toBe(true);
  await expect
    .poll(() => canvas.evaluate((el: HTMLCanvasElement) => el.width))
    .toBe(390);
  await at(page, "explorer");
});
