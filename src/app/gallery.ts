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
  let pending: HTMLImageElement | undefined;

  // Navigate relative to the latest request even if its image is still in flight.
  // Keep the visible screenshot, caption and active feature together until paint.
  async function selectShot(i: number) {
    currentShot = mod(i, explorerScreenshots.length);
    const entry = explorerScreenshots[currentShot];
    const figure = paper.querySelector(".gallery figure")!;
    const next = document.createElement("figure");
    next.innerHTML = shot(t, currentShot);
    const image = next.querySelector("img")!;
    pending = image;
    figure.setAttribute("aria-busy", "true");
    try {
      await image.decode();
    } catch {
      // A broken screenshot must still have a readable description.
      if (!image.naturalWidth) {
        const description = document.createElement("span");
        description.className = "screen";
        description.textContent = image.alt;
        image.replaceWith(description);
      }
    }
    if (pending !== image || !figure.isConnected) return;
    pending = undefined;
    figure.replaceChildren(...next.childNodes);
    figure.removeAttribute("aria-busy");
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
    pending = undefined;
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
