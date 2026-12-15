import { pad } from "../ui/components";
import { places, stops, stopNames } from "../content/chapters";
import type { Messages } from "../content/messages";
import { clamp, mix } from "../lib/math";
import { opacity, progress, type Frame, type PlayEffect } from "./timeline";
import { arrival } from "./arrival";
import { covers } from "./covers";
import { constrained } from "./connection";
import { gestures } from "./gestures";
import { navigation } from "./tour";
import { follow, caption } from "./easing";
import { renderer } from "./renderer";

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
  let stage = document.querySelector<HTMLCanvasElement>(".stage")!;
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
  const compact = constrained();
  const intro = arrival(t, compact);
  const cover = covers(compact, mobile.media);
  let staticArt = false;
  let finishedLoading = false;
  let engine: ReturnType<typeof renderer> | undefined;
  const frame: Frame = {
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
    // A scroll to an exact interior anchor can arrive after layout but
    // before the resize event. It is an intentional destination.
    const anchored = points.some(
      (top, i) => i > 0 && i < points.length - 1 && Math.abs(y - top) < 1,
    );
    const clamped =
      viewportChanged && y < lastY && !anchored && !controls.inputPending();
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
  function paint(changed: boolean) {
    const current = frame.still ? { ...frame, p: Math.round(frame.p) } : frame;
    if (engine?.available(current.p)) {
      intro?.transfer(current);
      engine.draw(current, pendingSize);
      pendingSize = undefined;
    } else if (changed || !stage.hidden) {
      stage.hidden = true;
      cover.show(current.p);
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
    cover.show(frame.still ? Math.round(frame.p) : frame.p);
    staticArt = true;
    body.classList.add("static-art");
    intro?.dismiss();
    refresh();
  }
  stage.hidden = true;
  // Resolve the initial chapter (including aliases and dialog links) before
  // choosing which habitat's models and shaders to request first.
  queueMicrotask(() => {
    engine = renderer(stage, progress(window.scrollY, points), compact, {
      sound,
      progress: intro?.progress,
      replace: (canvas) => {
        stage = canvas;
      },
      lost: fallback,
      loaded(complete, success, failed) {
        if (staticArt) return;
        if (failed && stage.hidden) intro?.dismiss();
        finishedLoading = complete;
        if (complete && !success) return fallback();
        if (stage.hidden) paint(true);
        wake();
      },
      painted(p) {
        // Only reveal a completed frame. If the visitor has already moved
        // to another habitat, keep the corresponding fallback in place.
        const current = frame.still ? Math.round(frame.p) : frame.p;
        if (!stage.hidden || !engine?.available(current)) return;
        if (Math.abs(p - current) > 0.5) return wake();
        stage.hidden = false;
        cover.handoff(stage, frame.still);
        intro?.reveal(frame.time);
        wake();
      },
    });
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
