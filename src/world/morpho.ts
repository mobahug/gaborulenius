import {
  Color,
  DoubleSide,
  InstancedMesh,
  InstancedBufferAttribute,
  ShaderMaterial,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { commonGLSL, type Environment } from "./core";
import { placeGLSL } from "./instances";
import { chitin, exoskeleton } from "./insect";
import { Branches, surface } from "./mesh";
import type { Resources } from "./resources";
import { lightingGLSL } from "./sun";

// In body space +Y points to the head, +Z is the dorsal side. Dimensions
// are fractions of the open wingspan. The two pairs overlap at the fold.
function membranes() {
  const pieces = [];
  for (const side of [-1, 1])
    for (const fore of [true, false]) {
      pieces.push(
        surface(10, 9, (u, v) => {
          const span = side > 0 ? 1 - u : u;
          const seam = 0.505 - 0.026 * span;
          const chord = fore
            ? seam - 0.009 + v * (1.009 - seam)
            : v * (seam + 0.006);
          const x = side * (0.011 + 0.489 * span);
          const y = (chord - 0.5) * 0.75;
          const curve = 0.034 * span * (1 - span) + 0.047 * y * span;
          return [
            x,
            y,
            curve + (fore ? 0.004 : -0.004),
            0.5 + x,
            chord,
            fore ? 1 : 0,
          ];
        }),
      );
    }
  return mergeGeometries(pieces);
}

const point = (x: number, y: number, z: number) => new Vector3(x, y, z);
function insect() {
  const shell = new Branches();
  const velvet = new Color(0.144, 0.106, 0.091),
    ebony = new Color(0.07, 0.048, 0.045);
  const gold = new Color(0.756, 0.448, 0.217);
  const rings = [
    [-0.176, 0.002],
    [-0.144, 0.012],
    [-0.128, 0.01],
    [-0.112, 0.014],
    [-0.095, 0.012],
    [-0.079, 0.016],
    [-0.061, 0.014],
    [-0.043, 0.017],
    [-0.026, 0.016],
    [-0.009, 0.024],
    [0.031, 0.028],
    [0.055, 0.019],
    [0.059, 0.013],
    [0.076, 0.021],
    [0.087, 0.011],
    [0.089, 0.001],
  ];
  shell.tube(
    rings.map(([y]) => point(0, y, -0.008 - 1.06 * Math.min(0, y) ** 2)),
    rings.map((r) => r[1]),
    9,
    velvet,
  );
  for (const s of [-1, 1]) {
    shell.tube(
      [
        point(s * 0.009, 0.077, 0),
        point(s * 0.043, 0.182, 0.026),
        point(s * 0.085, 0.264, 0.049),
        point(s * 0.092, 0.277, 0.051),
      ],
      [0.0021, 0.0014, 0.0026, 0.0048],
      5,
      ebony,
    );
    shell.tube(
      [point(s * 0.092, 0.277, 0.051), point(s * 0.095, 0.282, 0.052)],
      [0.0047, 0.002],
      5,
      gold,
    );
    for (const j of [-1, 0, 1]) {
      const root = j * 0.036;
      shell.tube(
        [
          point(s * 0.009, 0.012 + root, -0.016),
          point(s * 0.027, 0.012 + 1.23 * root, -0.03),
          point(s * 0.051, 0.012 + 1.65 * root, -0.067),
          point(s * 0.052, 0.023 + 2.18 * root, -0.071),
        ],
        [0.0038, 0.003, 0.0019, 0.0007],
        4,
        ebony,
      );
    }
  }
  return exoskeleton(
    shell,
    point(0.015, 0.071, 0.003),
    point(0.0136, 0.0145, 0.0136),
    new Color(0.158, 0.092, 0.057),
  );
}

const varyings = `
  varying vec3 vN,vWorld;
  varying vec2 coord;
  varying float amber,mark;
`;
export function morphos(
  res: Pick<Resources, "get">,
  env: Environment,
  count: number,
) {
  const wings = new InstancedMesh(
    membranes(),
    new ShaderMaterial({
      name: "wildlife",
      uniforms: {
        ...env,
        wing: { value: res.get("/scene/morpho.webp") },
        underside: { value: res.get("/scene/morpho-ventral.webp") },
      },
      side: DoubleSide,
      vertexShader:
        placeGLSL +
        varyings +
        `
     attribute float info,individual;
     void main(){
       mark=individual;
       coord=uv;
       // The softer hindwing and outer edge lag the leading edge.
       vec3 stroke=tint();
       amber=stroke.b;
       float side=sign(position.x), reach=abs(position.x)-.011;
       float lag=.34*reach+.076*(1.-info)+.074*(1.-coord.y);
       float fold=stroke.x-stroke.y*lag;
       float c=cos(fold),s=sin(fold);
       vec3 p=position;
       p.x=side*(.011+c*reach-s*p.z);
       p.z=s*reach+c*p.z;
       vec3 n=normal;
       float twist=fold-.34*reach*stroke.y;
       n.xz=mat2(cos(twist),side*sin(twist),-side*sin(twist),cos(twist))*n.xz;
       vec4 v=worldPoint(p);
       vWorld=v.xyz;
       vN=worldNormal(n);
       gl_Position=projectionMatrix*viewMatrix*v;
     }`,
      fragmentShader:
        commonGLSL +
        lightingGLSL +
        varyings +
        `
     uniform sampler2D wing,underside;
     void main(){
       vec4 top=texture2D(wing,coord);
       float margin=abs(coord.x-.5);
       // The sculpted thorax and antennae replace the ones in the atlas.
       if(top.a<.379||margin<.014+.391*max(0.,coord.y-.584))discard;
       if(baking){gl_FragColor=vec4(0.);return;}
       vec3 n=normalize(vN);
       vec3 eye=normalize(cameraPosition-vWorld);
       float facing=abs(dot(eye,n));
       float sunward=abs(dot(sun,n));
       float visibility=shadow(vWorld,faceforward(n,-eye,n));
       float flash=pow(facing,2.4);
       vec3 pigment;
       if(gl_FrontFacing){
         vec3 blue=top.rgb*mix(vec3(.472,.57,.956),vec3(.892,1.19,1.34),flash);
         blue+=top.b*vec3(.021,.177,.118)*pow(sat(dot(normalize(eye+sun),n)),4.);
         vec3 copper=vec3(top.b*1.24,top.g*.839,top.r*.381)*(.772+.26*flash);
         float border=smoothstep(.306,.504,margin);
         blue*=mix(vec3(1.),vec3(1.2,.743,1.123),mark);
         copper*=mix(vec3(1.),vec3(.934,1.189,.814),mark);
         float fringe=smoothstep(.42,.52,margin+.077*coord.y);
         vec2 fleck=vec2(36.*margin,16.*coord.y);
         float pearl=1.-smoothstep(.08,.263,length(fract(fleck)-.5));
         float ring=pearl*border*(1.-fringe)*step(.81,noise(floor(fleck)+mark*23.))*.39;
         pigment=mix(blue,copper,amber)*(1.-.581*fringe*mark);
         pigment=mix(pigment,vec3(.759,.713,.581),ring*mark);
       }else{
         vec4 ventral=texture2D(underside,coord);
         pigment=mix(vec3(.127,.081,.052),ventral.rgb,smoothstep(.04,.77,ventral.a));
         pigment*=mix(vec3(1.,.959,.913),vec3(1.194,.877,.691),amber)*(.942+.14*mark);
       }
       vec3 shade=vec3(.613,.681,.791)*(.815+.184*facing);
       vec3 light=vec3(1.173,.965,.622)*visibility*(.115+sunward);
       // Backlit membranes transmit warm sunlight even in the closed pose.
       float through=sat(-dot(eye,sun))*sunward*visibility;
       vec3 gold=vec3(.237,.137,.037)*through*dot(pigment,vec3(.46,.29,.25));
       gl_FragColor=vec4(pigment*(shade+light)+gold,1.);
     }`,
    }),
    count,
  );
  const individual = new InstancedBufferAttribute(new Float32Array(count), 1);
  wings.geometry.setAttribute("individual", individual);
  wings.name = "Morpho wings";

  const bodies = new InstancedMesh(insect(), chitin(env), count);
  bodies.name = "Morpho bodies";
  // Only the handful within the current section are submitted below.
  wings.frustumCulled = bodies.frustumCulled = false;
  return { wings, bodies, individual };
}
