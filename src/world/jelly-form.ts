import { BufferGeometry, Float32BufferAttribute, Sphere, Vector3 } from "three";
import { random } from "../lib/math";

// An open, pleated bell, four frilled oral arms and fine peripheral tentacles.
// Pulse travels from the apex through the bell rim and down each filament.
export function jellyGeometry(close: boolean) {
  const rand = random(1034);
  const coords: number[] = [],
    indexes: number[] = [];
  function surface(
    n: number,
    m: number,
    fn: (x: number, y: number) => number[],
  ) {
    const first = coords.length / 3;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        coords.push(...fn(i / n, j / m));
        const q = first + i * (m + 1) + j;
        if (i < n && j < m)
          indexes.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1);
      }
  }
  surface(close ? 160 : 90, close ? 34 : 19, (u, v) => [u * Math.PI * 2, v, 0]);
  for (let i = 0; i < (close ? 42 : 27); i++) {
    const length = 0.53 + rand() * 0.65;
    const side = rand() * 6.28;
    surface(1, close ? 56 : 26, (u, v) => [
      side + (u - 0.5) * (0.008 + rand() * 0.009),
      v * length,
      1,
    ]);
  }
  for (let i = 0; i < 4; i++) {
    const length = 0.65 + rand() * 0.32;
    surface(close ? 7 : 4, close ? 142 : 59, (u, v) => [
      i * Math.PI * 0.5,
      v * length,
      2 + u,
    ]);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(coords, 3));
  geo.setIndex(indexes);
  // Positions encode angles and curve parameters. Sort transparent bells
  // by the centre of their actual swim envelope, including trailing arms.
  geo.boundingSphere = new Sphere(new Vector3(0, -0.52, 0), 1.44);
  return geo;
}

export const jellyVertex = `
  uniform float time;
  varying vec3 uvw,local;
  varying float glow,film;
  float compress(float lag){
    float t=fract((time-lag)*.159154943);
    return smoothstep(.0,.32,t)-smoothstep(.34,.85,t);
  }
  // Each filament starts on the actual contracting margin of the bell.
  vec2 dome(float a,float v,float pulse) {
    float edge=pow(v,5.);
    float r=(.389-.078*pulse)*sin(v*1.85)*(.988+.023*sin(14.*a)*v+.01*sin(42.*a+v)*edge);
    float y=cos(v*1.85)*(.289+.052*pulse)+.015*sin(14.*a)*v*v+.004*sin(42.*a)*edge;
    y-=.053*edge*pulse;
    return vec2(r,y);
  }
  void main(){
    float a=position.x;
    float v=position.y;
    float r,y;
    uvw=position;
    film=0.;
    if(position.z==0.){
      float pulse=compress(v*.68);
      vec2 shape=dome(a,v,pulse);
      r=shape.x;y=shape.y;
      // The clear outer skin catches a grazing reflection over the canals.
      vec3 n=normalize(mat3(modelMatrix)*vec3(cos(a)*sin(v*1.85),cos(v*1.85)*1.13,sin(a)*sin(v*1.85)));
      vec3 eye=normalize(cameraPosition-(modelMatrix*vec4(r*cos(a),y,r*sin(a),1.)).xyz);
      film=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
      glow=.102+.132*pow(max(0.,cos(14.*a)),5.)+.284*pow(v,13.);
    }else if(position.z==1.){
      float pulse=compress(.68+4.2*v);
      vec2 edge=dome(a,1.,pulse);
      r=edge.x*exp(-v*(1.09-.13*pulse));
      y=edge.y-v*1.22;
      r+=.022*sin(v*14.+a*4.+time*.85)*smoothstep(.0,.21,v);
      glow=(.52+.22*sin(a*22.))*(1.-smoothstep(.04,1.08,v));
    }else{
      float w=position.z-2.;
      float phaseArm=100.*v+a+time*1.12+sin(25.*v+3.*w);
      a+=v*4.8+.28*sin(7.*v+time+a)+.21*w*sin(phaseArm);
      float fold=cos(phaseArm+.75*w);
      r=(.017+.131*w+.046*w*fold)*exp(-v*1.92);
      y=.095-v*1.35+.026*cos(time-4.*v)+.024*w*fold;
      glow=(.09+.13*w*w+.05*fold)*(1.-smoothstep(.22,.91,v));
    }
    vec3 b=vec3(r*cos(a),y,r*sin(a));
    float tail=max(0.,-y-.086);
    b.x+=tail*.216*sin(-y*3.-time*.6)+tail*.066*sin(11.*y+a+time*.61);
    b.z+=tail*.13*cos(y*3.-time*.38);
    local=b;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(b,1.);
  }`;
