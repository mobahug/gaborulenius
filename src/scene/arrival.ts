import type { Messages } from "../content/messages";
import { mix, smooth } from "../lib/math";

// The same morpho as the forest lands on the last letter of the first
// name. Measure the live type so wrapping, zoom and portrait layouts agree.
function land(flyer: HTMLElement, name: HTMLElement) {
  const title = name.firstChild;
  const last = title?.textContent?.indexOf(" ") ?? -1;
  if (!title || last < 1) return;
  const range = new Range();
  range.setStart(title, last - 1);
  range.setEnd(title, last);
  const perch = range.getBoundingClientRect();
  const start = flyer.getBoundingClientRect();
  const x = perch.right - perch.width * 0.38 - start.left - start.width * 0.5;
  const y = perch.top + 0.242 * perch.height - start.top - start.height * 0.5;
  const size = Math.max(
    0.31,
    Math.min(0.61, (perch.height * 0.356) / start.width),
  );
  // Sample a continuous arc so banking through a bend doesn't brake
  // to a stop. Only the perch holds the wings in one place.
  const path: Keyframe[] = [];
  const pose = (
    x: number,
    y: number,
    scale: number,
    roll: number,
    offset: number,
    opacity = 1,
  ) => {
    path.push({
      transform: `translate(${x}px,${y}px) scale(${scale}) rotate(${roll}deg)`,
      offset,
      opacity,
    });
  };
  const arc = Math.min(56, innerWidth * 0.088);
  for (let i = 0; i <= 24; i++) {
    const u = i / 24,
      blend = smooth(0, 1, u);
    const bend = Math.sin(Math.PI * u);
    pose(
      x * blend + arc * Math.sin(2 * Math.PI * u) * bend,
      y * blend - arc * 0.718 * bend * bend,
      mix(1, size, blend),
      -9 * blend + 27 * Math.sin(2 * Math.PI * u) * bend,
      0.36 * u,
    );
  }
  for (let i = 0; i <= 30; i++) {
    const u = i / 30,
      flight = u * u;
    const bank = Math.sin(Math.PI * u);
    pose(
      x + innerWidth * 0.188 * flight - 0.92 * arc * bank * bank,
      y - innerHeight * 0.285 * flight - arc * 0.59 * bank * bank,
      size * (1 - 0.83 * flight),
      -9 + 53 * bank - 38 * Math.sin(2 * Math.PI * u),
      0.586 + 0.414 * u,
      1 - smooth(0.707, 1, u),
    );
  }
  // Increase the wing tempo without resetting the current wing angle.
  for (const wing of flyer.querySelectorAll("i"))
    for (const beat of wing.getAnimations()) beat.updatePlaybackRate(2.15);
  return flyer.animate(path, { duration: 3120, fill: "forwards" });
}

export function arrival(t: Messages) {
  const root = document.documentElement;
  const layer = document.querySelector<HTMLElement>("#arrival")!;
  if (!root.classList.contains("arriving")) {
    layer.remove();
    return;
  }
  const meter = layer.querySelector<SVGElement>('[role="progressbar"]')!;
  const button = layer.querySelector<HTMLButtonElement>("button")!;
  const morpho = layer.querySelector<HTMLElement>(".morpho")!;
  meter.setAttribute("aria-label", t.loadingJourney);
  button.textContent = t.skipIntro;
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  let flight: Animation | undefined;
  let entering = false;
  const limit = window.setTimeout(dismiss, 11000);
  function dismiss() {
    events.abort();
    clearTimeout(limit);
    flight?.cancel();
    layer.remove();
    root.classList.remove("arriving");
  }
  // Visitors can continue immediately with the still cover.
  for (const event of ["keydown", "wheel", "pointerdown", "hashchange"])
    window.addEventListener(event, dismiss, options);
  media.addEventListener("change", dismiss, options);
  button.addEventListener("click", dismiss, options);
  function progress(value: number) {
    if (!layer.isConnected) return;
    const percent = Math.round(value * 100);
    meter.setAttribute("aria-valuenow", String(percent));
    meter.style.setProperty("--remaining", String(100 - percent));
  }
  function reveal() {
    if (entering || !layer.isConnected) return;
    entering = true;
    progress(1);
    // The canvas already contains a complete frame before this fade begins.
    layer.classList.add("landing");
    button.hidden = true;
    meter.setAttribute("aria-hidden", "true");
    const name = document.querySelector<HTMLElement>(".display-name");
    if (name && scrollY < 20 && root.classList.contains("arriving"))
      flight = land(morpho, name);
    if (flight) {
      flight.onfinish = dismiss;
      window.addEventListener("resize", dismiss, options);
      window.addEventListener(
        "scroll",
        () => {
          if (scrollY > innerHeight * 0.19) dismiss();
        },
        options,
      );
    } else window.setTimeout(dismiss, 690);
  }
  return { progress, reveal, dismiss };
}
