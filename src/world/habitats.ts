import { type PerspectiveCamera, Scene, type WebGLRenderer } from "three";
import type { Frame } from "../scene/timeline";
import type { Environment } from "./core";
import type { Resources } from "./resources";
import { ceiling, dive } from "./sea";
import { wake } from "./wake";
import { marineLife } from "./fauna";
import { medusae } from "./jelly";
import { caustics } from "./caustics";
import { bubbles } from "./bubbles";
import { fireflies, motes, seaCurrent } from "./drift";
import { bakeReefLight, swimmerShadows } from "./reef-light";
import type { Visibility } from "./instances";
import { bands } from "./waterline";
import { reef } from "./reef";
import type { surfaceVisitors } from "./surfacing";
import { birds } from "./birds";
import { dragonflies, seabirds } from "./fliers";
import { swifts } from "./swifts";
import { macaws } from "./macaws";
import { hangingGarden } from "./hanging";
import { forest } from "./jungle";
import { cascades } from "./falls";
import { fallingLeaves } from "./leaf-fall";
import { pool } from "./pool";
import { bridge } from "./bridge";
import { sky } from "./sky";
import { shadows } from "./sun";
import { walk } from "./route";
import { landscape } from "./terrain";
import { yieldThread } from "./loading";

interface Context {
  visitors: ReturnType<typeof surfaceVisitors>;
  compact: boolean;
  env: Environment;
  renderer: WebGLRenderer;
  camera: PerspectiveCamera;
}

export interface Habitat {
  // Upload buffers and link shaders while assets are in flight.
  scene: Scene;
  shore?: Scene;
  caustics?: Scene;
  assets: Promise<unknown>;
  update: (frame: Frame) => Scene;
}

export async function ocean(
  { env, camera, renderer, visitors, compact }: Context,
  res: Resources,
): Promise<Habitat> {
  const scene = new Scene();
  const focus = caustics(renderer, env, compact);
  ceiling(scene, env);
  await yieldThread();
  const current = seaCurrent();
  const disturbance = wake(scene, env, camera, current.offset);
  const habitat = reef(scene, env, res, camera, disturbance.scrape);
  await yieldThread();
  const bodyShadows = swimmerShadows(renderer, env, scene, compact);
  const fauna = marineLife(scene, res, env, camera, habitat.avoid);
  await yieldThread();
  visitors.load(res);
  const jelly = medusae(scene, camera);
  const air = bubbles(scene, camera, current.offset);
  motes(scene, env, current.offset);
  return {
    scene,
    caustics: focus.scene,
    assets: Promise.all([res.ready, habitat.attach()]).then(async () => {
      await yieldThread();
      if (!renderer.getContext().isContextLost())
        bakeReefLight(renderer, env, habitat.shade, compact);
    }),
    update(f) {
      dive(camera, f, env);
      bodyShadows.aim(camera.position);
      if (env.dark.value < 0.998) focus.draw();
      current.carry(f);
      habitat.draw(f);
      const outlet = fauna.move(f);
      disturbance.draw(f, fauna.fins);
      bodyShadows.draw();
      jelly(f);
      air(f, env.screen.value.x, env.screen.value.y, outlet);
      return scene;
    },
  };
}

export async function islands(
  { env, camera, renderer, visitors, compact }: Context,
  res: Resources,
): Promise<Habitat> {
  const sunMap = shadows(renderer, env, compact);
  const surface = pool(env, renderer, res);
  async function build(dusk: boolean) {
    const scene = new Scene();
    const garden = hangingGarden(env, res, dusk);
    await yieldThread();
    const stones = await landscape(scene, env, res, camera, dusk, garden);
    const falls = dusk ? undefined : cascades(scene, env, res);
    const darters = dusk
      ? undefined
      : dragonflies(scene, camera, env, surface.rippleHeight);
    const skimmers = dusk
      ? undefined
      : swifts(scene, env, camera, surface.ripple);
    const pairs = dusk ? undefined : macaws(scene, env, camera);
    const ropes = dusk ? undefined : bridge(scene, env, res, garden);
    await yieldThread();
    const trees = forest(scene, env, res, camera, dusk, garden);
    const fall =
      trees.litter && fallingLeaves(scene, trees.litter, env, camera, surface);
    const flyers = trees.sites
      ? birds(scene, env, res, camera, trees.sites)
      : seabirds(scene, env, surface.ripple);
    let growth: Visibility | undefined;
    let light: () => void;
    if (dusk) scene.add(visitors.group);
    sky(scene, env, res, dusk);
    motes(scene, env);
    if (dusk) fireflies(scene, env);
    return {
      scene,
      attach() {
        growth = garden.install(scene, camera);
        light = sunMap(scene, dusk);
      },
      update(f: Frame) {
        walk(camera, f, env);
        ropes?.(-camera.position.z);
        falls?.(-camera.position.z);
        // The reflection looks up at the same banks. Keep an extra
        // margin below the cut for crests and oblique views.
        const lower = Math.max(0, bands(f.p).dryStart - 0.066);
        stones(true, 1, lower);
        trees.draw(lower);
        fall?.(f);
        growth?.(true, 1, lower);
        flyers(f);
        if (dusk) visitors.update(f);
        skimmers?.(f);
        pairs?.(f);
        // Share the current wake between floating leaves and the mirror.
        surface.update(camera, f);
        darters?.(f);
        light();
        surface.draw(scene, camera, f);
        return scene;
      },
    };
  }
  const trail = await build(false);
  // Include water in the first shader compile even when it is hidden
  // behind the introductory stretch of the trail.
  trail.scene.add(surface.water);
  await yieldThread();
  const beach = await build(true);
  return {
    scene: trail.scene,
    shore: beach.scene,
    assets: res.ready.then(async () => {
      await yieldThread();
      if (renderer.getContext().isContextLost()) return;
      trail.attach();
      await yieldThread();
      if (renderer.getContext().isContextLost()) return;
      beach.attach();
      await yieldThread();
      if (!renderer.getContext().isContextLost())
        await surface.prepare(trail.scene, beach.scene);
    }),
    update: (f) => (f.p < 4 ? trail : beach).update(f),
  };
}
