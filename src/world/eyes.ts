import { Vector4 } from "three";
import { mod, smooth } from "../lib/math";
import type { Wildlife } from "./resources";

// (forward, up, half width, half height) in the position attribute of
// the compressed GLB. The humpback's original UV seam crosses its eye.
// Working in the bind pose keeps the lens continuous across that seam.
type Species = Wildlife | "manta" | "swift";
const sockets: Partial<Record<Species, Vector4>> = {
  swift: new Vector4(0.1455, 0.0169, 0.0085, 0.0076),
  manta: new Vector4(0.33, 0.016, 0.0113, 0.0105),
  humpback: new Vector4(0.53631, 0.14723, 0.01156, 0.00979),
  dolphin: new Vector4(0.70488, -0.03325, 0.01269, 0.00871),
  turtle: new Vector4(0.90609, 0.41189, 0.02636, 0.01694),
  frog: new Vector4(0.55221, 0.68571, 0.127, 0.116),
  // Non-skinned scans use the nose-to-tail frame from Resources.read().
  macaw: new Vector4(0.1031, 0.42725, 0.0102, 0.0108),
  toucan: new Vector4(-0.0297, 0.3817, 0.0193, 0.0196),
  conure: new Vector4(0.339, 0.4192, 0.0223, 0.0243),
  hummingbird: new Vector4(0.245, 0.39, 0.0178, 0.0189),
  clownfish: new Vector4(0.4193, 0.0452, 0.0201, 0.0211),
  butterflyfish: new Vector4(0.2362, 0.0299, 0.0254, 0.031),
  idol: new Vector4(0.3328, -0.109, 0.0282, 0.0356),
  parrotfish: new Vector4(0.3457, 0.0914, 0.0179, 0.0182),
  sardine: new Vector4(0.4142, 0.0179, 0.0231, 0.0206),
};

export function eyeSettings(kind: Species) {
  const socket = sockets[kind];
  if (!socket) return;
  // The macaw's head is turned in the scan, so the two eyes are at
  // different heights and face along Z instead of X.
  const second =
    kind === "macaw" ? new Vector4(0.09056, 0.4062, 0.01, 0.0106) : socket;
  return { socket: { value: socket }, farSocket: { value: second } };
}

// The translucent third lid sweeps from the inner corner when a bird
// turns quickly. Vary quiet intervals without synchronising a flock.
export function birdBlink(t: number, phase: number, turn: number) {
  const cycle = 5.672 + 0.49 * Math.sin(phase);
  const local = t + phase;
  const start =
    1.92 + 1.294 * Math.sin(2.119 * Math.floor(local / cycle) + phase * 2.71);
  const sweep = (age: number) =>
    smooth(0.023, 0.093, age) * (1 - smooth(0.097, 0.181, age));
  return Math.max(sweep(mod(local, cycle) - start), sweep(turn));
}

export const eyeVaryings = `
#ifdef CORNEA
  uniform vec4 socket,farSocket;
  varying vec2 vSocket,vObserver,vSky;
  varying float vFace;
#endif
`;

