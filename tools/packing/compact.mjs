// Optional offline pass. The small set trades texture resolution for bytes
// on slow connections. Models keep the same meshes, UVs, bones and clips.
import { NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
} from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { strict as assert } from "node:assert";

const root = fileURLToPath(new URL("../../public/", import.meta.url));
const dest = root + "compact/";
let original = 0,
  compact = 0;
async function save(name, data, bytes) {
  const path = dest + name;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, data);
  compact += data.length;
  original += bytes;
}

async function small(data, quality, factor = 0.5) {
  const image = sharp(data);
  const { width, height } = await image.metadata();
  return image
    .resize(Math.round(width * factor), Math.round(height * factor), {
      fit: "fill",
    })
    .webp({ quality, effort: 5, alphaQuality: 76 })
    .toBuffer();
}
for (const file of await readdir(root + "scene/stills")) {
  if (!file.endsWith(".jpg")) continue;
  const data = await readFile(root + "scene/stills/" + file);
  const width = file.endsWith("-mobile.jpg") ? 462 : 960;
  const reduced = await sharp(data)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 66, effort: 5 })
    .toBuffer();
  await save(
    "scene/stills/" + file.replace(".jpg", ".webp"),
    reduced,
    data.length,
  );
}
if (!process.argv.includes("--stills")) await packTextures();
console.log("Replaced", original, "bytes with", compact);

async function packTextures() {
  // The phone layout shows just the middle of the illustration, behind
  // the copy. Match its 54% CSS position before scaling for that layout.
  const forest = await readFile(root + "scene/trail.webp");
  const { width, height } = await sharp(forest).metadata();
  const crop = Math.round(height * 1.21);
  await save(
    "reader/trail.webp",
    await sharp(forest)
      .extract({
        left: Math.round((width - crop) * 0.54),
        top: 0,
        width: crop,
        height,
      })
      .resize(518)
      .webp({ quality: 54, effort: 5 })
      .toBuffer(),
    forest.length,
  );
  await save(
    "reader/trail-wide.webp",
    await sharp(forest)
      .resize(1568)
      .webp({ quality: 72, effort: 5 })
      .toBuffer(),
    forest.length,
  );
  const parrot = await readFile(root + "scene/macaw.webp");
  for (const [suffix, width] of [
    ["", 276],
    ["-wide", 552],
  ]) {
    await save(
      "reader/macaw" + suffix + ".webp",
      await sharp(parrot)
        .resize(width)
        .webp({ quality: 83, effort: 5, alphaQuality: 85 })
        .toBuffer(),
      parrot.length,
    );
  }

  for (const name of [
    "canopy",
    "lashings",
    "leaflets",
    "pendants",
    "timber",
    "understory",
  ]) {
    const file = "scene/" + name + ".webp";
    const data = await readFile(root + file);
    await save(file, await small(data, 72), data.length);
  }
  for (const file of await readdir(root + "materials")) {
    if (!file.endsWith(".webp")) continue;
    const data = await readFile(root + "materials/" + file);
    if (data.length < 30000) continue;
    await save(
      "materials/" + file,
      await small(data, file.endsWith("-n.webp") ? 78 : 70),
      data.length,
    );
  }

  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      "meshopt.decoder": MeshoptDecoder,
      "meshopt.encoder": MeshoptEncoder,
    });
  for (const name of [
    "bracken",
    "cliffs",
    "humpback",
    "ledge",
    "macaw",
    "outcrop",
    "roots",
    "turtle",
  ]) {
    const path = "models/" + name + ".glb";
    const data = await readFile(root + path);
    const doc = await io.readBinary(data);
    for (const texture of doc.getRoot().listTextures()) {
      const source = texture.getImage();
      if (!source || source.length < 12000) continue;
      const pixels = await small(source, 80, name === "humpback" ? 0.56 : 0.5);
      if (pixels.length < source.length)
        texture.setImage(pixels).setMimeType("image/webp");
    }
    doc
      .createExtension(EXTMeshoptCompression)
      .setRequired(true)
      .setEncoderOptions({
        method: EXTMeshoptCompression.EncoderMethod.QUANTIZE,
      });
    const output = await io.writeBinary(doc);
    const baked = await io.readBinary(output);
    const expected = doc.getRoot().listAccessors();
    const actual = baked.getRoot().listAccessors();
    assert.equal(actual.length, expected.length);
    for (let i = 0; i < actual.length; i++) {
      assert.deepEqual(
        actual[i].getArray(),
        expected[i].getArray(),
        name + " attribute " + i,
      );
    }
    console.log(name, data.length, output.length);
    await save(path, output, data.length);
  }
}
