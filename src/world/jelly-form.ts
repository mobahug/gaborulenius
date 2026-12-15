import { BufferGeometry, Float32BufferAttribute, Sphere, Vector3 } from "three";
import { random } from "../lib/math";

// An open, pleated bell, four frilled oral arms and fine peripheral tentacles.
// Pulse travels from the apex through the bell rim and down each filament.
export function jellyGeometry(close: boolean, form: number) {
  const rand = random(1034 + 733 * form);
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
  const tau = Math.PI * 2;
  surface(close ? 156 : 84, close ? 31 : 17, (u, v) => [u * tau, v, 0]);
  const fringe = form === 0 ? (close ? 32 : 22) : form === 1 ? 78 : 35;
  for (let i = 0; i < fringe; i++) {
    const length = [
      0.74 + 0.642 * rand(),
      0.055 + 0.064 * rand(),
      0.083 + 0.177 * rand(),
    ][form];
    const side = ((i + 0.28 * rand()) * tau) / fringe;
    const thickness = (0.012 + 0.009 * rand()) * (form === 1 ? 0.654 : 1);
    surface(1, form === 0 ? (close ? 53 : 21) : 6, (u, v) => [
      side + (u - 0.5) * thickness * (1 - 0.694 * v),
      v * length,
      1,
    ]);
  }
  const arms = form === 2 ? 8 : 4;
  for (let i = 0; i < arms; i++) {
    const length =
      (form === 0 ? 0.97 : form === 1 ? 0.341 : 0.514) * (0.84 + 0.31 * rand());
    surface(close ? 8 : 4, close ? 125 : form === 2 ? 37 : 52, (u, v) => [
      (i * tau) / arms,
      v * length,
      2 + u,
    ]);
  }
  // Folded, horseshoe-shaped structures inside the clear moon bell.
  if (form === 1)
    for (let i = 0; i < 4; i++) {
      surface(3, 29, (u, v) => [i * tau * 0.25, v, 4 + u]);
    }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(coords, 3));
  geo.setIndex(indexes);
  // Positions encode angles and curve parameters. Sort transparent bells
  // by the centre of their actual swim envelope, including trailing arms.
  geo.boundingSphere = new Sphere(
    new Vector3(0, form === 0 ? -0.761 : -0.334, 0),
    form === 0 ? 1.55 : 1.04,
  );
  return geo;
}

export const jellyVertex = `
  uniform float time,form,tint;
  varying vec3 uvw,local;
  varying float glow,film;
  float compress(float lag){
    float t=fract((time-lag)*.159154943);
    return smoothstep(.0,.32,t)-smoothstep(.34,.85,t);
  }
  // Each filament starts on the actual contracting margin of the bell.
  vec2 dome(float a,float v,float pulse) {
    float edge=pow(v,5.);
    float ribs=form<.5?16.:form<1.5?8.:12.;
    float arc=form<.5?1.818:form<1.5?1.637:2.129;
    float height=form<.5?.291:form<1.5?.196:.321;
    float rim=sin(ribs*a+tint)+.326*sin(3.*ribs*a+v);
    // The thin skirt closes faster than the crown and curls under
    // briefly as the surrounding water slows the rim.
    float cup=arc*v+.164*pulse*edge;
    float r=(.389-(.036+.047*v)*pulse)*sin(cup)*(.984+.021*rim*v);
    float y=cos(cup)*(height+.052*pulse)+.011*rim*v*v+.023*pulse;
    y-=.014*edge*pulse;
    return vec2(r,y);
  }
  void main(){
    float a=position.x;
    float v=position.y;
    float r,y;
    uvw=position;
    film=0.;
    float lag=.721+.098*sin(tint);
    if(position.z==0.){
      float pulse=compress(v*lag);
      vec2 shape=dome(a,v,pulse);
      r=shape.x;y=shape.y;
      // The clear outer skin catches a grazing reflection over the canals.
      vec2 derivative=dome(a,v+.004,pulse)-shape;
      vec3 n=normalize(mat3(modelMatrix)*vec3(-cos(a)*derivative.y,derivative.x,-sin(a)*derivative.y));
      vec3 eye=normalize(cameraPosition-(modelMatrix*vec4(r*cos(a),y,r*sin(a),1.)).xyz);
      film=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
      glow=.087+.037*pow(max(0.,cos(16.*a)),5.)+.191*pow(v,13.);
    }else if(position.z==1.){
      float pulse=compress(lag+4.2*v);
      vec2 edge=dome(a,1.,pulse);
      r=edge.x*exp(-v*(1.09-.13*pulse));
      y=edge.y-v*1.22;
      r+=(.034*sin(v*13.+a*3.-time*.753)+.023*sin(13.*v-time*1.14+tint))*smoothstep(.0,.24,v);
      glow=(.52+.22*sin(a*22.))*(1.-smoothstep(.04,1.08,v));
    }else if(position.z>3.5){
      float th=mix(.578,5.705,v);
      float band=position.z-4.;
      float pulse=compress(.36);
      float radius=(.061+.028*band)*(1.-.082*pulse);
      vec2 arc=vec2(.137*(1.-.081*pulse)-radius*cos(th),radius*sin(th));
      r=length(arc);
      a+=atan(arc.y,arc.x);
      y=.117+.042*pulse-.12*r+.016*sin(th)+.022*band;
      glow=(.212+.041*sin(th*22.))*(.831+band*.43);
    }else{
      float w=position.z-2.;
      float twist=compress(.67+v*2.);
      float knot=sin(27.*v+3.*w+tint);
      float phaseArm=89.*v+a+time*.776+knot;
      float nodule=smoothstep(.22,.39,v)*(1.-smoothstep(.41,.598,v));
      a+=v*(form>1.5?1.8:3.7)+.311*sin(7.*v-time+a)+.21*w*sin(phaseArm);
      float fold=cos(phaseArm+.75*w);
      float width=form>1.5?.115+.083*nodule:form<.5?.196:.134;
      float keel=form>1.5?.072:.022;
      r=(keel+width*w+.049*w*fold)*(1.-.123*twist)*exp(-v*(form>1.5?.66:1.152));
      y=.068-v*1.37+.027*cos(time-4.*v)+.028*w*fold;
      glow=(.136+.216*w*w+.057*fold)*(1.-smoothstep(.316,1.08,v));
      if(form>1.5)glow*=.681+.514*nodule;
    }
    vec3 b=vec3(r*cos(a),y,r*sin(a));
    float tail=max(0.,-y-.131);
    b.x+=tail*.216*sin(-y*3.-time*.6)+tail*.066*sin(11.*y+a+time*.61);
    b.z+=tail*.153*cos(y*3.-time*.38+tint);
    local=b;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(b,1.);
  }`;
