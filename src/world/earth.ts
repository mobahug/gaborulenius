import { coverFragment } from "./detail";
import { DoubleSide, FrontSide, ShaderMaterial } from "three";
import type { Resources, Specimen } from "./resources";
import {
  commonGLSL,
  detailGLSL,
  triplanarGLSL,
  type Environment,
} from "./core";
import { placeGLSL } from "./instances";
import { lightingGLSL } from "./sun";

export const vRock =
  placeGLSL +
  `
varying vec3 vWorld,vTint,vN;
varying vec2 coord;
void main(){
  vec3 vertex=position;
  #ifdef ROOTS
    // Bury the open ends of the soil scan below the surrounding bank.
    vertex.y-=1.51*smoothstep(.64,.99,length(vertex.xz*vec2(.983,.783)));
  #endif
  vec4 v=worldPoint(vertex);
  vWorld=v.xyz;vTint=tint();vN=worldNormal(normal);coord=uv;
  gl_Position=projectionMatrix*viewMatrix*v;
}`;
type Surface = "ground" | "stone" | "face" | "roots";

export function earth(
  env: Environment,
  res: Resources,
  kind: Surface,
  scan?: Specimen,
) {
  return new ShaderMaterial({
    name: "geology",
    uniforms: {
      ...env,
      rock: { value: scan?.color ?? res.get("cliff") },
      rough: { value: scan?.normal ?? res.get("cliff-n") },
      coat: { value: res.get("moss") },
      coatN: { value: res.get("moss-n") },
      gravel: { value: res.get("soil") },
      grain: { value: res.get("soil-n") },
    },
    side: kind === "ground" ? DoubleSide : FrontSide,
    defines: { [kind.toUpperCase()]: 1 },
    vertexShader: vRock,
    fragmentShader:
      coverFragment +
      commonGLSL +
      detailGLSL +
      triplanarGLSL +
      lightingGLSL +
      `
    varying vec3 vWorld,vTint,vN;
    varying vec2 coord;
    uniform sampler2D rock,rough,coat,coatN,gravel,grain;

    void main(){
      cover();
      if(baking){gl_FragColor=vec4(0.);return;}
      if(reflecting&&vWorld.y< -5.365)discard;
      vec3 p=vWorld;
      vec3 n=normalize(vN);
      if(reflecting){
        #if defined(FACE)||defined(ROOTS)
        vec3 base=texture2D(rock,coord).rgb;
        #else
        vec3 base=texture2D(rock,(p.xy+.36*p.z)*.241).rgb;
        #endif
        float light=.67+.32*n.y;
        vec3 hue=mix(vec3(.413,.548,.515),vec3(.183,.116,.274),dark);
        gl_FragColor=vec4(base*vTint*light*hue,1.);return;
      }
      vec3 weights=n*n;weights*=weights;weights/=dot(weights,vec3(1.));
      vec3 c,relief;
      #if defined(FACE)||defined(ROOTS)
        c=texture2D(rock,coord).rgb;
        vec3 tex=texture2D(rough,coord).rgb;
        relief=unpackNormal(p,n,coord,tex,1.13)-n;
        #ifdef ROOTS
          c*=vec3(.84,.9,.82);
        #else
          c*=vec3(.843,.923,.988);
        #endif
      #else
        vec3 st=p*vec3(.327,.363,.302);
        c=triplanar(rock,st,weights)*vec3(.797,.827,.847);
        relief=slopes(rough,st,weights);
      #endif
      float wet=1.-smoothstep(-5.38,-4.75,p.y);
      float patchiness=fbm(p.xz*.883+p.y*vec2(.373,.71));
      float crust=noise(p.xz*5.09+p.y*vec2(4.53,7.46));
      vec3 stMoss=p*.664+vec3(.113,.076,.036)*patchiness;
      vec3 green=triplanar(coat,stMoss,weights);
      float graininess=green.g-.43;
      float surface=patchiness+.174*crust+.294*graininess;
      float moss=smoothstep(.506,.796,surface+.235*n.y-.372*wet);
      green*=mix(vec3(.514,.688,.315),vec3(.692,.897,.422),smoothstep(.15,.83,patchiness));
      green+=vec3(.031,.058,.004)*crust;
      #ifdef GROUND
        vec2 uv=p.xz*.537;
        vec3 dirt=texture2D(gravel,uv).rgb;
        float soil=smoothstep(.42,.93,n.y);
        c=mix(c,dirt*vec3(.876,.842,.759),soil);
        relief=mix(relief,vec3(texture2D(grain,uv).xy*2.-1.,0.).xzy,soil);
        moss*=smoothstep(.68,1.71,abs(p.x+.365*sin(p.z*.41)));
      #endif
      #ifdef STONE
        // Foot traffic polishes the centres of the steps, preserving the
        // thicker lichen in the crevices and along the verge.
        if(vTint.r>1.17){
          moss*=.095+.69*smoothstep(.027,.861,1.-n.y+.187*crust);
          c*=vec3(.83,.79,.725);
        }
      #endif
      #ifdef ROOTS
        moss*=.371;
      #endif
      // Rain and mineral streaks on the exposed walls. Runoff collects
      // along faults, leaving pale lichen on the drier upward faces.
      float cliff=(1.-dark)*smoothstep(14.,21.,-p.z);
      #if defined(FACE) || defined(STONE)
        if(cliff>0.){
          float vein=p.y*.905-.094*p.x+.327*patchiness+.054*crust;
          float fissure=1.-smoothstep(.0,.092,abs(fract(vein)-.5));
          float seep=noise(p.xz*2.347+vec2(.241,.184)*vein);
          float runoff=smoothstep(.31,.773,seep+.149*crust);
          float bed=noise(vec2(vein*4.186,(p.x+p.z)*.722));
          vec3 sediment=mix(vec3(.781,.839,.859),vec3(1.328,1.239,1.083),bed);
          sediment*=1.231-.437*fissure-.267*runoff;
          float stain=smoothstep(.446,.871,.54*bed+.46*crust+.338*n.y);
          c=mix(c,c*sediment+vec3(.142,.123,.078)*stain,cliff);
          moss*=1.-cliff*(.246+.432*runoff)*(1.-max(n.y,0.));
          wet=max(wet,cliff*runoff*.815);
          relief.y+=cliff*.33*(bed-.5);
        }
      #endif
      relief=mix(relief,.77*slopes(coatN,stMoss,weights),moss);
      vec3 normal=normalize(n+.86*(relief-dot(relief,n)*n));
      c=mix(c,green,moss)*vTint;
      c*=.81+.22*patchiness+.096*crust-.265*wet;
      float cavity=sat(.83+.299*n.y+.197*graininess-.19*length(relief));
      float polish=min(.995,.16+.72*wet+.164*(1.-moss));
      float reflected=cliff*(1.-smoothstep(-5.3,-1.62,p.y))*max(0.,.634-n.y);
      c+=vec3(.016,.117,.102)*reflected;
      cavity=min(1.,cavity+.152*cliff);
      vec3 lit=directDay(c,normal,p,polish,cavity,.027);
      if(dark>.5){
        // The wet tide mark picks up the sky overhead and the flicker
        // of warm reflected light on facets facing the channel.
        vec3 view=normalize(p-cameraPosition);
        float grazing=pow(1.-sat(dot(-view,normal)),3.);
        float rim=sat(dot(normal,normalize(sun-view)));
        float open=sat(normal.y*.78+.31);
        float glint=pow(rim,24.)*(.25+.75*wet);
        float glimmer=texture2D(swell,p.xz*.19+.041*seconds).r;
        vec3 bounce=vec3(.113,.064,.043)*wet*glimmer*(1.-open);
        lit+=cavity*(bounce+vec3(.141,.133,.188)*open*(.25+wet*grazing));
        lit+=vec3(.739,.339,.128)*(.47*glint+.17*grazing*open)*cavity;
      }
      gl_FragColor=vec4(lit,1.);
    }`,
  });
}
