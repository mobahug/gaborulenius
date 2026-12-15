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
    varying float opacity,mist;
    void main(){
      vec3 s=sampleData.yzw;
      int i=int(sampleData.x);
      float a=6.283*s.x;
      vec2 side=vec2(cos(a),sin(a));
      float size;
      vec3 p;
      if(i==4){
        float age=breath.w-.517*s.z;
        if(age<0.||age>2.71){gl_Position=vec4(2.);gl_Position.x=4.;return;}
        float rise=1.-exp(-1.979*age);
        float jet=sign(s.x-.5);
        p=breath.xyz;
        p.y+=(1.231+1.726*s.z+1.68*s.y)*rise-.181*age*age;
        p.xz+=side*(.052+.405*rise+.373*age)*s.y;
        p.x+=.181*jet*rise+.518*age*age;
        opacity=.114*(1.-smoothstep(.172,2.37,age))*(1.-.41*s.y);
        size=(.253+.617*s.y)*(.212+1.42*rise+.419*age);
        mist=1.;
      }else{
        vec4 hit=breakers[i];
        float age=hit.z-.171*s.z;
        float force=abs(hit.w);
        if(force<.1||age<0.||age>1.3){gl_Position=vec4(4.,2.,2.,2.);return;}
        float path=age*force;
        vec2 shift=side*(.129+s.y*(.278+path*2.514));
        p.xz=hit.xy+shift+vec2(sign(hit.w)*path*1.58,0.);
        float v=1.81+3.157*s.z-.834*s.y;
        p.y=${waterY}+.023+v*path-4.905*age*age;
        opacity=.731*smoothstep(-.044,.076,p.y-(${waterY}));
        size=.027+.031*s.z+.132*(1.-smoothstep(.0,.471,s.y));
        mist=.541*(1.-s.y);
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
