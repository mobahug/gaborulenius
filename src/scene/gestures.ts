import { mix } from "../lib/math";
import { underWater, type Frame } from "./timeline";

// Track pointing separately from scroll. Mouse presses act immediately.
// Touches act on release, after the browser has ruled out a native scroll.
export function gestures(
  frame: Frame,
  active: () => boolean,
  wake: () => void,
) {
  const body = document.body;
  const mouse = { x: 0, y: 0 };
  let mouseX = 0,
    mouseY = 0,
    activity = 0;
  let lookX = 0,
    lookY = 0;
  let drag: { id: number; x: number; y: number } | undefined;
  const overControl = (target: EventTarget | null) =>
    target instanceof Element &&
    !!target.closest(
      "button,a,dialog,input,summary,.pane p,.pane h2,.pane a,.pane dl",
    );

  function point(e: PointerEvent) {
    frame.cursor = true;
    activity = 1;
    mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseY = (e.clientY / window.innerHeight) * 2 - 1;
    mouse.x = mouseX;
    mouse.y = mouseY;
    frame.mouse = e.pointerType === "mouse" ? mouse : null;
  }
  // A sideways drag turns the eye. Native vertical scrolling and pinch
  // zoom remain browser gestures, including on the way into the water.
  let releaseTouch = 0;
  function relax() {
    drag = undefined;
    delete body.dataset.looking;
    lookX = lookY = 0;
  }
  window.addEventListener("pointermove", (e) => {
    if (!drag && (overControl(e.target) || body.hasAttribute("data-dialog"))) {
      frame.cursor = false;
      activity = 0;
      return;
    }
    if (e.pointerType === "mouse") point(e);
    if (
      !drag ||
      drag.id !== e.pointerId ||
      !active() ||
      body.hasAttribute("data-dialog")
    )
      return;
    if (e.pointerType !== "mouse") point(e);
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) < 5) return;
    lookX = 0.427 * Math.tanh((dx / window.innerWidth) * 2.9);
    lookY = 0.214 * Math.tanh((dy / window.innerHeight) * 2.1);
    body.dataset.looking = "";
  });
  function press() {
    frame.press = (frame.press ?? 0) + 1;
    frame.pressTime = frame.time;
    frame.wetPress = underWater(
      frame.p,
      frame.time,
      window.innerWidth / window.innerHeight,
      mouseX,
      mouseY,
    );
    frame.hitX = mouseX;
    frame.hitY = mouseY;
    wake();
  }
  window.addEventListener("pointerdown", (e) => {
    if (
      !e.isPrimary ||
      e.button !== 0 ||
      !active() ||
      body.hasAttribute("data-dialog")
    )
      return;
    if (overControl(e.target)) return;
    point(e);
    if (e.pointerType === "mouse") {
      clearTimeout(releaseTouch);
      press();
    } else clearTimeout(releaseTouch);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  const release = (e: PointerEvent) => {
    if (e.pointerId !== drag?.id) return;
    if (
      e.type === "pointerup" &&
      e.pointerType !== "mouse" &&
      !body.hasAttribute("data-looking")
    )
      press();
    relax();
    if (e.pointerType !== "mouse") {
      const clear = () => {
        mouseX = mouseY = 0;
        frame.cursor = false;
        activity = 0;
      };
      if (e.type === "pointercancel") clear();
      else releaseTouch = window.setTimeout(clear, 744);
    }
  };
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  window.addEventListener("blur", relax);
  document.documentElement.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    relax();
    frame.cursor = false;
    mouseX = 0;
    mouseY = 0;
  });

  return (dt: number) => {
    const still = frame.still;
    const rate = 1 - Math.exp(-dt * 17);
    frame.pointerX = still
      ? 0
      : frame.pointerX + (mouseX - frame.pointerX) * rate;
    frame.pointerY = still
      ? 0
      : frame.pointerY + (mouseY - frame.pointerY) * rate;
    const easeLook = 1 - Math.exp(-dt * (drag ? 18 : 5.7));
    frame.yaw = still ? 0 : mix(frame.yaw ?? 0, lookX, easeLook);
    frame.pitch = still ? 0 : mix(frame.pitch ?? 0, lookY, easeLook);
    frame.activity = still
      ? 0
      : frame.activity + (activity - frame.activity) * (1 - Math.exp(-dt * 5));
    activity *= Math.exp(-dt * 0.91);
  };
}
