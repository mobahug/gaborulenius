import { readFile } from "node:fs/promises";
import { BufferGeometry, MeshStandardMaterial, Texture } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export async function rigFixture(name: string, compact = false) {
  const skin = {
    geometry: new BufferGeometry(),
    color: new Texture(),
    normal: null,
  };
  const file = await readFile(
    `public/${compact ? "compact/" : ""}models/${name}.glb`,
  );
  // Keep the shipped mesh, armature and keyframes. Only image decoding
  // requires a browser, so supply a material here without skin textures.
  const asset = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .register(() => ({
      name: "no-images",
      loadMaterial: async () => new MeshStandardMaterial(),
    }))
    .parseAsync(new Uint8Array(file).buffer, "");
  const res = {
    rig: (
      _: string,
      build: (data: {
        scene: typeof asset.scene;
        clip: (typeof asset.animations)[number];
        skin: typeof skin;
      }) => void,
    ) => build({ scene: asset.scene, clip: asset.animations[0], skin }),
  };
  return { asset, res };
}
