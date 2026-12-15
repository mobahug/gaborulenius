import {
  type Color,
  DoubleSide,
  Float32BufferAttribute,
  ShaderMaterial,
  SphereGeometry,
  type Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { commonGLSL, type Environment } from "./core";
import { placeGLSL } from "./instances";
import { lightingGLSL } from "./sun";
import type { Branches } from "./mesh";

// Merge a pair of ellipsoids into the existing instanced body. Curved
// normals let the reflection travel continuously across the compound eye.
export function exoskeleton(
  body: Branches,
  center: Vector3,
  radius: Vector3,
  pigment: Color,
) {
  const pair = [-1, 1].map((side) => {
    const lens = new SphereGeometry(1, 14, 9);
    lens.scale(radius.x, radius.y, radius.z);
    lens.translate(side * center.x, center.y, center.z);
    const count = lens.attributes.position.count;
    const color = new Float32BufferAttribute(new Float32Array(count * 3), 3);
    for (let i = 0; i < count; i++)
      color.setXYZ(i, pigment.r, pigment.g, pigment.b);
    lens.setAttribute("color", color);
    lens.setAttribute(
      "kind",
      new Float32BufferAttribute(new Float32Array(count).fill(1), 1),
    );
    return lens;
  });
  return mergeGeometries([body.geometry(), ...pair]);
}

const varyings = `
  varying vec3 vN,vWorld,coat;
  varying float facet;
`;
export function chitin(env: Environment, darner = false) {
  return new ShaderMaterial({
    name: "wildlife",
    uniforms: env,
    defines: darner ? { DARNER: 1 } : {},
    side: DoubleSide,
    vertexColors: true,
    vertexShader:
      placeGLSL +
      varyings +
      `
      attribute float kind;
      uniform float seconds;
      void main(){
        coat=color;
        #ifdef DARNER
          float variant=fract(.618034*float(gl_InstanceID));
          vec3 warm=vec3(color.g*1.31,color.g*.642,color.b*.163);
          coat=mix(color,warm,smoothstep(.382,.771,variant));
          coat*=mix(vec3(.96,1.,1.093),vec3(1.03,1.05,.767),variant);
        #endif
        facet=kind;
        vec3 p=position;
        if(kind>1.5){
          float beat=.73*sin(seconds*89.)+.218;
          p.y+=abs(p.x)*sin(beat);
          p.x*=cos(beat);
        }
        vec4 v=worldPoint(p);
        vN=worldNormal(normal);
        vWorld=v.xyz;
        gl_Position=projectionMatrix*viewMatrix*v;
      }`,
    fragmentShader:
      commonGLSL +
      lightingGLSL +
      varyings +
      `
      void main(){
        if(baking){gl_FragColor=vec4(0.);return;}
        vec3 n=normalize(vN);
        vec3 view=normalize(cameraPosition-vWorld);
        vec3 sky=normalize(sun+vec3(0.,1.43,0.));
        float open=shadow(vWorld,n);
        float highlight=pow(sat(dot(n,normalize(sky+view))),17.)*(.44+.56*open);
        float rim=1.-abs(dot(view,n));
        vec3 c=coat*(.686+.573*open*sat(dot(n,sun))+.143*n.y);
        c+=highlight*vec3(.196,.211,.218);
        if(facet>1.5){gl_FragColor=vec4(coat,.48);return;}
        if(facet>.5){
          float arc=smoothstep(.22,.93,dot(reflect(-view,n),sky));
          c+=vec3(.118,.203,.224)*(.76*arc+.54*rim)+highlight*.49;
        }
        gl_FragColor=vec4(c,1.);
      }`,
  });
}
