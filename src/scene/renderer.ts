import { bands } from "../world/waterline";
import type { Frame, PlayEffect } from "./timeline";

export interface Viewport {
  width: number;
  height: number;
  ratio: number;
}
export interface Setup {
  assets: { base: string; compact: boolean };
  start: number;
  viewport: Viewport;
}
export type Update = {
  frame: Omit<Frame, "sound">;
  resize?: { size: Viewport; lensOnly: boolean };
};
export type Command =
  | { kind: "init"; canvas: OffscreenCanvas; setup: Setup }
  | { kind: "draw"; update: Update };

export type Reply =
  | { kind: "started" | "unsupported" | "lost" }
  | { kind: "progress"; amount: number }
  | { kind: "sound"; args: Parameters<PlayEffect> }
  | { kind: "paint"; p: number }
  | { kind: "loaded"; wet: boolean; error?: string };

interface Events {
  progress?: (amount: number) => void;
  sound: PlayEffect;
  loaded: (complete: boolean, success: boolean, failed: boolean) => void;
  painted: (p: number) => void;
  lost: () => void;
  replace: (canvas: HTMLCanvasElement) => void;
}

const viewport = (): Viewport => ({
  width: innerWidth,
  height: innerHeight,
  ratio: devicePixelRatio,
});

// Scroll, text and browser audio stay on the page. Only the renderer owns
// the WebGL context. A restricted browser can use the same scene in-page.
export function renderer(
  canvas: HTMLCanvasElement,
  start: number,
  compact: boolean,
  events: Events,
) {
  const setup = {
    start,
    assets: { base: new URL("./", document.baseURI).href, compact },
    viewport: viewport(),
  };
  let draw: ((update: Update) => void) | undefined;
  let land = false,
    sea = false,
    completed = 0;
  let busy = false,
    pending: Update | undefined;
  function submit(update: Update) {
    // At most one outstanding draw. Coalesce motion while a slow GPU is
    // busy and preserve any buffer resize until a frame actually uses it.
    if (busy) {
      const size = pending?.resize;
      if (size) {
        if (!update.resize) update.resize = size;
        else if (!size.lensOnly) update.resize.lensOnly = false;
      }
      // The director advances the same frame object even when the next
      // habitat is unavailable. Queue the last *drawable* position.
      pending = { ...update, frame: { ...update.frame } };
      return;
    }
    busy = true;
    draw!(update);
  }
  function receive(message: Reply) {
    switch (message.kind) {
      case "progress":
        return events.progress?.(message.amount);
      case "sound":
        return events.sound(...message.args);
      case "lost":
        return events.lost();
      case "loaded": {
        if (message.error)
          console.warn("Using captured scenes for this habitat", message.error);
        else if (message.wet) sea = true;
        else land = true;
        events.loaded(++completed === 2, land || sea, !!message.error);
        return;
      }
      case "paint": {
        busy = false;
        if (pending) {
          const update = pending;
          pending = undefined;
          submit(update);
        }
        events.painted(message.p);
      }
    }
  }

  async function local() {
    try {
      const { begin } = await import("../world/run");
      draw = begin(canvas, setup, receive);
      if (!draw) events.lost();
    } catch (error) {
      console.warn("Using captured scenes", error);
      events.lost();
    }
  }

  function startWorker() {
    if (
      !canvas.transferControlToOffscreen ||
      typeof Worker === "undefined" ||
      typeof createImageBitmap === "undefined"
    )
      return false;
    let worker: Worker | undefined;
    try {
      const target = new Worker(
        new URL("../world/stage.worker.ts", import.meta.url),
        { type: "module", name: "Portfolio renderer" },
      );
      worker = target;
      // Do not hand over the original until the worker has opened WebGL.
      // If worker WebGL isn't supported, it remains available in the page.
      const copy = canvas.cloneNode(false) as HTMLCanvasElement;
      const surface = copy.transferControlToOffscreen();
      let started = false,
        disposed = false;
      function failed() {
        if (disposed) return;
        disposed = true;
        target.terminate();
        if (started) events.lost();
        else void local();
      }
      target.onerror = (error) => {
        error.preventDefault();
        if (started) console.warn("Renderer stopped", error.message);
        failed();
      };
      target.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (data.kind === "unsupported") return failed();
        if (data.kind === "started") {
          started = true;
          canvas.replaceWith(copy);
          events.replace(copy);
          draw = (update) =>
            target.postMessage({ kind: "draw", update } satisfies Command);
          return;
        }
        if (data.kind === "lost") return failed();
        receive(data);
      };
      target.postMessage(
        { kind: "init", canvas: surface, setup } satisfies Command,
        [surface],
      );
      return true;
    } catch {
      worker?.terminate();
      return false;
    }
  }
  if (!startWorker()) void local();
  return {
    available(p: number) {
      const { dryStart, wetEnd } = bands(p);
      return (dryStart === 1 || land) && (wetEnd === 0 || sea);
    },
    draw(frame: Frame, resize?: "lens" | "canvas") {
      const update: Update = { frame };
      if (resize)
        update.resize = { size: viewport(), lensOnly: resize === "lens" };
      submit(update);
    },
  };
}
