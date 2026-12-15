// Optional offline step after a Blender export. See docs/assets.md for the
// exact tools. None of these encoders is needed by the site or Pages build.
import { basename, resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  dedup,
  meshopt,
  prune,
  resample,
  textureCompress,
  weld,
} from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const profiles = new Map([
  ["humpback.glb", { width: 2048, joints: 14 }],
  ["dolphin.glb", { width: 768, joints: 10 }],
  ["turtle.glb", { width: 1024, joints: 12 }],
  ["frog.glb", { width: 512, joints: 17 }],
]);
const [, , input, output] = process.argv;
const profile = output && profiles.get(basename(output));
if (!input || !profile || resolve(input) === resolve(output)) {
  throw new Error(
    "Specify a Blender export and a different output path ending in " +
      [...profiles.keys()].join(", "),
  );
}
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.encoder": MeshoptEncoder,
  });
const model = await io.read(input);
const root = model.getRoot();
if (
  root.listSkins().length !== 1 ||
  root.listSkins()[0].listJoints().length !== profile.joints ||
  root.listAnimations().length !== 1
) {
  throw new Error("Wrong rig or missing animation for " + basename(output));
}
if (basename(output) === "humpback.glb") {
  // Blender reserves COLOR_0 as white when the skin material has no
  // colour node. Keep the anatomical masks in the first colour channel.
  const part = root.listMeshes()[0].listPrimitives()[0];
  const colours = part.getAttribute("COLOR_1") ?? part.getAttribute("COLOR_0");
  if (!colours || colours.getMinNormalized([])[0] > 0.1)
    throw new Error("Missing mouth regions");
  part.setAttribute("COLOR_0", colours).setAttribute("COLOR_1", null);
}
for (const material of root.listMaterials()) {
  material.setMetallicRoughnessTexture(null).setOcclusionTexture(null);
  material.setMetallicFactor(0).setRoughnessFactor(0.83);
}
const webp = (slots, width, quality) =>
  textureCompress({
    slots,
    encoder: sharp,
    targetFormat: "webp",
    resize: [width, width],
    quality,
  });
await model.transform(
  prune(),
  dedup(),
  weld(),
  resample(),
  meshopt({
    encoder: MeshoptEncoder,
    level: "high",
    quantizePosition: 14,
    quantizeTexcoord: 12,
    quantizeNormal: 10,
  }),
  webp(/baseColorTexture/, profile.width, 85),
  webp(/normalTexture/, profile.width / 2, 81),
);
await io.write(output, model);