export const jellyFragment = `
  varying vec3 uvw,local;
  varying float glow,film;
  uniform float alpha,time,charge,tint;
  uniform vec4 stimulus;
  float hash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*.1031);
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  void main(){
    vec3 c=mix(vec3(.39,.36,.95),vec3(.18,.92,1.),sin(uvw.x*2.+time*.18+tint)*.38+.5);
    float light=glow;
    float absorption=.034;
    float a=uvw.x,v=uvw.y;
    if(uvw.z<.5){
      float arc=a*14.+.13*sin(v*33.+sin(a*25.));
      float rib=pow(max(0.,cos(arc)),78.);
      float fork=pow(max(0.,cos(arc*2.+v*.83)),32.)*smoothstep(.2,.8,v);
      float line=pow(max(0.,cos(arc*4.+sin(v*26.))),8.)*smoothstep(.81,1.,v);
      vec2 cell=vec2(57.*a,44.*v);
      float spot=hash(floor(cell));
      vec2 q=fract(cell)-.5;
      float dots=exp(-dot(q,q)*22.)*smoothstep(.44,.94,spot);
      float pulse=exp(-abs(fract(time*.159-v*.64)-.5)*15.);
      light+=(rib*.33+fork*.138+line*.25+dots*.62)*(.68+.74*pulse)*smoothstep(.05,.4,v);
      light+=.32*smoothstep(.972,1.,v)+.27*film;
      float petals=.284+.126*cos(4.*a+.32*sin(4.*a));
      float fold=1.-smoothstep(.0,.052,abs(petals-v));
      c=mix(c,vec3(.959,.56,.694),fold*.306);
      light+=.103*fold;
      absorption=.071+.126*film+.094*fold+.055*fork;
      c+=vec3(.45,.32,.11)*(dots+rib*.23+smoothstep(.926,1.,v));
    }else if(uvw.z>1.5){
      float edge=smoothstep(.84,1.,uvw.z-2.);
      c=mix(vec3(.47,.36,1.),vec3(.93,.51,.84),.5+.5*sin(6.*v+time*.34));
      light*=.66+.86*edge;
      absorption=.089+.056*edge;
    }
    // The bell shades its own frill and the roots of the trailing arms.
    // The light from an excited nerve pulse travels through that shadow.
    if(uvw.z>.5){
      float overhang=1.-smoothstep(.162,.427,length(local.xz));
      float shelter=smoothstep(-.516,.082,local.y);
      light*=1.-shelter*(.136+.283*overhang);
    }
    float pulse=smoothstep(.35,1.,.51+.49*sin(time*2.39-v*7.));
    c=mix(c,vec3(.136,.897,1.),charge*pulse*.745);
    // A single travelling wash of light reaches the outer tentacles last.
    float diff=length(local-stimulus.xyz)-1.21*stimulus.w;
    float wave=1.-smoothstep(.021,.184,abs(diff));
    c=mix(c,vec3(.37,.941,1.),wave*.81);
    float emission=alpha*light*(1.+.62*wave+charge*(.361+.391*pulse));
    gl_FragColor=vec4(c*emission,alpha*absorption);
  }`;