export const eyeVertex = `
  #ifdef CORNEA
    vSocket=(position.zy-socket.xy)/socket.zw;
    vFace=1.;
    #if defined(MANTA)
      vFace=(1.-step(.5,abs(kind-3.)))*smoothstep(.214,.221,abs(position.x));
    #elif defined(SWIFT)
      vFace=1.-step(.5,info);
    #elif defined(TURTLE)
      vSocket.y+=.428*vSocket.x;
    #elif defined(FROG)
      vFace=smoothstep(.285,.327,abs(position.x));
    #elif defined(MACAW)
      vec4 at=position.z<.39?farSocket:socket;
      vSocket=(position.xy-at.xy)/at.zw;
      vFace=smoothstep(.011,.026,abs(position.z-.39))*smoothstep(.064,.087,position.x);
    #elif defined(HUMMINGBIRD)
      vFace=smoothstep(.046,.063,abs(position.x));
    #endif
    // Transform incident directions back through the same skinning
    // matrices as the eyelid. The glint can move while the iris stays put.
    mat3 frame=mat3(modelMatrix);
    #ifdef USE_SKINNING
      frame=frame*mat3(skinMatrix);
    #elif defined(USE_INSTANCING)
      frame=frame*mat3(instanceMatrix);
    #endif
    vec3 observer=normalize(cameraPosition-v.xyz);
    vec3 localView=normalize(observer*frame);
    vec3 surface=normalize(mix(vec3(0.,1.,0.),sun,.327));
    vec3 localSky=normalize((surface+observer)*frame);
    #ifdef MACAW
      vObserver=localView.xy;
      vSky=localSky.xy;
    #else
      vObserver=localView.zy;
      vSky=localSky.zy;
    #endif
  #endif
`;

