import { mod } from "../lib/math";
import { shot } from "../ui/projects";
import type { Messages } from "../content/messages";
import { explorerScreenshots, explorerCapabilities } from "../content/data";

export function gallery(
  paper: HTMLElement,
  t: Messages,
  reduce: () => boolean,
) {
  let currentShot = 0;
  function selectShot(i: number) {
    currentShot = mod(i, explorerScreenshots.length);
    const figure = paper.querySelector("figure")!;
    figure.innerHTML = shot(t, currentShot);
    const entry = explorerScreenshots[currentShot];
    const buttons = paper.querySelectorAll<HTMLButtonElement>("[data-screen]");
    buttons.forEach((b, index) => {
      const images: readonly string[] = explorerCapabilities[index].screens;
      if (images.includes(entry.src)) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
  }
  let swipe: { x: number; y: number; id: number } | undefined;
  paper.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    if (
      event.target instanceof Element &&
      event.target.closest(".gallery figure")
    ) {
      swipe = { x: event.clientX, y: event.clientY, id: event.pointerId };
    }
  });
  paper.addEventListener("pointercancel", () => {
    swipe = undefined;
  });
  paper.addEventListener("pointerup", (event) => {
    if (!swipe || swipe.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x,
      dy = event.clientY - swipe.y;
    swipe = undefined;
    if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.45))
      selectShot(currentShot + (dx < 0 ? 1 : -1));
  });

  function reset(anchor?: string) {
    swipe = undefined;
    currentShot = 0;
    if (!anchor) return;
    const target = Array.from(
      paper.querySelectorAll<HTMLButtonElement>("[data-anchor]"),
    ).find((el) => el.dataset.anchor === anchor);
    if (target) selectShot(Number(target.dataset.screen));
  }
  function handle(button: HTMLButtonElement) {
    const { screen, advance } = button.dataset;
    if (screen) {
      selectShot(Number(screen));
      if (matchMedia("(max-width: 800px)").matches) {
        paper.querySelector(".gallery")?.scrollIntoView({
          block: "center",
          behavior: reduce() ? "instant" : "smooth",
        });
      }
    }
    if (advance) selectShot(currentShot + Number(advance));
  }
  function key(key: string) {
    if (key !== "ArrowRight" && key !== "ArrowLeft") return false;
    selectShot(currentShot + (key === "ArrowRight" ? 1 : -1));
    return true;
  }
  return { reset, handle, key };
}
