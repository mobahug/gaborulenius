import type { PerspectiveCamera, Scene } from "three";
import { sliceWork, yieldThread } from "./loading";
import type { Resources } from "./resources";
import type { Environment } from "./core";
import type { Frame } from "../scene/timeline";
import { reefObstacles, type AvoidTerrain } from "./avoidance";
import { grazers, type Scrape } from "./grazers";
import { coral } from "./fan";
import { bands } from "./waterline";
import { seabed } from "./seabed";
import { shelf } from "./shelf";
import { colonies } from "./colonies";
import { hostAnemones, clownfish } from "./anemones";

export function reef(
  scene: Scene,
  env: Environment,
  res: Resources,
  eye: PerspectiveCamera,
  scrape: Scrape,
) {
  const bed = seabed(scene, env, res, eye);
  const fan = coral(scene, eye, env);
  const shade = [bed.debris, bed.shells];
  const solids: ((visible: boolean, height: number) => void)[] = [];
  const plants: typeof solids = [];
  let steer: AvoidTerrain | undefined;
  let residents: ReturnType<typeof clownfish> | undefined;
  let feeding: ReturnType<typeof grazers> | undefined;
  res.load("parrotfish", (skin) => {
    feeding = grazers(scene, env, eye, skin, bed.grazing, scrape);
  });
  const models = res.shapes(["boulder", "colonies"]),
    dome = res.specimen("brain"),
    clown = res.specimen("clownfish");

  async function attach() {
    // Coral placement depends on the sampled rock surfaces alone. Start
    // as soon as the scans arrive, while the marine rigs are downloading.
    const [[rock, corals], brain] = await Promise.all([models, dome]);
    await yieldThread();
    const outcrops = shelf(rock, bed.rock);
    const stones = outcrops.map(({ batch }) => batch);
    const beds = hostAnemones(stones);
    steer = reefObstacles(stones);
    for (const { batch, distant } of outcrops) {
      shade.push(batch);
      solids.push(
        batch.passage(scene, eye, { distant, changeAt: 4.71, movement: 0.028 }),
      );
    }
    await yieldThread();
    const groups = await colonies(stones, corals, brain, env, beds);
    const skin = await clown;
    if (skin && beds.length) residents = clownfish(scene, env, eye, skin, beds);
    const pause = sliceWork();
    for (const { batch, ...options } of groups) {
      await pause();
      shade.push(batch);
      plants.push(batch.passage(scene, eye, { ...options, movement: 0.124 }));
    }
  }
  const avoid: AvoidTerrain = (point, force, size) =>
    steer?.(point, force, size);
  return {
    attach,
    shade,
    avoid,
    draw(f: Frame) {
      fan(f, env.screen.value.y);
      const { wetEnd } = bands(f.p);
      bed.draw(f.p, wetEnd);
      residents?.(f);
      feeding?.(f);
      solids.forEach((move) => move(f.p < 4.58, wetEnd));
      plants.forEach((move) => move(f.p < 4.13, wetEnd));
    },
  };
}
