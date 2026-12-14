import {
  DoubleSide,
  InstancedMesh,
  Object3D,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
  type Scene,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { random, smooth } from "../lib/math";
import { commonGLSL, heightGLSL, type Environment } from "./core";
import { placeGLSL } from "./instances";
import { surface } from "./mesh";
import { waterY } from "./route";
import { canopyLayer, lightingGLSL } from "./sun";
import { surfaceHeight } from "./water-contact";

// Dotleaf water lily. Each blade has a split back to the petiole, a
// toothed rim and a slight curl where the two lobes meet the water.
function blade() {
  return surface(78, 5, (u, v) => {
    const a = 0.1 + u * (2 * Math.PI - 0.2);
    const edge =
      0.984 +
      0.032 * Math.sin(5 * a) +
      0.014 * Math.cos(a * 11) +
      0.019 * Math.cos(a * 37);
    const d = v * edge * (1 - 0.216 * Math.abs(2 * u - 1) ** 18);
    const y =
      0.013 * v +
      0.024 * v ** 4 * (1 + Math.sin(7 * a)) +
      0.019 * v * Math.abs(2 * u - 1) ** 28;
    return [d * Math.sin(a), y, d * Math.cos(a) * 1.045, u, v, 0];
  });
}
function blossom() {
  const rand = random(401);
  const parts = [
    surface(8, 5, (u, v) => {
      const a = u * Math.PI * 2;
      const r = 0.004 + 0.013 * v ** 6;
      return [
        r * Math.sin(a),
        -0.046 + 0.143 * v,
        r * Math.cos(a) - 0.017 * (1 - v) ** 2,
        u,
        v,
        1,
      ];
    }),
  ];
  // Green sepals outside, graduating from broad white petals to
  // translucent upright filaments surrounding the pollen.
  for (let i = 0; i < 48; i++) {
    const filament = i >= 21,
      sepal = i < 4;
    const a = i * 2.39996 + 0.058 * rand();
    const length = filament
      ? 0.022 + 0.014 * rand()
      : 0.087 - i * 0.00116 + 0.008 * rand();
    const tilt = filament
      ? 0.85 + 0.69 * rand()
      : -0.202 + 0.037 * i + 0.096 * rand();
    const width = filament ? 0.0029 : 0.017 + 0.003 * rand() - 0.00025 * i;
    parts.push(
      surface(filament ? 2 : 5, filament ? 3 : 6, (u, v) => {
        const w = 2 * u - 1;
        const t = tilt + 0.193 * v * v + 0.031 * w;
        const curve = Math.sin(Math.PI * (0.064 + 0.931 * v));
        const x = w * width * curve ** 0.658;
        const z = (filament ? 0.004 : 0.006) + v * length * Math.cos(t);
        const y =
          0.091 +
          0.021 * Math.min(1, i / 20) +
          length * v * Math.sin(t) +
          width * w * w * curve * 0.318;
        return [
          z * Math.sin(a) + x * Math.cos(a),
          y,
          z * Math.cos(a) - x * Math.sin(a),
          u,
          v,
          sepal ? 1 : filament ? 3 : 2,
        ];
      }),
    );
  }
  return mergeGeometries(parts);
}

const varyings = `
  varying vec2 coord;
  varying vec3 p,n,local;
  varying float part,id;
`;
function lilyMaterial(env: Environment) {
  return new ShaderMaterial({
    uniforms: env,
    side: DoubleSide,
    vertexShader:
      placeGLSL +
      varyings +
      `
      attribute float info;
      void main(){
        id=float(gl_InstanceID);
        part=info;
        vec4 world=worldPoint(position);
        p=world.xyz;
        n=worldNormal(normal);
        coord=uv;
        local=position;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:
      commonGLSL +
      heightGLSL +
      lightingGLSL +
      varyings +
      `
      void main(){
        if(baking){gl_FragColor=vec4(0.);return;}
        vec3 eye=normalize(cameraPosition-p);
        vec3 N=faceforward(normalize(n),-eye,n);
        vec3 color;
        float wet=.46, scatter=.036;
        if(part<.5){
          vec2 uv=local.xz;
          vec2 point=uv+id*13.172;
          float d=coord.y;
          float edge=smoothstep(.924,1.,d);
          float freckles=noise(point*38.);
          float mottle=fbm(point*5.);
          float vein=abs(fract(coord.x*17.+.138*noise(uv*5.)+.5)-.5);
          float rib=(1.-smoothstep(.007,.044,vein*d))*(1.-d*d);
          float forks=abs(fract(d*16.+vein*1.72+.095*freckles)-.5);
          rib+=.32*(1.-smoothstep(.0,.11,forks))*(1.-vein*2.);
          float stain=smoothstep(.598,.781,mottle+.116*freckles);
          float age=hash(vec2(id,.53));
          vec3 green=mix(vec3(.164,.437,.149),vec3(.456,.601,.128),age);
          green*=.873+.33*mottle+.077*freckles;
          color=mix(green,vec3(.303,.164,.051),stain*(.154+.324*age));
          color+=vec3(.095,.116,.048)*rib+vec3(.08,.017,.007)*edge;
          if(n.y*dot(n,eye)<0.)color=vec3(.239,.081,.087)*(.56+.67*mottle);
          // Tiny convex droplets interrupt the reflected sky.
          vec2 cell=point*6.;
          float drop=max(0.,1.-length(fract(cell)-.5)*7.);
          drop*=smoothstep(.80,.98,hash(floor(cell)));
          N=heightNormal(p,N,.00112*rib+.00084*freckles+.005*drop);
          wet=.856;
        }else if(part<1.5){
          color=vec3(.319,.392,.074)*(.73+.34*noise(local.xz*571.));
        }else if(part<2.5){
          float groove=sin(coord.x*51.+coord.y);
          color=mix(vec3(.892,.592,.142),vec3(1.,.992,.921),smoothstep(.0,.54,coord.y));
          color*=.77+.252*coord.y+.037*groove;
          scatter=.226+.314*sat(dot(-N,sun));
        }else{
          color=vec3(1.,.693,.086)*(.746+.31*coord.y);
          scatter=.34;
        }
        if(reflecting){
          if(p.y< -5.352)discard;
          // Zero alpha identifies the near reflection in water-shader.ts.
          gl_FragColor=vec4(color*.694,0.);
          return;
        }
        vec3 lit=directDay(color,N,p,wet,.929,scatter);
        // Diffuse sky also reaches the underside of the thin petals.
        float sky=part<.5?.291:part<1.5?.353:.588+.162*coord.y;
        vec3 soft=sky*color*vec3(1.,.976,.896);
        gl_FragColor=vec4(sqrt(lit*lit+soft*soft),1.);
      }`,
  });
}

// X, distance down the trail, radius (or scale for a bloom), bearing.
// Leave open water directly in front of the visitor all the way to the dive.
const pads = [
  [-0.934, 51.57, 0.204, 0.937],
  [0.863, 49.81, 0.192, -1.47],
  [-1.355, 51.57, 0.178, 4.24],
  [-1.19, 51.92, 0.139, -1.19],
  [-1.612, 51.325, 0.186, 0.52],
  [-1.686, 51.66, 0.102, 2.91],
  [-1.466, 51.075, 0.086, 5.6],
  [1.126, 49.51, 0.151, 0.22],
  [1.403, 49.719, 0.184, -0.27],
  [1.612, 50.038, 0.133, 5.2],
  [1.261, 50.019, 0.105, -1.41],
  [1.933, 50.141, 0.088, 0.3],
  [-1.607, 48.191, 0.191, 1.3],
  [-1.92, 48.037, 0.116, -1.68],
  [-2.038, 48.398, 0.205, -0.45],
  [-2.341, 48.181, 0.14, 3.8],
  [-1.7, 48.57, 0.14, 0.526],
  [-2.57, 48.317, 0.081, 0.181],
  [2.91, 46.19, 0.176, 0.01],
  [3.214, 46.36, 0.166, 2.69],
  [3.268, 45.993, 0.203, 0.91],
  [3.515, 46.294, 0.112, 5.89],
  [3.79, 46.31, 0.089, 4.36],
];
const blooms = [
  [-1.23, 51.313, 1.176, 0.861],
  [1.095, 49.819, 0.935, 2.2],
  [-1.827, 48.293, 0.911, 4.71],
  [3.117, 46.121, 0.857, 0.51],
];

export function waterLilies(
  scene: Scene,
  env: Environment,
  ripple: (x: number, z: number) => number,
) {
  const material = lilyMaterial(env);
  const leaves = new InstancedMesh(blade(), material, pads.length);
  const flowers = new InstancedMesh(blossom(), material, blooms.length);
  leaves.name = "Water lily pads";
  flowers.name = "Water lily flowers";
  leaves.layers.enable(canopyLayer);
  flowers.layers.enable(canopyLayer);
  scene.add(leaves, flowers);
  const place = new Object3D(),
    wave = surfaceHeight(env);
  const perches = pads.slice(0, 2).map(([x, s]) => ({
    at: new Vector3(x, waterY, -s),
    up: new Vector3(0, 1, 0),
  }));
  let time = 0,
    lift = 1;
  function height(x: number, z: number) {
    return waterY + wave(x, z, time, false) * lift + 0.68 * ripple(x, z);
  }
  function move(mesh: InstancedMesh, sites: number[][]) {
    const stem = mesh === flowers;
    for (let i = 0; i < sites.length; i++) {
      const [cx, s, size, a] = sites[i];
      const x = cx + 0.009 * Math.sin(time * 1.6 + s),
        z = -s + 0.013 * Math.cos(time * 1.82 + cx);
      const roll = (height(x + 0.118, z) - height(x - 0.118, z)) / 0.236;
      const pitch = (height(x, z - 0.118) - height(x, z + 0.118)) / 0.236;
      // The stems are rooted, while the leaves lie flat on the wave.
      place.position.set(x, height(x, z) + 0.005, z);
      place.rotation.set(
        stem ? 0.29 * pitch + 0.284 + 0.183 * Math.cos(a) : pitch,
        a + 0.056 * Math.sin(s + time),
        stem ? 0.29 * roll + 0.18 * Math.sin(a * 2) : roll,
        "ZXY",
      );
      place.scale.setScalar(size);
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix);
      if (!stem && i < perches.length) {
        perches[i].at.copy(place.position);
        perches[i].up.set(0, 1, 0).applyQuaternion(place.quaternion);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  function update(t: number, cam: PerspectiveCamera) {
    // The high landing hides the lagoon until we cross the bridge.
    flowers.visible = leaves.visible = cam.position.z < -24;
    if (!leaves.visible) return;
    time = t;
    lift = 0.42 + 0.58 * smooth(0.058, 0.367, cam.position.y - waterY);
    move(leaves, pads);
    move(flowers, blooms);
  }
  return { update, perches };
}
