# Gábor Ulenius

[Open the portfolio](https://mobahug.github.io/gaborulenius_new/) · [Play the journey](https://mobahug.github.io/gaborulenius_new/?tour) · [Quick read](https://mobahug.github.io/gaborulenius_new/?read) · [Suomeksi](https://mobahug.github.io/gaborulenius_new/fi.html)

A bilingual portfolio that follows a trail from the rainforest to the sea. The main view uses native scrolling, Three.js and Web Audio. Artwork, models, fonts and portfolio content are served locally. The only embedded video is the Hive Helsinki reference in the timeline. It loads from YouTube on request. The journey itself runs without video, API keys or a backend.

## Run locally

Use Node.js 22.12+ from the 22.x series or Node.js 24+ with npm.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. Add a path from the table to choose a starting view.

| Path | View |
| --- | --- |
| `/` | Manual journey in English |
| `/fi.html` | Finnish journey. Older `/?lang=fi` links still work |
| `/?tour` | 90-second guided journey, initially silent |
| `/?read` | Compact reading and printing view |
| `/fi.html?read` | Finnish reading view |
| `/#explorer-details` | The Explorer and its 12 screenshots |
| `/#neural-case` | Interactive replay of the singular and plural prediction experiment |
| `/#neural-method` | Neural Decompiler research method |
| `/#timeline` | Full work and education history |
| `/#work` | Work projects |
| `/#tools` | Complete skills list |

The seven section anchors are `#home`, `#about`, `#explorer`, `#neural`, `#experience`, `#skills` and `#contact`. The `#projects` shortcut lands on The Explorer.

## Controls

- The ring tracks the opening scene as it loads. The blue butterfly rests with its wings open, flies to a letter in Gábor and waits there. Move the pointer or scroll to send it towards an orchid. Click **Skip intro** or press Escape to enter early.
- Scroll or swipe in either direction. The manual path spans about 18 screens on desktop and 15 on portrait phones. Left and right arrows or Page Up and Page Down move one section. The bottom arrow advances and returns to the start at the shore.
- Moving the pointer lets the animals notice you and keeps the camera steady. Drag to turn, then release to ease back. On touchscreens a horizontal drag looks around, a vertical swipe scrolls and a pinch zooms.
- Watch a butterfly settle, fold its wings and open them to bask. Brush past it to see it leave and return. Follow the hummingbirds from flower to flower. Approach the two conures on the bridge or tap one to set the pair in flight. Tap the macaw or toucan to hear its call and watch it fly to another branch. Stop to see it return. Surprise the blue frog on the first right-hand bridge post and watch the leaf bend as it lands.
- Brush across the pool to leave a wake. Tap for a splash. The drops land back in the pool and start smaller waves. Watch a dragonfly ride a lily pad, dart up when a ripple passes and settle again.
- As The Explorer appears, its map traces the path you just walked. Follow the bent palm above the lagoon, dive under the limestone arch and look for the palm from the opposite side of the headland at sunset.
- Underwater, run a finger or the pointer near a school to part it. Tap to release bubbles, get the turtle to bank or catch the attention of a dolphin or humpback. Try the tips of the moving fins. Watch the bubbles rise from the responding animal. The calf and adult make different calls when sound is enabled. Stop at **Experience** to see a humpback overtake a shoal. Tap it for a slow turn. Closer to the reef, a tap sends the clownfish into their anemone. Deeper down, touch a manta wing or a jellyfish bell. As the manta passes overhead, look for the remora between its gills. Wildlife also moves and reacts between scrolls.
- At **Contact**, stay by the water to see dolphins jump and a humpback surface to breathe. The visits alternate with quiet stretches.
- Choose **Play journey** in the bottom controls or the chapter menu to continue from the current view. At the shore it restarts. The pause button, Escape, scrolling or touching the scene returns control to the visitor.
- **Sound off** starts the generated stereo soundscape. On the bridge, listen for a heel strike, a softer second knock and the rope taking the load. The central span gives more underfoot. The browser suspends audio when the page is hidden. There is no microphone access or audio service.
- Click the chapter counter or the mobile menu to open the route. Expand the **+** beside a section to jump to a specific project feature, article or timeline. **Pause motion** freezes animation. The site also respects reduced motion. **Quick read** skips the Three.js renderer and includes a printable summary.
- In the gallery, swipe, click the controls or press left and right. The current screenshot stays visible while the next selection decodes. Escape dismisses a dialog.

## Verify and build

| Command | What it does |
| --- | --- |
| `npm run test:unit` | Runs content, route, rig, camera, timing, water and performance logic tests without a browser |
| `npm run typecheck` | Checks the application, build configuration and tests |
| `npm run knip` | Reports unused files, dependencies and exports |
| `npm run format` | Formats source, tests, media script, HTML and configuration |
| `npm run build` | Type-checks and writes a production site to `dist/` |
| `npm test` | Rebuilds and runs unit and Playwright browser tests |
| `npm run check` | Checks formatting, runs Knip and runs the full test suite including the production build |
| `npm run brand` | Regenerates the blue butterfly icons, opening artwork and both 1200 × 630 link previews |
| `npm run preview` | Serves the current production build locally |

Playwright serves the build on port 4183 and uses installed Google Chrome by default. For Playwright's browser, use `npx playwright install chromium` and `PLAYWRIGHT_CHANNEL=chromium npm run check`. In CI the bundled Chromium is selected automatically.

Browser tests exercise native scrolling, touch and pointer gestures, real WebGL draw calls, lighting on the upper and lower surfaces of swimmers, shadows on the reef and in open water, lost contexts, delayed and broken assets, audio playback through a silent sink, language changes, accessible controls and the twelve-screen gallery. Tests intercept the optional Hive player so no real video request is made.

After visual changes, run `npm run media` to capture desktop and portrait fallback scenes and refresh both sets of branding. After changing scene assets, refresh the [small textures](docs/assets.md#compact-textures) as well. Then rebuild. The generated images are in the repository so routine builds can run without a browser.

To update just the water passages, run `npm run media -- --only=lagoon,arch,fish,whales,surfacing,shore` and `npm --prefix tools/packing run compact -- --stills`. The two fractional views in `src/scene/crossings.json` let the fallback show the same dive and ascent without changing the seven reading positions. If you change the trail or banks, run `npm --prefix tools/packing run chart` to bake a new map for The Explorer. The chart and packing commands require `npm ci --prefix tools/packing` once.

To audit the published page, run the following commands with Chrome available. The first uses Lighthouse’s mobile defaults. Repeat with `fi.html` or `?read` appended to the URL to check another entry point.

```sh
npx lighthouse@13.8.0 https://mobahug.github.io/gaborulenius_new/ --chrome-flags="--headless=new" --output-path=/tmp/portfolio-mobile.html
npx lighthouse@13.8.0 https://mobahug.github.io/gaborulenius_new/ --chrome-flags="--headless=new" --preset=desktop --output-path=/tmp/portfolio-desktop.html
```

Also time a cold visit until the first live frame, and test the full journey. Lighthouse measures the opening interface. It does not measure a complete 90-second trip through the world.

## Publish

[Publish portfolio](.github/workflows/pages.yml) runs on pushes to `main` and can also be started in GitHub Actions. It installs the locked dependencies on Node 24, checks formatting, runs Knip and the unit suite, then type-checks and builds the site. Only the `dist/` artifact goes to GitHub Pages. Run `npm run check` locally for the extra browser coverage before pushing.

Asset paths are relative so the same build can live under a project path. Before publishing elsewhere, set `SITE_URL` in [src/content/seo.ts](src/content/seo.ts) to the public address with a trailing slash. It currently targets `https://mobahug.github.io/gaborulenius_new/`. Vite builds an English `index.html` and a Finnish `fi.html` with their own copy, canonical URLs, language alternates, profile and project data, and sharing images. Both provide a readable portfolio without JavaScript. The build also generates `sitemap.xml` and `robots.txt`.

## Edit the experience

| Files | Responsibility |
| --- | --- |
| `src/content/` | English and Finnish copy, projects, links, skills, history and metadata |
| `src/main.ts`, `src/app/` | Page startup, deep links, dialogs, gallery interactions, clipboard and document metadata |
| `src/ui/` | Shared components, project and career views, main journey, reading page and section menu |
| `src/styles/` | Responsive layouts, dialogs and print styles |
| `src/scene/` | Opening animation, scroll and gesture input, animation timing, camera smoothing, chapter visibility and the guided tour |
| `src/scene/renderer.ts`, `src/world/stage.worker.ts`, `src/world/run.ts` | Canvas ownership, frame scheduling and the shared worker and in-page WebGL entry point |
| `src/world/index.ts`, `habitats.ts`, `core.ts`, `mesh.ts`, `instances.ts`, `detail.ts`, `resources.ts`, `loading.ts`, `resolution.ts` | Three.js renderer, resources, procedural meshes and view-dependent instance batches |
| `src/world/route.ts`, `terrain.ts`, `headland.ts`, `tidal-rocks.ts`, `bridge.ts` | Walking path, stone steps, suspended timber bridge, limestone arch and coastal cliffs |
| `src/scene/trail.ts`, `chart.ts`, `src/ui/trail-map.ts`, `tools/packing/chart.mjs` | Trail coordinates, relief map and animated GPS trace |
| `src/scene/letter.ts`, `src/world/intro-flight.ts` | Butterfly landing point on the name and flight to the orchid |
| `src/world/jungle.ts`, `plants.ts`, `groundcover.ts`, `hanging.ts`, `leaf-fall.ts`, `flowers.ts`, `wood.ts` | Forest, vines, undergrowth, flowers, palms and weathered timber |
| `src/world/sun.ts`, `shadow-map.ts`, `skylight.ts`, `sky.ts`, `horizon.ts`, `ridges.ts`, `lens.ts` | Static and moving shadows, atmosphere, sunset and final lens effects |
| `src/world/birds.ts`, `perch.ts`, `perched-response.ts`, `conures.ts`, `hummingbirds.ts`, `flock.ts`, `swifts.ts`, `flight-feathers.ts` | Perches, feeding, flight and flocking |
| `src/world/frog.ts`, `foraging.ts`, `insect.ts`, `butterflies.ts`, `butterfly-visit.ts`, `roosts.ts`, `morpho.ts`, `fliers.ts`, `observe.ts` | Hunting, jumping, flower visits, resting places, insect flight and attention |
| `src/world/falls.ts`, `pool.ts`, `waterline.ts`, `water-contact.ts`, `water-shader.ts`, `water-lilies.ts`, `wave-patch.ts`, `splashes.ts`, `spray.ts`, `bubbles.ts` | Cascades, mirrored water, ripples, the two crossings and droplets on the lens |
| `src/world/sea.ts`, `underwater.ts`, `caustics.ts`, `reef.ts`, `reef-light.ts`, `seabed.ts`, `colonies.ts`, `anemones.ts`, `coral.ts`, `fan.ts`, `drift.ts` | Dive, underwater lighting, corals, sand and drifting particles |
| `src/world/animal-material.ts`, `eyes.ts`, `fauna.ts`, `rig.ts`, `swimmer-contact.ts` | Skin, corneas, skeletal animation and touch targets |
| `src/world/humpbacks.ts`, `dolphins.ts`, `turtle.ts`, `swim-route.ts`, `pod-route.ts`, `manta.ts`, `manta-shape.ts`, `manta-skin.ts`, `ray-wings.ts`, `jelly.ts`, `jelly-form.ts` | Marine animal geometry, swimming and responses |
| `src/world/school.ts`, `grazers.ts`, `shoal.ts`, `fish-motion.ts`, `avoidance.ts` | School behaviour, feeding, instanced rendering, steering and collision avoidance |
| `src/audio/` | Synthesized birds, frog calls, insects, footsteps, rope creaks, waterfall, bubbles, whale calls and surf |

Camera progress runs from 0 to 6. Integers are the seven reading positions. The animation clock keeps the forest and marine life active between scrolls. A separate audio clock follows the same position, including the stride of the walk and the depth of the dive. The path travels through real 3D geometry. Water splits into channels at the lip of each ledge and accelerates as it falls. The same impact positions drive spray, surface waves, foam and the height used for touch. The seabed, reef and silt plumes follow the sand and rock geometry. As the eye crosses the surface, the renderer draws the visible parts of both worlds and combines them at a shared moving waterline.

The forest caches shadows for fixed objects in world space. A second depth map follows wings, leaves and other moving objects every frame. A small overhead view of nearby wildlife measures the skylight blocked by a bird or frog on its perch, even in deep shade. The lighting pass combines this with contact shading from the camera.

The two halves of the lagoon arch share a mesh. The cameras use matching positions, bearings and fields of view while crossing the waterline. The return cliffs follow the headland and leave space for the surfacing pod. Tests project the same points through both cameras and check clearance against the actual rock triangles.

At sunset, the sea extends beyond the local wave mesh. The distant surface meets the sky at an angle determined by eye height. The sky, the ridges and the open sea share a haze colour and solar bearing. The atmosphere pass uses the scene's existing alpha channel to leave rocks, wildlife and spray in front of the water. Only the sunset reflection needs mipmaps.

Underwater, the reef casts static shadows. Each swimmer, including a fish outside the camera view, casts a moving silhouette into a separate light map. The map stores both depth and coverage. Fin shadows stay sharp against the body and soften as the animal swims away from the sand. The same light samples used for sunbeams measure how much water lies in shadow beneath a passing pod. In the deep, translucent jellyfish dim the glow behind them.

In `underwater.ts`, each ray uses 16 samples. The centre and four neighbours in `lens.ts` sample five different fractions of a step. Keep the one-texel spacing and equal weights together to avoid a moving grid in open water. The browser test renders a single ray across a WebGL surface and checks that the result stays spatially uniform as the waves move.

Level-of-detail changes use a distance band and complementary coverage on the two visible meshes. The small reef fish use two sets of triangle indices with shared vertices. The light sees just one version of each fish. Keep both versions aligned to the same origin when replacing a model.

Vite computes a content hash for each model and appends it to the request URL. Replacing a GLB at the same path refreshes just that model for returning visitors. Restart the development server after editing GLBs to refresh those hashes.

The opening indicator counts completed resources. After submitting the first frame, the renderer waits for the GPU before handing over the cover. On slower connections the butterfly can settle on the title early so reading and navigation remain available. Direct links, Quick read and reduced motion skip the introduction.

Where supported, a dedicated worker owns the WebGL context. It prioritizes the requested habitat, even for an underwater deep link, and prepares the other habitat in small batches. The page handles text, scrolling and audio. It keeps at most one draw in flight and remembers the latest position and resize. If a browser cannot run WebGL in a worker, the same scene runs in the page. Devices without WebGL 2 and visits that lose the context can use the captured views.

The display canvas stays stable. When frame times rise, the renderer lowers the internal resolution of the geometry and lighting passes. The text and controls stay at native resolution. When a phone’s browser bars slide, the camera follows the visible area and waits for the bars to settle before resizing the GPU buffers.

Audio loads on first use. The camera, bridge mesh and [footsteps](src/audio/bridge.ts) share a [trail profile](src/scene/trail.ts). A board keeps its tone on the way back. Footsteps stop when the visitor stops walking. Outdoor ambience, the waterfall and active forest calls fade to silence just before submersion and stay muted until the return to air.

See [asset sources and Blender instructions](docs/assets.md) for the models, materials, [wildlife research](docs/assets.md#wildlife-in-motion) and prior portfolio content and [artwork prompts](docs/artwork.md) for the original illustrations and textures.
