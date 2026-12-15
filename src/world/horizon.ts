import { waterY } from "../scene/trail";

// The sun, its reflection and the airborne salt at the horizon share
// a bearing. The warmest part of the haze stays below the sun when
// the visitor looks around or turns the phone.
export const twilightGLSL = `
vec3 seaMist(float forward){
  float aureole=pow(sat(forward),9.);
  vec3 air=mix(vec3(.607,.452,.526),vec3(.924,.562,.376),aureole);
  return air+vec3(.058,.093,.037)*pow(sat(forward),102.);
}
`;

// The local mesh resolves crests and wakes. Beyond it, each ray sees
// the much smaller angular pattern of the distant sea. Its apparent
// boundary depends on eye height, never the length of the mesh.
export const horizonGLSL =
  twilightGLSL +
  `
vec3 openSea(vec3 ray,vec3 eye,float forward){
  float height=max(.04,eye.y-(${waterY}));
  float dip=.00056*sqrt(height);
  float depression=-ray.y-dip;
  float range=height/max(.0005,-ray.y);
  float crossSun=dot(ray.xz,vec2(-sun.z,sun.x));
  float path=crossSun*crossSun;
  float low=smoothstep(.001,.027,depression);
  float t=seconds;
  // The angle subtended by a crest contracts with the square of
  // distance. Integrate the unresolved chop into the reflected sky.
  vec2 sea=eye.xz+ray.xz*min(range,260.);
  float lod=clamp(log2(0.0014*range*range/height),.8,5.);
  float wind=textureLod(swell,sea*vec2(.093,.038)+t*vec2(.016,.026),lod).r;
  float chop=textureLod(swell,sea*vec2(.213,.079)+t*vec2(-.021,.052),lod+.23).r;
  float ripple=(wind-.5)*.8+(chop-.5)*.39;
  float core=exp(-path*923.);
  float tail=exp(-path*110.);
  vec3 air=seaMist(forward);
  vec3 water=mix(vec3(.343,.274,.361),vec3(.788,.408,.344),pow(forward,12.));
  water+=vec3(.196,.104,.035)*tail;
  water+=vec3(.311,.296,.233)*(.88+tail)*ripple*low;
  water+=vec3(1.,.789,.449)*core*max(.0,.196+.91*ripple);
  water=mix(water,air,.36*(1.-low));
  return mix(air,water,smoothstep(-.0014,.0016,depression));
}
`;