export const eyeFragment =
  eyeVaryings +
  `
#ifdef CORNEA
  #if defined(TOUCAN)||defined(MACAW)||defined(CONURE)||defined(HUMMINGBIRD)
    #define THIRD_LID
    uniform float blink;
  #endif
  vec3 cornea(vec3 skin,vec3 world){
    float px=clamp(.65*length(fwidth(vSocket)),.011,1.);
    float d=dot(vSocket,vSocket);
    if(d>2.12||vFace<=.0)return skin;

    vec2 uv=vSocket;
    float rim=length(vec2(uv.x,uv.y*(1.+.27*uv.x*uv.x)));
    #if defined(HUMPBACK)||defined(DOLPHIN)
      // The top lid hoods a slightly oblong opening. Keep its silhouette
      // independent of the pupil, including at a grazing angle.
      float arch=uv.y+.266*uv.x*uv.x;
      float shade=1.-smoothstep(.16,.929,arch);
      float cover=smoothstep(.35,1.,vObserver.y)*.125;
      rim=max(rim,(abs(arch+.087)+cover)*1.17);
    #else
      float shade=1.-smoothstep(.01,.984,uv.y);
    #endif
    float open=1.-smoothstep(.857-.61*px,.991+.51*px,rim);
    #if defined(MACAW)
      vec3 pigment=vec3(.894,.702,.387);
      float irisWidth=.943;
    #elif defined(TOUCAN)
      vec3 pigment=vec3(.231,.452,.679);
      float irisWidth=1.;
    #elif defined(CONURE)
      vec3 pigment=vec3(.485,.319,.208);
      float irisWidth=.91;
    #elif defined(HUMMINGBIRD)||defined(SWIFT)
      vec3 pigment=vec3(.214,.121,.049);
      float irisWidth=1.;
    #elif defined(MANTA)
      vec3 pigment=vec3(.373,.432,.381);
      float irisWidth=.971;
    #elif defined(HUMPBACK)
      vec3 pigment=vec3(.365,.272,.183);
      float irisWidth=.909;
    #elif defined(TURTLE)
      vec3 pigment=vec3(.38,.275,.127);
      float irisWidth=.81;
    #elif defined(FROG)
      vec3 pigment=vec3(.349,.263,.161);
      float irisWidth=.916;
    #elif defined(DOLPHIN)
      vec3 pigment=vec3(.267,.188,.119);
      float irisWidth=.891;
    #elif defined(SARDINE)||defined(IDOL)
      vec3 pigment=vec3(.516,.631,.68);
      float irisWidth=1.;
    #else
      vec3 pigment=vec3(.644,.399,.146);
      float irisWidth=.979;
    #endif
    vec2 p=uv-.096*vObserver;
    p.y+=.078;
    #if defined(HUMPBACK)||defined(DOLPHIN)
      p.y*=.893;
    #endif
    p.x/=irisWidth;
    float radial=length(p);
    float limbus=1.-smoothstep(.695-.45*px,.98+.275*px,radial);
    // Fine radial streaks dissolve as the iris drops below a few pixels.
    float fibers=noise(vec2(atan(p.y,p.x+.0001)*31.,radial*3.47));
    float striation=mix(.6,fibers,1.-smoothstep(.012,.139,px));
    float band=1.-smoothstep(.0,.32,abs(radial-.721));
    vec3 tissue=pigment*(.39+.627*striation+.299*band);
    // Most of the pupil remains dark. The upper edge contracts farther
    // on a dolphin in the brighter water just below the surface.
    float lid=1.-smoothstep(.0,.767,abs(p.x));
    #if defined(DOLPHIN)
      float notch=.429*lid*smoothstep(-12.,-1.,world.y);
    #elif defined(HUMPBACK)
      float notch=.246*lid;
    #else
      float notch=.0;
    #endif
    float pupil=length(vec2(p.x*.981,p.y+notch*smoothstep(-.45,.177,p.y)));
    #if defined(DOLPHIN)
      pupil*=.839;
    #elif defined(TURTLE)
      pupil*=.798;
    #endif
    #if defined(MANTA)
      pupil*=.743;
    #elif defined(FROG)||defined(TOUCAN)
      pupil*=.725;
    #elif defined(HUMMINGBIRD)||defined(SWIFT)
      pupil*=.628;
    #elif !defined(DOLPHIN)&&!defined(HUMPBACK)&&!defined(TURTLE)&&!defined(MACAW)
      pupil*=.817;
    #endif
    vec3 darkRim=vec3(.034,.042,.044);
    float outline=smoothstep(.756,.933,radial);
    vec3 lens=mix(darkRim+.086*outline*vec3(.417,.821,1.),tissue,limbus);
    lens=mix(vec3(.006,.011,.014),lens,smoothstep(.476-.31*px,.559+.29*px,pupil));
    lens*=.346+.572*shade;

    // A broad reflection of the illuminated surface and a tighter glint
    // share the upper cornea. Filter both over the actual pixel footprint.
    vec2 peak=vec2(.656*vSky.x,.145+.277*vSky.y);
    vec2 delta=uv-peak;
    float focus=dot(delta*vec2(.927,1.18),delta);
    float veil=exp(-dot(delta*vec2(1.75,3.54),delta*vec2(1.75,3.54)));
    float width=.011+.363*px*px;
    float glint=exp(-focus/width)*(.016+.178*px)/(width+.004);
    vec2 fleck=delta+vec2(.204,.013);
    glint+=exp(-dot(fleck,fleck)/(.245*width))*.228;
    float arc=uv.y-.18+.63*dot(uv,uv)-.104*vSky.y;
    float sheen=exp(-5.4*abs(arc))*smoothstep(-.16,.272,uv.y);
    lens+=vec3(.076,.166,.208)*(.64*veil+.481*sheen)+vec3(.617,.836,.918)*glint;
    // The thin film along the lower lid catches only diffuse light.
    float ring=exp(-abs(rim-.929)*24.)*smoothstep(.007,.938,-uv.y);
    lens+=vec3(.066,.105,.118)*ring;
    #ifdef THIRD_LID
      float sweep=2.61*blink-1.305+uv.x+.18*uv.y;
      float sheet=smoothstep(-.123,.133,sweep);
      vec3 film=vec3(.266,.279,.268)*(.67+.34*shade);
      lens=mix(lens,film,.751*sheet)+.072*exp(-13.*abs(sweep));
    #endif
    #if defined(SWIMMER)
      vec3 ray=world-cameraPosition;
      lens=throughWater(lens*mix(.66,1.,smoothstep(-16.,-.55,world.y)),normalize(ray),length(ray));
    #endif
    return mix(skin,lens,open*vFace);
  }
#else
  vec3 cornea(vec3 skin,vec3 world){return skin;}
#endif
`;
