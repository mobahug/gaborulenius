import {
  DoubleSide,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
} from "three";
import { beach, lagoon, sunsetX, sunsetY, surfaceView } from "./route";
import { mediumGLSL } from "./underwater";
import { reefLightGLSL } from "./reef-light";
import { mix, smooth, spline } from "../lib/math";
import { type Frame } from "../scene/timeline";
import { commonGLSL, setLens, type Environment } from "./core";

// Distance along reef, depth, camera pitch and bearing. The route first
// follows the sandy channel, then leaves the shelf for open water.
const course = spline([
  [2.26, 0, 0.19, -0.23, -0.032],
  [2.51, 1.63, 0.263, -0.186, -0.014],
  [2.66, 3.47, 1.49, -0.287, -0.016],
  [2.81, 5.94, 3.12, -0.131, 0.019],
  [3, 8.48, 4.42, -0.112, -0.083],
  [3.28, 12.67, 5.48, -0.081, 0.067],
  [3.57, 17.33, 6.43, 0.075, 0.05],
  [3.86, 21.98, 7.87, 0.167, 0.089],
  [4.1, 25.81, 8.93, 0.209, -0.016],
  [4.386, 31.61, 11.01, 0.324, -0.15],
  [4.54, 34.968, 13.835, 0.028, -0.106],
  [4.708, 38.57, 18.576, 0.032, 0.06],
  [4.821, 41.23, 22.399, -0.134, 0.064],
  [5, 45.69, 27.28, 0.091, 0.092],
  [5.16, 49, 26.35, 0.24, 0.046],
  [5.29, 51, 17.38, 0.54, -0.061],
  [5.44, 53.73, 3.8, 0.348, -0.1],
  [5.55, 55.77, 0.57, 0.05, 0],
  [5.78, 57.22, 0.19, -0.05, 0.05],
]);
export const channel = (s: number) =>
  0.77 * Math.sin(s * 0.267) + 0.46 * Math.cos(s * 0.11);
export function dive(cam: PerspectiveCamera, f: Frame, env: Environment) {
  const [s, depth, pitch, bearing] = course(f.p);
  const a = cam.aspect;
  const portrait = 1 - smooth(0.62, 1.17, a);
  const motion = f.still ? 0 : 1;
  const t = f.time;
  const offset =
    motion *
    (0.24 * Math.sin(t * 0.289 + s * 0.353) + 0.037 * Math.sin(t * 0.663));
  // During a crossing both sides of the meniscus share the same eye
  // track. Keep vertical immersion independent so a crest never clips
  // the near plane. Release the lens gradually as we clear the sill.
  const entering = f.p < 4;
  const tide = entering ? lagoon : beach;
  const lock = entering
    ? 1 - smooth(2.596, 2.857, f.p)
    : smooth(5.296, 5.451, f.p);
  const tilt = entering
    ? 1 - smooth(2.49, 2.681, f.p)
    : smooth(5.397, 5.559, f.p);
  const slim = lock ? surfaceView(cam, f) : 1 - smooth(0.57, 1.319, a);
  cam.position.set(
    mix(channel(s) + offset, cam.position.x + tide.x, lock),
    -depth +
      motion *
        (0.094 * Math.cos(s * 0.76 + t * 0.54) + 0.047 * Math.sin(t * 0.93)),
    mix(
      -s - 0.21 * motion * Math.sin(t * 0.313),
      cam.position.z + tide.z,
      lock,
    ),
  );
  cam.fov = mix(
    55 + 19 * portrait + 3.46 * smooth(4.22, 4.6, f.p),
    cam.fov,
    lock,
  );
  const podView = smooth(3.43, 3.874, f.p) * (1 - smooth(4.09, 4.52, f.p));
  cam.rotation.set(
    mix(
      pitch +
        portrait *
          (0.108 - 0.483 * podView - 0.076 * (1 - smooth(2.74, 2.986, f.p))) +
        (f.pitch ?? 0) +
        motion * 0.013 * Math.sin(t * 0.33),
      cam.rotation.x,
      tilt,
    ),
    mix(
      -bearing + (f.yaw ?? 0) + 0.014 * motion * Math.cos(t * 0.272),
      cam.rotation.y,
      lock,
    ),
    mix(
      motion *
        (0.013 * Math.sin(t * 0.397 + s * 0.28) - 0.024 * Math.sin(s * 0.6)),
      cam.rotation.z,
      lock,
    ),
    "YXZ",
  );
  cam.updateProjectionMatrix();
  setLens(cam, env);
  env.dark.value = smooth(4.616, 4.978, f.p) * (1 - smooth(5.11, 5.44, f.p));
  const dusk = smooth(5.107, 5.471, f.p);
  const open = smooth(3.12, 3.98, f.p);
  env.sun.value
    .set(
      mix(mix(0.18, 0.395, open), sunsetX(slim), dusk),
      mix(mix(0.88, 0.521, open), sunsetY(f.p), dusk),
      mix(-0.982, -0.996, open),
    )
    .normalize()
    .multiplyScalar(1 / 1.334);
  // Keeping the horizontal component of the solar ray and changing its
  // elevation by Snell's law brings the reef shadow and sun into alignment.
  const v = env.sun.value;
  v.y = Math.sqrt(1 - v.x * v.x - v.z * v.z);
}

