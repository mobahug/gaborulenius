import { DoubleSide, ShaderMaterial } from "three";
import type { Resources } from "./resources";
import { commonGLSL, detailGLSL, type Environment } from "./core";
import { lightingGLSL } from "./sun";

export function wood(env: Environment, res: Resources) {
  return new ShaderMaterial({
    name: "timber",
    uniforms: {
      ...env,
      trunk: { value: res.get("bark") },
      grain: { value: res.get("bark-n") },
      palm: { value: res.get("palm") },
      palmN: { value: res.get("palm-n") },
      coat: { value: res.get("moss") },
    },
    side: DoubleSide,
    vertexColors: true,
    vertexShader: `
      attribute float kind;
      varying vec3 vWorld,vTint,vN;
      varying float part;
      varying vec2 coord;
      void main(){
        vec4 v=modelMatrix*vec4(position,1.);
        vWorld=v.xyz;vTint=color;part=kind;
        vN=normalize(mat3(modelMatrix)*normal);coord=uv;
        gl_Position=projectionMatrix*viewMatrix*v;
      }`,
    fragmentShader:
      commonGLSL +
      detailGLSL +
      lightingGLSL +
      `
      varying vec3 vWorld,vTint,vN;
      varying float part;
      varying vec2 coord;
      uniform sampler2D trunk,grain,palm,palmN,coat;
      void main(){
        if(baking){gl_FragColor=vec4(0.);return;}
        if(reflecting&&vWorld.y< -5.368)discard;
        vec3 n=normalize(vN);
        vec2 st=coord;
        vec3 p=vWorld;
        vec3 bark=texture2D(trunk,st).rgb;
        if(reflecting){gl_FragColor=vec4(bark*(.539-.319*dark)*vTint,1.);return;}
        vec3 tex=texture2D(grain,st).rgb;
        if(part>.55&&part<1.46){
          bark=texture2D(palm,st).rgb;
          tex=texture2D(palmN,st).rgb;
        }
        n=unpackNormal(p,n,st,tex,.74);
        float micro=noise(st*89.16);
        vec3 c=bark*vTint*(.957+.27*micro);
        float ao=.764+.239*n.y;
        if(part<.5||part>1.5){
          vec2 uv=p.xz*1.17+p.y*vec2(.892,.418);
          vec3 moss=texture2D(coat,uv).rgb;
          float shade=fbm(uv*1.484);
          c=mix(c,moss*vec3(.554,.853,.357),smoothstep(.425,.777,shade+.136*micro+.24*n.y));
        }
        vec3 color=directDay(c,n,p,.297,ao,.032);
        gl_FragColor=vec4(color,1.);
      }
    `,
  });
}
