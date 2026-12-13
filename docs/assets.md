# Portfolio assets

The English and Finnish content, screenshots, portraits and two decorative leaf silhouettes in Quick read come from [Gábor’s earlier portfolio](https://github.com/mobahug/gaborulenius/tree/e3dbd1bcbc7f4451c793be47921f445a5a5c13ef). These remain the owner’s portfolio materials.

The source is the revision used by the [Pages deployment](https://github.com/mobahug/gaborulenius/commit/88de9a6ef8a52badb24dbba4d13cd9d19010560e). Both languages keep the profile and story, work and education history, the four work projects, the certification, The Explorer with twelve original screenshots, Neural Decompiler, the full skills list, article references and contact links. The journey has shorter introductions. Open the corresponding details for the full text. Compact reading and printing use the same content data. [Content tests](../tests/unit/content.spec.ts) check both languages, the project assets and section links.

## Wildlife

The website serves its optimized GLB models locally from `public/models`. The source model pages list [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The animal models were simplified for real-time use and packed with meshopt geometry compression and WebP textures.

| File | Source | Treatment |
| --- | --- | --- |
| `humpback.glb` | [Grab3D humpback whale](https://grab3d.com/models/animals/humpback-whale/) | 56,200 triangles, custom 11-bone Blender rig, six-second swim. The adult and calf have individual poses, paths and timing. |
| `clownfish.glb` | [Grab3D clownfish](https://grab3d.com/models/animals/clownfish/) | 5,200 triangles. Pectoral fin and tail movements run per instance. |
| `sardine.glb` | [Mint sardine](https://mint.gg/free-3d-models/sardine-fish) | 1,840 and 292 triangles. A second colour treatment adds blue and gold fusiliers. |
| `butterflyfish.glb` | [Mint longnose butterflyfish](https://mint.gg/free-3d-models/longnose-butterflyfish) | 2,640 triangles. Small groups among the coral heads. |
| `idol.glb` | [Mint Moorish idol](https://mint.gg/free-3d-models/moorish-idol) | 2,920 triangles. Reef fish with a long dorsal fin. |
| `parrotfish.glb` | [Mint parrotfish](https://mint.gg/free-3d-models/parrotfish) | 3,180 triangles. Small groups along the reef. |
| `turtle.glb` | [Grab3D sea turtle](https://grab3d.com/models/animals/sea-turtle/) | 24,800 triangles. Coordinated front flippers and head movement. |
| `macaw.glb` | [Grab3D parrot](https://grab3d.com/models/animals/parrot/) | 22,331 triangles. Model placed on a branch with independent head motion. |
| `conure.glb` | [Mint sun conure](https://mint.gg/free-3d-models/sun-conure-parrot) | 9,340 triangles. Separate wings, primary and secondary feathers are generated at runtime. |
| `toucan.glb` | [Mint toucan](https://mint.gg/free-3d-models/toucan) | 13,700 triangles. Bill, neck and head turn towards the visitor. |
| `hummingbird.glb` | [Mint hovering hummingbird](https://mint.gg/free-3d-models/hovering-hummingbird) | 10,700 triangles. Wings rotate about the shoulders during hovering and diving. |
| `frog.glb` | [Mint poison dart frog](https://mint.gg/free-3d-models/poison-dart-frog) | 8,400 triangles. Breathing, turning and a short hop on the bridge post. |
| `dolphin.glb` | [Mint bottlenose dolphin](https://mint.gg/free-3d-models/bottlenose-dolphin) | 19,230 triangles. The Blender rig straightens the resting pose, then drives a stroke and glide with ten bones. The pod follows curved paths at individual speeds. |
| `brain.glb` | [Mint brain coral](https://mint.gg/free-3d-models/brain-coral) | 3,890 and 536 triangles. Instanced colonies along the reef channel. |

The manta ray, dragonflies, swifts, seabirds, sea fans, jellyfish and other procedural geometry are created in [the Three.js world](../src/world) at runtime. The morpho butterflies use an original wing texture on paired curved meshes.

## Editable marine rigs

The [humpback](../tools/rig-whale.py) and [dolphin](../tools/rig-dolphin.py) scripts share [weighting, animation and export utilities](../tools/marine_rig.py). Use the original high-detail 14 m humpback and the unmodified Mint dolphin linked above. Run the following in a fresh Blender 5.3 background process, substituting the path to Blender if necessary.

```sh
blender --background --factory-startup --python-exit-code 1 \
  --python tools/rig-whale.py -- humpback-whale.glb whale-swim.glb whale-swim.blend
blender --background --factory-startup --python-exit-code 1 \
  --python tools/rig-dolphin.py -- bottlenose-dolphin.glb dolphin-swim.glb dolphin-swim.blend
```

The optional last path writes an editable Blender project. The site uses the exported GLBs with additional glTF Transform and meshoptimizer compression. Base colour and normal maps measure 2048 and 1024 px for the whale, 768 and 384 px for the dolphin. Ordinary website builds use the packed models and require no Blender process.

## Coral specimens

`colonies.glb` combines nine CC0 specimens from the [Smithsonian Institution’s National Museum of Natural History, Invertebrate Zoology](https://3d.si.edu/corals/). The source meshes come from the [Smithsonian GLB collection](https://huggingface.co/datasets/cfahlgren1/smithsonian-3d-glb). Each colony has two mesh resolutions and cavity shading baked into its vertex colours. [Reef placement](../src/world/colonies.ts) varies orientation, scale and colour.

- [Acropora cervicornis](https://huggingface.co/datasets/cfahlgren1/smithsonian-3d-glb/blob/main/objects/acropora-cervicornis-31d1de41/acropora-cervicornis-31d1de41.glb)
- [Acropora diomedeae](https://huggingface.co/datasets/cfahlgren1/smithsonian-3d-glb/blob/main/objects/acropora-diomedeae-3d911744/acropora-diomedeae-3d911744.glb)
- [Pavona cactus](https://huggingface.co/datasets/cfahlgren1/smithsonian-3d-glb/blob/main/objects/pavona-cactus-89f71c2d/pavona-cactus-89f71c2d.glb)
- [Pocillopora damicornis](https://huggingface.co/datasets/cfahlgren1/smithsonian-3d-glb/blob/main/objects/pocillopora-damicornis-1951c814/pocillopora-damicornis-1951c814.glb)
- [Pocillopora damicornis caespitosa](https://huggingface.co/datasets/cfahlgren1/smithsonian-3d-glb/blob/main/objects/pocillopora-damicornis-caespitosa-14eb9321/pocillopora-damicornis-caespitosa-14eb9321.glb)
- [Pocillopora grandis](https://huggingface.co/datasets/cfahlgren1/smithsonian-3d-glb/blob/main/objects/pocillopora-grandis-11012409/pocillopora-grandis-11012409.glb)
- [Pocillopora inflata](https://huggingface.co/datasets/cfahlgren1/smithsonian-3d-glb/blob/main/objects/pocillopora-inflata-fc166bf4/pocillopora-inflata-fc166bf4.glb)
- [Pocillopora setchelli](https://huggingface.co/datasets/cfahlgren1/smithsonian-3d-glb/blob/main/objects/pocillopora-setchelli-b799ba69/pocillopora-setchelli-b799ba69.glb)
- [Turbinaria heronensis](https://huggingface.co/datasets/cfahlgren1/smithsonian-3d-glb/blob/main/objects/turbinaria-heronensis-109a033f/turbinaria-heronensis-109a033f.glb)

## Scanned terrain and plants

These models and the material maps below come from [Poly Haven under CC0](https://polyhaven.com/license). The GLBs use simplified geometry. The underwater rocks share the reef material. The other scans keep reduced local texture maps.

| File | Source |
| --- | --- |
| `boulder.glb` | [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01) |
| `outcrop.glb` | [Rock Moss Set 02](https://polyhaven.com/a/rock_moss_set_02) |
| `roots.glb` | [Root Cluster 01](https://polyhaven.com/a/root_cluster_01) |
| `cliffs.glb` | [Coastal Cliff 01](https://polyhaven.com/a/coastal_cliff_01) |
| `ledge.glb` | [Rock Face 02](https://polyhaven.com/a/rock_face_02) |
| `bracken.glb` | [Fern 02](https://polyhaven.com/a/fern_02) |
| `moss.glb` | [Moss 01](https://polyhaven.com/a/moss_01) |

## Terrain and sky materials

`public/materials` contains WebP conversions of the following maps. The OpenGL normal maps have the `-n` suffix. The sky samplers use the upper hemisphere of each panorama.

| Local stem | Material |
| --- | --- |
| sand | [Coast Sand 03](https://polyhaven.com/a/coast_sand_03) |
| reef | [Coral Ground 02](https://polyhaven.com/a/coral_ground_02) |
| moss | [Mossy Rock](https://polyhaven.com/a/mossy_rock) |
| cliff | [Rock Face 03](https://polyhaven.com/a/rock_face_03) |
| palm | [Palm Tree Bark](https://polyhaven.com/a/palm_tree_bark) |
| bark | [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) |
| soil | [Brown Mud Leaves 01](https://polyhaven.com/a/brown_mud_leaves_01) |
| gravel | [Rocks Ground 06](https://polyhaven.com/a/rocks_ground_06) |
| shingle | [Coral Gravel](https://polyhaven.com/a/coral_gravel) |
| day | [Kloofendal 38d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) |
| evening | [The Sky Is On Fire](https://polyhaven.com/a/the_sky_is_on_fire) |

## Site artwork, sound and type

The [ImageGen prompts](artwork.md) document the original textures and Quick read illustrations. The social card and fallback images are direct captures of the finished Three.js world, regenerated by `npm run media`.

[Soundscape](../src/audio) synthesizes the sound effects using Web Audio. All procedural voices and effects run locally. The six [humpback phrases](../src/audio/whales.ts) use original pitch and amplitude curves, filtered noise and stereo reflections. The National Park Service’s [Glacier Bay hydrophone recordings](https://www.nps.gov/glba/learn/nature/soundclips.htm) informed the timing and harmonic balance of the contact calls. No field recordings are bundled. The self-hosted Cormorant Garamond and DM Sans fonts are provided through Fontsource under the SIL Open Font License. The [bundled notices](../public/third-party-notices.txt) include the licenses of the fonts, Three.js, meshoptimizer and the Vite runtime.
