import { DoubleSide, Matrix4, Mesh, ShaderMaterial, type Scene } from "three";
import { mix, random, smooth } from "../lib/math";
import { commonGLSL, noise, ridge, type Environment } from "./core";
import type { Resources } from "./resources";
import { vRock } from "./earth";
import { Instances } from "./instances";
import { surface, surfaceSampler } from "./mesh";
import { waterY } from "./route";
import { twilightGLSL } from "./horizon";

// The three ridges lie at different distances. Keep each silhouette
// continuous across the channel as the camera moves past the near palms.
function ridgePoint(dusk: boolean, band: number, x: number, v: number) {
  const reach = dusk ? 39 : 91;
  let s =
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
    const limit = x < 0 ? 18.2 + 5.04 * band : 7.68 + 1.014 * band;
    const edge = Math.abs(x) - limit;
    const rough =
      edge +
      1.9 * (facets - 0.42) +
      3.996 * (relief - 0.5) +
      0.46 * (crag - 0.473);
    const base = smooth(-1.3, 10.1, rough);
    const crown = smooth(0.17, 5.2, rough) * smooth(0.17, 0.723, relief);
    const h = (0.432 + 0.083 * band) * y * (0.561 + 0.457 * facets);
    // Alternate steep rock faces with broken ledges. At this distance
    // a small amount of erosion is still visible against the sky.
    const ledge = smooth(0.31, 0.68, noise(x * 0.58 + band, s * 0.36));
    const mass =
      mix(base * h, crown * (5.82 + band * 2.71), 0.351) +
      base * (0.398 * (ledge - 0.5) + 0.536 * (crag - 0.5));
    // Two low spurs of land recede behind the palm. Build them into the
    // distant strips so the tide, camera and mirror see the same coast.
    const toe = band === 2 ? -7.76 : band === 1 ? 0.93 : 6.47;
    const shoulder = smooth(toe, toe + 5.437, x + relief * 1.22);
    const knoll = 0.61 + 2.62 * relief + 0.942 * facets;
    const bay =
      1 - 0.453 * smooth(-3.9, -1.26, x) * (1 - smooth(-1.26, 2.71, x));
    const spur = shoulder * knoll * bay * (0.514 + band * 0.291);
    y = waterY - 0.521 + slope * (Math.max(mass, spur) + crag * 0.175);
    const point = smooth(-23, -10, x) * (1 - smooth(8, 19, x));
    s += (band === 2 ? 31 : band === 1 ? 9 : 0) * point;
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
        twilightGLSL +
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
         if(dark>.5){
           vec3 ray=normalize(p-cameraPosition);
           vec3 mist=seaMist(dot(ray,sun));
           float high=smoothstep(-5.33,1.3,p.y);
           float distance=smoothstep(27.,101.,-p.z);
           float light=sat(dot(n,sun)*.83+.18);
           vec3 shade=vec3(.048,.047,.107)+color*vec3(.382,.319,.514);
           #if LEAVES==0
             shade+=vec3(.382,.183,.098)*light*light*(.486+.692*foliage);
           #endif
           // Humid air stacks up in the low valleys between headlands.
           float veil=(.047+.675*distance)*(.734+.266*(1.-high));
           color=mix(shade,mist,veil);
         }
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
  const sample = surfaceSampler(rand);
  const identity = new Matrix4();
  const span = 172;
  const columns = 358;
  for (let strip = 0; strip < 3; strip++) {
    const form = surface(columns - 1, 16, (u, v) => {
      // Spend the existing vertices on the exposed tips of the bay.
      const t = u - 0.5;
      return ridgePoint(dusk, strip, t * (dusk ? 61 + 176 * t * t : span), v);
    });
    const mountain = new Mesh(form, mat);
    mountain.renderOrder = 29;
    mountain.layers.set(1);
    scene.add(mountain);
    // Redistribute some of the existing crowns onto the visible crest.
    // Both crest and face samples touch actual triangles, even over
    // steep rock ledges that would separate from a resampled height.
    const vertices = form.attributes.position;
    for (let i = 0; i < 792; i++) {
      let x, y, z;
      if (dusk && i < columns) {
        let summit = i;
        for (let j = i + columns; j < vertices.count; j += columns) {
          if (vertices.getY(j) > vertices.getY(summit)) summit = j;
        }
        x = vertices.getX(summit);
        y = vertices.getY(summit);
        z = vertices.getZ(summit);
      } else if (dusk) {
        const { point } = sample(form, identity);
        ({ x, y, z } = point);
      } else {
        x = span * (rand() - 0.5);
        [, y, z] = ridgePoint(false, strip, x, 0.238 + 0.536 * rand());
      }
      if (y < (dusk ? waterY + 0.26 : 1)) continue;
      const s = (0.391 + rand() * 1.34) * (dusk ? 0.508 : 1.55);
      const scale = 0.638 + rand() * 0.475;
      fringe.put(
        x,
        y - (dusk ? 0.186 : 0.092) * s,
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
