import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  ShaderMaterial,
} from "three";
import { mix } from "../lib/math";
import { commonGLSL, type Environment } from "./core";
import { lightingGLSL } from "./sun";

// In the bird's local frame X is the span and +Z points towards the beak.
// Layer the shorter green coverts over a fan of overlapping blue primaries.
export function flightFeathers() {
  const pos: number[] = [],
    indices: number[] = [],
    uv: number[] = [],
    bands: number[] = [];
  for (const side of [-1, 1]) {
    function vane(
      x: number,
      z: number,
      tipX: number,
      tipZ: number,
      w: number,
      layer: number,
      rank: number,
    ) {
      const length = Math.hypot(tipX - x, tipZ - z);
      const dx = (tipZ - z) / length,
        dz = (x - tipX) / length;
      const start = pos.length / 3,
        steps = 7;
      const count = 4;
      for (let j = 0; j <= steps; j++) {
        const t = j / steps;
        const breadth =
          w *
          (0.073 +
            0.915 * Math.pow(Math.sin(Math.PI * (0.127 + 0.872 * t)), 0.492));
        for (let i = 0; i <= count; i++) {
          const across = (i / count) * 2 - 1;
          const edge = breadth * (across - 0.093) * (0.947 + 0.116 * across);
          const at = mix(x, tipX, t) + dx * edge;
          const depth =
            mix(z, tipZ, t) + dz * edge + 0.031 * Math.sin(Math.PI * t);
          const height =
            0.069 +
            0.081 * Math.sin(Math.PI * at) +
            0.063 * (depth - 0.057) -
            0.04 * t * t +
            0.016 * layer +
            0.0051 * rank +
            0.004 * (1 - Math.abs(across));
          pos.push(side * at, height, depth);
          uv.push(across, t);
          bands.push(layer, rank);
          if (i && j) {
            const k = start + j * (count + 1) + i,
              a = k - count - 1;
            indices.push(k - 1, k, a, a, a - 1, k - 1);
          }
        }
      }
    }
    for (let i = 0; i < 11; i++) {
      const a = i / 10;
      vane(
        0.51 + 0.106 * a,
        0.162 + 0.061 * a,
        0.573 + 0.539 * Math.sin(a * 1.78),
        -0.246 + 0.319 * a ** 2.5,
        0.049 - 0.012 * a,
        0,
        a,
      );
    }
    for (let i = 0; i < 10; i++) {
      const a = i / 9;
      vane(
        0.13 + 0.408 * a,
        0.212,
        0.144 + 0.39 * a,
        -0.124 - 0.137 * a - 0.024 * Math.sin(a * 3.1),
        0.058,
        0,
        0.186 + 0.36 * a,
      );
    }
    for (let layer = 1; layer <= 2; layer++) {
      for (let i = 0; i < 13; i++) {
        const a = i / 12;
        vane(
          0.126 + 0.505 * a,
          0.24 + 0.049 * Math.sin(3.64 * a),
          0.137 + (0.718 - 0.076 * layer) * a,
          -0.156 + 0.093 * layer + 0.16 * a ** 4,
          0.067,
          layer,
          a,
        );
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geo.setAttribute("plume", new Float32BufferAttribute(bands, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function wingSurface(env: Environment) {
  return new ShaderMaterial({
    name: "wildlife",
    uniforms: {
      ...env,
      stroke: { value: 0 },
      spread: { value: 0 },
      drive: { value: 0 },
    },
    side: DoubleSide,
    vertexShader: `
    attribute vec2 plume;
    uniform float stroke,spread,drive;
    varying vec2 coord,layer;
    varying vec3 vN,vW;
    mat2 hinge(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    void main(){
      vec3 p=position,n=normal;
      float side=sign(p.x);
      p.x*=side;n.x*=side;
      float span=p.x;
      // The wrist folds furthest on the upstroke. The trailing edge
      // follows the shoulder with a phase lag, opening to glide.
      float cycle=stroke-.622*span-.31*uv.y;
      float lift=drive*sin(cycle);
      float recovery=drive*cos(cycle);
      float wrist=smoothstep(.417,.792,span)*(-.171+.439*lift-.719*max(.0,recovery));
      vec2 elbow=vec2(.495,.144);
      p.xy=elbow+hinge(wrist)*(p.xy-elbow);n.xy=hinge(wrist)*n.xy;
      float twist=-.347*recovery;
      p.yz=vec2(.11,.143)+hinge(twist)*(p.yz-vec2(.11,.143));n.yz=hinge(twist)*n.yz;
      float fold=1.-spread;
      p.xz=vec2(.142,.179)+hinge(-1.309*fold)*(p.xz-vec2(.142,.179));
      p.xz=mix(p.xz,vec2(.155,.031),fold*.75);
      float shoulder=.141+.804*lift+.285*fold;
      p.xy=vec2(.141,.081)+hinge(shoulder)*(p.xy-vec2(.141,.081));n.xy=hinge(shoulder)*n.xy;
      p.x*=side;n.x*=side;
      vec4 world=modelMatrix*vec4(p,1.);
      vW=world.xyz;vN=mat3(modelMatrix)*n;
      coord=uv;layer=plume;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader:
      commonGLSL +
      lightingGLSL +
      `
    varying vec2 coord,layer;
    varying vec3 vN,vW;
    void main(){
      if(baking){gl_FragColor=vec4(0.);return;}
      vec3 n=normalize(vN);
      if(!gl_FrontFacing)n=-n;
      float vanes=abs(coord.x);
      float tip=smoothstep(.774,.994,coord.y);
      float shaft=1.-smoothstep(.0,.072,vanes);
      float pattern=noise(vec2(9.*coord.x,87.*(coord.y-.213*vanes)));
      vec3 green=vec3(.236,.514,.078);
      vec3 blue=mix(vec3(.037,.309,.434),vec3(.026,.119,.237),tip);
      vec3 gold=mix(vec3(.972,.688,.073),vec3(.61,.691,.029),layer.y);
      vec3 c=mix(green,blue,smoothstep(.17,.921,coord.y+.461*layer.y-.361*layer.x));
      c=mix(c,gold,smoothstep(.52,1.96,layer.x-.438*coord.y));
      c*=.886+.189*pattern+.147*shaft-.138*vanes*vanes;
      gl_FragColor=vec4(directDay(c,n,vW,.052,.947,.268)+c*.167,1.);
    }`,
  });
}
