import type { Messages } from "../content/messages";
import { crossingStep } from "../scene/trail";
import { openAir, type PlayEffect } from "../scene/timeline";
import type { createMixer } from "./mixer";

export function soundscape(t: Messages) {
  let context: AudioContext | undefined,
    mixer: ReturnType<typeof createMixer> | undefined;
  let enabled = false,
    progress = 0,
    timer = 0,
    fade = 0;
  const toggle = document.querySelector<HTMLButtonElement>(".audio-toggle")!;
  const label = toggle.querySelector<HTMLElement>(".sound-label")!;
  const update = () => mixer?.travel(progress);
  function setPlayback() {
    clearTimeout(fade);
    clearInterval(timer);
    const audible = enabled && !document.hidden;
    if (audible) {
      void context?.resume();
      update();
      timer = window.setInterval(update, 80);
    } else if (context)
      fade = window.setTimeout(() => void context?.suspend(), 520);
    mixer?.level(audible ? 0.76 : 0);
  }
  let preparing = false;
  toggle.addEventListener("click", async () => {
    if (preparing) return;
    preparing = true;
    try {
      context ??= new AudioContext();
      if (!enabled) await context.resume();
      if (!mixer) {
        const { createMixer } = await import("./mixer");
        mixer = createMixer(context);
      }
      enabled = !enabled;
      toggle.setAttribute("aria-pressed", String(enabled));
      label.textContent = enabled ? t.soundOn : t.soundOff;
      toggle.setAttribute("aria-label", label.textContent);
      setPlayback();
    } catch {
      label.textContent = t.noSound;
      toggle.setAttribute("aria-label", t.noSound);
      toggle.disabled = true;
      void context?.close();
      context = undefined;
    } finally {
      preparing = false;
    }
  });
  document.addEventListener("visibilitychange", setPlayback);
  return {
    effect(...args: Parameters<PlayEffect>) {
      if (enabled && !document.hidden) mixer?.effect(...args);
    },
    travel(p: number) {
      const crosses = (openAir(progress) === 0) !== (openAir(p) === 0);
      // Catch a heel strike on the same frame as the head dip. The
      // slower ambient clock remains sufficient between contacts.
      const stepped = enabled && crossingStep(progress, p) !== undefined;
      progress = p;
      if ((crosses || stepped) && enabled && !document.hidden) update();
    },
  };
}
