import type { Messages } from "../content/messages";
import type { Frame, Guide } from "./timeline";
import { landOnName } from "./letter";

export function arrival(t: Messages, compact: boolean) {
  const root = document.documentElement;
  const layer = document.querySelector<HTMLElement>("#arrival")!;
  if (!root.classList.contains("arriving")) {
    layer.remove();
    return;
  }
  const meter = layer.querySelector<SVGElement>('[role="progressbar"]')!;
  const button = layer.querySelector<HTMLButtonElement>("button")!;
  const morpho = layer.querySelector<HTMLElement>(".morpho")!;
  const wing = morpho.querySelector("i")!;
  const name = document.querySelector<HTMLElement>(".display-name")!;
  meter.setAttribute("aria-label", t.loadingJourney);
  button.textContent = t.skipIntro;
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  // Infinity reserves the first flower until the transfer frame.
  const guide: Guide = {
    x: 0,
    y: 0,
    span: 0,
    roll: 0,
    fold: 0,
    time: Infinity,
  };
  const letter = Math.floor(Math.random() * 5);
  let flight: Animation | undefined;
  let entered = false,
    requested = false;
  let readyAt = Infinity;
  // A slow transfer must not lock away the portfolio. Let the butterfly
  // wait on the title while the first live frame finishes in the background.
  const limit = window.setTimeout(enter, compact ? 2400 : 6800);

  function dismiss() {
    events.abort();
    clearTimeout(limit);
    flight?.cancel();
    layer.remove();
    root.classList.remove("arriving");
  }
  function progress(value: number) {
    if (!layer.isConnected || entered) return;
    const percent = Math.round(value * 100);
    meter.setAttribute("aria-valuenow", String(percent));
    meter.style.setProperty("--remaining", String(100 - percent));
  }

  function land(immediate = false) {
    flight?.cancel();
    flight = landOnName(morpho, name, letter, immediate);
    flight.onfinish = () => layer.classList.add("perched");
  }

  function enter() {
    if (!layer.isConnected || entered) return;
    clearTimeout(limit);
    entered = true;
    layer.classList.add("landing");
    root.classList.remove("arriving");
    button.hidden = true;
    meter.setAttribute("aria-hidden", "true");
    land();
    window.addEventListener("resize", () => land(true), options);
    window.addEventListener("pointermove", move, options);
    void document.fonts.ready.then(() => {
      if (layer.isConnected && layer.classList.contains("perched")) land(true);
    });
  }
  // Visitors can still go straight to the cover on a slow connection.
  // On the normal path the first WebGL frame is ready before the fade.
  function move() {
    requested = true;
    enter();
  }
  function reveal(time: number) {
    if (!layer.isConnected) return;
    progress(1);
    readyAt = time;
    enter();
  }

  function transfer(frame: Frame) {
    if (!layer.isConnected) {
      if (frame.guide === guide && guide.time === Infinity) delete frame.guide;
      return;
    }
    if (frame.still) {
      dismiss();
      delete frame.guide;
      return;
    }
    frame.guide = guide;
    if (!entered || (!requested && frame.p < 0.003)) return;
    // Never cut the canopy fade short on an early swipe. Someone
    // who stays near the opening sees the full flight to the letter.
    if (frame.time - readyAt < (frame.p < 0.028 ? 1.53 : 0.64)) return;
    // Sample the current transform even if someone scrolls halfway through
    // the arc. Replace the DOM wings in the same frame the mesh appears.
    const rect = morpho.getBoundingClientRect();
    const matrix = new DOMMatrixReadOnly(getComputedStyle(morpho).transform);
    guide.x = (rect.left * 2 + rect.width) / innerWidth - 1;
    guide.y = 1 - (rect.top * 2 + rect.height) / innerHeight;
    guide.span =
      (2 * morpho.offsetWidth * Math.hypot(matrix.a, matrix.b)) / innerHeight;
    guide.roll = -Math.atan2(matrix.b, matrix.a);
    const hinge = new DOMMatrixReadOnly(getComputedStyle(wing).transform);
    guide.fold = Math.atan2(-hinge.m13, hinge.m11);
    guide.time = frame.time;
    dismiss();
  }
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (event.target !== button) move();
    },
    options,
  );
  for (const event of ["wheel", "hashchange"])
    window.addEventListener(event, move, options);
  window.addEventListener(
    "scroll",
    () => {
      if (scrollY > 0) move();
    },
    options,
  );
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" || (!entered && event.key === "Tab"))
        dismiss();
      else if (!event.metaKey && !event.ctrlKey && !event.altKey) move();
    },
    options,
  );
  media.addEventListener("change", dismiss, options);
  button.addEventListener("click", dismiss, options);
  return { progress, reveal, dismiss, transfer };
}
