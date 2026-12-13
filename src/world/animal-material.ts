import { coverFragment } from "./detail";
import { DoubleSide, ShaderMaterial } from "three";
import { commonGLSL, detailGLSL, type Environment } from "./core";
import { placeGLSL } from "./instances";
import type { Specimen, Wildlife } from "./resources";
import { lightingGLSL } from "./sun";
import { seaLighting } from "./sea";

// Each model compiles a single material variant. Only the matching
// deformation and lighting code runs for that species.
const animalGLSL = `
uniform float attention,flight;
mat2 turn(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
void finstroke(inout vec3 p,inout vec3 n,float t){
  float side=sign(p.x);
  float fin=smoothstep(.153,.231,abs(p.x))*smoothstep(-.037,.044,p.z);
  float reach=smoothstep(.12,.42,abs(p.x));
  float lift=side*fin*(.53+.73*sin(t-.55*reach));
  vec2 pivot=vec2(side*.136,.008);
  p.xy=pivot+turn(lift)*(p.xy-pivot);
  n.xy=turn(lift)*n.xy;
  float sweep=fin*.43*side*cos(t-reach*.45);
  vec2 wrist=vec2(.16*side,.19);
  p.xz=wrist+turn(sweep)*(p.xz-wrist);
  n.xz=turn(sweep)*n.xz;
  float neck=smoothstep(.31,.44,p.z)*.114*sin(t*.56);
  p.xz=turn(neck)*(p.xz-vec2(0.,.31))+vec2(0.,.31);
  n.xz=turn(neck)*n.xz;
}
void swim(inout vec3 p,inout vec3 n,float t){
  float side=sign(p.x);
  float fin=smoothstep(.099,.186,abs(p.x))*smoothstep(.016,.158,p.z);
  float flutter=side*fin*.367*sin(t*1.52-5.433*abs(p.x));
  vec2 shoulder=vec2(.079*side,.21);
  p.xz=shoulder+turn(flutter)*(p.xz-shoulder);
  n.xz=turn(flutter)*n.xz;
  float z=p.z;
  for(int i=0;i<3;i++){
    vec2 pivot=vec2(0.,.056-.175*float(i));
    float flex=.172*sin(t-1.11*float(i))*(1.-smoothstep(pivot.y-.11,pivot.y+.13,z));
    p.xz=pivot+turn(flex)*(p.xz-pivot);
    n.xz=turn(flex)*n.xz;
  }
}
void hover(inout vec3 p,inout vec3 n,float t){
  float side=sign(p.x);
  float wingWeight=smoothstep(.143,.208,abs(p.x));
  float arm=smoothstep(.11,.714,abs(p.x));
  vec3 shoulder=vec3(side*.119,.092,.034);
  float phase=t-.326*arm;
  float sweep=side*wingWeight*(.68*sin(phase)-.116);
  float angle=side*wingWeight*(.482*cos(phase*2.)-.344);
  p-=shoulder;
  p.xy=turn(angle)*p.xy;n.xy=turn(angle)*n.xy;
  p.xz=turn(sweep)*p.xz;n.xz=turn(sweep)*n.xz;
  p+=shoulder;
}
void glance(inout vec3 p,inout vec3 n,float t){
  float head=smoothstep(.198,.309,p.y);
  float angle=head*(.24*sin(t*.635)+.118*sin(t*1.93)+.103*sin(.72*t+sin(t*.72)*2.)+.54*attention);
  vec2 neck=vec2(0.,.31);
  p.xz=neck+turn(angle)*(p.xz-neck);
  n.xz=turn(angle)*n.xz;
  p.x+=.014*sin(t*1.92)*(1.-smoothstep(-.41,-.11,p.z));
}
`;
export function animalMaterial(
  skin: Specimen,
  kind: Wildlife,
  env: Environment,
) {
  const terrestrial = [
    "macaw",
    "conure",
    "hummingbird",
    "toucan",
    "frog",
  ].includes(kind);
  return new ShaderMaterial({
    name: terrestrial ? "wildlife" : "marine",
    uniforms: {
      ...env,
      fur: { value: skin.color },
      bump: { value: skin.normal },
      beat: { value: 0 },
      golden: { value: 0 },
      attention: { value: 0 },
      flight: { value: 0 },
    },
    side: DoubleSide,
    defines: {
      [kind.toUpperCase()]: 1,
      ...(!terrestrial && kind !== "brain" ? { SWIMMER: 1 } : {}),
      RELIEF: skin.normal ? 1 : 0,
    },
    vertexShader:
      commonGLSL +
      placeGLSL +
      animalGLSL +
      `
    #include <skinning_pars_vertex>
    varying vec3 vW,vN;
    varying vec2 coord;
    varying float variation;
    uniform float beat;
    #if defined(SARDINE)
      varying vec3 local;
    #endif
    void main(){
      #if defined(SARDINE)
        local=position;
      #endif
      vec3 p=position,n=normal;
      float t=beat;
      variation=.5;
      #if defined(USE_INSTANCING_COLOR) && !defined(BRAIN)
        variation=instanceColor.r;
        t=instanceColor.g;
      #endif
      #if defined(USE_SKINNING)
        vec3 transformed=p, objectNormal=n;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        p=transformed; n=objectNormal;
      #elif defined(TURTLE)
        finstroke(p,n,t);
      #elif defined(MACAW)
        glance(p,n,t);
      #elif defined(CONURE)
        // The feet tuck against the belly in flight. The neck counters
        // the pitch of the torso so the bird can keep its destination in view.
        float feet=(1.-smoothstep(-.301,-.222,p.y))*smoothstep(-.018,.06,p.z);
        p.yz+=(vec2(-.165,.007)-p.yz)*feet*flight*.891;
        float head=smoothstep(.133,.306,p.y+.314*p.z);
        vec2 axis=vec2(.218,.192);
        float pitch=(-.624*flight+.123*sin(2.42*t+.584))*head;
        p.yz=axis+turn(pitch)*(p.yz-axis); n.yz=turn(pitch)*n.yz;
        float angle=head*((1.-.951*flight)*(.257*sin(t*1.471)+.19*cos(t*2.39)+.092*sin(t*5.19))+.441*attention);
        p.xz=turn(angle)*(p.xz-vec2(0.,.179))+vec2(0.,.179);
        n.xz=turn(angle)*n.xz;
        p.x+=.037*sin(2.571*t)*(1.-smoothstep(-.439,-.147,p.z));
      #elif defined(HUMMINGBIRD)
        hover(p,n,t);
      #elif defined(TOUCAN)
        float head=smoothstep(.081,.24,p.y);
        float angle=head*(.193*sin(t*.741)+.064*cos(t*3.)+.477*attention);
        p.xz=turn(angle)*(p.xz-vec2(0.,-.073))+vec2(0.,-.073);
        n.xz=turn(angle)*n.xz;
        float nod=head*(.082*cos(t*2.15)+.061*sin(t*1.275));
        p.yz=turn(nod)*(p.yz-vec2(.212,-.084))+vec2(.212,-.084);
        n.yz=turn(nod)*n.yz;
      #elif defined(FROG)
        float chest=smoothstep(-.26,.163,p.y);
        p.y+=chest*.021*sin(t*3.1);
        p.z+=smoothstep(.17,.48,p.z)*.029*sin(t*3.1-.545);
        float face=chest*(.076*sin(t*1.15)+.28*attention);
        p.xz=turn(face)*p.xz;n.xz=turn(face)*n.xz;
      #elif defined(BRAIN)
        variation=.54+.43*sin(13.*instanceMatrix[3].x);
      #else
        #ifdef IDOL
          float streamer=smoothstep(.193,.44,p.y);
          p.x+=.057*streamer*sin(t*.614-p.z*11.);
          p.z+=.028*streamer*sin(t*.387+p.y*9.);
        #endif
        swim(p,n,t);
        #ifdef USE_INSTANCING_COLOR
          float flex=instanceColor.b*(1.-smoothstep(-.381,.182,p.z));
          p.xz=turn(.311*flex)*p.xz;
          n.xz=turn(.311*flex)*n.xz;
        #endif
      #endif
      vec4 v=worldPoint(p);
      vW=v.xyz;vN=worldNormal(n);
      coord=uv;
      gl_Position=projectionMatrix*viewMatrix*v;
    }`,
    fragmentShader:
      coverFragment +
      commonGLSL +
      detailGLSL +
      (terrestrial ? lightingGLSL : seaLighting) +
      `
      uniform sampler2D fur,bump;
      varying vec3 vW,vN;
      varying vec2 coord;
      varying float variation;
      #if defined(SARDINE)
        varying vec3 local;
        uniform float golden;
      #endif
      void main(){
        if(baking){gl_FragColor=vec4(0.);return;}
        cover();
        vec3 n=normalize(vN);
        vec3 c=texture2D(fur,coord).rgb;
        #if RELIEF==1
        n=unpackNormal(vW,n,coord,texture2D(bump,coord).rgb,.57);
        #endif
        #if defined(MACAW) || defined(CONURE) || defined(HUMMINGBIRD) || defined(TOUCAN) || defined(FROG)
          vec3 toEye=normalize(cameraPosition-vW);
          float above=sat(n.y*.5+.5);
          float facing=sat(abs(dot(n,toEye)));
          float contour=pow(1.-facing,3.);
          float edge=contour*sat(dot(n,sun)+.26);
          float shine=pow(sat(dot(normalize(toEye+sun),n)),34.);
          float fleck=noise(coord*325.)-.5;
          float wet=.107;
          vec3 glint=vec3(.0);
          #if defined(HUMMINGBIRD)
            float flash=pow(sat(dot(normalize(n+vec3(.0,.51,.0)),toEye)),3.);
            c*=vec3(.674,.994,.962)*(.824+.257*fleck);
            glint+=vec3(.0,.167,.172)*flash+.118*shine;
          #elif defined(CONURE)
            c*=vec3(1.,.989,.917)*(.963+.131*fleck);
            glint+=vec3(.071,.061,.041)*contour+.123*shine;
          #elif defined(TOUCAN)
            c*=vec3(1.,.959,.913)*(.997+.103*fleck);
            glint+=vec3(.065,.092,.146)*contour+.067*shine;
          #elif defined(FROG)
            c*=vec3(.782,1.,1.051)*(.911+.235*fleck);
            wet=.586;
            glint+=vec3(.041,.114,.136)*contour+.297*shine;
          #else
            c*=vec3(.936,.933,1.034)*(.978+.078*fleck);
          #endif
          vec3 reflected=vec3(.297,.359,.289)+vec3(.617,.641,.676)*above;
          vec3 light=directDay(c,n,vW,wet,.961,.079);
          light=mix(light,c*reflected,.379)+glint+c*vec3(.107,.081,.061);
          light+=vec3(.682,.429,.186)*edge*(.814+.352*fleck);
          gl_FragColor=vec4(light,1.);
        #else
          float glare=.439;
          #if defined(HUMPBACK)
            c=mix(c,vec3(.097,.181,.226),.078);
            glare=.64;
          #elif defined(SARDINE)
            c=mix(c,vec3(dot(c,vec3(.22,.62,.16))),.56);
            if(golden>.5){
              // A blue fusilier's yellow lateral line widens into the tail.
              float back=smoothstep(-.044,.068,local.y);
              float lateral=abs(local.y-.029-.097*local.z+.127*local.z*local.z);
              float line=1.-smoothstep(.013,.029,lateral);
              float fin=1.-smoothstep(-.427,-.261,local.z);
              float stripe=max(fin,line*(1.-smoothstep(.211,.377,local.z)));
              vec3 shade=mix(vec3(.909,1.247,1.431),vec3(.136,.783,1.266),back);
              c*=mix(shade,vec3(2.42,1.844,.131),stripe);
            }else{
              c*=vec3(.832,1.061,1.17);
            }
            glare=1.343;
          #elif defined(DOLPHIN)
            float stipple=.567*noise(coord*189.)+.433*noise(coord*44.);
            c*=vec3(.927,1.036,1.191)*(.891+stipple*.263);
            c+=vec3(.019,.047,.061)*smoothstep(-.66,.541,normalize(vN).y);
            glare=.929;
          #elif defined(BRAIN)
            c*=mix(vec3(1.11,.8,.55),vec3(.428,.847,.769),variation)*(.68+.46*noise(vW.xz*7.58+vW.y));glare=.218;
          #elif defined(CLOWNFISH)
            c*=vec3(1.066,.941+.13*variation,.872);glare=.404;
          #elif defined(BUTTERFLYFISH)
            c=mix(c,vec3(dot(c,vec3(.29,.596,.114))),.126)*vec3(1.011,.928,.916);
          #elif defined(PARROTFISH)
            c*=mix(vec3(.783,.784,.737),vec3(.951,.897,.975),variation);
          #elif defined(IDOL)
            c*=vec3(.94,.926,.871);glare=.575;
          #endif
          #if defined(SARDINE)||defined(CLOWNFISH)||defined(PARROTFISH)||defined(IDOL)||defined(BUTTERFLYFISH)
            // Individual scales reflect different facets of the surface.
            float scale=noise(coord*229.+.38*variation);
            vec3 ray=normalize(cameraPosition-vW);
            float pearl=sat(dot(n,normalize(sun+ray)));
            float under=smoothstep(.091,.98,dot(-ray,sun));
            c*=.897+.173*scale;
            c*=mix(vec3(1.),vec3(.424,.563,.641),under*sat(.927-n.y));
            c+=vec3(.193,.238,.269)*pow(pearl,12.)*scale*smoothstep(0.,.31,normalize(vN).y);
          #endif
          gl_FragColor=vec4(litWater(c,vW,n,glare,.887+.2*variation,normalize(vN)),1.);
        #endif
      }`,
  });
}
