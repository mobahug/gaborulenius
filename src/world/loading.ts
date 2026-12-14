import {
  WebGLRenderTarget,
  type Texture,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from "three";

// Let input and animation progress between geometry builds, GL uploads
// and reflection passes. Timers also run in a background tab.
export function yieldThread() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0));
}

// Preserve the order of procedural generation while spreading expensive
// loops over multiple tasks on slower devices.
export function sliceWork(budget = 5) {
  let start = performance.now();
  return async () => {
    if (performance.now() - start < budget) return;
    await yieldThread();
    start = performance.now();
  };
}

// Decodes run in parallel. Upload the off-screen habitat one texture
// per task so a burst of completed downloads cannot block a live frame.
export function textureUploads(
  renderer: Pick<WebGLRenderer, "initTexture">,
  background: boolean,
) {
  let tail = Promise.resolve();
  return async (texture: Texture) => {
    if (!background) return renderer.initTexture(texture);
    const job = tail
      .then(yieldThread)
      .then(() => renderer.initTexture(texture));
    // Return the failure to its own asset without poisoning the queue.
    tail = job.catch(() => {});
    return job;
  };
}

// A shader may be linked while earlier uploads are still in the driver's
// queue. Poll a fence between tasks instead of waiting inside getUniforms.
export async function waitForGPU(gl: WebGL2RenderingContext) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return;
  try {
    gl.flush();
    while (
      !gl.isContextLost() &&
      gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED
    )
      await yieldThread();
  } finally {
    gl.deleteSync(fence);
  }
}

// Initialise bone textures, attributes and instance buffers in small groups.
// The visitor can move the main camera between groups. Never leave a scratch
// target bound while the browser is free to draw the next visible frame.
export async function primeView(
  renderer: Pick<
    WebGLRenderer,
    "render" | "getRenderTarget" | "setRenderTarget"
  >,
  gl: WebGL2RenderingContext,
  scene: Scene,
  camera: PerspectiveCamera,
  budget = 4,
) {
  const view = camera.clone();
  const objects = scene.children.filter((child) => child.visible);
  const preview = new WebGLRenderTarget(48, 30);
  let i = 0;
  try {
    while (i < objects.length) {
      await yieldThread();
      if (gl.isContextLost()) return;
      const previous = renderer.getRenderTarget();
      const start = performance.now();
      try {
        renderer.setRenderTarget(preview);
        do {
          renderer.render(objects[i++], view);
        } while (i < objects.length && performance.now() - start < budget);
      } finally {
        renderer.setRenderTarget(previous);
      }
    }
  } finally {
    preview.dispose();
  }
}
