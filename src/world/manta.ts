import {
  DoubleSide,
  Group,
  Mesh,
  Scene,
  ShaderMaterial,
  type PerspectiveCamera,
} from "three";
import { smooth, spline } from "../lib/math";
import { type Frame } from "../scene/timeline";
import { commonGLSL, type Environment } from "./core";
import { mantaShape } from "./manta-shape";
import { approach, interest } from "./observe";
import type { Swimmers } from "./avoidance";
import type { Responses } from "./rig";
import { rayWings, flexWing } from "./ray-wings";
import { eyeSettings, eyeVaryings, eyeVertex, eyeFragment } from "./eyes";
import { swimmerLayer } from "./reef-light";
import { seaLighting } from "./sea";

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
  swimmers: Swimmers,
  responses: Responses,
) {
  const rig = new Group();
  rig.name = "Manta";
  const fins = rayWings(rig, swimmers);
  const uniforms = {
    ...env,
    ...eyeSettings("manta"),
    stroke: { value: 0 },
    wing: { value: fins.wing },
    feed: { value: 0 },
  };
  const mat = new ShaderMaterial({
    uniforms,
    defines: {
      SWIMMER: 1,
      MANTA: 1,
      CORNEA: 1,
      STRIPS: fins.count,
      ROOT: fins.root,
    },
    side: DoubleSide,
    vertexShader:
      commonGLSL +
      eyeVaryings +
      `
    varying vec3 localPosition,vW,vN;
    varying float part;
    varying vec2 fin;
    uniform float stroke,feed;
    attribute float kind;
    ${flexWing}
    void main(){
      vec3 p=position,n=normal;
      localPosition=p;part=kind;
      fin=uv;
      if(part<.5){
        flexWing(p,n);
        float jaw=smoothstep(.329,.389,p.z)*(1.-smoothstep(.102,.15,abs(p.x)));
        p.y+=jaw*feed*.021*smoothstep(-.032,.034,p.y);
        p.z-=jaw*(.008+.026*feed)*(1.-smoothstep(.0,.034,abs(p.y+.011)));
      }
      if(part>.5&&part<1.5){
        float tail=smoothstep(.35,1.64,-p.z);
        p.xy+=tail*vec2(.115*cos(stroke*.68+p.z*2.9),.139*sin(stroke+p.z*2.3));
      }
      if(part>1.5&&part<2.5){
        float tip=smoothstep(.27,.96,uv.x);
        float side=sign(p.x);
        float flare=.363*tip*feed*side;
        vec2 pivot=vec2(.157*side,-.053);
        p.xy=pivot+hinge(flare)*(p.xy-pivot);
        n.xy=hinge(flare)*n.xy;
        p.y+=tip*(.016*cos(stroke*.63+.071*side)-.048*feed);
        p.x+=tip*side*(.041*feed+.008*cos(stroke));
      }
      vN=normalize(mat3(modelMatrix)*n);
      vec4 v=modelMatrix*vec4(p,1.);
      ${eyeVertex}
      vW=v.xyz;
      gl_Position=projectionMatrix*viewMatrix*v;
    }`,
    fragmentShader:
      commonGLSL +
      seaLighting +
      eyeFragment +
      `
    varying vec3 localPosition,vW,vN;
    varying float part;
    varying vec2 fin;
    void main(){
      if(baking){gl_FragColor=vec4(0.);return;}
      vec3 n=normalize(vN);
      vec3 p=localPosition;
      float x=abs(p.x),z=p.z;
      float seed=noise(p.xz*154.+p.y*23.);
      float marble=noise(p.xz*27.+.34*seed);
      vec3 ink=vec3(.052,.09,.116)*(.889+.297*seed+.385*marble);
      vec3 ivory=vec3(.738,.811,.803)*(.826+.18*seed);
      vec3 c=ink;float shine=.532;
      if(part<.5){
        float rim=smoothstep(.19,.984,x);
        float ventral=1.-smoothstep(-.024,.016,p.y-.007+.013*rim);
        float edge=smoothstep(.68,.925,x+.061*marble);
        // Broad paired shoulder patches taper into the leading edges.
        float opening=smoothstep(.061,.101,x)*(1.-smoothstep(.351,.632,x));
        float shoulder=max(z-.282+.136*x+.427*x*x,.051+.47*abs(x-.342)-z);
        float marking=(1.-smoothstep(-.033,.026,shoulder+.037*(marble-.5)))*opening;
        float border=1.-smoothstep(.0,.038,abs(z-.377+.126*x+.443*x*x));
        vec3 back=mix(ink,ivory,.716*marking);
        back+=vec3(.021,.025,.031)*(1.-rim)+.107*border*(1.-opening);
        back*=.87+.164*smoothstep(.015,.116,x)+.046*marble;
        float freckles=smoothstep(.594,.742,noise(p.xz*49.+p.x*3.))*exp(-x*7.)*(1.-smoothstep(.2,.35,z));
        vec3 belly=mix(ivory,ink,clamp(freckles*1.35+edge,0.,1.));
        for(int i=0;i<5;i++){
          float row=float(i);
          float d=abs(z-.174+row*.046+.43*abs(x-.123)+.011*sin(31.*x));
          float gill=(1.-smoothstep(.002,.012,d))*(1.-smoothstep(.035,.077,abs(x-.137)+.003*row));
          belly=mix(belly,ink,gill*.92);
        }
        c=mix(back,belly,ventral);
        float mouth=smoothstep(.347,.371,z)*(1.-smoothstep(.1,.141,x))*(1.-smoothstep(.013,.029,abs(p.y+.011)));
        c=mix(c,ink*.139,mouth);
      }else if(part>1.5&&part<2.5){
        float lining=(1.-smoothstep(-.452,-.09,fin.y))*smoothstep(.145,.53,fin.x);
        float lip=(1.-smoothstep(.03,.241,abs(fin.y)))*smoothstep(.41,.686,fin.x);
        c=mix(ink*1.14,ivory,.93*lining+.341*lip);
      }else if(part>2.5){
        float lid=length((p.zy-vec2(.33,.024))/vec2(.016,.0148));
        float ridge=smoothstep(.864,1.087,lid)*(1.-smoothstep(1.133,1.427,lid));
        c=ink*(.474+.677*ridge)+.026*ridge;
        shine=.832;
      }
      gl_FragColor=vec4(cornea(litWater(c,vW,n,shine,1.02),vW),1.);
    }`,
  });
  const skin = new Mesh(mantaShape(), mat);
  skin.frustumCulled = false;
  skin.layers.enable(swimmerLayer);
  rig.add(skin);
  scene.add(rig);
  let stamp = 0,
    turn = 0,
    start = -Infinity,
    direction = 0;
  responses.set(rig, (f) => {
    if (f.time - start < 4.88) return;
    start = f.time;
    const screen = rig.position.clone().project(camera);
    direction = (f.hitX ?? 0) > screen.x ? -1 : 1;
  });
  return (f: Frame) => {
    const { p, time } = f;
    rig.visible = p > 3.32 && p < 5.53;
    if (!rig.visible) return;
    const [x, y, z, heading, tilt] = route(p);
    const age = time - start;
    const impulse = smooth(0, 0.761, age) * (1 - smooth(0.974, 3.98, age));
    const bank = smooth(0.154, 1.255, age) * (1 - smooth(1.38, 4.87, age));
    const phase =
      time * 1.854 + 0.453 * Math.sin(time * 0.712) + 0.651 * impulse + 0.846;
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
    const steer = direction * bank - 0.62 * turn;
    rig.position.y += 0.388 * impulse;
    rig.position.x += 0.424 * bank * direction;
    rig.scale.setScalar(2.824 - 0.217 * narrow);
    rig.rotation.set(
      0.09 -
        0.266 * smooth(4.526, 4.687, p) +
        0.084 * Math.sin(phase - 0.81) -
        turn * 0.144 -
        0.139 * impulse,
      heading + 0.184 * Math.cos(time * 0.391) + 0.32 * steer,
      tilt + 0.2 * Math.cos(0.53 * phase) + 0.42 * steer,
      "YXZ",
    );
    fins.sweep(phase, steer, impulse);
    uniforms.stroke.value = phase;
    uniforms.feed.value =
      0.38 + 0.268 * Math.sin(time * 0.836) + 0.247 * turn - 0.335 * impulse;
  };
}
