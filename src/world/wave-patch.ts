import { DataTexture, LinearFilter, Vector2 } from "three";
import { clamp, mix, smooth } from "../lib/math";

// Seven metres of the actual pool, in 3.125 cm cells. The field only runs
// while something is moving the water. Use a fixed 60 Hz simulation so its
// propagation speed is independent of the screen refresh rate.
const n = 224,
  perMetre = 32,
  span = n / perMetre;
// A full-strength tap reaches 12 cm, or 15 cm in a moving wake.
// Reserve ±16 cm so the upload preserves the profile of both waves.
const heightScale = 800;
const speed = 1.28;
const retention = 0.973;
const stiffness = ((speed * perMetre) / 60) ** 2 / (6 * (1 + retention));
const centre = n / 2;
const damp = Float32Array.from({ length: n * n }, (_, k) => {
  const x = k % n,
    z = Math.floor(k / n);
  // A soft edge absorbs outgoing waves before they hit the boundary.
  return retention * smooth(0, 19, Math.min(x, z, n - x - 1, n - z - 1));
});

export class WavePatch {
  private now = new Float32Array(n * n);
  private before = new Float32Array(n * n);
  private pixels = new Uint8Array(4 * n * n);
  private origin = new Vector2();
  private map = new DataTexture(this.pixels, n, n);
  readonly uniforms = {
    waveField: { value: this.map },
    waveCentre: { value: this.origin },
    disturbed: { value: false },
  };
  private changed = false;
  constructor() {
    // Undisturbed texels (including the fixed outer row) have zero foam.
    for (let k = 0; k < this.pixels.length; k += 4)
      this.pixels[k] = this.pixels[k + 1] = this.pixels[k + 2] = 128;
    this.map.minFilter = this.map.magFilter = LinearFilter;
    this.map.needsUpdate = true;
  }
  clear() {
    this.before.fill(0);
    this.now.fill(0);
    this.changed = false;
    this.uniforms.disturbed.value = false;
  }

  // Shift by whole cells, retaining the overlapping part of both timeslices.
  // Leave the patch fixed in the world as the camera moves.
  private follow(x: number, z: number) {
    const dx = Math.round((x - this.origin.x) * perMetre);
    const dz = Math.round((z - this.origin.y) * perMetre);
    if (Math.max(Math.abs(dx), Math.abs(dz)) < centre * 0.64) return;
    this.origin.x += dx / perMetre;
    this.origin.y += dz / perMetre;
    if (Math.max(Math.abs(dx), Math.abs(dz)) >= n) {
      this.clear();
      return;
    }
    for (const field of [this.now, this.before]) {
      const offset = dx + dz * n;
      field.copyWithin(Math.max(-offset, 0), Math.max(offset, 0));
      const first = Math.max(1, 1 - dz),
        end = Math.min(n - 1, n - 1 - dz);
      field.fill(0, 0, first * n);
      field.fill(0, Math.max(end, 0) * n);
      for (let j = first; j < end; j++) {
        field.fill(0, j * n, j * n + Math.max(1, 1 - dx));
        field.fill(0, (j + 1) * n - Math.max(1, 1 + dx), (j + 1) * n);
      }
    }
  }

