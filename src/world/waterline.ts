import { clamp } from "../lib/math";
import { immersion } from "../scene/timeline";

// Render each scene only in the part of the frame where it can be seen.
// A crest moves at most .051 screen heights. Allow for the wet rim and
// light scattering when the two passes sample close to the moving edge.
export function bands(p: number) {
  const water = immersion(p);
  const level = water * 1.24 - 0.12;
  return { water, dryStart: clamp(level - 0.09), wetEnd: clamp(level + 0.073) };
}

// Shape of the moving interface, in viewport-height units.
export const surfaceGLSL = `
float surfaceLevel(float x, float t, float depth){
  float crest=.026*sin(7.7*x+1.58*t)+.014*sin(14.1*x-1.86*t+.74);
  crest+=.006*sin(29.*x+.54*sin(12.4*x)-2.8*t)+.0032*sin(52.4*x+3.1*t);
  crest+=.0014*sin(85.7*x-2.8*t+1.16*sin(x*17.+t));
  return depth*1.24-.12+crest;
}

// View the underside of a wave at a grazing angle. The near face catches
// the sun in narrow bands and shades the volume of water just behind it.
vec3 underside(vec3 ocean,float x,float h,float y,float depth,float wind){
  float facing=(depth*1.24-.12-y);
  vec2 q=vec2(16.1*x,100.*facing-2.37*seconds);
  q.y+=.36*sin(18.9*x+1.23*seconds)+.27*sin(8.7*x-2.08*seconds);
  float ripple=noise(q+seconds*.28)+.45*noise(q*2.24-seconds*.33)+.178*noise(q*4.86+seconds*.74);
  float stripe=abs(ripple-.787);
  float reflection=1.-smoothstep(.0,.117,stripe);
  float fade=1.-smoothstep(.035,.156,-h);
  float density=exp(min(0.,h)*(19.+wind*12.));
  float refraction=smoothstep(.35,1.3,ripple-.07+.15*wind);
  float sky=refraction*refraction;
  vec3 dark=place<4.?vec3(.012,.153,.211):vec3(.056,.067,.148);
  vec3 foam=place<4.?vec3(.54,.91,.925):vec3(.943,.597,.543);
  vec3 under=mix(dark,foam,sky*.77+reflection*.154);
  vec3 scatter=mix(under,foam,wind*.19);
  float fresnel=clamp(density*(1.71+wind*.43),0.,1.);
  return mix(ocean,scatter,fresnel*fade*.91);
}

// Keep the narrow reflected rim and foam on the surface only. Rock faces
// and foliage retain a rigid projection even while a wave crosses the lens.
vec3 meniscus(vec3 ocean,vec3 air,vec2 pixel,float depth){
  float x=(pixel.x-.5)*(screen.x/screen.y);
  float h=pixel.y-surfaceLevel(x,seconds,depth);
  float n=noise(vec2(x*157.,pixel.y*268.+seconds*4.11));
  float wind=noise(vec2(x*33.+seconds*.83,seconds*.71));
  h+=(n-.5)*.0032;
  float width=max(.0006,1.15/screen.y);
  vec3 color=mix(ocean,air,smoothstep(-width,width,h));
  if(h>.06||h<-.16)return color;
  if(h<0.)color=underside(color,x,h,pixel.y,depth,wind);
  float crown=exp(-abs(h)/(.0011+wind*.002));
  float trough=exp(-abs(h+.012+wind*.008)*76.);
  float belt=exp(-abs(h+.006)*157.);
  float glints=pow(max(.0,sin((x+.05)*34.+wind*8.+seconds*1.34)),6.);
  vec3 reflection=place<4.?vec3(.96,.975,.86):vec3(1.,.69,.51);
  float bubbles=smoothstep(.73,.984,n);
  color=mix(color,vec3(.002,.113,.154),trough*.49);
  vec3 rim=place<4.?vec3(.082,.42,.46):vec3(.436,.212,.233);
  color=mix(color,rim,belt*(.42+.37*n));
  color+=reflection*(crown*(.098+.26*wind+.15*n)+.454*belt*glints);
  color+=vec3(.71,.96,1.)*trough*bubbles*.215;
  color+=reflection*exp(-abs(h-.003)*116.)*.14*wind;
  return mix(color,ocean,smoothstep(1.,1.078,depth*1.24-.12));
}
`;
