// Bake shaded relief once from the same terrain the visitor walks on.
// The only live overlay is the line following the camera path.
import { createServer } from "vite";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = fileURLToPath(new URL("../../", import.meta.url));
const vite = await createServer({
  root,
  configFile: false,
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
try {
  const { chart, trek } = await vite.ssrLoadModule("/src/scene/chart.ts");
  const { bank } = await vite.ssrLoadModule("/src/world/terrain.ts");
  const { waterY } = await vite.ssrLoadModule("/src/world/route.ts");
  const { noise, ridge } = await vite.ssrLoadModule("/src/world/core.ts");
  const { mix, smooth } = await vite.ssrLoadModule("/src/lib/math.ts");
  const { width: w, height: h, x, y, angle, scale } = chart;
  const width = 2 * w,
    height = 2 * h;
  const angleRad = (angle * Math.PI) / 180;
  const c = Math.cos(angleRad),
    d = Math.sin(angleRad);
  function elevation(i, j) {
    const u = (i / 2 - x) / scale,
      v = (j / 2 - y) / scale;
    const px = u * c + v * d,
      s = u * d - v * c;
    return bank(px, s) - waterY;
  }
  const heights = new Float32Array(width * height);
  const pixels = Buffer.alloc(width * height * 3);
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) heights[j * width + i] = elevation(i, j);
  const coast = [241, 223, 174],
    forest = [79, 115, 81],
    hill = [215, 199, 144];
  const sea = [37, 108, 124],
    shoals = [126, 199, 183],
    cliffs = [195, 210, 157];
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const a = width * j + i,
        z = heights[a];
      const dx =
        heights[a + Math.min(width - 1 - i, 3)] - heights[a - Math.min(i, 3)];
      const dy =
        heights[a + Math.min(height - 1 - j, 3) * width] -
        heights[a - Math.min(j, 3) * width];
      const light = (0.584 * dx + 0.746 * dy + 0.17) / Math.hypot(dx, dy, 0.31);
      const relief = 0.816 + light * 0.312;
      const grain = (noise(i * 0.76, j * 0.76) - 0.5) * 16;
      const hillshade = ridge(i / 29, j / 33) - 0.48;
      const contours = z >= 0 ? z + 0.076 * hillshade : -4.6 * z;
      const step = Math.abs(contours - Math.round(contours));
      const ink = 1 - smooth(0.012, 0.053 + 0.12 * Math.hypot(dx, dy), step);
      const forestLine = smooth(0.054, 0.661, z);
      for (let k = 0; k < 3; k++) {
        const deep = mix(sea[k], shoals[k], smooth(-2.01, -0.183, z));
        const low = mix(forest[k], cliffs[k], smooth(1, 11, z));
        const land = mix(
          coast[k],
          mix(low, hill[k], smooth(11, 21, z)),
          forestLine,
        );
        const bank = mix(deep, land, smooth(-0.263, 0.08, z));
        const field = bank * relief + (z > 0 ? 52 : 24) * hillshade;
        const value = field + grain + ink * (z > 0 ? 27 : 18);
        pixels[a * 3 + k] = Math.min(255, Math.max(0, value));
      }
    }
  console.log(
    "Trailhead, entrance, landing, lagoon",
    [0, 0.522, 1.571, 2].map(trek),
  );
  await sharp(pixels, { raw: { width, height, channels: 3 } })
    .resize(w, h)
    .webp({ quality: 79 })
    .toFile(root + "src/styles/cover/terrain.webp");
} finally {
  await vite.close();
}
