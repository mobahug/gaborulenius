import { DoubleSide, Mesh, ShaderMaterial, type Scene } from "three";
import { mix, random, smooth } from "../lib/math";
import { commonGLSL, noise, ridge, type Environment } from "./core";
import type { Resources } from "./resources";
import { vRock } from "./earth";
import { Instances } from "./instances";
import { surface } from "./mesh";
import { waterY } from "./route";

// The three ridges lie at different distances. Keep each silhouette
// continuous across the channel as the camera moves past the near palms.
function ridgePoint(dusk: boolean, band: number, x: number, v: number) {
  const reach = dusk ? 39 : 91;
  const s =
    reach +
    band * 14 -
    (v - 0.5) * 16 +
    3.1 * Math.sin(x * 0.107 + band * 3.47);
  const relief = ridge(x * 0.115 + 34 * band, s * 0.147);
  const facets = ridge(x * 0.354, s * 0.293 + 41);
  const crag = noise(x * 1.487, s * 0.672);
  const slope = Math.pow(Math.max(0, Math.sin(Math.PI * v)), 0.538);
  let y =
    (3.4 + relief * (16 + band * 4.85) + 4.65 * facets + crag) * slope - 4.1;
  if (dusk) {
    const limit = x < 0 ? 17.45 + 5.46 * band : 6.62 + 2.737 * band;
    const edge = Math.abs(x) - limit;
    const rough =
      edge +
      1.9 * (facets - 0.42) +
      3.996 * (relief - 0.5) +
      0.46 * (crag - 0.473);
    const base = smooth(-1.1, 8.2, rough);
    const crown = smooth(0.437, 3.664, rough) * smooth(0.14, 0.686, relief);
    const h = (0.442 + 0.035 * band) * y * (0.377 + 0.836 * facets);
    y =
      waterY -
      0.566 +
      slope * mix(base * h, crown * (6.47 + band * 3.1), 0.382);
  }
  return [x, y, -s, 0, v];
}

export function mountains(
  scene: Scene,
  env: Environment,
  res: Resources,
  dusk: boolean,
) {
  const canopy = res.get("/scene/canopy.webp");
  function material(leaves: boolean) {
    return new ShaderMaterial({
      uniforms: {
        ...env,
        plant: { value: canopy },
        cliff: { value: res.get("cliff") },
      },
      side: DoubleSide,
      defines: { LEAVES: leaves ? 1 : 0 },
      vertexShader: vRock,
      fragmentShader:
        commonGLSL +
        `
       varying vec3 vWorld,vTint,vN;
       varying vec2 coord;
       uniform sampler2D plant,cliff;
       uniform bool reflecting,baking;
       void main(){
         if(baking||(reflecting&&vWorld.y< -5.37))discard;
         vec3 p=vWorld;
         vec3 n=normalize(vN);
         vec3 color;
         #if LEAVES==1
           vec4 c=texture2D(plant,coord);
           if(c.a<.216)discard;
           color=c.rgb*vTint*vec3(.401,.551,.438)*(.6+coord.y*.574);
         #else
           vec2 projection=p.xy*.36+p.z*vec2(.115,.261);
           float foliage=fbm(projection*2.);
           float open=smoothstep(.238,.751,n.y*.695+foliage*.538);
           vec3 strata=texture2D(cliff,projection).rgb;
           color=mix(strata*vec3(.274,.346,.334),vec3(.161,.332,.132),open);
           color*=(.446+.721*foliage)*(.741+dot(n,sun)*.312);
         #endif
         color=mix(color,vec3(.056,.041,.087)+color*vec3(.278,.164,.337),dark);
         gl_FragColor=vec4(color,1.);
       }`,
    });
  }
  const mat = material(false);
  const crown = surface(2, 2, (u, v) => [
    u - 0.5,
    v - 0.36,
    0.121 * v,
    u,
    0.184 + 0.641 * v,
  ]);
  const fringe = new Instances(crown, material(true));
  const rand = random(64192);
  const span = dusk ? 105 : 172;
  for (let strip = 0; strip < 3; strip++) {
    const form = surface(357, 16, (u, v) =>
      ridgePoint(dusk, strip, (u - 0.5) * span, v),
    );
    const mountain = new Mesh(form, mat);
    mountain.renderOrder = 29;
    mountain.layers.set(1);
    scene.add(mountain);
    // Small crowns catch light on the ridgeline. Their feet are inside
    // the rock, so a change of viewing angle never detaches a tree.
    for (let i = 0; i < 792; i++) {
      const x = span * (rand() - 0.5);
      const [, y, z] = ridgePoint(dusk, strip, x, 0.238 + 0.536 * rand());
      if (y < (dusk ? waterY + 0.26 : 1)) continue;
      const s = (0.391 + rand() * 1.34) * (dusk ? 0.776 : 1.55);
      const scale = 0.638 + rand() * 0.475;
      fringe.put(
        x,
        y - 0.092 * s,
        z,
        s,
        s * (0.791 + 0.272 * rand()),
        s,
        rand() - 0.5,
        rand() * 0.457 - 0.214,
        0.44,
        scale,
        scale,
        scale,
      );
    }
  }
  fringe.add(scene)?.layers.set(1);
}
