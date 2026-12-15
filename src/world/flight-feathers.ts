import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  ShaderMaterial,
} from "three";
import { mix, smooth } from "../lib/math";
import { commonGLSL, type Environment } from "./core";
import { jointGLSL } from "./flight-skeleton";
import type { PerchedBird } from "../scene/timeline";
import { lightingGLSL } from "./sun";

// In the bird's local frame X is the span and +Z points towards the beak.
// Short rows of coverts overlap the secondaries and the fan at the wrist.
type Bird = PerchedBird | "conure";
export function flightFeathers(species: Bird = "conure") {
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
      const primary = layer === 0 && x > 0.5 && species !== "conure";
      const billow = species === "conure" || !layer ? 1 : 0.49 / layer;
      const separated = primary ? smooth(0.373, 0.78, rank) : 0;
      for (let j = 0; j <= steps; j++) {
        const t = j / steps;
        const breadth =
          w *
          ((layer === 0 ? 0.139 : 0.162) +
            0.915 * Math.pow(Math.sin(Math.PI * (0.124 + 0.861 * t)), 0.492)) *
          (1 - 0.413 * separated * smooth(0.691, 1, t));
        for (let i = 0; i <= count; i++) {
          const across = (i / count) * 2 - 1;
          const edge = breadth * (across - 0.093) * (0.947 + 0.116 * across);
          const at = mix(x, tipX, t) + dx * edge;
          const depth =
            mix(z, tipZ, t) +
            dz * edge +
            0.031 * Math.sin(Math.PI * t) +
            0.021 * separated * t * t * (1 - across * across);
          const height =
            0.069 +
            0.081 * Math.sin(Math.PI * at) +
            0.063 * (depth - 0.057) -
            0.04 * t * t * billow +
            (species === "conure" ? 0.016 : 0.0128) * layer +
            0.0051 * rank +
            0.012 * separated * t * t +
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
    // The longest primaries set back from the leading edge. A short
    // outermost feather and the staggered tips break up the silhouette.
    const tips = [
      [0.582, -0.265],
      [0.673, -0.259],
      [0.769, -0.253],
      [0.858, -0.239],
      [0.949, -0.212],
      [1.025, -0.174],
      [1.103, -0.131],
      [1.159, -0.075],
      [1.179, -0.012],
      [1.134, 0.046],
      [1.031, 0.109],
    ];
    for (let i = 0; i < tips.length; i++) {
      const a = i / 10;
      vane(
        0.51 + 0.106 * a,
        0.162 + 0.061 * a,
        species === "macaw"
          ? tips[i][0]
          : 0.573 + 0.517 * Math.sin(a * (species === "toucan" ? 1.94 : 1.689)),
        species === "macaw"
          ? tips[i][1]
          : species === "toucan"
            ? -0.278 + 0.373 * a ** 2
            : -0.25 + 0.247 * a ** 2.42,
        0.064 - 0.009 * a,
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
          -0.156 +
            0.093 * layer +
            0.16 * a ** 4 -
            (species === "macaw" && layer === 1
              ? 0.069 * (1 - a ** 5) + 0.01 * Math.sin(13 * a)
              : 0),
          0.067,
          layer,
          a,
        );
      }
    }
    if (species !== "conure") {
      // A cambered leading edge bridges the gap between the shoulder
      // and the bases of the vanes. Round it over onto the underwing.
      const first = pos.length / 3,
        steps = 24,
        ribs = 13;
      for (let j = 0; j <= steps; j++) {
        const s = j / steps,
          lift = Math.sin(s * Math.PI);
        const x = 0.051 + 0.716 * s;
        const chord =
          (0.266 + 0.126 * lift - 0.15 * s ** 3) *
          (1 - 0.726 * smooth(0.552, 1, s));
        const nose = 0.209 + 0.079 * lift - 0.13 * s ** 3;
        for (let i = 0; i <= ribs; i++) {
          const a = (i / ribs) * 2 * Math.PI;
          const depth = 0.5 - 0.5 * Math.cos(a);
          const z = nose - depth * chord;
          const thickness = (0.043 - 0.04 * s) * Math.sin(a);
          const y =
            0.088 +
            0.078 * Math.sin(Math.PI * x) +
            0.021 * (1 - depth) +
            thickness;
          pos.push(side * x, y, z);
          bands.push(2.822 - 0.741 * depth - 0.373 * s, s);
          uv.push(0.614 * Math.sin(13.71 * x), depth);
          if (i && j) {
            const k = first + j * (ribs + 1) + i,
              a = k - ribs - 1;
            indices.push(k - 1, k, a, a, a - 1, k - 1);
          }
        }
      }
      // The short alula and leading coverts overlap the wrist.
      for (let i = 0; i < 6; i++)
        vane(
          0.434 + 0.032 * i,
          0.298 - 0.004 * i,
          0.64 + 0.029 * i,
          0.154 - 0.018 * i,
          0.039,
          3,
          i / 5,
        );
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

export function wingSurface(env: Environment, species: Bird = "conure") {
  return new ShaderMaterial({
    name: "wildlife",
    defines: { [species.toUpperCase()]: 1 },
    uniforms: {
      ...env,
      stroke: { value: 0 },
      spread: { value: 0 },
      drive: { value: 0 },
      ...(species === "conure"
        ? {}
        : { arm: { value: [] }, flare: { value: 0 } }),
    },
    side: DoubleSide,
    vertexShader: `
    attribute vec2 plume;
    uniform float stroke,spread,drive;
    varying vec2 coord,layer;
    varying float handed;
    varying vec3 vN,vW;
    #ifndef CONURE
    ${jointGLSL}
    #endif
    mat2 hinge(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
    void main(){
      vec3 p=position,n=normal;
      float side=sign(p.x); handed=side;
      p.x*=side;n.x*=side;
      #ifdef CONURE
      float span=p.x;
      // The wrist folds furthest on the upstroke. The trailing edge
      // follows the shoulder with a phase lag, opening to glide.
      float cycle=stroke-.599*span-.573*(.226-p.z);
      float lift=drive*sin(cycle);
      float recovery=drive*cos(cycle);
      float wrist=smoothstep(.406,.861,span)*(-.138+.236*lift-.554*max(.0,recovery));
      vec2 elbow=vec2(.495,.144);
      p.xy=elbow+hinge(wrist)*(p.xy-elbow);n.xy=hinge(wrist)*n.xy;
      float twist=-.347*recovery;
      p.yz=vec2(.11,.143)+hinge(twist)*(p.yz-vec2(.11,.143));n.yz=hinge(twist)*n.yz;
      float fold=1.-spread;
      p.xz=vec2(.142,.179)+hinge(-1.309*fold)*(p.xz-vec2(.142,.179));
      p.xz=mix(p.xz,vec2(.155,.031),fold*.75);
      float shoulder=.127+.846*lift+.179*fold;
      p.xy=vec2(.141,.081)+hinge(shoulder)*(p.xy-vec2(.141,.081));n.xy=hinge(shoulder)*n.xy;
      #else
        articulate(p,n,side);
      #endif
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
    varying float handed;
    varying vec3 vN,vW;
    void main(){
      if(baking){gl_FragColor=vec4(0.);return;}
      vec3 n=normalize(vN);
      if(!gl_FrontFacing)n=-n;
      float vanes=abs(coord.x);
      float tip=smoothstep(.774,.994,coord.y);
      float shaft=1.-smoothstep(.0,.072,vanes);
      float pattern=noise(vec2(9.*coord.x,87.*(coord.y-.213*vanes)));
      float plume=noise(vec2(92.28*layer.y,9.81*layer.x));
      float grazing=1.-abs(dot(normalize(cameraPosition-vW),n));
      #if defined(MACAW)
      float fringe=smoothstep(.19,.769,layer.y);
      vec3 ultramarine=mix(vec3(.043,.359,.627),vec3(.06,.069,.226),.216*fringe+.343*tip+.119*vanes);
      ultramarine+=vec3(.019,.098,.172)*plume;
      vec3 scarlet=mix(vec3(.743,.044,.038),vec3(.881,.126,.041),.392*pattern+.483*plume);
      // The yellow greater coverts have narrow green ends. Keep the
      // lip on each vane so the colour boundary follows the feathers.
      float green=smoothstep(.829,.997,coord.y+.097*(plume-.5))*fringe;
      vec3 gold=mix(vec3(.952,.698,.04),vec3(.131,.419,.197),green*.868);
      vec3 cover=mix(gold,scarlet,smoothstep(1.414,1.814,layer.x-.327*coord.y-.194*layer.y));
      vec3 c=mix(ultramarine,cover,smoothstep(.083,.776,layer.x));
      c=mix(c,scarlet,(1.-smoothstep(.081,.484,layer.y))*.947*step(.6,layer.x));
      // Dorsal and ventral colours stay on the feather as it rotates.
      bool top=gl_FrontFacing==(handed>0.);
      if(!top){
        c=mix(vec3(.806,.207,.092),scarlet,smoothstep(.092,1.31,layer.x));
        c=mix(c,vec3(.367,.104,.128),.277*tip+.229*vanes);
      }
      #elif defined(TOUCAN)
      vec3 c=mix(vec3(.088,.103,.155),vec3(.189,.206,.239),.75*tip+.106*layer.x);
      c+=vec3(.034,.079,.12)*pow(grazing,3.6);
      #else
      vec3 green=vec3(.236,.514,.078);
      vec3 blue=mix(vec3(.037,.309,.434),vec3(.026,.119,.237),tip);
      vec3 gold=mix(vec3(.972,.688,.073),vec3(.61,.691,.029),layer.y);
      vec3 c=mix(green,blue,smoothstep(.17,.921,coord.y+.461*layer.y-.361*layer.x));
      c=mix(c,gold,smoothstep(.52,1.96,layer.x-.438*coord.y));
      #endif
      float stripes=noise(vec2(19.2*coord.x,(coord.y-.267*vanes)*118.+27.61*layer.y));
      float rib=smoothstep(.926,1.,vanes);
      c*=.849+.169*pattern+.229*stripes+.164*shaft-.153*vanes*vanes-.073*rib;
      #ifdef CONURE
        gl_FragColor=vec4(directDay(c,n,vW,.052,.947,.285)+c*.244,1.);
      #else
        float overlap=1.-smoothstep(.024,.644,coord.y);
        float fringeShade=.149*vanes*vanes+.203*overlap+.164*tip;
        c*=1.004-.263*(1.-plume)-fringeShade+.127*shaft;
        float sky=sat(n.y*.5+.5);
        vec3 light=directDay(c,n,vW,.091,.934,.152);
        vec3 indirect=c*mix(vec3(.341,.249,.209),vec3(.912,.921,.958),sky);
        vec3 air=vec3(.606,.346,.12)*pow(grazing,3.)*sat(dot(n,sun)+.23);
        gl_FragColor=vec4(mix(light,indirect,.317)+air+.132*c,1.);
      #endif
    }`,
  });
}
