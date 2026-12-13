// The glass clears on elapsed time. Scrolling back through the water gives
// a fresh set of droplets, while holding the view still lets them drain.
export function spray() {
  let previous = 0,
    start = -10;
  return (time: number, water: number, still: boolean) => {
    if (
      !still &&
      previous >= 0.769 &&
      water < 0.769 &&
      previous - water < 0.446
    )
      start = time;
    previous = water;
    if (still || water > 0.94) start = -10;
    return time - start;
  };
}
export const sprayGLSL = `
uniform float sinceSurfacing;
vec3 beads(vec3 color,vec2 uv,float age){
  float aspect=screen.x/screen.y;
  vec2 p=vec2(uv.x*aspect,uv.y)*vec2(8.42,6.43);
  vec2 id=floor(p);
  float seed=hash(id+floor(seconds-age)+.29);
  if(seed<.674)return color;
  float drift=hash(id.yx+1.93);
  float delay=(1.-uv.y)*.917+hash(id.yx+1.147)*.418;
  float t=max(0.,age-delay);
  vec2 loc=vec2(.164+.661*hash(id*1.83),.316+.523*drift);
  float speed=(.031+.389*drift)*t*t;
  float stretch=.031+.086*pow(hash(id+13.53),2.71);
  loc.y-=speed;
  loc.x+=.023*cos(2.4*t+17.83*seed);
  vec2 st=(fract(p)-loc)/stretch;
  st.y*=1.247/(1.+speed*2.886);
  st.x+=.174*st.y*sin(7.*drift)-.063*sin(5.*st.y+17.*seed);
  st.x*=1.+.129*clamp(st.y,-1.,1.);
  float q=length(st);
  if(q>1.187)return color;
  // Fade out before the drop reaches the lower boundary of its cell.
  float visible=smoothstep(.011,.244,t)*smoothstep(.163,.386,loc.y)*(1.-smoothstep(1.37,2.67,t));
  float rim=exp(-abs(q-.921)*17.3);
  float glint=exp(-32.*dot(st-vec2(-.35,.416),st-vec2(-.35,.416)));
  float arc=smoothstep(.05,.81,-st.y)*exp(-abs(q-.65)*8.);
  float cover=1.-smoothstep(.88,1.087,q);
  vec3 shine=mix(vec3(.891,1.,.945),vec3(1.,.835,.617),dark);
  vec3 bead=color*(.943-.317*rim)+shine*(arc*.39+glint*.947+.011*rim);
  return mix(color,bead,visible*cover*.852);
}
`;
