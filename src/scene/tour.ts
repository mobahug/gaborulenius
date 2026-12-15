import { lastStop } from "../content/chapters";
import { clamp, mix, smooth, spline } from "../lib/math";
import { progress } from "./timeline";

// Seconds and chapter position. Slow down for reading and hold the lens
// at the waterline on both the descent and ascent.
const path = [
  [0, 0],
  [3.1, 0.017],
  [5, 0.144],
  [8.46, 0.508],
  [12.25, 0.871],
  [14.61, 0.987],
  [17.31, 1.043],
  [19.736, 1.211],
  [23.53, 1.557],
  [26.89, 1.831],
  [29.24, 1.969],
  [32.6, 2.067],
  [35.04, 2.324],
  [37.22, 2.5],
  [39.88, 2.706],
  [41.38, 2.815],
  [43.64, 2.942],
  [47.21, 3.073],
  [49.23, 3.243],
  [52.55, 3.596],
  [55.39, 3.912],
  [58, 4],
  [61.18, 4.133],
  [64.37, 4.376],
  [65.94, 4.543],
  [68.98, 4.713],
  [71.37, 4.926],
  [75.29, 5.067],
  [77.4, 5.242],
  [80.05, 5.436],
  [81.57, 5.525],
  [83.54, 5.676],
  [86.64, 5.941],
  [90, lastStop],
];
const interpolate = spline(path);
export const tourDuration = path.at(-1)![0];
export const tourPosition = (seconds: number) => interpolate(seconds)[0];

export function timeAt(position: number) {
  let lo = 0,
    hi = tourDuration;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) * 0.5;
    if (tourPosition(mid) < position) lo = mid;
    else hi = mid;
  }
  return (lo + hi) * 0.5;
}

export function navigation(
  hud: HTMLElement,
  points: () => number[],
  reduce: () => boolean,
  wake: () => void,
) {
  const stopButton = hud.querySelector<HTMLButtonElement>(".stop-tour")!;
  const next = hud.querySelector<HTMLAnchorElement>(".onward")!;
  let playing = false,
    time = 0;
  let inputPending = false;
  let step: { from: number; to: number; duration: number } | undefined;
  function stop() {
    step = undefined;
    if (!playing) return;
    playing = false;
    next.hidden = false;
    stopButton.hidden = true;
    hud.removeAttribute("data-playing");
  }
  function takeControl() {
    inputPending = true;
    stop();
  }
  function seek(p: number) {
    const anchors = points();
    const i = Math.floor(p);
    const top = mix(anchors[i], anchors[i + 1] ?? anchors[i], p - i);
    window.scrollTo({ top, behavior: "instant" });
  }
  function play() {
    if (reduce()) return;
    const p = progress(window.scrollY, points());
    time = p >= lastStop - 0.2 ? 0 : timeAt(p);
    playing = true;
    step = undefined;
    next.hidden = true;
    stopButton.hidden = false;
    hud.setAttribute("data-playing", "");
    wake();
  }
  function jump(y: number, animated: boolean) {
    takeControl();
    const anchors = points();
    const from = progress(window.scrollY, anchors);
    const to = progress(y, anchors);
    const distance = Math.abs(to - from);
    if (animated && !reduce() && distance > 0.1 && distance <= 1.26) {
      const gap = Math.min(to, from);
      const water = (gap >= 1.8 && gap < 3) || (gap >= 4.8 && gap < 6);
      step = {
        from,
        to,
        duration:
          (water ? 3.06 : gap < 1.8 ? 2.871 : 2.435) * Math.sqrt(distance),
      };
      time = 0;
      wake();
      return false;
    }
    // Distant links skip intermediate chapters to avoid a fast flash of
    // every headline, and to keep the visual and audio cuts in sync.
    window.scrollTo({ top: y, behavior: "instant" });
    if (animated && !reduce() && distance > 1.26)
      document
        .getElementById("app")
        ?.animate([{ opacity: 0.18 }, { opacity: 1 }], {
          duration: 380,
          easing: "ease-out",
        });
    return true;
  }
  function advance(dt: number, ready: boolean) {
    inputPending = false;
    if (reduce()) {
      stop();
      return;
    }
    if (playing) {
      if (!ready) return;
      time = clamp(time + dt, 0, tourDuration);
      seek(tourPosition(time));
      if (time >= tourDuration) stop();
    } else if (step) {
      time += dt;
      seek(mix(step.from, step.to, smooth(0, step.duration, time)));
      if (time >= step.duration) step = undefined;
    }
  }
  // The wheel and touch gestures always keep their native scroll behaviour.
  window.addEventListener("wheel", takeControl, { passive: true });
  window.addEventListener("touchmove", takeControl, { passive: true });
  window.addEventListener("pointerdown", (event) => {
    if (!(
      event.target instanceof Element &&
      event.target.closest(".audio-toggle,.stop-tour")
    ))
      takeControl();
  });
  window.addEventListener("keydown", (event) => {
    if (
      ["Escape", "ArrowUp", "ArrowDown", "Home", "End", " ", "Tab"].includes(
        event.key,
      )
    )
      takeControl();
  });
  stopButton.onclick = () => {
    stop();
    next.focus({ preventScroll: true });
  };
  return {
    play,
    stop,
    jump,
    advance,
    moving: () => playing || !!step,
    inputPending: () => inputPending,
  };
}
