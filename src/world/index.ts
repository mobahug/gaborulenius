import type { Setup } from "../scene/renderer";
import { surfaceVisitors } from "./surfacing";
import { Resources } from "./resources";
import {
  DepthTexture,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { smooth } from "../lib/math";
import { immersion, type Frame } from "../scene/timeline";
import { contactGLSL, resolveGLSL, near, far } from "./lens";
import { commonGLSL, environment } from "./core";
import { ocean, islands, type Habitat } from "./habitats";
import { primeView, sliceWork, waitForGPU, yieldThread } from "./loading";
import { scatterGLSL, volumeGLSL } from "./underwater";
import { airGLSL, scatterAirGLSL } from "./sun";
import { bands, surfaceGLSL } from "./waterline";
import { resolution } from "./resolution";
import { spray, sprayGLSL } from "./spray";

export function createStage(
  gl: WebGL2RenderingContext,
  { start, viewport, assets }: Setup,
  progress?: (value: number) => void,
) {
  const canvas = gl.canvas;
  const renderer = new WebGLRenderer({ canvas, context: gl, depth: false });
  const env = environment();
  const target = new WebGLRenderTarget(1, 1, {
    depthTexture: new DepthTexture(1, 1),
  });
  // Composite passes sample colour alone. Keep depth on the scene target.
  const dryFrame = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  const shafts = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  const camera = new PerspectiveCamera(55, 1, near, far);
  camera.layers.enable(1);
  camera.layers.enable(2);
  const context = {
    env,
    renderer,
    camera,
    visitors: surfaceVisitors(env),
    compact: viewport.width < 700,
  };
  let land: Habitat | undefined;
  let marine: Habitat | undefined;
  const film = new Scene();
  const lens = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const eye = new Vector3();
  const drain = spray(),
    sinceSurfacing = { value: 10 };
  function grade(wet: boolean) {
    return new ShaderMaterial({
      uniforms: {
        ...env,
        sinceSurfacing,
        envColor: { value: target.texture },
        zbuffer: { value: target.depthTexture },
        dryFrame: { value: dryFrame.texture },
        shafts: { value: shafts.texture },
        eye: { value: eye },
        rotation: { value: camera.matrixWorld },
      },
      vertexShader: `
      varying vec2 corner;
      void main(){corner=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
      defines: wet ? { WATER: 1 } : {},
      fragmentShader:
        commonGLSL +
        resolveGLSL +
        (wet ? scatterGLSL + surfaceGLSL : airGLSL + sprayGLSL) +
        `
      varying vec2 corner;
      uniform vec3 eye;
      uniform mat4 rotation;
      uniform vec4 clockWater;
      uniform sampler2D dryFrame;
      void main(){
        vec2 uv=corner*.5+.5;
        #ifdef WATER
          float fraction=clockWater.w;
          float waterHeight=fraction*1.24-.12;
          if(uv.y>waterHeight+.066){
            gl_FragColor=texture2D(dryFrame,uv);
            return;
          }
        #endif
        float depth=metres(texture2D(zbuffer,uv).r);
        vec3 light=illumination(uv,depth);
        float contact=light.y;
        #ifdef WATER
          contact*=1.-smoothstep(4.,24.,depth);
        #endif
        vec4 photo=photograph(uv,depth);
        vec3 color=photo.rgb*(1.-contact);
        vec3 dir=mat3(rotation)*vec3(corner*lens,-1.);
        vec3 view=normalize(dir);
        float reach=depth*length(dir);
        #ifdef WATER
          color=oceanLight(color,reach,view,eye,light.x,light.z);
          if(waterHeight<1.078&&uv.y>waterHeight-.223)
            color=meniscus(color,texture2D(dryFrame,uv).rgb,uv,fraction);
        #else
          color=atmosphere(color,reach,view,eye,light.x,1.-photo.a);
          if(sinceSurfacing<3.96)color=beads(color,uv,sinceSurfacing);
        #endif
        gl_FragColor=vec4(color,1.);
      }`,
      depthWrite: false,
      depthTest: false,
    });
  }
  const above = grade(false),
    below = grade(true);
  const crop = { value: new Vector2(0, 1) };
  function indirect(wet: boolean) {
    return new ShaderMaterial({
      defines: wet ? {} : { AIR: 1 },
      uniforms: {
        ...env,
        crop,
        zbuffer: { value: target.depthTexture },
        eye: { value: eye },
        rotation: { value: camera.matrixWorld },
      },
      vertexShader: above.vertexShader,
      fragmentShader:
        commonGLSL + (wet ? volumeGLSL : scatterAirGLSL) + contactGLSL,
      depthTest: false,
      depthWrite: false,
    });
  }
  const lightHaze = indirect(false),
    submerged = indirect(true);
  const post = new Mesh(new PlaneGeometry(2, 2), above);
  film.add(post);
  const quality = resolution();
  let scale = 1;
  function resize(projectionOnly = false, size = viewport) {
    viewport = size;
    const w = Math.max(1, size.width),
      h = Math.max(1, size.height);
    camera.aspect = w / h;
    if (projectionOnly) return;
    // Changing the canvas itself during a slow frame forces a synchronous
    // resize of the browser's presentation surface. Keep it at the display
    // resolution and adapt only the offscreen geometry and lighting passes.
    const ratio = Math.min(2, size.ratio, Math.sqrt(1810000 / (w * h)));
    const fullWidth = Math.round(w * ratio),
      fullHeight = Math.round(h * ratio);
    if (canvas.width !== fullWidth || canvas.height !== fullHeight)
      renderer.setSize(fullWidth, fullHeight, false);
    const width = Math.max(1, Math.round(fullWidth * scale)),
      height = Math.max(1, Math.round(fullHeight * scale));
    if (env.screen.value.x === width && env.screen.value.y === height) return;
    target.setSize(width, height);
    // Broad light shafts need fewer samples than the silhouettes. Keep
    // the same reconstruction footprint across high-density screens.
    const lightingScale = Math.min(0.5, Math.sqrt(295000 / (width * height)));
    shafts.setSize(
      Math.ceil(width * lightingScale),
      Math.ceil(height * lightingScale),
    );
    dryFrame.setSize(width, height);
    renderer.initRenderTarget(dryFrame);
    env.screen.value.set(width, height);
  }
  function clip(buffer: WebGLRenderTarget, lo: number, hi: number) {
    const y = Math.floor(lo * buffer.height);
    buffer.scissorTest = lo > 0 || hi < 1;
    buffer.scissor.set(0, y, buffer.width, Math.ceil(hi * buffer.height) - y);
  }
  function project(
    scene: Scene,
    material: ShaderMaterial,
    output: WebGLRenderTarget | null,
    lo: number,
    hi: number,
  ) {
    clip(target, lo, hi);
    eye.copy(camera.position);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    clip(shafts, lo, hi);
    crop.value.set(lo, hi);
    post.material = material === above ? lightHaze : submerged;
    renderer.setRenderTarget(shafts);
    renderer.render(film, lens);
    if (output) clip(output, lo, hi);
    post.material = material;
    renderer.setRenderTarget(output);
    renderer.render(film, lens);
  }
  function draw(f: Frame) {
    const next = quality(f.time);
    if (scale !== next) {
      scale = next;
      resize();
    }
    const { water, dryStart, wetEnd } = bands(f.p);
    sinceSurfacing.value = drain(f.time, water, f.still);
    env.seconds.value = f.time;
    env.place.value = f.p;
    const touch = env.pointer.value;
    touch.x = f.pointerX;
    touch.y = -f.pointerY;
    touch.z = f.still ? 0 : f.cursor ? f.activity : 0;
    touch.w = f.still
      ? 0
      : 1 - smooth(0.055, 0.972, f.time - (f.pressTime ?? -2));
    env.clockWater.value.set(canvas.width, canvas.height, f.time, water);
    if (dryStart < 1) {
      project(
        land!.update(f),
        above,
        wetEnd > 0 ? dryFrame : null,
        dryStart,
        1,
      );
    }
    if (wetEnd > 0) {
      project(marine!.update(f), below, null, 0, wetEnd);
    }
  }
  const parallel = renderer.extensions.has("KHR_parallel_shader_compile");
  async function link(...args: Parameters<typeof renderer.compileAsync>) {
    if (parallel) await renderer.compileAsync(...args);
    else renderer.compile(...args);
  }
  // Three submits shader links, then queries uniforms and
  // attributes synchronously on first use. Prime only the programs from
  // this batch, yielding between queries so the trail can keep moving.
  async function warm(compile: () => Promise<unknown>[]) {
    const existing = new Set(renderer.info.programs);
    const jobs = compile();
    const added =
      renderer.info.programs?.filter((program) => !existing.has(program)) ?? [];
    await Promise.all(jobs);
    if (added.length > 0 && !gl.isContextLost()) await waitForGPU(gl);
    const pause = sliceWork();
    for (const program of added) {
      if (gl.isContextLost()) return;
      program.getUniforms();
      await pause();
    }
  }
  async function compile(zone: Habitat, wet: boolean) {
    // Start the shaders while the meshes are being decoded. Landing on a
    // link in either environment should bring up that part of the site first.
    const color = new Mesh(post.geometry, wet ? below : above);
    const haze = new Mesh(post.geometry, wet ? submerged : lightHaze);
    const prepared = warm(() => {
      renderer.setRenderTarget(target);
      const jobs = [link(zone.scene, camera), link(haze, lens, film)];
      if (zone.caustics) jobs.push(link(zone.caustics, camera));
      // During a crossing the dry pass writes to a texture, using a distinct
      // output colour space from the final frame on the canvas.
      if (!wet) jobs.push(link(color, lens, film));
      renderer.setRenderTarget(null);
      jobs.push(link(color, lens, film));
      return jobs;
    });
    await Promise.all([prepared, zone.assets]);
    if (gl.isContextLost()) return;
    if (wet === underwater) progress?.(0.89);
    // Include late GLBs, their instanced variants, both rigs and the shore.
    await warm(() => {
      renderer.setRenderTarget(target);
      const jobs = [link(zone.scene, camera)];
      if (zone.shore) jobs.push(link(zone.shore, camera));
      // These rigs are loaded with the ocean but drawn in the sunset scene,
      // which may already have been compiled before their materials existed.
      if (wet) jobs.push(link(context.visitors.group, camera));
      renderer.setRenderTarget(null);
      return jobs;
    });
    if (gl.isContextLost()) return;

    if (wet && !underwater && env.screen.value.x) {
      await yieldThread();
      if (gl.isContextLost()) return;
      // Prime the caustic map, bone textures and dynamic instance buffers.
      // Use a tiny target, leaving the current frame on the canvas intact.
      const still: Frame = {
        time: 0,
        p: 3.26,
        still: true,
        pointerX: 0,
        pointerY: 0,
        activity: 0,
      };
      await primeView(renderer, gl, zone.update(still), camera);
    }
    if (wet === underwater) progress?.(0.97);
    if (wet) marine = zone;
    else land = zone;
  }

  // Build distant meshes while the first set of textures downloads.
  // Hold the second set of network requests until the first set is done.
  const underwater = immersion(start) > 0.5;
  const first = underwater ? ocean : islands;
  const second = underwater ? islands : ocean;
  progress?.(0.154);
  const primary = first(
    context,
    new Resources(renderer, {
      ...assets,
      progress: progress
        ? (amount) => progress(0.154 + amount * 0.65)
        : undefined,
    }),
  );
  const ready = primary.then((zone) => compile(zone, underwater));
  async function complete() {
    // Wait for the first requests to finish even if an image was damaged.
    // The failed habitat will use stills while the other can stay interactive.
    const initial = await primary.catch(() => undefined);
    // Without parallel linking, submitting the other habitat's shaders now
    // can block the requested chapter's first frame behind the whole site.
    if (!parallel) await ready.catch(() => undefined);
    await yieldThread();
    if (renderer.getContext().isContextLost()) return;
    const background = await second(
      context,
      new Resources(renderer, {
        ...assets,
        gate: initial?.assets.catch(() => undefined),
      }),
    );
    await compile(background, !underwater);
  }
  return { draw, resize, ready, complete };
}