export const seaLighting =
  reefLightGLSL +
  mediumGLSL +
  `
uniform sampler2D focused;
float irradiance(vec3 p){
  vec2 hit=p.xz-sun.xz*(p.y/sun.y);
  vec2 offset=texture2D(swell,hit*.056+seconds*.015).gb-.5;
  float bias=.32+.23*max(.0,-p.y-5.);
  float a=texture2D(focused,hit*.107+offset*.019,bias).r;
  float b=texture2D(focused,hit.yx*.073+offset*.021,bias+.36).r;
  return (.718*a+.352*b+.474*a*b);
}
vec3 litWater(vec3 color,vec3 p,vec3 n,float shine,float occlusion,vec3 shape){
  vec3 eye=normalize(cameraPosition-p);
  float daylight=smoothstep(-28.,-1.,p.y);
  float up=sat(.5+.5*n.y);
  float solar=max(0.,dot(n,sun));
  float clear=transmission(p,n)*swimmerShadow(p,shape);
  // A normal map can catch highlights on individual scales. Use the
  // larger surface to decide if sunlight can reach them at all.
  float facing=smoothstep(.0,.32,dot(shape,sun));
  float directExposure=facing;
  #ifdef SWIMMER
    directExposure*=smoothstep(.0,.49,shape.y);
  #endif
  float pool=irradiance(p)*daylight*directExposure;
  vec3 water=exp(vec3(.073,.021,.011)*min(0.,p.y*.751));
  vec3 ambient=vec3(.269,.321,.362)+vec3(.255,.293,.311)*up;
  #ifdef SWIMMER
    ambient*=mix(vec3(.527,.603,.696),vec3(1.17,1.16,1.19),smoothstep(-.812,.54,shape.y));
  #endif
  #ifdef MANTA
    // Pale ventral skin returns soft blue ambient light at depth.
    // The solar term and caustics are still cut off below the leading edge.
    ambient*=mix(vec3(2.312,2.426,2.415),vec3(.959,1.033,1.082),smoothstep(-.948,.031,shape.y));
  #endif
  vec3 light=color*ambient*mix(vec3(.753,.876,.998),vec3(1.),daylight);
  float causticLight=pool*(.181+1.047*solar);
  float direct=.51*solar*directExposure+2.041*causticLight;
  float lit=direct*(.031+.969*clear);
  light+=color*lit*water*vec3(1.121,1.067,.996);
  light*=occlusion;
  float gloss=pow(sat(dot(normalize(eye+sun),n)),46.);
  float sheen=pow(1.-sat(abs(dot(eye,n))),3.);
  vec3 spec=vec3(.796,.923,1.)*shine;
  float rim=.094*up*up;
  #ifdef SWIMMER
    // Surface reflections break up the edge of a sunlit back. Suppress
    // the entire solar lobe below the body's silhouette.
    rim=(.129+.164*daylight)*directExposure;
    #if defined(HUMPBACK)
      // Broad skylight on the upper surface softens the transition
      // between the slate back and the contour against the sun.
      light+=vec3(.06,.13,.166)*smoothstep(.0,.551,shape.y)*daylight*(.181+.819*clear);
      rim*=1.24;
      // Diffuse bounce from the water column lifts the white ventral
      // pleats without projecting shafts or patterns onto the belly.
      light+=color*vec3(.105,.156,.186)*daylight*(1.-smoothstep(-.75,.41,shape.y));
    #elif defined(MANTA)
      // Skylight stretches over the wet leading edges as they turn.
      float back=smoothstep(.015,.71,shape.y);
      float sky=pow(sat(dot(normalize(eye+vec3(0.,1.,0.)),n)),6.);
      light+=vec3(.165,.334,.416)*(.428+sky*.681+sheen*.891)*back*
             smoothstep(-27.,-9.,p.y)*(.251+.749*clear);
      rim*=1.61;
    #endif
  #endif
  light+=spec*(clear*gloss*(.624*directExposure+1.114*pool)+rim*sheen+.047*causticLight*clear);
  light*=.47+.53*daylight;
  #ifdef ROCK
    light*=smoothstep(.0,.36,1.-dark);
  #endif
  return throughWater(light,-eye,distance(p,cameraPosition));
}
vec3 litWater(vec3 color,vec3 p,vec3 n,float shine,float occlusion){
  return litWater(color,p,n,shine,occlusion,n);
}
`;

