import { coverFragment } from "./detail";
import { DoubleSide, FrontSide, ShaderMaterial } from "three";
import { commonGLSL, heightGLSL, type Environment } from "./core";
import { surgeGLSL } from "./breeze";
import { placeGLSL } from "./instances";
import { seaLighting } from "./sea";

type Species = "colony" | "fan" | "sponge" | "grass" | "anemone";

export function coralMaterial(env: Environment, kind: Species) {
  return new ShaderMaterial({
    name: kind,
    uniforms: env,
    defines: { [kind.toUpperCase()]: 1 },
    side: kind === "colony" ? FrontSide : DoubleSide,
    vertexColors: kind !== "grass" && kind !== "sponge",
    vertexShader:
      commonGLSL +
      placeGLSL +
      surgeGLSL +
      `
    varying vec3 vW,vN,vShade,local;
    varying float cavity;
    varying vec2 coord;
    void main(){
      vec4 v=worldPoint(position);
      vShade=tint();local=position;coord=uv;
      cavity=1.;
      #ifdef COLONY
        cavity=color.r;
      #endif
      #if defined(FAN)||defined(GRASS)||defined(ANEMONE)
        // The swell bends all soft growth together. The smaller motions
        // below keep neighbouring blades from moving as one sheet.
        float swellAt=surge(v.xz,seconds)*position.y*position.y;
        #ifdef ANEMONE
          v.xz+=swellAt*vec2(.052,.03);
        #else
          v.xz+=swellAt*vec2(.105,.058);
        #endif
      #endif
      #ifdef FAN
        vShade*=color;
        v.x+=.046*position.y*position.y*sin(seconds*.948+v.x*1.574+v.z*.57);
        v.z+=.038*position.y*sin(seconds*.52+v.x);
      #endif
      #ifdef ANEMONE
        vShade*=color;
        float flick=1.391*seconds+position.x*5.63+position.z*7.42;
        v.x+=.051*position.y*sin(flick+.73*position.y);
        v.z+=.038*position.y*cos(flick*.83);
      #endif
      #if defined(GRASS)||defined(ANEMONE)
        float flow=sin(seconds*1.26+v.x*3.1+v.z*1.59);
        v.x+=(.082*flow+.052*cos(seconds*.831-v.z*2.437))*position.y*position.y;
        v.z+=.048*position.y*sin(seconds*.516+v.y*2.);
      #endif
      vW=v.xyz;vN=worldNormal(normal);
      gl_Position=projectionMatrix*viewMatrix*v;
    }
  `,
    fragmentShader:
      coverFragment +
      commonGLSL +
      heightGLSL +
      seaLighting +
      `
    varying vec3 vW,vN,vShade,local;
    varying float cavity;
    varying vec2 coord;
    void main(){
      cover();
      vec3 n=normalize(vN);
      #ifndef COLONY
        if(!gl_FrontFacing)n=-n;
      #endif
      vec2 st=vW.xz+vW.y*vec2(.714,-.66);
      float fine=noise(st*126.);
      float coarse=noise(st*18.4);
      vec3 pigment=vShade*(.718+.409*fine+.136*coarse);
      float shine=.149;
      float shade=.947;
      #ifdef COLONY
        // Cavity comes from the specimen. Warm, translucent tips fade
        // towards the deeper pigment in the sheltered part of a colony.
        float tips=smoothstep(.429,1.07,local.y+.35*(coarse-.5)+.217*(n.y-.31));
        float buds=smoothstep(.664,.972,fine);
        float micro=.45*noise(st*65.)+.223*fine+.296*coarse;
        float patchiness=fbm(st*6.37);
        // Small cup rims catch light. Resolve them only when their
        // spacing covers several pixels and keep their centres dark.
        vec2 cell=st*77.74+vec2(.663*coarse,.416*micro);
        float visible=1.-smoothstep(.098,.332,max(fwidth(cell.x),fwidth(cell.y)));
        cell.x+=.5*mod(floor(cell.y),2.);
        vec2 axis=fract(cell)-.5;
        float r=dot(axis,axis);
        float cup=visible*(smoothstep(.014,.064,r)-smoothstep(.084,.167,r));
        float centre=visible*(1.-smoothstep(.003,.051,r));
        vec3 base=mix(pigment*.787,pigment*1.221,cavity);
        base*=vec3(1.111,.851,.837)+vec3(.147,.334,.321)*patchiness;
        base*=.712+.536*micro+.243*buds-.225*centre+.154*cup;
        vec3 crown=mix(vec3(1.12,1.037,.841),vec3(1.31,.871,.827),patchiness);
        pigment=mix(base,crown,tips*(.18+.427*cavity));
        pigment+=vShade*(.04+tips*.12)+vec3(.154,.138,.102)*cup;
        pigment+=vec3(.34,.32,.196)*buds*(.42+.58*tips);
        shade=(.642+.492*cavity)*(.932+.121*local.y+.153*sat(n.y));
        n=heightNormal(vW,n,.0097*micro+.00194*buds+.00127*(cup-centre));
      #elif defined(FAN)
        pigment*=.813+.479*local.y;
        pigment+=vec3(.243,.187,.134)*smoothstep(.668,.945,fine);
      #elif defined(SPONGE)
        float channels=pow(.5+.5*cos(coord.x*44.+2.34*noise(local.xz*2.61)),2.);
        float mouth=smoothstep(.555,.681,coord.y);
        float pore=smoothstep(.635,.922,fine*.686+noise(st*66.)*.471);
        float grain=.31*channels+.395*fine+.2*coarse-.21*pore;
        pigment*=.414+.67*grain+.31*local.y;
        pigment*=1.-.94*mouth;
        pigment+=vec3(.663,.548,.371)*smoothstep(.957,1.032,local.y)*.482;
        shade=.81+.18*local.y;
        n=heightNormal(vW,n,.018*grain);
      #elif defined(ANEMONE)
        float tip=smoothstep(.297,.881,local.y);
        float edge=1.-abs(dot(n,normalize(cameraPosition-vW)));
        pigment*=.394+1.41*local.y;
        pigment+=vec3(.671,.479,.333)*tip;
        pigment+=vec3(.528,.514,.345)*edge*tip;
        shade=.638+.71*tip;
        shine=.621;
      #else
        pigment*=.241+.876*local.y;
        pigment+=vec3(.141,.143,.093)*smoothstep(.4,.99,local.y);
      #endif
      gl_FragColor=vec4(litWater(pigment,vW,n,shine,shade),1.);
    }
  `,
  });
}
