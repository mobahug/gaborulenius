import {
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Scene,
  type PerspectiveCamera,
} from "three";
import { commonGLSL, type Environment } from "./core";
import { lightingGLSL } from "./sun";
import { smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Resources } from "./resources";
import { approach, interest } from "./observe";

export function butterflies(
  scene: Scene,
  res: Resources,
  camera: PerspectiveCamera,
  env: Environment,
) {
  const tex = res.get("/scene/morpho.webp");
  const wingMaterial = (amber: number) =>
    new ShaderMaterial({
      uniforms: { ...env, wing: { value: tex }, amber: { value: amber } },
      side: DoubleSide,
      vertexShader: `
      varying vec2 coord;
      varying vec3 vN,vWorld;
      void main(){
        coord=uv;
        vN=mat3(modelMatrix)*normal;
        vWorld=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
      fragmentShader:
        commonGLSL +
        lightingGLSL +
        `
      uniform sampler2D wing;
      uniform float amber;
      varying vec2 coord;
      varying vec3 vN,vWorld;
      void main(){
        vec4 c=texture2D(wing,coord);
        if(c.a<.391)discard;
        if(baking){gl_FragColor=vec4(0.);return;}
        vec3 n=normalize(vN);
        vec3 eye=normalize(cameraPosition-vWorld);
        float angle=abs(dot(n,eye));
        float shimmer=pow(angle,3.);
        vec3 sapphire=c.rgb*mix(vec3(.567,.72,.856),vec3(.941,1.12,1.234),shimmer);
        vec3 copper=vec3(c.b*1.082,c.g*.752,c.r*.693)*(.669+.338*angle);
        vec3 pigment=mix(sapphire,copper,amber);
        if(dot(n,eye)<.0)pigment=c.b*vec3(.395,.312,.202);
        float visibility=shadow(vWorld,faceforward(n,-eye,n));
        vec3 shade=vec3(.538,.647,.713);
        vec3 light=vec3(1.,.872,.674)*visibility*abs(dot(n,sun));
        gl_FragColor=vec4(pigment*(shade+light)+.043*shimmer,1.);
      }
    `,
    });
  const bases = [
    [-1.295, 3.019, 11.685, 0.23],
    [0.17, 4.23, 9.626, 0.217],
    [-0.736, 3.973, 8.52, 0.184],
    [0.76, 2.162, 3.265, 0.188],
    [-1.137, 1.443, -2.16, 0.183],
    [1.276, 1.561, -6.11, 0.166],
    [-1.29, 0.927, -11.27, 0.156],
    [1.46, 1.298, -16.871, 0.211],
    [-0.761, 1.689, -18.54, 0.192],
    [1.357, 2.145, -29.12, 0.163],
    [-1.33, 1.861, -29.84, 0.151],
    [-1.018, 0.216, -36.631, 0.193],
  ];
  const wings = [-1, 1].map((sign) => {
    const geo = new PlaneGeometry(0.5, 0.75, 9, 7);
    const { uv, position } = geo.attributes;
    for (let j = 0; j < uv.count; j++) {
      uv.setX(j, uv.getX(j) * 0.5 + (sign < 0 ? 0 : 0.5));
      const x = position.getX(j) + sign * 0.25;
      position.setXYZ(
        j,
        x,
        position.getY(j),
        -0.18 * x * x + 0.06 * position.getY(j) * x,
      );
    }
    geo.computeVertexNormals();
    return geo;
  });
  const blue = wingMaterial(0),
    orange = wingMaterial(1);
  const swarm = bases.map((_, i) => {
    const fly = new Group();
    wings.forEach((g) =>
      fly.add(new Mesh(g, [2, 4, 8, 10].includes(i) ? orange : blue)),
    );
    scene.add(fly);
    return fly;
  });
  const alarms = bases.map(() => 0);
  let stamp = 0;
  return (f: Frame) => {
    const { time, p } = f;
    const dt = time - stamp;
    stamp = time;
    const slim = 1 - smooth(0.589, 1.22, camera.aspect);
    swarm.forEach((fly, i) => {
      const [x, y, z, size] = bases[i];
      const distance = camera.position.z - z;
      fly.visible = distance > -1.35 && distance < 35;
      if (!fly.visible) return;
      const wave = time * 0.719 + z * 2.381 + i * 3.202;
      const scatter = Math.sin(p * 7.7 + i * 0.113);
      alarms[i] = approach(
        alarms[i],
        interest(camera, f, fly.position, 0.218),
        dt,
        5.615,
      );
      const pulse = alarms[i];
      const along = distance - 0.356 * Math.cos(wave * 0.682);
      const dodge = 1 - smooth(0.381, 1.721, Math.abs(along));
      fly.position.set(
        x * (1 - slim * (i === 0 ? 0.621 : 0.342)) +
          0.339 * Math.sin(wave) +
          0.151 * Math.sin(wave * 1.578) +
          pulse * Math.sign(x) * 0.201 +
          0.156 * scatter +
          Math.sign(x) * 0.534 * dodge,
        y +
          0.165 * Math.cos(wave * 1.437) +
          0.066 * Math.cos(wave * 4.098) +
          0.267 * pulse -
          0.288 * scatter +
          0.536 * dodge,
        z + 0.356 * Math.cos(wave * 0.682),
      );
      fly.rotation.set(
        -0.247 + 0.358 * Math.sin(wave),
        0.41 * Math.cos(wave * 1.14),
        -0.34 + 0.685 * Math.sin(wave * 0.738) + 0.15 * Math.sin(2.378 * wave),
      );
      fly.scale.setScalar(size * 0.843 * (1 - smooth(23.37, 35, distance)));
      const flap =
        0.536 +
        0.832 *
          Math.sin(
            time * (11.7 + i * 0.667) +
              pulse * 1.834 +
              Math.sin(time * 1.748) * 3 +
              i,
          );
      fly.children[0].rotation.y = flap;
      fly.children[1].rotation.y = -flap;
    });
  };
}
