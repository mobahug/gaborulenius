import { test, expect, inPageRenderer, at, position } from "./fixtures";

test("the bridge sounds a plank first, then its lashings, and rests between steps", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const Context = window.AudioContext;
    window.AudioContext = class extends Context {
      constructor() {
        super({ sinkId: { type: "none" } } as AudioContextOptions);
      }
    };
    const contacts: number[] = [];
    Reflect.set(window, "contacts", contacts);
    const play = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      // Ignore the looping wind and water, and the longer animal calls.
      if (!this.loop && this.buffer && this.buffer.duration < 0.7)
        contacts.push(args[0] ?? 0);
      play.apply(this, args);
    };
  });
  const contacts = () =>
    page.evaluate(() => Reflect.get(window, "contacts") as number[]);
  await page.goto("/#about");
  await at(page, "about");
  await page.waitForSelector("canvas.stage:visible");
  const audio = page.locator(".audio-toggle");
  await audio.click();
  await expect(audio).toHaveAttribute("aria-pressed", "true");
  expect(await contacts()).toEqual([]);
  await position(page, 1.018);
  await expect.poll(contacts).toHaveLength(2);
  const [board, rope] = await contacts();
  expect(rope - board).toBeGreaterThan(0.048);
  expect(rope - board).toBeLessThan(0.17);
  await page.waitForTimeout(740);
  expect(await contacts()).toHaveLength(2);
  await audio.click();
  await position(page, 1.092);
  await page.waitForTimeout(500);
  expect(await contacts()).toHaveLength(2);
});

test("shore splashes carry the different weights of the jumping adult and calf into the mix", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const Context = window.AudioContext;
    window.AudioContext = class extends Context {
      constructor() {
        super({ sinkId: { type: "none" } } as AudioContextOptions);
      }
    };
    const peaks: number[] = [];
    Reflect.set(window, "splashPeaks", peaks);
    const ramp = AudioParam.prototype.linearRampToValueAtTime;
    AudioParam.prototype.linearRampToValueAtTime = function (value, when) {
      peaks.push(value);
      return ramp.call(this, value, when);
    };
  });
  await page.goto("/#contact", { waitUntil: "domcontentloaded" });
  await page.locator(".audio-toggle").click();
  await expect(page.locator(".audio-toggle")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("canvas.stage")).toBeVisible({ timeout: 15000 });
  // Each jump has a lighter exit and a stronger re-entry. Compare the
  // attack of the same low body of water on all four contacts.
  const factors = [0.719, 1, 0.719 * 0.764, 0.764];
  await expect
    .poll(
      async () => {
        const peaks = await page.evaluate(
          () => Reflect.get(window, "splashPeaks") as number[],
        );
        return peaks.filter((v) =>
          factors.some((f) => Math.abs(0.532 * f - v) < 0.000001),
        );
      },
      { timeout: 10000 },
    )
    .toEqual(factors.map((f) => expect.closeTo(0.532 * f, 5)));
});

test("audio starts only on request, reaches the ocean and suspends on mute", async ({
  page,
}) => {
  // Render against Chrome's silent sink so the test never touches speakers.
  await page.addInitScript(() => {
    const Base = window.AudioContext;
    window.AudioContext = class extends Base {
      constructor() {
        super({ sinkId: { type: "none" } } as AudioContextOptions);
        const meter = this.createAnalyser();
        const connect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (
          this: AudioNode,
          node: AudioNode,
          ...ports: number[]
        ) {
          if (node instanceof AudioDestinationNode)
            Reflect.apply(connect, this, [meter]);
          return Reflect.apply(connect, this, [node, ...ports]);
        } as typeof AudioNode.prototype.connect;
        Object.assign(window, {
          level: () => {
            const data = new Float32Array(meter.fftSize);
            meter.getFloatTimeDomainData(data);
            return Math.max(...data);
          },
          audioState: () => this.state,
        });
      }
    };
  });
  await page.goto("/");
  expect(await page.evaluate(() => "audioState" in window)).toBe(false);
  const control = page.locator(".audio-toggle");
  await control.click();
  await expect(control).toHaveAttribute("aria-pressed", "true");
  const level = () =>
    page.evaluate(() => (window as unknown as { level: () => number }).level());
  await expect.poll(level).toBeGreaterThan(0.001);
  // Cross two successive spans to exercise the distance-triggered creaks.
  for (const p of [0.33, 0.64, 0.92, 1.04, 1.34, 1.49]) {
    await position(page, p);
    await page.waitForTimeout(170);
  }
  await position(page, 4);
  await at(page, "experience");
  await expect.poll(level).toBeGreaterThan(0.02);
  await control.click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as { audioState: () => string }).audioState(),
      ),
    )
    .toBe("suspended");
});

test("the scene follows a drag, releases and respects reduced motion", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("canvas.stage")).toBeVisible();
  const body = page.locator("body");
  await page.mouse.move(160, 562);
  await page.mouse.down();
  await page.mouse.move(492, 570, { steps: 6 });
  await expect(body).toHaveAttribute("data-looking", "");
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.mouse.up();
  await expect(body).not.toHaveAttribute("data-looking", "");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveAttribute("data-still", "");
  await page.mouse.down();
  await page.mouse.move(228, 580, { steps: 5 });
  await expect(body).not.toHaveAttribute("data-looking", "");
  await page.mouse.up();
});

