import type { Update, Reply, Setup } from "../scene/renderer";
import { immersion, type PlayEffect } from "../scene/timeline";
import { createStage } from "./index";
import { waitForGPU } from "./loading";

export function begin(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  setup: Setup,
  send: (message: Reply) => void,
) {
  // Depth belongs to the scene targets. The final canvas receives a
  // single full-screen colour pass.
  const gl = canvas.getContext("webgl2", {
    antialias: false,
    alpha: false,
    depth: false,
    powerPreference: "high-performance",
  }) as WebGL2RenderingContext | null;
  if (!gl) return;
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    send({ kind: "lost" });
  });
  const progress = (amount: number) => send({ kind: "progress", amount });
  progress(0.041);
  const scene = createStage(gl, setup, progress);
  const inside = immersion(setup.start) > 0.5;
  function report(loading: Promise<void>, wet: boolean) {
    void loading.then(
      () => send({ kind: "loaded", wet }),
      (error) => send({ kind: "loaded", wet, error: String(error) }),
    );
  }
  report(scene.ready, inside);
  report(scene.complete(), !inside);
  const sound: PlayEffect = (...args) => send({ kind: "sound", args });
  let first = true;
  return ({ frame, resize }: Update) => {
    if (resize) scene.resize(resize.lensOnly, resize.size);
    scene.draw({ ...frame, sound });
    // A worker can finish submitting the first frame well before the GPU
    // has drawn it. Wait once before retiring the cover, never in the loop.
    if (first) {
      first = false;
      const p = frame.p;
      void waitForGPU(gl).then(() => send({ kind: "paint", p }));
    } else send({ kind: "paint", p: frame.p });
  };
}
