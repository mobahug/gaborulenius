import { mod, smooth } from "../lib/math";

// Every few seconds a gust runs up the valley towards the visitor. Leaves,
// shaken litter and resting butterflies read the same travelling front, so
// it can be followed by eye from the far crowns to the ferns by the path.
export const gustPeriod = 13;
const speed = 5.2;

// Seconds since the latest front reached a point, and how hard it blows.
export function front(time: number, x: number, y: number, z: number) {
  const arrival = time - z / speed + 0.32 * Math.sin(x * 0.53 + y * 0.4);
  const age = mod(arrival, gustPeriod);
  const count = Math.round((arrival - age) / gustPeriod);
  return { age, strength: 0.5 + 0.5 * mod(count * 0.618034, 1) };
}
export function gust(time: number, x: number, y: number, z: number) {
  const { age, strength } = front(time, x, y, z);
  return strength * smooth(0, 0.9, age) * (1 - smooth(1.4, 5.2, age));
}

export const gustGLSL = `
float gust(vec3 p,float t){
  float u=(t-p.z/${speed}+.32*sin(p.x*.53+p.y*.4))/${gustPeriod}.;
  float n=floor(u),age=(u-n)*${gustPeriod}.;
  return (.5+.5*fract(n*.618034))*smoothstep(0.,.9,age)*(1.-smoothstep(1.4,5.2,age));
}
`;

// One long swell rolls over the whole reef. Everything rooted there leans
// with the same water, a little later the further down the channel it grows.
export function surge(time: number, x: number, z: number) {
  const phase = time * 0.86 + x * 0.31 + z * 0.24;
  return Math.sin(phase) + 0.24 * Math.sin(2 * phase + 0.6);
}
export const surgeGLSL = `
float surge(vec2 p,float t){
  float phase=t*.86+p.x*.31+p.y*.24;
  return sin(phase)+.24*sin(2.*phase+.6);
}
`;
