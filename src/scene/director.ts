import { pad } from "../ui/components";
import { places, stops, stopNames, scenes } from "../content/chapters";
import type { Messages } from "../content/messages";
import { clamp, mix } from "../lib/math";
import {
  crossing,
  opacity,
  progress,
  type Frame,
  type PlayEffect,
} from "./timeline";
import { arrival } from "./arrival";
import { gestures } from "./gestures";
import { navigation } from "./tour";
import { follow, caption } from "./easing";

interface Stage {
  draw(f: Frame): void;
  resize(projectionOnly?: boolean): void;
  available(p: number): boolean;
}

export function direct(
  t: Messages,
  reduce: () => boolean,
  onTravel: (p: number) => void,
  sound: PlayEffect,
) {
  const chapters = [...document.querySelectorAll<HTMLElement>(".chapter")];
  // Decode the two screen captures before their first fade over the pool.
  document
    .querySelectorAll<HTMLImageElement>(".phones img")
    .forEach((image) => {
      void image.decode().catch(() => {});
    });
  const panes = chapters.map((c) => c.querySelector<HTMLElement>(".pane")!);
  const body = document.body;
  const stage = document.querySelector<HTMLCanvasElement>(".stage")!;
  const art = document.querySelector<HTMLImageElement>(".base-art")!;
  const layers = document.querySelector<HTMLElement>(".landscapes")!;
  const tint = document.querySelector<HTMLElement>(".tint")!;
  const nav = [
    ...document.querySelectorAll<HTMLAnchorElement>(".navigation a"),
  ];
  const hud = document.querySelector<HTMLElement>(".hud")!;
  const meter = hud.querySelector<HTMLElement>(".meter i")!;
  const ordinal = hud.querySelector<HTMLElement>(".counter b")!;
  const place = hud.querySelector<HTMLElement>(".place")!;
  const readingMark = document.querySelector<HTMLElement>(".reading-mark")!;
  const roomForScene = matchMedia("(min-width:1100px)");
  const forward = hud.querySelector<HTMLAnchorElement>(".onward")!;
  const label = forward.querySelector("span")!;
  const names = places(t);
  const titles = stopNames(t);
  const mobile = matchMedia("(max-aspect-ratio: 4/5)");
  const narrow = matchMedia("(max-width: 900px)");
  const intro = arrival(t);
  let staticArt = false;
  let finishedLoading = false;
  const images = new Map<number, HTMLImageElement>([[0, art]]);
  if (location.hash) art.hidden = true;
  // The initial HTML paints immediately. Request only the active scene on a
  // deep link. A normal WebGL visit never downloads the other stills.
  function poster(i: number) {
    const cached = images.get(i);
    if (cached) {
      // Keep the fallback lazy behind the butterfly. Dismissing early
      // makes the cover visible, which requests the right image natively.
      if (
        cached.loading === "lazy" &&
        !document.documentElement.classList.contains("arriving")
      )
        cached.loading = "eager";
      if (cached.hidden) cached.hidden = false;
      return cached;
    }
    const name = scenes[i];
    const picture = document.createElement("picture");
    const source = document.createElement("source");
    source.media = mobile.media;
    source.srcset = "./scene/stills/" + name + "-mobile.jpg";
    const image = new Image();
    image.alt = "";
    image.decoding = "async";
    image.className = "base-art " + name;
    picture.append(source, image);
    image.src = "./scene/stills/" + name + ".jpg";
    image.style.opacity = "0";
    layers.append(picture);
    images.set(i, image);
    return image;
  }

  let engine: Stage | undefined;
  const frame: Frame = {
    sound,
    p: 0,
    time: 0,
    pointerX: 0,
    pointerY: 0,
    activity: 0,
    still: reduce(),
  };
  let index = -1,
    lastY = -1,
    height = 0,
    lastTime = 0;
  let points: number[] = [],
    dirty = true,
    raf = 0;
  let lastInput = 0,
    lastNext = -1;
  const updateGestures = gestures(
    frame,
    () => !staticArt && !reduce() && !stage.hidden,
    wake,
  );
  const track = follow(),
    reveal = caption();
  let rest = 0,
    settled = false;
  const controls = navigation(hud, () => points, reduce, wake);

  let width = 0,
    resizeTimer = 0;
  let pendingSize: "canvas" | "lens" | undefined = "canvas";
  function resize() {
    const previous = points;
    // Keep the last real viewport while a window is between surfaces.
    if (previous.length && (innerWidth <= 1 || innerHeight <= 1)) return;
    const viewportChanged = width !== innerWidth || height !== innerHeight;
    height = window.innerHeight;
    points = chapters.map((c) => c.offsetTop);
    // Rotation can clamp scroll to the old page or an intermediate size
    // for which no resize event was sent. Keep the fractional chapter
    // unless a gesture or a link has already chosen a new position.
    const y = window.scrollY;
    const clamped = viewportChanged && y < lastY && !controls.inputPending();
    if (
      previous.length &&
      previous[1] !== points[1] &&
      lastInput > 0 &&
      (Math.abs(y - lastY) < 2 || clamped)
    ) {
      const before = Math.floor(lastInput);
      const span = (points[before + 1] ?? points[before]) - points[before];
      window.scrollTo({
        top: points[before] + span * (lastInput - before),
        behavior: "instant",
      });
      // Another resize can arrive before tick. Recognise this adjustment
      // as our own while preserving a subsequent scroll by the visitor.
      lastY = window.scrollY;
    }
    // Mobile browser bars can animate the viewport height while leaving
    // the scroll track (svh) untouched. Follow the aspect ratio each frame
    // and allocate new buffers once the bar has finished sliding.
    const toolbar = width === innerWidth && previous[1] === points[1];
    width = innerWidth;
    clearTimeout(resizeTimer);
    if (toolbar) {
      pendingSize ??= "lens";
      resizeTimer = window.setTimeout(() => {
        pendingSize = "canvas";
        wake();
      }, 140);
    } else {
      pendingSize = "canvas";
      dirty = true;
    }
    wake();
  }
  function updateChapter(now: number) {
    index = now;
    hud.dataset.chapter = String(now);
    body.dataset.stop = stops[now];
    ordinal.textContent = pad(index + 1);
    place.textContent = readingMark.textContent = names[index];
    const current = now === 2 || now === 3 ? "projects" : stops[now];
    for (const entry of nav) {
      if (entry.hash === "#" + current)
        entry.setAttribute("aria-current", "location");
      else entry.removeAttribute("aria-current");
    }
    const mobilePane = mobile.matches;
    const side = now === 5 || now === 3 ? "left" : "right";
    const direction = mobilePane && now !== 1 ? "top" : side;
    tint.style.background =
      now === 0 || now === 6
        ? ""
        : mobilePane && now !== 1
          ? "linear-gradient(to top,#001018f2 4%,#001520c9 33%,#01172a84 52%,transparent 73%)"
          : narrow.matches && !mobilePane
            ? `linear-gradient(to ${side},#001716ed,#001716a8 49%,transparent 99%)`
            : mobilePane && now === 1
              ? "linear-gradient(180deg,transparent 11%,#00100e18 30%,#061914a1 43%,#001510c9 62%,transparent 98%),linear-gradient(to right,#001612ce,#031c154a 62%,transparent 77%)"
              : `linear-gradient(to ${direction},#001519ea 3%,#001514b8 31%,#001a175e 49%,transparent 73%)`;
  }

  function scrollCopy(p: number, dt: number) {
    const now = Math.round(p);
    const alpha = reveal(
      opacity(now, p),
      dt,
      rest > 0.237,
      now !== index || frame.still,
    );
    settled = alpha === 0 || alpha === 1;
    if (now !== index || dirty) updateChapter(now);
    const next = (Math.floor(p + 0.16) + 1) % chapters.length;
    if (next !== lastNext) {
      lastNext = next;
      forward.href = "#" + stops[next];
      label.textContent = next === 1 ? t.scroll : next === 0 ? t.back : t.next;
      forward.setAttribute(
        "aria-label",
        next === 0 ? t.back : label.textContent + " · " + titles[next],
      );
    }
    for (let i = 0; i < chapters.length; i++) {
      const a = i === now ? alpha : 0;
      const pane = panes[i];
      if (a > 0) {
        const shift = frame.still
          ? 0
          : Math.sign(i - p) * (1 - a) ** 2 * Math.min(height, 900) * 0.032;
        pane.style.transform = `translate3d(0,${shift}px,0)`;
        pane.style.opacity = a.toFixed(3);
      }
      const inert = a < 0.03;
      if (inert !== chapters[i].inert) chapters[i].inert = inert;
    }
    tint.style.setProperty("--chapter-opacity", String(alpha));
    meter.style.transform = `scaleX(${(p + 1) / chapters.length})`;
  }
  function stills(p: number) {
    const { a, b, amount } = crossing(p);
    if (amount < 1) poster(a);
    if (amount > 0) poster(b);
    images.forEach((img, id) => {
      img.style.zIndex = String(id);
      const alpha = id === a && amount < 1 ? 1 : id === b ? amount : 0;
      if (img.style.opacity !== String(alpha))
        img.style.opacity = String(alpha);
    });
  }
  function paint(changed: boolean) {
    const current = frame.still ? { ...frame, p: Math.round(frame.p) } : frame;
    if (engine?.available(current.p)) {
      // Setting the canvas dimensions clears it. Apply a burst of resizes
      // once, immediately before filling the new buffer.
      if (pendingSize) {
        engine.resize(pendingSize === "lens");
        pendingSize = undefined;
      }
      intro?.transfer(current);
      engine.draw(current);
      if (stage.hidden) {
        stage.hidden = false;
        layers.hidden = true;
        intro?.reveal(current.time);
      }
    } else if (changed || !stage.hidden) {
      stage.hidden = true;
      layers.hidden = false;
      stills(current.p);
    }
  }
  function tick(stamp: number) {
    raf = 0;
    if (document.hidden) return;
    const still = reduce();
    const dt = clamp((stamp - lastTime) / 1000, 0, 0.07);
    const ready = staticArt || finishedLoading || !!engine?.available(frame.p);
    controls.advance(dt, ready);
    const y = window.scrollY;
    const input = progress(y, points);
    lastInput = input;
    if (still !== frame.still) dirty = true;
    // A wide reading panel leaves the habitat visible beside it.
    // Avoid rendering behind the full-width panel on smaller devices.
    const frozen =
      still || (!roomForScene.matches && body.hasAttribute("data-dialog"));
    // The tour and wildlife share the first live frame. Loading time
    // cannot move a pod past the trail before the visitor gets there.
    if (!frozen && ready) frame.time += dt;
    lastTime = stamp;
    frame.still = still;
    updateGestures(dt);
    const prior = frame.p;
    frame.p = track(
      frame.p,
      input,
      dt,
      controls.moving() ? 29 : 21,
      still || dirty,
    );
    const speed =
      dirty || dt < 0.001 ? 0 : Math.min(3, Math.abs(frame.p - prior) / dt);
    frame.speed = mix(frame.speed ?? 0, speed, 1 - Math.exp(-dt * 11));
    rest = lastY !== y || controls.moving() ? 0 : rest + dt;
    const changed = dirty || lastY !== y || frame.p !== prior || !settled;
    if (changed) {
      scrollCopy(still ? Math.round(input) : frame.p, dt);
    }
    onTravel(frame.p);
    paint(changed);
    lastY = y;
    dirty = false;
    if (
      (!frozen && (!stage.hidden || controls.moving() || !settled)) ||
      Math.abs(input - frame.p) > 0.0001
    )
      wake();
  }
  function wake() {
    if (!raf && !document.hidden) raf = requestAnimationFrame(tick);
  }
  function refresh() {
    dirty = true;
    wake();
  }
  function jump(id: string, smoothly: boolean) {
    const goal = document.getElementById(id);
    if (!goal) return;
    const where = id === "projects" ? points[2] : goal.offsetTop;
    if (controls.jump(where, smoothly)) refresh();
  }
  function changeMotion() {
    // The reduced-motion track is one screen per section. Preserve the
    // current chapter when the preference or the in-page control changes.
    const current = stops[Math.round(frame.p)];
    resize();
    jump(current, false);
  }
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", resize);
  resize();

  function fallback() {
    if (staticArt) return;
    engine = undefined;
    stage.hidden = true;
    layers.hidden = false;
    staticArt = true;
    body.classList.add("static-art");
    intro?.dismiss();
    refresh();
  }
  // The cover never waits for the WebGL module. Skip it on older devices.
  stage.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    fallback();
  });
  stage.hidden = true;
  async function loadStage() {
    // Depth is needed in the 3D render targets only. The final canvas
    // receives a single full-screen colour pass.
    const gl = stage.getContext("webgl2", {
      antialias: false,
      alpha: false,
      depth: false,
      powerPreference: "high-performance",
    });
    if (!gl) {
      fallback();
      return;
    }
    intro?.progress(0.041);
    const { createStage } = await import("../world/index");
    if (staticArt) return;
    const world = createStage(
      gl,
      progress(window.scrollY, points),
      intro?.progress,
    );
    async function showWhenReady(loaded: Promise<void>, primary = false) {
      try {
        await loaded;
      } catch (error) {
        if (primary) intro?.dismiss();
        console.warn("Using captured scenes for this habitat", error);
        return;
      }
      if (staticArt) return;
      // Completing the other habitat doesn't require a second draw of
      // the already visible one in the same animation frame.
      engine ??= world;
      if (stage.hidden) paint(true);
      wake();
    }
    await Promise.all([
      showWhenReady(world.ready, true),
      showWhenReady(world.complete()),
    ]);
    finishedLoading = true;
    if (!engine) fallback();
    if (!staticArt) wake();
  }
  void loadStage().catch((error) => {
    console.warn("Using static landscape renderer", error);
    fallback();
  });
  return {
    jump,
    changeMotion,
    refresh,
    play: controls.play,
    stop: controls.stop,
    active: () => stops[Math.max(0, index)],
    where: () => frame.p,
  };
}
