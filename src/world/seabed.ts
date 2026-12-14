import { coverFragment } from "./detail";
import {
  Vector3,
  Mesh,
  type Scene,
  ShaderMaterial,
  type PerspectiveCamera,
} from "three";
import type { Resources } from "./resources";
import {
  ridge,
  commonGLSL,
  detailGLSL,
  triplanarGLSL,
  type Environment,
} from "./core";
import { Instances, placeGLSL } from "./instances";
import { stone, surface } from "./mesh";
import { channel, seaLighting } from "./sea";
import { random, smooth } from "../lib/math";

export function floor(x: number, s: number) {
  const gap = Math.abs(x - channel(s));
  const banks = smooth(1.91, 7.81, gap);
  const reef = 1 - smooth(16, 27, s);
  const slope =
    4.17 + 0.179 * s + 17 * smooth(17, 29, s) + 16 * smooth(25, 44, s);
  const bump = ridge(x * 0.42, s * 0.435) - 0.48;
  const shore =
    reef * banks * (4.32 + 4.49 * bump + 1.68 * Math.cos(s * 0.71 + x * 0.24));
  const outer =
    smooth(8, 18, gap) * (2.68 + 12.99 * ridge(x * 0.16, s * 0.082));
  return Math.min(
    -1.6,
    -slope +
      shore +
      outer +
      0.872 * bump +
      0.028 * Math.sin(x * 10.74 + s * 3.84 + 3.112 * bump),
  );
}

function surfaceMaterial(env: Environment, res: Resources, rubble = false) {
  const name = rubble ? "reef" : "sand";
  return new ShaderMaterial({
    uniforms: {
      ...env,
      albedo: { value: res.get(name) },
      pieces: { value: res.get("shingle") },
      detail: { value: res.get(name + "-n") },
    },
    defines: rubble ? { ROCK: 1 } : {},
    vertexShader:
      placeGLSL +
      `
      varying vec3 vW,vN,vShade;
      void main(){
        vec4 v=worldPoint(position);
        vW=v.xyz;vN=worldNormal(normal);vShade=tint();
        gl_Position=projectionMatrix*viewMatrix*v;
      }`,
    fragmentShader:
      coverFragment +
      commonGLSL +
      detailGLSL +
      triplanarGLSL +
      seaLighting +
      `
      varying vec3 vW,vN,vShade;
      uniform sampler2D albedo,detail,pieces;
      void main(){
      cover();
        vec3 n=normalize(vN);
        vec2 st=vW.xz*.529;
        vec3 color;
        float ao=1.;
        #ifdef ROCK
          vec3 weight=n*n;
          weight*=weight;
          weight/=dot(weight,vec3(1.));
          vec3 p=vW*vec3(.636,.774,.631);
          vec3 limestone=triplanar(albedo,p,weight);
          vec3 ridges=slopes(detail,p,weight);
          vec2 layers=vec2(vW.x+vW.z*.371,vW.y-vW.z*.313);
          float seams=fbm(layers*3.86+sin(vW.xz*1.78));
          float specks=texture2D(pieces,layers*1.144).r;
          vec3 tint=mix(vec3(.735,.682,.539),vec3(.932,.964,.873),seams);
          float red=fbm(vec2(.31,-.27)+1.4*layers+vW.z*1.317);
          float kelp=smoothstep(.417,.768,seams+.215*n.y-.091*red);
          float sponge=smoothstep(.631,.88,red+.23*specks-.071*n.y);
          tint=mix(tint,vec3(.376,.727,.452),kelp*.937);
          tint=mix(tint,vec3(1.39,.49,.536),sponge);
          color=limestone*tint*vShade*(.54+.892*specks);
          n=normalize(n+1.274*ridges);
          ao=(.751+.226*n.y)*(.74+.43*limestone.g);
        #else
          float drift=fbm(vW.xz*.87);
          float bank=abs(vW.x+.77*sin(vW.z*.267)-.46*cos(vW.z*.11));
          float angle=13.82*vW.x-7.068*vW.z+drift*6.2;
          angle+=.47*sin(.35*angle+vW.z*3.019);
          float ridges=sin(angle+.26*sin(angle));
          float shell=smoothstep(.747,2.52,bank+.372*sin(vW.z*3.72)+1.11*(drift-.55));
          shell+=.284*smoothstep(.59,.8,fbm(vW.xz*2.52));
          vec3 sand=texture2D(albedo,st*.749).rgb;
          vec3 grit=texture2D(pieces,st*1.241).rgb;
          vec3 surface=mix(sand*vec3(1.235,1.279,1.347),grit*vec3(1.16,1.176,1.12),shell);
          color=surface*(1.021+.153*ridges+.327*(drift-.5));
          n=normalize(n+vec3(-.25,.0,.129)*cos(angle));
          n=unpackNormal(vW,n,st*.749,texture2D(detail,st*.749).rgb,.36);
          float rock=smoothstep(.16,.574,1.-n.y+.225*drift);
          color=mix(color,grit*vec3(.238,.417,.327),rock);
          ao=(1.-.492*smoothstep(1.231,3.54,bank))*(.924+.137*drift);
        #endif
        gl_FragColor=vec4(litWater(color,vW,n,.29,ao),1.);
      }`,
  });
}