  height(x: number, z: number) {
    if (!this.changed && !this.uniforms.disturbed.value) return 0;
    // Match the GPU's linear sampling and the fade at the patch boundary.
    const u = (x - this.origin.x) * perMetre,
      v = (z - this.origin.y) * perMetre;
    const edge = Math.max(Math.abs(u), Math.abs(v));
    if (edge >= centre - 1) return 0;
    const i = Math.floor(u),
      j = Math.floor(v);
    const k = (j + centre) * n + i + centre,
      a = this.now;
    const top = mix(a[k], a[k + 1], u - i);
    const bottom = mix(a[k + n], a[k + n + 1], u - i);
    return mix(top, bottom, v - j) * (1 - smooth(0.404, 0.496, edge / n));
  }
  impact(x: number, z: number, strength: number) {
    this.press(x, z, 0.063 + 0.054 * strength, 0.035 * strength);
  }
  press(x: number, z: number, radius: number, depth: number, follow = true) {
    if (follow) this.follow(x, z);
    const u = (x - this.origin.x) * perMetre + centre,
      v = (z - this.origin.y) * perMetre + centre;
    const width = radius * perMetre;
    const reach = 2.93 * width;
    for (
      let row = Math.max(1, Math.floor(v - reach));
      row <= Math.min(n - 2, v + reach);
      row++
    ) {
      for (
        let i = Math.max(1, Math.floor(u - reach));
        i <= Math.min(n - 2, u + reach);
        i++
      ) {
        const d = ((i - u) ** 2 + (row - v) ** 2) / (width * width);
        // Displace a small volume sideways: a dimple with a lifted lip.
        this.now[row * n + i] -= depth * (1 - d) * Math.exp(-d);
      }
    }
    this.changed = true;
  }

  stroke = (x: number, z: number, endX: number, endZ: number, dt: number) => {
    const length = Math.hypot(endX - x, endZ - z);
    const strength = smooth(0.013, 2.4, length / dt);
    const count = Math.ceil(length * perMetre);
    for (let k = 0; k < count; k++) {
      const a = (k + 0.5) / count;
      this.press(
        mix(x, endX, a),
        mix(z, endZ, a),
        0.052 + 0.035 * strength,
        ((0.131 + 0.094 * strength) * length) / count,
      );
    }
  };

  step() {
    const a = this.now,
      b = this.before;
    // Centre drag over both timesteps. The pressure term scales with
    // (1 + d) too, so increasing drag at the boundary cannot amplify
    // alternating cells. The nine-point stencil keeps fronts circular.
    for (let j = n; j < n * (n - 1); j += n)
      for (let k = j + 1; k < j + n - 1; k++) {
        const c = a[k];
        const neighbours =
          4 * (a[k - 1] + a[k + 1] + a[k - n] + a[k + n]) +
          a[k - n - 1] +
          a[k - n + 1] +
          a[k + n - 1] +
          a[k + n + 1];
        const d = damp[k];
        b[k] = c + (c - b[k]) * d + stiffness * (1 + d) * (neighbours - 20 * c);
      }
    this.before = a;
    this.now = b;
    this.changed = true;
  }

  upload() {
    if (!this.changed) return;
    const a = this.now,
      rgba = this.pixels;
    for (let j = n; j < n * (n - 1); j += n)
      for (let k = j + 1; k < j + n - 1; k++) {
        const i = k * 4;
        rgba[i] = clamp(128 + heightScale * a[k], 0, 255) + 0.5;
        rgba[i + 1] = clamp(128 + 3072 * (a[k - 1] - a[k + 1]), 0, 255) + 0.5;
        rgba[i + 2] = clamp(128 + 3072 * (a[k - n] - a[k + n]), 0, 255) + 0.5;
        rgba[i + 3] = Math.min(255, Math.abs(a[k] - this.before[k]) * 14760);
      }
    this.map.needsUpdate = true;
    this.changed = false;
    this.uniforms.disturbed.value = true;
  }
}

export const wavePatchGLSL = `
uniform sampler2D waveField;
uniform bool disturbed;
uniform vec2 waveCentre;
vec4 disturbance(vec2 point){
  if(!disturbed)return vec4(0.);
  vec2 p=(point-waveCentre)/${span.toFixed(1)};
  float edge=max(abs(p.x),abs(p.y));
  if(edge>=.5)return vec4(0.);
  vec4 pixel=texture2D(waveField,p+.5+.5/${n.toFixed(1)});
  return vec4((pixel.rgb*255.-128.)/vec3(${heightScale.toFixed(1)},192.,192.),pixel.a)*(1.-smoothstep(.404,.496,edge));
}`;