// Looking up through the moving water surface. The rays actually intersect
// the ocean plane in world space, including on the way back to shore.
export function ceiling(scene: Scene, env: Environment) {
  const sky = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: env,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: `
    varying vec2 corner;
    void main(){corner=position.xy;gl_Position=vec4(position.xy,.9999999,1.);}`,
      fragmentShader:
        commonGLSL +
        mediumGLSL +
        `
    varying vec2 corner;
    void main(){
      vec3 rd=normalize(vec3(corner*lens,-1.)*mat3(viewMatrix));
      vec3 water=vec3(.0);
      if(rd.y>.008){
        float depth=max(.19,-cameraPosition.y);
        vec2 st=cameraPosition.xz+rd.xz*(depth/max(.04,rd.y));
        // Capillary waves sit on the sloping faces of the larger swells.
        vec2 grad=waveSlope(st*.742,seconds);
        vec2 ripples=waveSlope(st*3.71-grad*.71,seconds*.864);
        vec2 textureSlope=texture2D(swell,st*.92+.235*ripples+seconds*.035).gb-.5;
        grad=1.23*grad+.526*ripples+.154*textureSlope;
        vec3 n=normalize(vec3(grad.x,1.,grad.y));
        float cosI=sat(dot(n,rd));
        float t=1.-1.334*1.334*(1.-cosI*cosI);
        // Above the critical angle the facet reflects the ocean below it.
        vec3 inward=reflect(rd,n);
        float sky=smoothstep(-.026,.061,t);
        float dusk=lastLight();
        vec3 transmitted=1.334*(rd-cosI*n)+sqrt(max(0.,t))*n;
        vec3 source=vec3(sun.x*1.334,sqrt(max(0.,1.-1.334*1.334*(1.-sun.y*sun.y))),sun.z*1.334);
        float zenith=sat(transmitted.y);
        float spot=sat(dot(transmitted,source));
        float brightness=pow(spot,36.)*.36+pow(spot,355.)*1.35;
        float reflected=pow(sat(.69+.72*inward.y),1.47);
        vec3 pool=mix(vec3(.003,.084,.144),vec3(.113,.521,.627),reflected);
        pool+=vec3(.03,.233,.245)*pow(sat(dot(inward,sun)),8.);
        vec3 day=mix(vec3(.908,1.,.992),vec3(.47,.845,.951),zenith);
        vec3 sunset=mix(vec3(1.37,.493,.134),vec3(.488,.28,.519),zenith);
        vec3 radiance=mix(day,sunset,dusk)+brightness*mix(vec3(1.),vec3(1.41,.647,.179),dusk);
        pool=mix(pool,vec3(.049,.064,.148)+vec3(.297,.182,.199)*reflected,dusk);
        float edge=exp(-abs(t)*16.);
        float reflection=.023+.977*pow(1.-sqrt(max(0.,t)),5.);
        vec3 surface=mix(pool,radiance,sky*(1.-reflection));
        surface+=mix(vec3(.31,.579,.638),vec3(1.164,.413,.118),dusk)*edge*(.537+reflected);
        // Long, low-angle swells break up the warm track of the sun.
        float streak=pow(sat(dot(normalize(rd.xz+grad*.843),normalize(sun.xz))),18.);
        surface+=dusk*streak*vec3(.877,.334,.127)*(.168+.71*reflected+edge);
        float distanceToSurface=depth/max(.011,rd.y);
        vec3 filterWater=exp(-vec3(.096,.059,.046)*distanceToSurface);
        water=surface*filterWater*smoothstep(.067,.454-.339*dusk,rd.y)*(1.-dark);
      }
      float reach=wetLength(rd,160.,-cameraPosition.y);
      gl_FragColor=vec4(throughWater(vec3(.0),rd,reach)+water,1.);
    }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 500;
  scene.add(sky);
}
