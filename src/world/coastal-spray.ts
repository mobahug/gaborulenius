import {
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
  Vector4,
} from "three";
import { random } from "../lib/math";
import { commonGLSL, type Environment } from "./core";
import { waterY } from "./route";

// The impact fans and the ripples share the same position and clock.
// The nose breaks the surface just before the centre of mass crosses.
const lead = 0.118;
export const coastalWakeGLSL = `
uniform vec4 breakers[4],whaleWake;
void coastalWake(vec2 coord,inout vec2 gradient,inout float splash){
  // Expanding rings originate at the two points where each
  // dolphin cuts through the surface, then disperse into swell.
  for(int i=0;i<4;i++){
    vec4 cut=breakers[i];
    float age=cut.z+(i%2==1?${lead}:0.);
    if(age<.0||abs(cut.w)<.01)continue;
    vec2 d=coord-cut.xy;
    d.x-=sign(cut.w)*.58*age;
    d.y*=1.26;
    float radius=length(d);
    float edge=radius-age*1.771;
    float strength=abs(cut.w)*smoothstep(.0,.121,age)*(1.-smoothstep(.0,3.21,age));
    gradient+=strength*.327*cos(edge*11.)*exp(-abs(edge)*1.62)*d/max(.01,radius);
    splash+=strength*(1.-smoothstep(.087,.697+age*.534,abs(edge)))*1.172;
  }
  // Water piles up ahead of the whale, then spreads along both flanks.
  // Use the vent as the origin so the bow wave follows the moving rig.
  if(whaleWake.w>.0){
    vec2 d=coord-whaleWake.xy;
    float course=sign(whaleWake.z);
    float aft=1.94-d.x*course;
    float wash=whaleWake.w*(1.-smoothstep(3.,10.,aft))*smoothstep(-.44,1.1,aft);
    float edge=abs(d.y)-(.4+.26*aft);
    float crest=wash*exp(-abs(edge)*1.69);
    gradient+=vec2(.26*course,sign(d.y))*.237*crest*cos(5.43*edge);
    splash+=crest*(.86+.44*cos(1.63*aft));
  }
}
`;

// The dolphin's two surface crossings each throw a fan of droplets.
// The blow is carried downwind from the nostrils, not the waterline.
export function coastalSpray(env: Environment) {
  const breath = new Vector4();
  const geometry = new BufferGeometry(),
    rand = random(761),
    particles = [];
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < (i === 4 ? 486 : 203); j++) {
      particles.push(i, rand(), rand(), rand());
    }
  }
  geometry.setAttribute("sampleData", new Float32BufferAttribute(particles, 4));
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(new Float32Array((particles.length * 3) / 4), 3),
  );
  const material = new ShaderMaterial({
    uniforms: { ...env, breath: { value: breath } },
    transparent: true,
    depthWrite: false,
    vertexShader:
      commonGLSL +
      `
    attribute vec4 sampleData;
    uniform vec4 breakers[4],breath;
    uniform vec4 whaleWake;
    varying float opacity,mist;
    void main(){
      vec3 s=sampleData.yzw;
      int i=int(sampleData.x);
      float a=6.283*s.x;
      vec2 side=vec2(cos(a),sin(a));
      float size;
      vec3 p;
      if(i==4){
        float age=breath.w-.716*s.z;
        if(age<0.||age>2.43){gl_Position=vec4(4.,2.,2.,2.);return;}
        // Emit at the vent as it moves. The first vapour rises highest,
        // then the weaker trailing breath broadens and drifts downwind.
        float rise=1.-exp(-2.731*age);
        float scatter=fract(27.316*s.y);
        float strength=1.-smoothstep(.16,1.1,s.z);
        p=breath.xyz;
        p.x-=whaleWake.z*age;
        p.xz+=side*(.041+.536*rise+.604*age)*sqrt(s.y);
        p.x+=age*(.317+.518*age);
        if(scatter<.74){
          float height=.82+strength*(2.263+1.233*scatter)+.442*sin(a*3.);
          p.y+=height*rise-.112*age*age+.359*s.y*rise;
          opacity=.147*(1.-smoothstep(.116,2.38,age))*(1.-.55*s.y);
          size=(.365+.593*scatter)*(.198+1.17*rise+.481*age);
          mist=1.;
        }else{
          // The heaviest droplets separate from the cloud and fall back.
          float v=2.46+4.573*strength-1.947*s.y;
          p.y+=v*age-4.905*age*age;
          opacity=.424*smoothstep(.0,.41,p.y-(${waterY}));
          size=.033+.074*s.y;
          mist=.32;
        }
      }else{
        vec4 hit=breakers[i];
        float entry=mod(sampleData.x,2.);
        float age=hit.z+${lead}*entry-.213*s.z;
        float force=abs(hit.w);
        if(force<.1||age<0.||age>1.3){gl_Position=vec4(4.,2.,2.,2.);return;}
        float path=age*force;
        vec2 shift=side*(.071+s.y*(.168+path*1.821));
        float travel=mix(1.93,1.04,entry);
        p.xz=hit.xy+shift+vec2(sign(hit.w)*path*travel,0.);
        float v=1.52+2.91*s.z-.731*s.y;
        p.y=${waterY}+.023+v*path-4.905*age*age;
        opacity=.603*smoothstep(-.044,.076,p.y-(${waterY}));
        size=.026+.048*s.z+.093*(1.-smoothstep(.0,.381,s.y));
        mist=.874*(1.-s.y);
      }
      vec4 view=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*view;
      gl_PointSize=clamp(screen.y*size/(2.*lens.y*max(-view.z,.5)),1.,67.);
    }`,
    fragmentShader: `
    varying float opacity,mist;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      float r=dot(q,q);
      if(r>1.) discard;
      float alpha=opacity*mix(1.-smoothstep(.11,.95,r),exp(-3.59*r),mist);
      gl_FragColor=vec4(mix(vec3(.976,.706,.584),vec3(1.,.823,.702),mist),alpha);
    }`,
  });
  const spray = new Points(geometry, material);
  spray.visible = false;
  spray.frustumCulled = false;
  spray.renderOrder = 12;
  return { breath, spray };
}
