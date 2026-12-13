import {
  Color,
  DoubleSide,
  Group,
  Mesh,
  Scene,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
} from "three";
import { mix, smooth, spline } from "../lib/math";
import { type Frame } from "../scene/timeline";
import { commonGLSL, type Environment } from "./core";
import { Branches, surface } from "./mesh";
import { approach, interest } from "./observe";
import { swimmerLayer } from "./reef-light";
import { seaLighting } from "./sea";

// U runs from one wingtip to the other. Each V ring closes over a foil.
// The cephalic lobes funnel into the mouth. The tail has its own sway.
function anatomy() {
  const disc = surface(86, 36, (u, v) => {
    const x = 2 * u - 1,
      w = Math.abs(x),
      a = v * 2 * Math.PI;
    const fin = 1 - Math.pow(w, 1.81);
    const head = 1 - smooth(0.097, 0.254, w);
    const tip = -0.077 - 0.12 * w;
    const nose = 0.372 + 0.018 * head - 0.126 * w - 0.443 * w * w;
    const rear =
      tip -
      (0.196 + 0.141 * Math.exp(-w * 13.9)) * fin +
      0.094 * Math.sin(Math.PI * w);
    const chord = 0.5 + 0.5 * Math.cos(a);
    const z = mix(rear, nose, chord);
    const span = 0.023 + 0.013 * (1 - w) + 0.066 * Math.exp(-w * w * 19.5);
    const thick = span * Math.pow(fin, 0.62) * (0.496 + 0.88 * chord);
    const camber = (0.012 + 0.019 * head) * Math.sin(chord * 3.14159) * fin;
    return [x, camber - thick * Math.sin(a), z, u, v];
  });
  const parts = new Branches(),
    white = new Color(1, 1, 1);
  // A whip-like tail and a low, swept-back dorsal fin at its base.
  const tail = Array.from(
    { length: 25 },
    (_, i) => new Vector3(0, -0.013 - i * 0.0021, -0.324 - 0.046 * i),
  );
  parts.tube(
    tail,
    tail.map((_, i) => 0.004 + 0.024 * Math.exp(-i * 0.47)),
    8,
    white,
    1,
    1,
  );
  for (const s of [-1, 1]) {
    const v = (x: number, y: number, z: number) => new Vector3(s * x, y, z);
    parts.tube(
      [
        v(0.12, 0.008, 0.252),
        v(0.14, 0.011, 0.32),
        v(0.15, -0.002, 0.383),
        v(0.164, -0.022, 0.42),
        v(0.161, -0.047, 0.461),
        v(0.149, -0.048, 0.499),
        v(0.141, -0.035, 0.518),
      ],
      [0.051, 0.056, 0.046, 0.039, 0.028, 0.019, 0.004],
      11,
      white,
      1,
      2,
    );
    parts.tube(
      [
        v(0.167, 0.024, 0.313),
        v(0.189, 0.024, 0.32),
        v(0.203, 0.024, 0.324),
        v(0.218, 0.024, 0.327),
        v(0.229, 0.024, 0.331),
      ],
      [0.026, 0.032, 0.019, 0.012, 0.002],
      11,
      white,
      1,
      3,
    );
  }
  const dorsal = surface(10, 9, (u, v) => {
    const a = 2 * Math.PI * u;
    const z = -0.287 + 0.079 * (1 - v) * Math.cos(a) - 0.14 * v;
    return [0.013 * Math.sin(a) * (1 - v), 0.018 + v * 0.117, z, u, v];
  });
  return { disc, appendages: parts.geometry(), dorsal };
}