export const jellyFragment = `
  varying vec3 uvw,local;
  varying float glow,film;
  uniform float alpha,time,charge,tint,form;
  uniform vec4 stimulus;
  float hash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*.1031);
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  void main(){
    float shade=.5+.5*cos(tint);
    vec3 cool=mix(vec3(.414,.426,1.103),vec3(.066,.931,1.117),shade);
    vec3 warm=mix(vec3(.865,.347,.752),vec3(1.057,.547,.276),shade);
    vec3 c=form>1.5?mix(warm,cool,.325):form>.5?mix(cool,vec3(.616,.971,.976),.457):mix(cool,vec3(.648,.327,1.),.354);
    float light=glow;
    float absorption=.034;
    float a=uvw.x,v=uvw.y;
    if(uvw.z<.5){
      float arc=(form<.5?16.:form<1.5?8.:12.)*a+.151*sin(v*28.+sin(a*16.))+tint;
      float rib=pow(max(0.,cos(arc)),78.);
      float fork=pow(max(0.,cos(arc*2.+v*.83)),32.)*smoothstep(.2,.8,v);
      float line=pow(max(0.,cos(arc*4.+sin(v*26.))),8.)*smoothstep(.81,1.,v);
      vec2 cell=vec2(57.*a,44.*v);
      float spot=hash(floor(cell));
      vec2 q=fract(cell)-.5;
      float dots=exp(-dot(q,q)*17.)*smoothstep(.44,.94,spot)*(form>1.5?1.:.101);
      float pulse=exp(-abs(fract(time*.159-v*.64)-.5)*15.);
      float fine=1.-smoothstep(.166,2.51,fwidth(arc));
      light+=(rib*.184+fork*.126+line*.234+dots*.79)*(.641+.491*pulse)*smoothstep(.05,.4,v)*fine;
      light+= .346*smoothstep(.967,1.,v)+.413*film+.078*exp(-abs(v-.76)*9.);
      float petals=.284+.126*cos(4.*a+.32*sin(4.*a));
      float fold=1.-smoothstep(.0,.052,abs(petals-v));
      c=mix(c,vec3(.959,.56,.694),fold*.306);
      light+=.103*fold*(form==1.?0.:1.);
      absorption=.071+.126*film+.094*fold+.055*fork;
      c+=vec3(.527,.327,.072)*(dots+rib*.23+smoothstep(.926,1.,v));
    }else if(uvw.z>3.5){
      c=mix(vec3(1.,.701,.644),vec3(.914,.602,.928),shade);
      absorption=.16;
    }else if(uvw.z>1.5){
      float edge=smoothstep(.84,1.,uvw.z-2.);
      c=mix(c,form<.5?vec3(.989,.637,.525):vec3(.763,.617,.986),.357+.174*sin(6.*v+time*.342));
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
