import {
  type BufferGeometry,
  Float32BufferAttribute,
  type Mesh,
  type MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  Texture,
  ImageLoader,
  type WebGLRenderer,
  Vector3,
} from "three";
import type { Setup } from "../scene/renderer";
import { textureUploads } from "./loading";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export type Rigged = "humpback" | "dolphin" | "turtle" | "frog";
export type Wildlife =
  | Rigged
  | "clownfish"
  | "butterflyfish"
  | "idol"
  | "parrotfish"
  | "macaw"
  | "conure"
  | "sardine"
  | "toucan"
  | "hummingbird"
  | "brain";
export type Specimen = Shape & {
  color: Texture;
  normal: Texture | null;
};
type Scan = "outcrop" | "roots" | "bracken" | "ledge" | "cliffs" | "moss";
type Reef = "boulder" | "colonies";
// Vite fingerprints the original models and every compact alternative.
declare const __ASSET_VERSIONS__: Record<string, string>;
export type Shape = { geometry: BufferGeometry; distant?: BufferGeometry };
type Model = Mesh<BufferGeometry, MeshStandardMaterial>;
type Formation = Specimen;

// Expand quantized meshopt coordinates before applying object-space
// transforms. Transforming integer attributes in place would clip them.
function expand(mesh: Model) {
  const geo = mesh.geometry;
  const source = geo.attributes.position;
  const xyz = new Float32Array(source.count * 3),
    p = new Vector3();
  for (let i = 0; i < source.count; i++)
    p.fromBufferAttribute(source, i).toArray(xyz, i * 3);
  geo.setAttribute("position", new Float32BufferAttribute(xyz, 3));
  geo.applyMatrix4(mesh.matrixWorld);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  geo.computeBoundingBox();
  return geo;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const sampler = new ImageLoader();

export class Resources {
  private materials = new Map<string, Texture>();
  private models = new Map<Wildlife, Promise<Specimen | undefined>>();
  private rigs = new Map<
    Rigged,
    Promise<Awaited<ReturnType<Resources["readRig"]>> | undefined>
  >();
  private scans = new Map<Scan, Promise<Formation[] | undefined>>();
  private pending: Promise<unknown>[] = [];
  private failure?: unknown;
  private upload: ReturnType<typeof textureUploads>;
  constructor(
    renderer: WebGLRenderer,
    private assets: Setup["assets"] & {
      gate?: Promise<unknown>;
      progress?: (fraction: number) => void;
    },
  ) {
    this.upload = textureUploads(renderer, !!assets.gate);
  }
  private url(path: string) {
    // Resolve from the document directory, including in the worker.
    const compact = "./compact/" + path.slice(2);
    const file =
      this.assets.compact && __ASSET_VERSIONS__[compact] ? compact : path;
    return this.assets.base + file + (__ASSET_VERSIONS__[file] ?? "");
  }
  // Builders yield between batches. Observe failures immediately even if
  // the failed texture belongs to a batch that has not finished yet.
  private queue(job: Promise<unknown>) {
    this.pending.push(
      job.catch((error) => {
        this.failure ??= error;
      }),
    );
  }

  get ready() {
    // All builders have registered their work, including the GLB decoders.
    // Count completed jobs, never elapsed time or speculative network bytes.
    const { pending } = this;
    const { progress } = this.assets;
    let done = 0;
    const jobs = progress
      ? pending.map((job) => job.then(() => progress(++done / pending.length)))
      : pending;
    return Promise.all(jobs).then(() => {
      if (this.failure) throw this.failure;
    });
  }
  get(name: string) {
    if (!this.materials.has(name)) {
      const path = name.startsWith("/")
        ? "." + name
        : "./materials/" + name + ".webp";
      const texture = new Texture();
      this.queue(this.fill(texture, path));
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.anisotropy = name.startsWith("/") ? 4 : 2;
      this.materials.set(name, texture);
    }
    return this.materials.get(name)!;
  }
  private async fill(texture: Texture, path: string) {
    if (this.assets.gate) await this.assets.gate;
    const url = this.url(path);
    const options: ImageBitmapOptions = {
      imageOrientation: "flipY",
      premultiplyAlpha: "none",
      colorSpaceConversion: "none",
    };
    if (typeof document === "undefined") {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Missing texture " + path);
      texture.image = await createImageBitmap(await response.blob(), options);
    } else {
      const image = await sampler.loadAsync(url);
      // An ImageBitmap can be decoded, flipped and transferred before the
      // drawing thread needs it. WebGL ignores UNPACK_FLIP_Y for bitmaps.
      // Keep an HTML image fallback for browsers without the orientation API.
      try {
        texture.image = await createImageBitmap(image, options);
      } catch {
        await image.decode();
        texture.image = image;
      }
    }
    texture.needsUpdate = true;
    await this.upload(texture);
  }
  private async skins(material: MeshStandardMaterial) {
    const color = material.map!,
      normal = material.normalMap;
    color.colorSpace = NoColorSpace;
    color.anisotropy = 4;
    await this.upload(color);
    if (normal) await this.upload(normal);
    return { color, normal };
  }
  // A single corrupt model should never turn the entire forest and ocean
  // into stills. Retry the failed file once, then keep the other wildlife.
  private async optional<T>(
    name: Wildlife | Scan | Reef,
    load: () => Promise<T>,
  ) {
    if (this.assets.gate) await this.assets.gate;
    try {
      return await load();
    } catch {
      try {
        return await load();
      } catch (error) {
        console.warn("Could not load " + name, error);
      }
    }
  }
  rig(
    name: Rigged,
    build: (rig: Awaited<ReturnType<Resources["readRig"]>>) => void,
  ) {
    // The pair in open water and the visitors at the coast animate
    // separate skeletons on the same decoded geometry and texture set.
    let pending = this.rigs.get(name);
    if (!pending) {
      pending = this.optional(name, () => this.readRig(name));
      this.rigs.set(name, pending);
    }
    this.queue(
      pending.then((rig) => {
        if (rig) build(rig);
      }),
    );
  }
  private async readRig(name: Rigged) {
    // Preserve the authoring scale and inverse bind matrices of this GLB.
    const file = await loader.loadAsync(this.url("./models/" + name + ".glb"));
    const mesh = file.scene.getObjectByProperty("isSkinnedMesh", true) as Mesh<
      BufferGeometry,
      MeshStandardMaterial
    >;
    const { color, normal } = await this.skins(mesh.material);
    return {
      scene: file.scene,
      clip: file.animations[0],
      skin: { geometry: mesh.geometry, color, normal },
    };
  }
  specimen(name: Exclude<Wildlife, Rigged>) {
    if (!this.models.has(name)) {
      const job = this.optional(name, () => this.read(name));
      this.models.set(name, job);
    }
    return this.models.get(name)!;
  }
  load(name: Exclude<Wildlife, Rigged>, build: (skin: Specimen) => void) {
    this.queue(
      this.specimen(name).then((skin) => {
        if (skin) build(skin);
      }),
    );
  }
  formation(name: Scan, build: (models: Formation[]) => void) {
    if (!this.scans.has(name)) {
      this.scans.set(
        name,
        this.optional(name, async () => {
          const { shapes, material } = await this.readScan(name);
          const maps = await this.skins(material);
          return shapes.map((shape) => ({ ...shape, ...maps }));
        }),
      );
    }
    this.queue(this.scans.get(name)!.then((models) => build(models ?? [])));
  }
  // Coral specimens carry baked cavity lighting on their vertices.
  // Terrain shares tiled materials, so neither needs a texture per specimen.
  async shapes(names: Reef[]) {
    const assets = names.map((name) =>
      this.optional(name, () => this.readScan(name)),
    );
    return (await Promise.all(assets)).map((result) => result?.shapes ?? []);
  }
  private async readScan(name: Scan | Reef) {
    const { scene } = await loader.loadAsync(
      this.url("./models/" + name + ".glb"),
    );
    scene.updateMatrixWorld(true);
    const meshes = scene.children.filter((m) =>
      m.name.startsWith("mesh"),
    ) as Model[];
    const shapes = meshes.map((mesh) => {
      const lod = scene.getObjectByName(mesh.name.replace("mesh", "lod")) as
        Model | undefined;
      const geometry = expand(mesh);
      const center = geometry.boundingBox!.getCenter(new Vector3());
      const size = geometry.boundingBox!.getSize(new Vector3());
      // The exact same transform for both resolutions avoids jumps at
      // the distance threshold. Placements specify half extents in metres.
      function fit(g: BufferGeometry) {
        g.translate(-center.x, -center.y, -center.z);
        g.scale(2 / size.x, 2 / size.y, 2 / size.z);
        return g;
      }
      return { geometry: fit(geometry), distant: lod && fit(expand(lod)) };
    });
    return { shapes, material: meshes[0].material };
  }
  private async read(name: Wildlife): Promise<Specimen> {
    const glb = await loader.loadAsync(this.url("./models/" + name + ".glb"));
    glb.scene.updateMatrixWorld(true);
    const mesh = (glb.scene.getObjectByName("near") ??
      glb.scene.getObjectByProperty("isMesh", true)) as Model;
    const distant = glb.scene.getObjectByName("distant") as Model | undefined;
    const { color, normal } = await this.skins(mesh.material);
    const shared =
      distant?.geometry.attributes.position ===
        mesh.geometry.attributes.position &&
      distant.matrixWorld.equals(mesh.matrixWorld);
    // Wildlife faces +Z, dorsal surfaces up. Keep body proportions.
    const geometry = expand(mesh);
    const length = geometry.boundingBox!.getSize(new Vector3()).z;
    const center = geometry.boundingBox!.getCenter(new Vector3());
    function fit(g: BufferGeometry) {
      g.translate(-center.x, -center.y, -center.z);
      return g.scale(1 / length, 1 / length, 1 / length);
    }
    fit(geometry);
    let low: BufferGeometry | undefined;
    if (distant) {
      if (shared) {
        // The reef fish switch just the index buffer. Reuse the expanded
        // close-up vertices in both the light pass and the far batch.
        low = distant.geometry;
        low.setAttribute("position", geometry.attributes.position);
        low.boundingBox = geometry.boundingBox;
        low.boundingSphere = null;
      } else low = fit(expand(distant));
    }
    return {
      geometry,
      distant: low,
      color,
      normal,
    };
  }
}