const route = spline([
  [3.8, -19, -13.26, -53.46, 0.92, -0.24],
  [4.23, -10.65, -14.53, -49.59, 0.861, -0.31],
  [4.48, -3.615, -14.13, -46.47, 0.845, -0.497],
  [4.61, -0.424, -15.87, -44.856, 0.548, -0.136],
  [4.732, 0.723, -17.738, -43.156, 0.583, 0.349],
  [4.936, 7.752, -14.326, -40.612, 1.486, 0.316],
  [5.21, 17.425, -13.1, -43, 1.932, 0.031],
]);
export function manta(
  scene: Scene,
  env: Environment,
  camera: PerspectiveCamera,
) {
  const rig = new Group();
  const uniforms = { ...env, stroke: { value: 0 } };
  const mat = new ShaderMaterial({
    uniforms,
    defines: { SWIMMER: 1 },
    side: DoubleSide,
    vertexShader:
      commonGLSL +
      `
    varying vec3 localPosition,vW,vN;
    varying float part;
    uniform float stroke;
    attribute float kind;
    mat2 hinge(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    void main(){
      vec3 p=position,n=normal;
      localPosition=p;part=kind;
      float w=abs(p.x),distanceOut=max(0.,w-.172),side=sign(p.x);
      float bend=0.;
      // Integrate a travelling wave along each wing. Points keep their
      // distance from adjacent sections as the tips flex upward.
      vec2 offset=vec2(0.);
      for(int i=0;i<6;i++){
        float l=distanceOut*(float(i)+.5)/6.;
        float phase=stroke-1.719*l+.937*p.z+.127*side;
        bend=smoothstep(-.046,.53,l)*(.962*sin(phase)+.392*sin(phase-.85)+.183);
        offset+=vec2(cos(bend),sin(bend))*(distanceOut/6.);
      }
      p.xy=vec2((w-distanceOut+offset.x)*side,offset.y)+hinge(bend*side)*vec2(0.,p.y);
      n.xy=hinge(bend*side)*n.xy;
      if(part>.5&&part<1.5){
        float tail=smoothstep(.35,1.64,-p.z);
        p.xy+=tail*vec2(.115*cos(stroke*.68+p.z*2.9),.139*sin(stroke+p.z*2.3));
      }
      if(part>1.5&&part<2.5)p.y+=.04*smoothstep(.34,.52,p.z)*cos(stroke*.63);
      vN=normalize(mat3(modelMatrix)*n);
      vec4 world=modelMatrix*vec4(p,1.);
      vW=world.xyz;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader:
      commonGLSL +
      seaLighting +
      `
    varying vec3 localPosition,vW,vN;
    varying float part;
    void main(){
      if(baking){gl_FragColor=vec4(0.);return;}
      vec3 n=normalize(vN);
      vec3 p=localPosition;
      float x=abs(p.x),z=p.z;
      float seed=noise(p.xz*154.+p.y*23.);
      float marble=noise(p.xz*27.+.34*seed);
      vec3 ink=vec3(.039,.071,.089)*(.932+.361*seed+.541*marble);
      vec3 ivory=vec3(.738,.811,.803)*(.826+.18*seed);
      vec3 c=ink;float shine=.532;
      if(part<.5){
        float rim=smoothstep(.19,.984,x);
        float ventral=1.-smoothstep(-.024,.016,p.y-.007+.013*rim);
        float edge=smoothstep(.68,.925,x+.061*marble);
        float shoulder=abs(z+.295*x-.253);
        float marking=(1.-smoothstep(.013,.079,shoulder))*smoothstep(.164,.231,x)*(1.-smoothstep(.382,.529,x));
        vec3 back=mix(ink,ivory,.639*marking);
        back+=vec3(.018,.021,.023)*(1.-rim);
        float freckles=smoothstep(.594,.742,noise(p.xz*49.+p.x*3.))*exp(-x*7.)*(1.-smoothstep(.2,.35,z));
        vec3 belly=mix(ivory,ink,clamp(freckles*1.35+edge,0.,1.));
        for(int i=0;i<5;i++){
          float row=float(i);
          float d=abs(z-.174+row*.046+.43*abs(x-.123)+.011*sin(31.*x));
          float gill=(1.-smoothstep(.002,.012,d))*(1.-smoothstep(.035,.077,abs(x-.137)+.003*row));
          belly=mix(belly,ink,gill*.92);
        }
        c=mix(back,belly,ventral);
        float mouth=smoothstep(.355,.382,z)*(1.-smoothstep(.098,.135,x))*(1.-smoothstep(.006,.029,abs(p.y+.017)));
        c=mix(c,ink*.377,mouth);
      }else if(part>1.5&&part<2.5){
        c=mix(ivory,ink,smoothstep(-.048,.025,p.y)*.87);
      }else if(part>2.5){
        c=ink*.186;shine=2.14;
      }
      gl_FragColor=vec4(litWater(c,vW,n,shine,1.02),1.);
    }`,
  });
  // "kind" is supplied by the tube geometry. The disc and dorsal default
  // to zero so they can share the same program and uniforms.
  Object.assign(mat.defaultAttributeValues, { kind: [0] });
  const body = anatomy();
  for (const geo of Object.values(body)) {
    const mesh = new Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.layers.enable(swimmerLayer);
    rig.add(mesh);
  }
  scene.add(rig);
  let stamp = 0,
    turn = 0;
  return (f: Frame) => {
    const { p, time } = f;
    rig.visible = p > 3.32 && p < 5.53;
    if (!rig.visible) return;
    const [x, y, z, heading, bank] = route(p);
    const phase = time * 1.881 + 6.531 * p;
    const narrow = 1 - smooth(0.56, 1.31, camera.aspect);
    rig.position.set(
      x + 0.621 * Math.cos(time * 0.469),
      y + 0.476 * Math.sin(time * 0.354) + 0.156 * Math.sin(phase),
      z + 0.668 * Math.sin(time * 0.371) - narrow * 0.929,
    );
    turn = approach(
      turn,
      interest(camera, f, rig.position, 0.313),
      time - stamp,
      1.98,
    );
    stamp = time;
    rig.scale.setScalar(2.824 - 0.217 * narrow);
    rig.rotation.set(
      0.09 -
        0.266 * smooth(4.526, 4.687, p) +
        0.084 * Math.sin(phase - 0.81) -
        turn * 0.144,
      heading + 0.184 * Math.cos(time * 0.391) - 0.271 * turn,
      bank + 0.2 * Math.cos(0.53 * phase) - 0.25 * turn,
      "YXZ",
    );
    uniforms.stroke.value = phase;
  };
}
