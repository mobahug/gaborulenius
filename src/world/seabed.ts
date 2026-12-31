import { coverFragment } from "./detail";
import {
  Color,
  Vector3,
  Mesh,
  type Scene,
  ShaderMaterial,
  type PerspectiveCamera,
} from "three";
import type { Resources } from "./resources";
import {
  heightGLSL,
  commonGLSL,
  detailGLSL,
  triplanarGLSL,
  type Environment,
} from "./core";
import { Instances, placeGLSL } from "./instances";
import { stone, surface } from "./mesh";
import { channel, seaLighting } from "./sea";
import { floor, sandBed } from "./sand";
import { random } from "../lib/math";

function surfaceMaterial(
  env: Environment,
  res: Resources,
  kind: "rock" | "sand" | "shell" = "sand",
) {
  const rubble = kind === "rock";
  const name = rubble ? "reef" : "sand";
  return new ShaderMaterial({
    uniforms: {
      ...env,
      albedo: { value: res.get(name) },
      pieces: { value: res.get("shingle") },
      detail: { value: res.get(name + "-n") },
    },
    defines: { [kind.toUpperCase()]: 1 },
    vertexShader:
      placeGLSL +
      `
      varying vec3 vW,vN,vShade;
      varying vec2 coord;
      void main(){
        vec4 v=worldPoint(position);
        vW=v.xyz;vN=worldNormal(normal);vShade=tint();coord=uv;
        gl_Position=projectionMatrix*viewMatrix*v;
      }`,
    fragmentShader:
      coverFragment +
      commonGLSL +
      heightGLSL +
      detailGLSL +
      triplanarGLSL +
      seaLighting +
      `
      varying vec3 vW,vN,vShade;
      varying vec2 coord;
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
          ao=(.814+.174*n.y)*(.789+.495*limestone.g);
        #elif defined(SHELL)
          float grooves=.5+.5*cos(coord.x*75.398);
          float lines=.5+.5*cos(coord.y*93.+.67*grooves);
          float edge=smoothstep(.57,1.,coord.y);
          color=mix(vShade,vec3(1.,.909,.765),edge*.627)*(.68+.25*grooves+.108*lines);
          n=heightNormal(vW,n,.00041*grooves+.000059*lines);
          ao=(.631+.314*n.y)*(.534+.466*sin(coord.y*3.14));
        #else
          float bank=coord.y;
          float drift=fbm(vW.xz*.883);
          float angle=coord.x;
          float ripple=cos(angle)+.193*cos(2.*angle-.761);
          float lee=smoothstep(.047,.97,-ripple);
          float rough=fbm(vW.xz*2.52);
          float tide=smoothstep(.749,2.52,bank+.372*sin(vW.z*3.72)+1.11*(drift-.55));
          float shell=sat(tide+smoothstep(.535,.816,rough)*(.157+.455*lee));
          vec3 sand=texture2D(albedo,st*2.15).rgb;
          vec3 grit=texture2D(pieces,st*1.241).rgb;
          // Coarser, heavier fragments settle behind the steep faces.
          vec3 pale=sand*mix(vec3(1.131,1.151,1.341),vec3(1.491,1.223,1.104),drift);
          vec3 bed=mix(pale,grit*vec3(1.127,1.135,1.06),shell);
          float crest=(1.-tide)*(1.-smoothstep(15.,22.,-vW.z));
          float grain=noise(vW.xz*193.);
          float small=.5+.5*sin(2.46*angle+3.46*rough+vW.x*3.27);
          color=bed*(.929+.118*ripple*crest+.299*(drift-.5)+.111*(grain-.5));
          n=heightNormal(vW,n,(ripple*.0117+.0031*small+.000689*grain)*crest);
          n=unpackNormal(vW,n,st*2.15,texture2D(detail,st*2.15).rgb,.287+.115*shell);
          float rock=smoothstep(.187,.667,1.-n.y+.225*drift);
          color=mix(color,grit*vec3(.29,.443,.361),rock);
          ao=(1.-.451*smoothstep(1.231,3.54,bank))*(.946+.114*drift-.099*lee*crest);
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

// Empty valves among the limestone chips. The radial ribs fan out
// from a small buried hinge into an irregular scalloped lip.
function valves(
  material: ShaderMaterial,
  sample: ReturnType<typeof sandBed>["sample"],
) {
  const piece = surface(12, 5, (u, v) => {
    const a = 2.153 * (u - 0.5),
      r = 0.056 + 0.944 * v;
    const radius =
      r * (0.951 + 0.057 * Math.cos(4 * a) + 0.026 * Math.cos(37 * a));
    const y =
      0.562 * Math.pow(Math.sin(Math.PI * v), 0.677) * (1 - 0.741 * a * a);
    return [
      Math.sin(a) * radius,
      y - 0.086,
      Math.cos(a) * radius - 0.527,
      u,
      v,
    ];
  });
  const fragments = new Instances(piece, material);
  const rand = random(991897);
  const axis = new Vector3(),
    spot = new Vector3(),
    size = new Vector3();
  for (let i = 0; i < 241; i++) {
    const s = 1.64 + rand() * 16.93;
    const x =
      channel(s) +
      (rand() > 0.5 ? 1 : -1) * (0.162 + Math.pow(rand(), 0.761) * 1.44);
    const length = 0.018 + 0.072 * rand() ** 1.812;
    const k = rand();
    sample(x, s, spot, axis);
    fragments.align(
      spot,
      axis,
      size.set(
        length * (0.437 + 0.281 * rand()),
        length * (0.19 + 0.222 * rand()),
        length,
      ),
      6.28 * rand(),
      new Color(0.976, 0.544 + 0.383 * k, 0.318 + 0.395 * k),
    );
  }
  return fragments;
}

export function seabed(
  scene: Scene,
  env: Environment,
  res: Resources,
  eye: PerspectiveCamera,
) {
  const { ground, sample } = sandBed();
  const floorMesh = new Mesh(ground, surfaceMaterial(env, res));
  scene.add(floorMesh);

  // Small piles of broken coral collect in the troughs. Use a separate
  // seeded stream so changing their density doesn't move the reef.
  const rock = surfaceMaterial(env, res, "rock");
  const shells = valves(surfaceMaterial(env, res, "shell"), sample);
  const shine = shells.passage(scene, eye, { maxDistance: 6.847, movement: 0 });
  const point = new Vector3(),
    normal = new Vector3();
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
      sample(xx, ss, point, normal);
      debris.put(
        xx,
        point.y - 0.033 * r,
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
  const scatter = debris.passage(scene, eye, {
    maxDistance: 13.41,
    movement: 0,
  });
  return {
    rock,
    debris,
    shells,
    grazing,
    sample,
    draw(p: number, wetEnd: number) {
      floorMesh.visible = p < 4.34;
      scatter(p < 3.82, wetEnd);
      shine(p < 3.69, wetEnd);
    },
  };
}
