import type { PerspectiveCamera, Scene } from "three";
import { sliceWork, yieldThread } from "./loading";
import type { Resources } from "./resources";
import type { Environment } from "./core";
import type { Frame } from "../scene/timeline";
import { reefObstacles, type AvoidTerrain } from "./avoidance";
import { grazers, type Scrape } from "./grazers";
import { coral } from "./fan";
import { Instances, passages } from "./instances";
import { bands } from "./waterline";
import { seabed } from "./seabed";
import { returnShelf, undercut } from "./tidal-rocks";
import { tidalArch } from "./headland";
import { shelf } from "./shelf";
import { colonies } from "./colonies";
import { hostAnemones, clownfish } from "./anemones";
import { anthias, coralShelters } from "./anthias";
import { crabs } from "./crabs";

export function reef(
  scene: Scene,
  env: Environment,
  res: Resources,
  eye: PerspectiveCamera,
  scrape: Scrape,
) {
  const bed = seabed(scene, env, res, eye);
  const fan = coral(scene, eye, env);
  const scuttle = crabs(scene, env, eye, bed.sample);
  const opening = tidalArch(bed.rock, true);
  const vault = opening.passage(scene, eye);
  const chips = new Instances(bed.debris.geo, bed.rock);
  const roots = undercut(opening, chips);
  const threshold = passages([
    vault,
    roots.passage(scene, eye),
    chips.passage(scene, eye),
  ]);
  const shade = [bed.debris, bed.shells, opening, chips, roots];
  const solids: ((visible: boolean, height: number) => void)[] = [];
  const plants: typeof solids = [];
  let steer: AvoidTerrain | undefined;
  let residents: ReturnType<typeof clownfish> | undefined;
  let hiding: ReturnType<typeof anthias> | undefined;
  let feeding: ReturnType<typeof grazers> | undefined;
  res.load("parrotfish", (skin) => {
    feeding = grazers(scene, env, eye, skin, bed.grazing, scrape);
  });
  const models = res.shapes(["boulder", "colonies"]),
    dome = res.specimen("brain"),
    clown = res.specimen("clownfish");

  let shore: ReturnType<typeof passages> | undefined;
  async function attach() {
    const { cliff, ledges } = returnShelf(bed.rock);
    shore = passages([
      cliff.passage(scene, eye),
      ledges.passage(scene, eye, { maxDistance: 28 }),
    ]);
    // Coral placement depends on the sampled rock surfaces alone. Start
    // as soon as the scans arrive, while the marine rigs are downloading.
    const [[rock, corals], brain] = await Promise.all([models, dome]);
    await yieldThread();
    const outcrops = shelf(rock, bed.rock);
    const stones = outcrops.map(({ batch }) => batch);
    const beds = hostAnemones(stones);
    steer = reefObstacles([...stones, chips]);
    for (const { batch, distant } of outcrops) {
      shade.push(batch);
      solids.push(
        batch.passage(scene, eye, { distant, changeAt: 4.71, movement: 0.028 }),
      );
    }
    await yieldThread();
    const groups = await colonies(stones, corals, brain, env, beds);
    const shelters = coralShelters(
      groups.slice(0, corals.length).map(({ batch }) => batch),
      beds.map(({ crown }) => crown),
    );
    if (shelters.length) hiding = anthias(scene, env, eye, shelters);
    const skin = await clown;
    if (skin && beds.length) residents = clownfish(scene, env, eye, skin, beds);
    const pause = sliceWork();
    for (const { batch, ...options } of groups) {
      await pause();
      shade.push(batch);
      plants.push(batch.passage(scene, eye, { ...options, movement: 0.23 }));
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
      threshold(f.p < 3.27, wetEnd);
      // Switch coasts only in the unlit part of the basin.
      shore?.(f.p >= 5, wetEnd);
      residents?.(f);
      feeding?.(f);
      hiding?.(f);
      scuttle(f);
      solids.forEach((move) => move(f.p < 4.58, wetEnd));
      plants.forEach((move) => move(f.p < 4.13, wetEnd));
    },
  };
}
