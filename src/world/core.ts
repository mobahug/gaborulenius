import {
  Matrix4,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  type PerspectiveCamera,
  RedFormat,
  RepeatWrapping,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import { clamp, mix, random, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
export type Update = (f: Frame) => void;
export function noise(x: number, y: number) {
  const cell = (x: number, y: number) => {
    let a = Math.imul(x, 103338041) ^ Math.imul(y, 97717507);
    a = Math.imul(a ^ (a >>> 13), 19349663);
    return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
  };
  const i = Math.floor(x),
    j = Math.floor(y),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, y - j);
  return mix(
    mix(cell(i, j), cell(i + 1, j), u),
    mix(cell(i, j + 1), cell(i + 1, j + 1), u),
    v,
  );
}
export function ridge(x: number, z: number) {
  return (
    0.54 * noise(x, z) +
    0.267 * noise(x * 2.08 + 32, z * 2.18) +
    0.13 * noise(x * 4.44, z * 4.52) +
    0.063 * noise(x * 8.15, z * 8.667)
  );
}

// A tileable wave spectrum. Red stores a height field, green/blue encode
// its slopes. Accumulating displaced rays into alpha gives a caustic map.
function spectrum() {
  const n = 384;
  const rand = random(721);
  const bytes = new Uint8Array(n * n * 4),
    light = new Float32Array(n * n);
  const waves = Array.from({ length: 18 }, (_, i) => {
    const d = rand() * 6.28,
      frequency = 2.25 + i * 0.625;
    return {
      x: Math.round(Math.cos(d) * frequency),
      y: Math.round(Math.sin(d) * frequency),
      phase: Math.round(rand() * 6.28 * n) + n * 32,
      weight: 1 / Math.pow(frequency, 0.8),
    };
  });
  const cosine = Float64Array.from({ length: n }, (_, i) =>
    Math.cos((i * Math.PI * 2) / n),
  );
  const slope = Float64Array.from(
    { length: n },
    (_, i) => cosine[(i + n / 4) % n],
  );
  const idx = (x: number, y: number) =>
    ((y + n * 4) % n) * n + ((x + n * 4) % n);
  // Add each frequency in scanline order. Every step advances by a
  // whole number of samples, so one comparison wraps the phase.
  const row = new Float64Array(3 * n);
  for (let y = 0; y < n; y++) {
    row.fill(0);
    for (const w of waves) {
      let k = (w.y * y + w.phase) % n;
      for (let x = 0; x < n; x++) {
        const d = slope[k] * w.weight;
        row[x] += cosine[k] * w.weight;
        row[x + n] += w.x * d;
        row[x + n * 2] += w.y * d;
        k += w.x;
        if (k >= n) k -= n;
        if (k < 0) k += n;
      }
    }
    for (let x = 0; x < n; x++) {
      const h = row[x],
        dx = row[x + n],
        dz = row[x + n * 2];
      const offset = (y * n + x) * 4;
      bytes[offset] = clamp(128 + 72 * h, 0, 255);
      bytes[offset + 1] = clamp(128 + 15.35 * dx, 0, 255);
      bytes[offset + 2] = clamp(128 + 15.35 * dz, 0, 255);
      const a = x - 2.36 * dx,
        b = y - 2.36 * dz;
      const i = Math.floor(a),
        j = Math.floor(b);
      const u = a - i,
        v = b - j;
      light[idx(i, j)] += (1 - u) * (1 - v);
      light[idx(i + 1, j)] += u * (1 - v);
      light[idx(i, j + 1)] += (1 - u) * v;
      light[idx(i + 1, j + 1)] += u * v;
    }
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let flux = 0;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++) flux += light[idx(x + a, y + b)];
      bytes[idx(x, y) * 4 + 3] = 255 * smooth(0.67, 4.71, flux / 9);
    }
  const texture = new DataTexture(bytes, n, n);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// The corner values used by noise() in the shaders. One filtered lookup
// replaces four hashes per octave. The lattice repeats after 256 cells and
// is indexed from the origin, so nearby patterns match the hash exactly.
function noiseLattice() {
  const n = 256;
  const fract = (x: number) => x - Math.floor(x);
  const values = new Uint16Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = fract((i < n / 2 ? i : i - n) * 0.1031),
        y = fract((j < n / 2 ? j : j - n) * 0.1031);
      const d = 2 * x * (y + 33.33) + y * (x + 33.33);
      values[j * n + i] = DataUtils.toHalfFloat(
        fract((x + y + 2 * d) * (x + d)),
      );
    }
  const texture = new DataTexture(values, n, n, RedFormat, HalfFloatType);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function environment() {
  return {
    seconds: { value: 0 },
    place: { value: 0 },
    swell: { value: spectrum() },
    lattice: { value: noiseLattice() },
    screen: { value: new Vector2() },
    lens: { value: new Vector2() },
    breakers: { value: Array.from({ length: 4 }, () => new Vector4()) },
    whaleWake: { value: new Vector4(0, 0, 0, 0) },
    clockWater: { value: new Vector4() },
    pointer: { value: new Vector4() },
    downwash: { value: new Vector4(0, 0, 0, 0) },
    sun: { value: new Vector3() },
    dark: { value: 0 },
    focused: { value: null as Texture | null },
    reefProjection: { value: new Matrix4() },
    swimmerProjection: { value: new Matrix4() },
    swimmerDepth: { value: null as Texture | null },
    swimmerBlockers: { value: null as Texture | null },
    swimmerTexel: { value: 0.035 },
    reefDepth: { value: null as Texture | null },
    solarTransform: { value: new Matrix4() },
    visitorProjection: { value: new Matrix4() },
    visitorPosition: { value: new Vector3() },
    canopyAtlas: { value: null as Texture | null },
    contactAtlas: { value: null as Texture | null },
    contactProjection: { value: new Matrix4() },
    depthAtlas: { value: null as Texture | null },
    baking: { value: false },
    reflecting: { value: false },
  };
}
export type Environment = ReturnType<typeof environment>;
export function setLens(cam: PerspectiveCamera, env: Environment) {
  const k = Math.tan((cam.fov * Math.PI) / 360);
  env.lens.value.set(k * cam.aspect, k);
  cam.updateMatrixWorld();
  env.visitorPosition.value.copy(cam.position);
  env.visitorProjection.value.multiplyMatrices(
    cam.projectionMatrix,
    cam.matrixWorldInverse,
  );
}
export const commonGLSL = `
uniform float seconds,place,dark;
uniform vec3 sun;
uniform vec2 lens,screen;
uniform vec4 pointer;
uniform sampler2D swell,lattice;
float sat(float v){return clamp(v,0.,1.);}
vec3 sat(vec3 v){return clamp(v,vec3(0.),vec3(1.));}
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return textureLod(lattice,(i+f+.5)*${1 / 256},0.).r;
}
float fbm(vec2 p){
  return .54*noise(p)+.266*noise(p*2.158+37.)+.132*noise(p*4.31)+.062*noise(p*8.65);
}
vec2 waveSlope(vec2 p,float t){
  vec2 a=texture2D(swell,p*.049+vec2(.014,.007)*t).gb-.5;
  vec2 b=texture2D(swell,p.yx*.109+vec2(-.008,.016)*t).bg-.5;
  vec2 c=texture2D(swell,p*.256+vec2(-.012,-.017)*t).gb-.5;
  return .41*a+.284*b+.157*c;
}
float caustic(vec3 p){
  vec2 st=(p.xz-.42*sun.xz*p.y)*.154;
  vec2 slope=texture2D(swell,st*.35+seconds*.017).gb-.5;
  float ca=texture2D(swell,st*vec2(.941,1.12)+slope*.027+seconds*vec2(.019,.011)).a;
  float cb=texture2D(swell,st.yx*.82-slope*.021-seconds*vec2(.011,.026)).a;
  return min(1.,.52*ca+.49*cb+ca*cb);
}
`;
export const heightGLSL = `
      // Surface gradients keep the small veins attached to a bending
      // leaf and lift the grain of wet wood under grazing illumination.
      vec3 heightNormal(vec3 vWorld,vec3 n,float height){
        vec3 dx=dFdx(vWorld),dy=dFdy(vWorld);
        vec3 s=cross(dy,n),t=cross(n,dx);
        float det=dot(dx,s);
        vec3 slope=s*dFdx(height)+t*dFdy(height);
        return normalize(n-slope*(sign(det)/max(1.e-8,abs(det))));
      }

`;
export const detailGLSL = `
vec3 unpackNormal(vec3 p,vec3 normal,vec2 coord,vec3 tex,float amount){
  vec3 dp1=dFdx(p),dp2=dFdy(p);
  vec2 duv1=dFdx(coord),duv2=dFdy(coord);
  vec3 a=cross(dp2,normal),b=cross(normal,dp1);
  vec3 tangent=a*duv1.x+b*duv2.x;
  vec3 bitangent=a*duv1.y+b*duv2.y;
  float scale=inversesqrt(max(max(dot(tangent,tangent),dot(bitangent,bitangent)),1.e-14));
  vec3 n=tex*2.-1.;
  return normalize(normal*max(.35,n.z)+amount*scale*(tangent*n.x+bitangent*n.y));
}
`;

export const triplanarGLSL = `
    // Project on three planes. Only perturb along each plane's tangents,
    // so a flat detail map preserves the shape and lighting of the mesh.
    vec3 triplanar(sampler2D tex,vec3 p,vec3 weight){
      return texture2D(tex,p.zy).rgb*weight.x+
        texture2D(tex,p.xz).rgb*weight.y+texture2D(tex,p.xy).rgb*weight.z;
    }
    vec3 slopes(sampler2D tex,vec3 p,vec3 weight){
      vec2 a=texture2D(tex,p.zy).xy-.5;
      vec2 b=texture2D(tex,p.xz).xy-.5;
      vec2 c=texture2D(tex,p.xy).xy-.5;
      return 2.*(vec3(0.,a.yx)*weight.x+vec3(b.x,0.,b.y)*weight.y+vec3(c,0.)*weight.z);
    }
`;