// Two low outcrops in the sandy channel. Aim the grazers at the highest
// vertex of each transformed rock rather than the centre of its bounds.
export function feedingRocks(debris: Instances) {
  const vertices = debris.geo.attributes.position;
  const point = new Vector3();
  const sites = [
    [10.76, 0.427, 0.72],
    [15.28, 0.016, -1.774],
  ];
  const targets = sites.map(([s, offset, yaw]) => {
    const x = channel(s) + offset;
    const transform = debris.put(
      x,
      floor(x, s) - 0.012,
      -s,
      0.316,
      0.128,
      0.241,
      yaw,
      0,
      0,
      1.874,
      2.073,
      1.753,
    );
    const top = new Vector3(0, -Infinity, 0);
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(transform);
      if (point.y > top.y) top.copy(point);
    }
    return top;
  });
  for (const [s, offset, yaw] of sites) {
    const x = channel(s) + offset;
    for (const [a, r] of [
      [yaw, 0.129],
      [yaw + 0.651, 0.076],
      [yaw + 3.691, 0.084],
    ]) {
      const xx = x + 0.318 * Math.cos(a),
        ss = s + 0.293 * Math.sin(a);
      debris.put(
        xx,
        floor(xx, ss) - 0.011,
        -ss,
        r,
        0.613 * r,
        0.938 * r,
        -a,
        0.125,
        0.07,
        1.796,
        1.983,
        1.816,
      );
    }
  }
  return targets;
}

export function seabed(
  scene: Scene,
  env: Environment,
  res: Resources,
  eye: PerspectiveCamera,
) {
  // Spend most of the existing triangles in the shallow channel. The broad
  // slopes at the edge of the shelf need much less geometric detail.
  const ground = surface(148, 205, (u, v) => {
    const across = 2 * u - 1;
    const along = 1 - v;
    const x = 28.5 * across * (0.162 + 0.838 * across ** 2);
    const s = -8 + 71 * along * (0.334 + 0.666 * along ** 2);
    return [x, floor(x, s), -s, u, v];
  });
  const floorMesh = new Mesh(ground, surfaceMaterial(env, res));
  scene.add(floorMesh);

  // Small piles of broken coral collect in the troughs. Use a separate
  // seeded stream so changing their density doesn't move the reef.
  const rock = surfaceMaterial(env, res, true);
  const debris = new Instances(stone(4411, 1, 0.856), rock);
  const choose = random(7342);
  for (let i = 0; i < 298; i++) {
    const s = 1 + 22 * choose();
    const x =
      channel(s) +
      (choose() < 0.5 ? -1 : 1) * (0.054 + 2.42 * Math.pow(choose(), 0.476));
    const radius = 0.027 + 0.114 * choose();
    const pale = choose() < 0.47;
    const count = Math.floor(2 + 7 * choose());
    for (let j = 0; j < count; j++) {
      const d = j === 0 ? 0 : radius * (1 + 4 * choose());
      const a = 6.28 * choose();
      const xx = x + d * Math.cos(a),
        ss = s + d * Math.sin(a);
      const r = radius * (j === 0 ? 0.73 : 0.09 + 0.27 * choose());
      const v = (pale ? 1.67 : 0.861) * (0.56 + 0.84 * choose());
      debris.put(
        xx,
        floor(xx, ss) - 0.033 * r,
        -ss,
        r,
        r * (0.27 + 0.336 * choose()),
        r * (0.43 + 0.4 * choose()),
        a,
        0.14 * Math.sin(a),
        0.18 * Math.cos(a),
        v * 1.3,
        v * 1.06,
        v * 0.953,
      );
    }
  }
  const grazing = feedingRocks(debris);
  const scatter = debris.passage(scene, eye, { maxDistance: 15.23 });
  return {
    rock,
    debris,
    grazing,
    draw(p: number) {
      floorMesh.visible = p < 4.34;
      scatter(p < 3.82);
    },
  };
}
