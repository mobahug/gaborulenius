import {
  BufferGeometry,
  Group,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  Points,
  Scene,
  ShaderMaterial,
} from "three";
import { random } from "../lib/math";

import { type Environment, commonGLSL } from "./core";
import { surface } from "./mesh";
import { waterY } from "./route";
import type { Resources } from "./resources";
import { lightingGLSL } from "./sun";

const flowGLSL = `
uniform float tier,spill,across;
varying vec2 st;
varying float flight;
varying vec3 vWorld;
`;
// Each crest is fixed to a ledge. Water leaves at a small forward speed,
// then accelerates under gravity. The texture travels on the same clock as
// the ballistic arc, with turbulence only towards the base of each curtain.
function falls(
  scene: Group,
  env: Environment,
  x: number,
  s: number,
  top: number,
  width: number,
  seed: number,
  res: Resources,
) {
  const drop = top - waterY;
  const foamMap = { value: res.get("aeration") };
  for (let tier = 0; tier < 3; tier++) {
    const sheet = surface(59, 48, (u, v) => [u, v, 0, u, v]);
    const shader = new ShaderMaterial({
      uniforms: {
        ...env,
        foamMap,
        tier: { value: tier },
        across: { value: width },
        spill: { value: drop },
      },
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader:
        commonGLSL +
        flowGLSL +
        `
        void main(){
          float t=seconds;
          st=uv;
          flight=uv.y*sqrt((spill+.33)/4.905);
          float source=uv.x*across;
          float a=noise(vec2(1.47*source,tier+1.93));
          float rip=noise(vec2(source*9.791+17.*tier,(flight-t)*4.265));
          float stream=noise(vec2(2.492*source,tier*.577+9.117));
          float gravity=4.905*flight*flight;
          float spray=smoothstep(.01,.743,uv.y);
          float dx=(uv.x-.5)*across*(1.+.037*tier+(.071+.042*tier)*spray);
          dx+=spray*(.072+.035*tier)*(sin(3.21*flight+6.6*a)+.773*rip);
          float forward=flight*(.473+.269*tier+.564*stream+.177*a);
          float dz=.12*tier-.064+.34*(a-.5)+forward+.172*(rip-.5)*spray;
          vec3 pos=vec3(dx,.134*(stream-.47)+.113*a+.069*rip-gravity,dz);
          vWorld=(modelMatrix*vec4(pos,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
        }
      `,
      fragmentShader:
        commonGLSL +
        flowGLSL +
        lightingGLSL +
        `
        uniform sampler2D foamMap;
        float aeration(vec2 st){
          // Overlap two sections along the time axis to suppress seams
          // when a new parcel is emitted at the lip.
          float weight=smoothstep(.258,.466,abs(fract(st.y)-.5));
          float a=texture2D(foamMap,st,.57).r;
          float b=texture2D(foamMap,st+vec2(.329,.5),.57).r;
          return mix(a,b,weight);
        }
        void main(){
          float v=st.y;
          float x=st.x*across;
          float t=seconds;
          // Consecutive parcels at the lip keep their spacing in time.
          // Gravity stretches each one into threads as it falls. Wide
          // channels line up across sheets, spray breaks up independently.
          float age=flight-t;
          float stepT=age*2.621;
          float breakup=smoothstep(.22,.96,v);
          float breaks=noise(vec2(1.09*x+24.,8.+t*.116));
          float bundle=noise(vec2(x*2.45,4.2+t*.114));
          float rib=noise(vec2(x*11.87,9.3+t*.208));
          float pulse=noise(vec2(x*5.87+17.*tier,stepT*2.29));
          float wander=noise(vec2(x*2.82,stepT*4.527+tier));
          float stream=x+(.018+.137*breakup)*(wander-.5);
          float rapid=noise(vec2(stream*17.86,stepT*6.92+2.617*rib+tier*41.));
          vec3 beads=texture2D(swell,vec2(stream*.417+tier*.334,age*.772+.008*pulse)).rgb;
          float wisp=noise(vec2(54.61*stream,stepT*18.31));
          float air=aeration(vec2(stream*.596+tier*.234+.043*rapid,-age*1.336+tier*.663));
          float streak=texture2D(foamMap,vec2(stream*.838+tier*.617,-age*.881),1.14).r;
          float volume=.293*bundle+.153*breaks+.126*rib+.131*pulse+.138*beads.r+.159*rapid;
          float loose=.39*air+.23*streak+.216*rapid+.164*wisp;
          float edge=smoothstep(.002,.102,min(st.x,1.-st.x)+(.037+breakup*.156)*(loose-.61));
          float hollow=smoothstep(.279,.621,.44*breaks+.331*bundle+.185*rib);
          float vapor=breakup*smoothstep(.349,.705,loose);
          float density=smoothstep(.203+tier*.101,.692+tier*.051,volume+.066*breakup+.28*(loose-.381));
          float alpha=edge*min(1.,(.29+.967*hollow)*density+.39*vapor+.153*smoothstep(.53,.757,air));
          float crest=1.-smoothstep(.005,.237,v);
          float exposed=shadow(vWorld,vec3(0.,.86,.42));
          float veil=smoothstep(.253+tier*.093,.791,volume+breakup*.045+.28*(loose-.35));
          vec3 deep=vec3(.109,.246,.246);
          vec3 foam=vec3(.859,.929,.904);
          vec3 color=mix(deep,foam,veil);
          float lit=.692+.172*breaks+.168*bundle+.132*pulse+.137*rapid;
          color=color*lit+.213*(air-.371)+.191*(streak-.336);
          color+=vec3(.228,.216,.204)*(crest+.27*beads.g+.245*breakup);
          color*=vec3(.933,.967,1.)+vec3(.226,.167,.089)*exposed;
          color=mix(color,vec3(.861,.914,.918),.167*breakup+.48*vapor);
          gl_FragColor=vec4(color,alpha);
        }
      `,
    });
    shader.forceSinglePass = true;
    const mesh = new Mesh(sheet, shader);
    mesh.frustumCulled = false;
    mesh.position.set(x, top, -s);
    mesh.renderOrder = 1 + tier;
    mesh.layers.set(1);
    scene.add(mesh);
  }
  // A low mound of churning foam at the impact line, with crests
  // travelling away from the curtain and back down to the pool surface.
  const churn = surface(110, 36, (u, v) => [u, v, 0, u, v]);
  const froth = new Mesh(
    churn,
    new ShaderMaterial({
      uniforms: { ...env, foamMap, across: { value: width } },
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader:
        commonGLSL +
        `
      uniform float across;
      varying vec3 vWorld;
      varying vec3 flow;
      void main(){
        float x=(uv.x-.5)*(1.13*across+2.7);
        float z=uv.y*3.58-1.42;
        float t=seconds;
        float elbow=length(vec2(max(0.,abs(x)-across*.47),z));
        vec2 st=vec2(1.46*x,elbow*1.324-t*1.863);
        float mass=noise(st);
        float movement=noise(st*2.85+.761*t);
        float envelope=1.-smoothstep(.072,1.63,elbow+.127- .378*mass);
        float swellUp=(.16+.38*mass+.25*movement);
        float y=(swellUp*envelope-.127)*(.799+.274*noise(vec2(x*3.815,t*5.)));
        vec4 v=modelMatrix*vec4(x,y,z,1.);
        vWorld=v.xyz;
        flow=vec3(envelope,movement,elbow);
        gl_Position=projectionMatrix*viewMatrix*v;
      }
    `,
      fragmentShader:
        commonGLSL +
        `
      varying vec3 vWorld,flow;
      uniform sampler2D foamMap;
      void main(){
        vec2 st=vec2(vWorld.x*.228,flow.z*.249-seconds*.338);
        float blobs=texture2D(swell,st).r;
        float flecks=texture2D(swell,st*4.38+vec2(.014,.274)*seconds).r;
        float lather=texture2D(foamMap,st*2.97+.07*blobs).r;
        float foam=.178*flow.y+.473*blobs+.316*flecks+.13*flow.x+.35*lather;
        float crest=smoothstep(.32,.89,foam);
        vec3 hue=mix(vec3(.283,.592,.582),vec3(.971,.979,.958),crest);
        float alpha=smoothstep(.22,.949,flow.x+foam*.573-.147)*(.64+.36*flecks);
        gl_FragColor=vec4(hue,alpha);
      }
    `,
    }),
  );
  froth.position.set(x, waterY, -s + 1.764);
  froth.material.forceSinglePass = true;
  froth.frustumCulled = false;
  froth.renderOrder = 5;
  froth.layers.set(1);
  scene.add(froth);
  const rand = random(seed);
  const position: number[] = [],
    randomness: number[] = [];
  for (let i = 0; i < 1671; i++) {
    position.push(x + (rand() - 0.5) * width, waterY + 0.058, -s + 1.38);
    randomness.push(rand(), rand(), rand(), i < 183 ? 1 : 0);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(position, 3));
  geo.setAttribute("randoms", new Float32BufferAttribute(randomness, 4));
  const effect = new Points(
    geo,
    new ShaderMaterial({
      uniforms: env,
      transparent: true,
      depthWrite: false,
      vertexShader:
        commonGLSL +
        `
      attribute vec4 randoms;
      varying vec3 mist;
      varying vec2 amount;
      uniform bool reflecting;
      void main(){
        float base=randoms.x;
        float vapor=randoms.w;
        float birth=fract(seconds*mix(1.94,.253,vapor)*(.82+.41*randoms.y)+base);
        float speed=.92+2.*randoms.z;
        float radius=randoms.y*6.283;
        vec3 p=position;
        p.x+=sin(radius)*birth*speed;
        p.z+=birth*speed*(.64+.81*cos(radius));
        p.y+=mix(4.*birth*(1.-birth)*(.231+randoms.z*1.05),birth*speed*(.67+randoms.y*.582),vapor);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float size=mix(.009+.062*randoms.z,.75+2.036*birth+1.419*base,vapor);
        float h=screen.y*(reflecting?.57:1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(h*size/(2.*lens.y*max(.25,-mv.z)),.92,256.);
        mist=vec3(.879,.984,.976)*(.797+.172*randoms.y);
        amount=vec2(vapor,sin(birth*3.14159265));
      }
    `,
      fragmentShader:
        commonGLSL +
        `
      varying vec3 mist;
      varying vec2 amount;
      void main(){
        vec2 st=gl_PointCoord*2.-1.;
        float r=dot(st,st);
        if(r>1.)discard;
        float puff=texture2D(swell,st*.167+vec2(.01,-.025)*seconds).r;
        float billow=smoothstep(.26,.703,puff);
        float grit=texture2D(swell,st*.552+vec2(.017,-.071)*seconds).r;
        float intensity=mix(.538*exp(-r*5.61),(.041+.097*billow)*(.37+.91*grit)*exp(-r*3.9),amount.x);
        gl_FragColor=vec4(mist,intensity*amount.y);
      }
    `,
    }),
  );
  effect.renderOrder = 7;
  effect.layers.set(1);
  effect.frustumCulled = false;
  scene.add(effect);
}

export function cascades(scene: Scene, env: Environment, res: Resources) {
  const gorge = new Group(),
    lagoon = new Group();
  falls(gorge, env, 6.78, 24.273, 6.53, 3.83, 195, res);
  falls(lagoon, env, 5.3, 65, 6.12, 6.36, 131, res);
  falls(lagoon, env, -5.65, 66.94, 3.91, 2.3, 367, res);
  scene.add(gorge, lagoon);
  // The crest of the trail blocks the lagoon until midway across the
  // span. Once past the first curtain it is behind both camera views.
  return (s: number) => {
    gorge.visible = s < 27.7;
    lagoon.visible = s > 0.72;
  };
}
