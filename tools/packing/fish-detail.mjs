// Add a second index buffer to a single fish. Both levels keep one
// set of vertices, UVs and textures. See docs/assets.md.
import { basename, resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
} from "@gltf-transform/extensions";
import {
  MeshoptDecoder,
  MeshoptEncoder,
  MeshoptSimplifier,
} from "meshoptimizer";

const [, , input, output] = process.argv;
const faces = {
  "clownfish.glb": 570,
  "parrotfish.glb": 442,
  "idol.glb": 512,
  "butterflyfish.glb": 438,
};
const budget = output && faces[basename(output)];
if (!budget || !input || resolve(input) === resolve(output))
  throw Error(
    "Specify a single-mesh fish GLB and a separate output path named " +
      Object.keys(faces).join(", "),
  );
await Promise.all([
  MeshoptDecoder.ready,
  MeshoptEncoder.ready,
  MeshoptSimplifier.ready,
]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.decoder": MeshoptDecoder,
    "meshopt.encoder": MeshoptEncoder,
  });
const doc = await io.read(input);
const root = doc.getRoot();
const [node, ...rest] = root.listNodes();
const mesh = node.getMesh();
if (rest.length || mesh?.listPrimitives().length !== 1)
  throw Error("Expected one indexed fish mesh");
const [source] = mesh.listPrimitives();
const positions = source.getAttribute("POSITION"),
  indices = source.getIndices();
const xyz = new Float32Array(positions.getCount() * 3),
  p = [];
for (let i = 0; i < positions.getCount(); i++)
  xyz.set(positions.getElement(i, p), 3 * i);
const [lod, error] = MeshoptSimplifier.simplify(
  new Uint32Array(indices.getArray()),
  xyz,
  3,
  budget * 3,
  0.018,
  ["Permissive", "Prune"],
);
const distant = doc.createPrimitive().copy(source);
distant.setIndices(indices.clone().setArray(new Uint16Array(lod)));
node.setName("near");
const second = doc
  .createNode("distant")
  .setMatrix(node.getMatrix())
  .setMesh(doc.createMesh("distant").addPrimitive(distant));
root.listScenes()[0].addChild(second);
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(output, doc);
console.log(
  basename(output),
  lod.length / 3,
  "triangles at distance, relative error",
  error.toFixed(5),
);
