# Portfolio assets

The English and Finnish content, screenshots, portraits and two decorative leaf silhouettes in Quick read come from [Gábor’s earlier portfolio](https://github.com/mobahug/gaborulenius_2026/tree/e3dbd1bcbc7f4451c793be47921f445a5a5c13ef). These remain the owner’s portfolio materials.

The source is the revision used by the [Pages deployment](https://github.com/mobahug/gaborulenius_2026/commit/88de9a6ef8a52badb24dbba4d13cd9d19010560e). Both languages keep the profile and story, work and education history, the four work projects, the certification, The Explorer with twelve original screenshots, Neural Decompiler, the full skills list, article references and contact links. The journey has shorter introductions. Open the corresponding details for the full text. Compact reading and printing use the same content data. [Content tests](../tests/unit/content.spec.ts) check both languages, the project assets and section links.

## Wildlife

The website serves its optimized GLB models locally from `public/models`. The source model pages list [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The animal models were simplified for real-time use and packed with meshopt geometry compression and WebP textures.

| File | Source | Treatment |
| --- | --- | --- |
| `humpback.glb` | [Grab3D humpback whale](https://grab3d.com/models/animals/humpback-whale/) | 71,194 triangles including the mouth and baleen. A 14-bone Blender rig drives the six-second swim, with the jaw and throat controlled in Three.js. The adult and calf have different markings and stroke timing. |
| `clownfish.glb` | [Grab3D clownfish](https://grab3d.com/models/animals/clownfish/) | 5,200 and 570 triangles. Four pairs swim among anemones and return to shelter when startled. |
| `sardine.glb` | [Mint sardine](https://mint.gg/free-3d-models/sardine-fish) | 1,840 and 292 triangles. A second colour treatment adds blue and gold fusiliers. |
| `butterflyfish.glb` | [Mint longnose butterflyfish](https://mint.gg/free-3d-models/longnose-butterflyfish) | 2,640 and 438 triangles. Small groups among the coral heads. |
| `idol.glb` | [Mint Moorish idol](https://mint.gg/free-3d-models/moorish-idol) | 2,920 and 512 triangles. Reef fish with a long dorsal fin. |
| `parrotfish.glb` | [Mint parrotfish](https://mint.gg/free-3d-models/parrotfish) | 3,180 and 442 triangles. Small groups along the reef and two individuals feeding in the sandy channel. |
| `turtle.glb` | [Grab3D sea turtle](https://grab3d.com/models/animals/sea-turtle/) | 26,798 triangles. Twelve-bone Blender rig, two pulls and a glide over eight seconds. |
| `macaw.glb` | [Grab3D parrot](https://grab3d.com/models/animals/parrot/) | 22,331 triangles. Independent head movement and articulated flight feathers generated in Three.js. |
| `conure.glb` | [Mint sun conure](https://mint.gg/free-3d-models/sun-conure-parrot) | 9,340 triangles. Separate wings, primary and secondary feathers are generated at runtime. |
| `toucan.glb` | [Mint toucan](https://mint.gg/free-3d-models/toucan) | 13,700 triangles. The bill, neck and head follow a visitor. Articulated wings open for a flight between two branches. |
| `hummingbird.glb` | [Mint hovering hummingbird](https://mint.gg/free-3d-models/hovering-hummingbird) | 10,700 triangles. Hovering, paired sips at real flower positions and banked flights. |
| `frog.glb` | [Mint poison dart frog](https://mint.gg/free-3d-models/poison-dart-frog) | 13,500 triangles. Seventeen-bone Blender rig. The leap connects the bridge post to a bending leaf. |
| `dolphin.glb` | [Mint bottlenose dolphin](https://mint.gg/free-3d-models/bottlenose-dolphin) | 19,230 triangles. The Blender rig straightens the resting pose, then drives a stroke and glide with ten bones. The pod follows curved paths at individual speeds. |
| `brain.glb` | [Mint brain coral](https://mint.gg/free-3d-models/brain-coral) | 3,890 and 536 triangles. Instanced colonies along the reef channel. |

The manta ray, remora, water lilies, fruit fly, dragonflies, swifts, seabirds, sea fans, jellyfish and other procedural geometry are created in [the Three.js world](../src/world) at runtime. The morpho butterflies have separate upper and lower surfaces on four curved wings, a segmented body, eyes, legs and antennae.

### Behaviour and appearance references

- [Whale irises](https://baleinesendirect.org/en/un-regard-sur-liris/) and [dolphin pupil anatomy](https://anatomypubs.onlinelibrary.wiley.com/doi/10.1002/ar.20529) informed the [eye shader](../src/world/eyes.ts). Each species uses its own eye positions in the resting model. The same transform that moves the head moves the eyes. Light reflections follow the viewer and surface. The insects use [compound eyes](../src/world/insect.ts).
- [Bird blinking](https://pubmed.ncbi.nlm.nih.gov/38067009/) informed the sweep of the third eyelid during head turns. The [blue morpho reference](https://ask.ifas.ufl.edu/publication/IN1101) shows the different wing surfaces.
- The [clownfish](https://www.montereybayaquarium.org/visit/exhibits/ocean-in-motion/nestle-and-peek-like-a-clownfish) move between open water and a host anemone.
- The jellyfish stroke includes a smaller [push on refill](https://pubmed.ncbi.nlm.nih.gov/24101461/). A tap produces a single travelling wash of blue inspired by [the helmet jelly](https://www.montereybayaquarium.org/visit/exhibits/into-the-deep/the-midwater).

### Wildlife in motion

The studies and field guides below informed the animation. Visit lengths, animal sizes and camera distances are artistic choices for this route.

- **Butterflies.** A resting morpho can fold the blue upper wings out of sight and spread them again to bask. [Florida Museum](https://www.floridamuseum.ufl.edu/exhibits/blog/snapping-photos-of-blue-morphos/) and the [Natural History Museum](https://www.nhm.ac.uk/discover/spotlight-blue-morpho.html) show both views. The [wingbeats and glides](https://camille-le-roy.github.io/MorphoEdit/pdfs/Le%20Roy%20et%20al.%202021%20Adaptive%20evolution%20of%20flight%20in%20Morpho%20butterflies.pdf#page=2) give way to a [pause on a moving leaf](../src/world/butterfly-visit.ts). A flower can also be a perch. Morphos often [feed on fruit](https://www.amnh.org/exhibitions/butterflies/butterfly-behavior).
- **Birds.** The hummingbirds revisit a [sequence of flowers](https://pmc.ncbi.nlm.nih.gov/articles/PMC8979907/) and vary the time spent feeding. [Rapid head turns and periods of steady gaze in lovebirds](https://pubmed.ncbi.nlm.nih.gov/26107413/) inspired the timing of the perched parrots.
- **Perch to perch.** A crouch and push from the toes precede the first power stroke. [Parrotlet takeoffs and landings](https://www.nature.com/articles/s41467-019-13347-3), [foot placement](https://pmc.ncbi.nlm.nih.gov/articles/PMC6684272/) and [turns in rose-breasted cockatoos](https://sicb.org/abstracts/low-speed-turning-kinematics-of-the-rose-breasted-cockatoo/) informed the motion. The birds on the trail are a [scarlet macaw](https://parrots.org/encyclopedia/scarlet-macaw/) and a [toco toucan](https://ielc.libguides.com/sdzg/factsheets/toco-toucan). Both use the same [linked joints](../src/world/flight-skeleton.ts), with their own wing shape, cadence, glide and approach to the branch.
- **Dart frog.** The frog [tracks a passing fly](../src/world/foraging.ts) and briefly taps a hind toe. [Parrish and Fischer](https://onlinelibrary.wiley.com/doi/full/10.1111/eth.13465) measured more tapping during feeding and found that the surface under the frog mattered.
- **Lagoon.** The split blades, toothed edges and white flowers of the [water lilies](../src/world/water-lilies.ts) follow [Kew’s description of Nymphaea ampla](https://powo.science.kew.org/taxon/urn%3Alsid%3Aipni.org%3Anames%3A605494-1/general-information). Some [dragonflies](https://australian.museum/learn/species-identification/ask-an-expert/what-do-dragonflies-and-damselflies-look-like/) return to a favourite perch and rest with wings outstretched. Two do this in the lagoon. The others patrol the water.
- **Parrotfish.** The [two fish over the sand](../src/world/grazers.ts) angle their beaks toward the tops of algae-covered rocks, take a few bites and swim a circuit. The movement draws on [Wainwright and Price’s description of grazing on rocky surfaces](https://fishlab.ucdavis.edu/wp-content/uploads/sites/397/2018/06/WainwrightPrice2018.pdf).
- **Dolphins and turtles.** The calf eases its tail stroke alongside the adult, inspired by [echelon swimming](https://besjournals.onlinelibrary.wiley.com/doi/10.1111/j.1365-2435.2007.01353.x). The turtle draws on studies of [green turtle strokes](https://www.nature.com/articles/s41598-022-21459-y) and [steering with the rear flippers](https://pmc.ncbi.nlm.nih.gov/articles/PMC13168891/).
- **Humpbacks.** [Individual fluke patterns](https://www.fisheries.noaa.gov/species/humpback-whale) inspired the differences between the two whales. A slow bank travels down the spine in response to a tap. During a lunge, the calf follows a wider course and catches up while the adult filters. The adult's lunge draws on observations of [head elevation](https://pubmed.ncbi.nlm.nih.gov/32863564/) and [flipper use](https://pubmed.ncbi.nlm.nih.gov/28697357/).
- **Jellies.** The translucent bell and internal horseshoes of a [moon jelly](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/moon-jelly) and the long tentacles of a [sea nettle](https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/sea-nettle) informed two of the [bell and arm shapes](../src/world/jelly-form.ts). A third has a spotted bell and short, ruffled arms.
- **Manta.** [NOAA’s identification photographs](https://flowergarden.noaa.gov/science/mantacatalog.html) and the [Hawaiʻi field guide](https://dar.hawaii.gov/learn-explore/species/sharks-and-rays/giant-oceanic-manta-ray/) informed the markings, forward mouth and paired head fins. The [wing motion](../src/world/ray-wings.ts) scales the measured [fin excursion and glide](https://www.mdpi.com/2226-4310/3/3/20) to the disc width. The small striped fish on the underside is a [remora](https://research.mantatrust.org/msci-drapella-2016). Its [adhesive disc](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/sharksucker/) stays against the skin as its tail moves.

### Humpback feeding pass

Enter [Experience](https://mobahug.github.io/gaborulenius/#experience) and hold the view for several seconds. The encounter runs once per passage. Leaving open water resets it. Scrubbing back a short distance keeps the current feeding phase.

- The [Blender tool](../tools/rorqual.py) separates the lips along the original sculpt, closes the mouth interior and creates two racks of 288 tapered baleen plates. The upper jaw carries the plates. [The National Park Service’s humpback guide](https://www.nps.gov/places/humpback-whale.htm) describes the baleen and the throat grooves.
- The [throat envelopes](../tools/rorqual.py) use the two quarter ellipses in [Shadwick et al., figure 1](https://repository.si.edu/bitstream/handle/10088/21916/paleo_Shadwick_et_al._2013_JEB.pdf#page=2) as a starting point. The radii and weights fit a partial gulp on this particular 14 m mesh. The paper describes a general rorqual model. The forward and rear parts of the pouch widen and descend at different times. The [grooves](../src/world/cetacean-skin.ts) follow the stretching skin.
- The [animation](../src/world/feeding.ts) takes 2.38 seconds to open and 1.69 seconds to close around the water. A narrow gap remains as the pouch drains over 15.61 seconds. These timings use means from [Elwen et al.’s underwater observations of three complete lunges](https://onlinelibrary.wiley.com/doi/full/10.1111/mms.70096). Prey, angle and the short hold at full gape are choices for this scene.
- The [sardines](../src/world/bait-ball.ts) follow an independent rolling school. An escape response propagates from its edge, inspired by [research on prey responding to an approaching whale](https://pmc.ncbi.nlm.nih.gov/articles/PMC6955359/). Capture depends on crossing the space between the animated lips. The [feeding tests](../tests/unit/feeding.spec.ts) measure the shipped mesh, filtration gap, escape turns and the number of fish overtaken on desktop and phone layouts.

## Editable wildlife rigs

The [humpback](../tools/rig-whale.py), [dolphin](../tools/rig-dolphin.py), [turtle](../tools/rig-turtle.py) and [frog](../tools/rig-frog.py) scripts share [weighting, animation and export utilities](../tools/wildlife_rig.py). The site builds from the compressed models in the repository. Blender and the separate packing tools are only needed to change these animations.

To rebuild, start at the repository root with the original GLBs listed above. Use the high-detail 14 m humpback and 1.2 m turtle. Set the input filenames to match your local downloads. Run each script in a fresh Blender 5.3 background process. The optional last path writes an editable project with packed textures and a preview camera.

```sh
mkdir -p .work
blender --background --factory-startup --python-exit-code 1 \
  --python tools/rig-whale.py -- humpback-whale.glb .work/whale-swim.glb .work/whale-swim.blend
blender --background --factory-startup --python-exit-code 1 \
  --python tools/rig-dolphin.py -- bottlenose-dolphin.glb .work/dolphin-swim.glb .work/dolphin-swim.blend
blender --background --factory-startup --python-exit-code 1 \
  --python tools/rig-turtle.py -- sea-turtle.glb .work/turtle-swim.glb .work/turtle-swim.blend
blender --background --factory-startup --python-exit-code 1 \
  --python tools/rig-frog.py -- poison-dart-frog.glb .work/frog-leap.glb .work/frog-leap.blend
```

[Pack the exports](../tools/packing/pack-rig.mjs) with the locked glTF Transform, meshoptimizer and Sharp versions. The output filename selects the joint count and texture sizes. Base colour widths are 2048 px for the whale, 1024 px for the turtle, 768 px for the dolphin and 512 px for the frog. Normal maps use half the corresponding width.

```sh
npm ci --prefix tools/packing
node tools/packing/pack-rig.mjs .work/whale-swim.glb public/models/humpback.glb
node tools/packing/pack-rig.mjs .work/dolphin-swim.glb public/models/dolphin.glb
node tools/packing/pack-rig.mjs .work/turtle-swim.glb public/models/turtle.glb
node tools/packing/pack-rig.mjs .work/frog-leap.glb public/models/frog.glb
npm run check
```

If you change a mesh, check its [eye coordinates](../src/world/eyes.ts), [bubble outlet](../src/world/rig.ts) and [moving touch targets](../src/world/swimmer-contact.ts). The tests sample vertices on the shipped GLBs through complete strokes. Run `npm run media` after visual changes to refresh the fallback views.

### Reef fish detail

The [detail tool](../tools/packing/fish-detail.mjs) takes a single-mesh portfolio fish in the original normalized layout and adds a distant mesh sharing the same position, normal, UV and image data. The four single-mesh inputs are available in [the previous release](https://github.com/mobahug/gaborulenius/tree/19e239ae38092cb41c8304e476a21451c16b8615/public/models). After installing the packing dependencies above, use a separate input path for each model.

```sh
node tools/packing/fish-detail.mjs .work/clownfish.glb public/models/clownfish.glb
node tools/packing/fish-detail.mjs .work/butterflyfish.glb public/models/butterflyfish.glb
node tools/packing/fish-detail.mjs .work/idol.glb public/models/idol.glb
node tools/packing/fish-detail.mjs .work/parrotfish.glb public/models/parrotfish.glb
```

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

## Project demonstrations

The Explorer opens with a short illustration of the walk. The terrain in `src/styles/cover/terrain.webp` comes from `bank` in the Three.js landscape. The route and the camera use the same metre coordinates. The original app screenshot appears as the route fades. All twelve images in the gallery are the originals.

The Neural Decompiler replay uses the `regular-plural-selection-holdout-coordinated-adjective-21` example in the [behaviour manifest](https://github.com/mobahug/neural-decompiler/blob/96f0cc802337bf6a83e877bdfaabcde03d51d479/screening/behavior-candidates/manifest-v1.json). The intervention exchanges the final output of attention head L03.H04 between the two sentences, before applying the layer’s output projection. It illustrates one case in the [count cue study](https://github.com/mobahug/neural-decompiler/blob/96f0cc802337bf6a83e877bdfaabcde03d51d479/research/claims/C002-count-cued-noun-number-circuit.md).

To reproduce the four recorded logit differences, run `python3 tools/island-probe.py` with PyTorch, Transformers, safetensors and the pinned Pythia-70M-deduped weights already cached. The [script](../tools/island-probe.py) reads local weights only. The site stores just the numbers in [replay.ts](../src/ui/replay.ts) and normalises each pair over the two endings “ island” and “ islands”. It makes no inference requests. The percentages describe this pair only and do not measure accuracy.

## Compact textures

When a visitor requests reduced data or the opening files arrive slowly, the renderer selects smaller texture maps and cover images under `public/compact`. It selects the assets once for the visit. Phone screen size alone never reduces texture quality.

The [offline packing pass](../tools/packing/compact.mjs) resizes the full-quality WebP textures and downsamples the images embedded in the larger GLBs. It decodes the repacked models and checks the mesh attributes, bone indices and animation samples against the originals. The compact files inherit the same asset credits as their sources. After updating the originals, refresh the compact set from the repository root. Add `-- --stills` to the packing command to update only the fallback images.

```sh
npm ci --prefix tools/packing
npm --prefix tools/packing run compact
npm run build
```

## Site artwork, sound and type

The [ImageGen prompts](artwork.md) document the original textures and Quick read illustrations. The [branding script](../tools/brand.mjs) takes the blue upper wing from `public/scene/morpho.webp` and mirrors it about the hinge. The loading butterfly, tab icons, home-screen icons and both language previews share that mark. `npm run brand` captures the rendered cover with the localized role and location. `npm run media` also captures the seven scenes in desktop and portrait formats.

[Soundscape](../src/audio) synthesizes the sound effects using Web Audio. All procedural voices and effects run locally. The six [humpback phrases](../src/audio/whales.ts) use original pitch and amplitude curves, filtered noise and stereo reflections. The National Park Service’s [Glacier Bay hydrophone recordings](https://www.nps.gov/glba/learn/nature/soundclips.htm) informed the timing and harmonic balance of the contact calls. The [frog trill](../src/audio/dart-trill.ts) follows [measurements of the quiet pulsed calls of Dendrobates tinctorius](https://pmc.ncbi.nlm.nih.gov/articles/PMC6753930/). The [perched bird voices](../src/audio/bird-call.ts) draw on descriptions of the [scarlet macaw](https://parrots.org/encyclopedia/scarlet-macaw/) and [toco toucan](https://ielc.libguides.com/sdzg/factsheets/toco-toucan). No field recordings are bundled.

On the [suspension bridge](../src/audio/bridge.ts), the heel and sole excite short, damped resonances. The board settles onto its ties and a delayed series of small friction sounds follows as the rope tightens. The board index determines the base pitch and the flex of the span changes the delay. The two sides have separate stereo positions.

On the [final stretch](../src/world/surfacing.ts), the same surface crossings drive the spray, rings and [splash sounds](../src/audio/water.ts). A smaller dolphin displaces less water. The surfacing whale releases a brief rush of air followed by a quieter intake, informed by [above-water recordings of humpback breathing](https://pubmed.ncbi.nlm.nih.gov/40167347/). These sounds share the surf volume control and fade out on a dive.

The self-hosted Cormorant Garamond and DM Sans fonts are provided through Fontsource under the SIL Open Font License. The [bundled notices](../public/third-party-notices.txt) include the licenses of the fonts, Three.js, meshoptimizer and the Vite runtime.
