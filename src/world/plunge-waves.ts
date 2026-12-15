import { smooth } from "../lib/math";
import { gorge, lagoon, parcel, ribbon, type River } from "./cascade-profile";
import { waterY } from "./route";

// The fast channels carry more momentum. Centre the pressure field on
// their actual landings, not the midpoint of the lip above them.
function impact(river: River, reach: number, power: number, stretch: number) {
  let x = 0,
    z = 0,
    total = 0;
  for (const channel of river) {
    const at = parcel(ribbon(channel, 0.5), 1);
    const weight =
      channel.width * channel.flow * Math.sqrt(channel.lip - channel.base);
    x += weight * at.x;
    z += weight * at.z;
    total += weight;
  }
  return { x: x / total, z: z / total, reach, power, stretch };
}

export const impacts = [
  impact(
    lagoon.filter((c) => c.x > 0),
    12.8,
    1,
    0.654,
  ),
  impact(
    lagoon.filter((c) => c.x < 0 && c.base === waterY),
    9.2,
    0.683,
    0.81,
  ),
  impact(gorge, 9.43, 0.816, 0.761),
];

export function surgeHeight(x: number, z: number, t: number) {
  let h = 0;
  for (const site of impacts) {
    const u = (x - site.x) * site.stretch,
      v = z - site.z;
    const r2 = u * u + v * v + 0.16;
    if (r2 >= site.reach * site.reach) continue;
    const r = Math.sqrt(r2);
    h +=
      site.power *
      (1 - smooth(0.59, site.reach, r)) *
      (0.047 * Math.sin(2.84 * r - 5.276 * t) +
        0.019 * Math.sin(4.79 * r - 6.854 * t));
  }
  return h;
}

// Two wave trains travelling at different phase speeds. Pass the slopes
// to the water shader along with the height, once per grid vertex.
export const surgeGLSL = `
varying vec4 vImpact;
vec4 surgeAt(vec2 delta,float reach,float power,float stretch){
 vec2 u=delta*vec2(stretch,1.);
 float d2=dot(u,u)+.16;
 if(d2>=reach*reach)return vec4(0.);
 float r=sqrt(d2);
 float fading=power*(1.-smoothstep(.59,reach,r));
 vec2 phase=vec2(2.84,4.79)*r-vec2(5.276,6.854)*seconds;
 float y=dot(vec2(.047,.019),sin(phase))*fading;
 float slope=dot(vec2(.047*2.84,.019*4.79),cos(phase))*fading;
 float white=(1.-smoothstep(.43,reach*.642,r))*power;
 return vec4(y,slope*u*vec2(stretch,1.)/r,white);
}
float plunge(vec2 p){
 vImpact=vec4(0.);
 if(dark<.5){
 ${impacts.map((s) => `vImpact+=surgeAt(p-vec2(${s.x},${s.z}),${s.reach},${s.power.toFixed(3)},${s.stretch});`).join("\n ")}
 }
 return vImpact.x;
}`;