test.describe("touchscreen wildlife and water", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  test("a tap on the adult humpback adds a low call, and rapid taps don't stack voices", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const pitch = new WeakSet<AudioParam>();
      const Base = window.AudioContext;
      window.AudioContext = class extends Base {
        constructor() {
          super({ sinkId: { type: "none" } } as AudioContextOptions);
        }
        createOscillator() {
          const oscillator = super.createOscillator();
          pitch.add(oscillator.frequency);
          return oscillator;
        }
      };
      // Each call starts its harmonics together. Compare the lowest pitch
      // of each phrase independently of the mix and number of overtones.
      const calls = new Map<number, number>();
      const contour = AudioParam.prototype.setValueCurveAtTime;
      AudioParam.prototype.setValueCurveAtTime = function (
        values,
        when,
        duration,
      ) {
        if (pitch.has(this) && values instanceof Float32Array)
          calls.set(when, Math.min(calls.get(when) ?? Infinity, ...values));
        return contour.call(this, values, when, duration);
      };
      Reflect.set(window, "calls", calls);
    });
    await page.goto("/#experience");
    await expect(page.locator("canvas.stage")).toBeVisible();
    await at(page, "experience");
    await page.locator(".audio-toggle").tap();
    const voices = () =>
      page.evaluate(() =>
        Array.from(
          (Reflect.get(window, "calls") as Map<number, number>).values(),
        ),
      );
    await expect.poll(voices).toHaveLength(1);
    expect((await voices())[0]).toBeGreaterThan(120);
    // The head comes in from the right as the school passes the nose.
    // Aim behind the jaw so the same tap reaches it through the lunge.
    const tapWhale = () => page.touchscreen.tap(245, 266);
    await tapWhale();
    await expect.poll(voices, { timeout: 2400 }).toHaveLength(2);
    expect((await voices())[1]).toBeLessThan(80);
    await page.waitForTimeout(300);
    await tapWhale();
    await page.waitForTimeout(330);
    expect(await voices()).toHaveLength(2);
  });

  test("taps reach the macaw, pool and bubbles without capturing vertical scroll", async ({
    page,
  }) => {
    await inPageRenderer(page);
    // Observe the uniforms that actually reach WebGL, without exposing
    // renderer internals or shipping a separate mode for the test runner.
    await page.addInitScript(() => {
      const gl = WebGL2RenderingContext.prototype;
      const locate = gl.getUniformLocation,
        vector = gl.uniform4fv,
        scalar = gl.uniform1f;
      const names = new WeakMap<WebGLUniformLocation, string>();
      gl.getUniformLocation = function (program, name) {
        const location = locate.call(this, program, name);
        if (location) names.set(location, name);
        return location;
      };
      gl.uniform4fv = function (loc, values, ...args) {
        const key = loc && names.get(loc);
        if (key === "rings[0]" && (values as Float32Array)[3] > 0.3)
          Reflect.set(window, "ring", true);
        if (key === "origins[0]" && (values as Float32Array)[3] > 0)
          Reflect.set(window, "burst", true);
        vector.call(this, loc, values, ...args);
      };
      gl.uniform1f = function (loc, value) {
        if (loc && names.get(loc) === "attention" && value < -0.32)
          Reflect.set(window, "noticed", true);
        scalar.call(this, loc, value);
      };
    });
    await page.goto("/");
    await expect(page.locator("canvas.stage")).toBeVisible();
    await expect(page.locator("#main")).toHaveCSS(
      "touch-action",
      "pan-y pinch-zoom",
    );
    const observed = (key: string) =>
      page.evaluate((name) => Boolean(Reflect.get(window, name)), key);
    await page.touchscreen.tap(283, 202);
    await expect.poll(() => observed("noticed")).toBe(true);
    await position(page, 2.328);
    await expect(page.locator("#explorer .pane")).toBeHidden();
    await page.waitForTimeout(480);
    await page.touchscreen.tap(195, 592);
    await expect.poll(() => observed("ring")).toBe(true);
    await position(page, 3.456);
    await page.waitForTimeout(665);
    expect(await observed("burst")).toBe(false);
    await page.touchscreen.tap(195, 344);
    await expect.poll(() => observed("burst")).toBe(true);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});

test("surface ambience silences at ear depth on both crossings, including a reverse swim", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const Context = window.AudioContext;
    window.AudioContext = class extends Context {
      constructor() {
        super({ sinkId: { type: "none" } } as AudioContextOptions);
        const surface = this.createAnalyser();
        const connect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (
          this: AudioNode,
          node: AudioNode,
          ...ports: number[]
        ) {
          // Isolate the filtered outdoor bed before the plunge, whale
          // and bubble voices join it at the output compressor.
          if (
            this instanceof BiquadFilterNode &&
            this.type === "lowpass" &&
            node instanceof DynamicsCompressorNode
          )
            Reflect.apply(connect, this, [surface]);
          return Reflect.apply(connect, this, [node, ...ports]);
        } as typeof AudioNode.prototype.connect;
        Reflect.set(window, "airLevel", () => {
          const samples = new Float32Array(surface.fftSize);
          surface.getFloatTimeDomainData(samples);
          return Math.max(...samples.map(Math.abs));
        });
      }
    };
  });
  await page.goto("/#explorer");
  await at(page, "explorer");
  await page.locator(".audio-toggle").click();
  const level = () =>
    page.evaluate(() => (Reflect.get(window, "airLevel") as () => number)());
  await expect.poll(level).toBeGreaterThan(0.005);
  for (const p of [2.57, 3.8, 5.48, 6, 5.48, 2.57, 2]) {
    await position(page, p);
    if (p === 2 || p === 6) await expect.poll(level).toBeGreaterThan(0.005);
    else await expect.poll(level, { timeout: 2200 }).toBeLessThan(1e-7);
  }
  await page.locator(".audio-toggle").click();
});
