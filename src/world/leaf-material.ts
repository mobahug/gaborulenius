import { coverFragment } from "./detail";
import { DoubleSide, ShaderMaterial } from "three";
import type { Resources, Specimen } from "./resources";
import { commonGLSL, detailGLSL, heightGLSL, type Environment } from "./core";
import { gustGLSL } from "./breeze";
import { placeGLSL } from "./instances";
import { lightingGLSL } from "./sun";

type Surface =
  | "canopy"
  | "coconut"
  | "frond"
  | "monstera"
  | "blossom"
  | "petal"
  | "spear"
  | "pendants";
export function leafShader(
  which: Surface,
  env: Environment,
  res: Resources,
  scan?: Specimen,
) {
  const cluster = which === "canopy",
    fern = which === "frond" || which === "coconut";
  const albedo =
    scan?.color ??
    res.get(
      "/scene/" +
        (which === "pendants"
          ? "pendants"
          : cluster
            ? "canopy"
            : fern
              ? "leaflets"
              : "understory") +
        ".webp",
    );
  const species = cluster
    ? 0
    : fern
      ? 1
      : which === "blossom"
        ? 3
        : which === "petal"
          ? 4
          : which === "spear"
            ? 5
            : 2;
  return new ShaderMaterial({
    uniforms: {
      ...env,
      albedo: { value: albedo },
      relief: { value: scan?.normal },
    },
    defines: {
      SPECIES: species,
      SCAN: scan ? 1 : 0,
      SCANNED_RELIEF: scan?.normal ? 1 : 0,
    },
    side: DoubleSide,
    vertexShader:
      commonGLSL +
      placeGLSL +
      gustGLSL +
      `
      uniform mat4 visitorProjection;
      uniform vec3 visitorPosition;
      uniform vec4 downwash;
      attribute float info;
      varying float maturity;
      varying vec3 vWorld,vTint,vN;
      varying vec2 coord;
      varying float stem;
      void main(){
        vec4 v=worldPoint(position);
        #if SCAN==1
          vec3 root=worldPoint(vec3(0.,-1.,0.)).xyz;
          float flex=clamp(.66*(position.y+1.)+.262*length(position.xz),0.,1.);
        #else
          vec3 root=worldPoint(vec3(0.)).xyz;
          float flex=info;
        #endif
        maturity=hash(root.xz+root.y*vec2(.67,1.)+worldNormal(vec3(0.,0.,1.)).xz);
        float phase=root.x*.932+root.z*.763+root.y*.539+seconds*1.092;
        float wind=sin(phase)+.463*sin(1.63*phase+seconds*.788);
        float arm=length(v.xyz-root);
        float give=arm*flex;
        if(flex>.88&&arm<.123)give*=.216;
        float leverage=give*(.017+.017*dark);
        v.x+=leverage*wind;
        v.y+=.67*leverage*sin(phase+flex*2.2);
        v.z+=leverage*.38*cos(phase+v.y);
        #if SPECIES!=4
          // Lean downwind while the front passes and flutter on the way.
          // Petals keep still beneath the feet of a feeding butterfly.
          float blow=give*gust(root,seconds);
          float flutter=sin(seconds*6.1+phase*2.7);
          v.x+=blow*(.102+.031*flutter);
          v.y-=blow*.043;
          v.z+=blow*(.088+.027*flutter);
        #endif
        #if SPECIES>0 && SPECIES!=4
          // Keep the stem fixed. Loose blades below an open wing tip
          // bow and fan away from the bird in all three render passes.
          if(downwash.w>.001&&dark<.5){
            vec3 relative=v.xyz-downwash.xyz;
            float plume=1.-smoothstep(.087,1.76,dot(relative.xz,relative.xz));
            plume*=smoothstep(-2.44,-.54,relative.y)*(1.-smoothstep(-.23,.29,relative.y));
            float weight=arm*flex*plume*downwash.w;
            v.xyz+=vec3(.091*relative.x,-.104,.091*relative.z)*weight;
          }
        #endif
        #if SPECIES>0
          // Pivot near leaves from their own stems. A hand brushing one
          // side of the path has no effect on the tree line behind it.
          // Use the visitor's ray even when another camera is drawing
          // this leaf into the sun's shadow map or the water reflection.
          if(pointer.z>.008&&distance(root,visitorPosition)<5.4){
            vec4 clip=visitorProjection*worldPoint(vec3(0.,.244,.312));
            if(clip.w>.136){
              vec2 delta=(clip.xy/clip.w-pointer.xy)*vec2(lens.x/lens.y,1.);
              float close=1.-smoothstep(.19,.686,length(delta));
              float weight=(.711*pointer.z+.29*pointer.w)*close*arm*flex;
              weight*=1.-smoothstep(2.346,5.4,clip.w);
              v.x+=.229*weight*delta.x;
              v.y-=.058*weight;
            }
          }
        #endif
        vWorld=v.xyz;vTint=tint();
        vN=worldNormal(normal);
        coord=uv;stem=flex;
        gl_Position=projectionMatrix*viewMatrix*v;
      }`,
    fragmentShader:
      coverFragment +
      commonGLSL +
      detailGLSL +
      heightGLSL +
      lightingGLSL +
      `
      varying vec3 vWorld,vTint,vN;
      varying vec2 coord;
      varying float stem;
      uniform sampler2D albedo,relief;
      varying float maturity;
      void main(){
      cover();
        vec3 p=vWorld;
        vec3 viewDelta=cameraPosition-p;
        float d=length(viewDelta);
        vec3 n=normalize(vN);
        vec3 eye=viewDelta/d;
        vec3 c;
        float opacity=1.;
        #if SPECIES==3
          float rib=abs(sin(coord.x*37.7+.23*sin(21.*stem)));
          float mottling=noise(coord*vec2(34.,16.));
          float edge=smoothstep(.636,.968,stem+.058*rib+.14*(mottling-.53));
          c=mix(vec3(.81,.184,.078),vec3(.959,.768,.221),edge);
          c=mix(c,vec3(.297,.527,.074),smoothstep(.923,.998,stem));
          c*=.785+.132*mottling+.055*rib+.094*stem;
        #elif SPECIES==4
          float spot=noise(coord*24.);
          float stripe=abs(sin((coord.x-.5)*34.+.84*sin(stem*4.)+.36*spot));
          float freckles=smoothstep(.685,.822,spot);
          float marbling=(1.-smoothstep(.18,.792,stem))*(.483*(1.-stripe)+.611*freckles);
          c=vec3(.981,.954,.923)*(.695+.256*stem+.082*spot);
          c=mix(c,vec3(.77,.111,.296),marbling);
          c+=.052*smoothstep(.846,1.,stem);
        #elif SPECIES==5
          float stripe=sin(coord.x*166.+.42*sin(stem*22.));
          float groove=exp(-abs(coord.x-.5)*53.);
          float edge=smoothstep(.4,.506,abs(coord.x-.5));
          c=vec3(1.,.876,.812)*(.187+.481*stem+.038*stripe+.118*groove+.115*noise(coord*37.));
          c+=vec3(.105,.078,.031)*edge;
        #else
          vec4 leaf=texture2D(albedo,coord);
          if(leaf.a<(baking?.317:.44-.253*smoothstep(4.,31.,d)))discard;
          c=leaf.rgb;
          opacity=smoothstep(.19,.82,c.g);
          float fading=smoothstep(.758,.976,maturity)*smoothstep(.331,.99,stem);
          c*=1.+vec3(.573,-.078,-.227)*fading;
        #endif
        if(baking){gl_FragColor=vec4(0.);return;}
        if(reflecting&&p.y< -5.36)discard;
        if(reflecting){
          float ambient=.323+.253*abs(n.y);
          gl_FragColor=vec4(c*vTint*(ambient-.26*dark),1.);
          return;
        }
        n=faceforward(n,-eye,n);
        float shield=shadow(p,n);
        float dapple=leafLight(p);
        float glare=sat(dot(-eye,sun));
        float tip=smoothstep(.013,.772,stem);
        #if SCANNED_RELIEF==1
          n=unpackNormal(p,n,coord,texture2D(relief,coord).rgb,.57);
        #elif SPECIES>0
          float micro=dot(c,vec3(.309,.611,.08));
          n=heightNormal(vWorld,n,.00153*micro);
        #endif
        float incidence=dot(n,sun);
        float behind=max(0.,-incidence);
        float facing=sat(dot(n,eye));
        float sky=sat(.5+.5*n.y);
        float rim=pow(1.-facing,3.);
        vec3 light=vec3(1.,.855,.584);
        vec3 shade=mix(vec3(.149,.192,.154),vec3(.399,.536,.616),sky*sky);
        float beam=shield*(1.09+1.768*dapple);
        vec3 transmission=vec3(.933,1.165,.476)*behind*(.531+.721*glare);
        vec3 base=c*vTint;
        #if SPECIES>=3
          transmission=vec3(1.,.64,.417)*behind*(.46+.33*glare);
          #if SPECIES!=5
            shade+=vec3(.126,.112,.128);
          #endif
        #endif
        #if SPECIES==0
          beam*=.68;
        #endif
        vec3 irradiance=shade+light*beam*(.051+max(.0,incidence)+transmission);
        vec3 color=base*base*irradiance;
        color*=.44+.63*tip;
        // A thin waxy surface reflects the bright canopy around each
        // highlight. This remains visible in partial and open shade.
        float sheen=pow(max(0.,dot(normalize(eye+sun),n)),61.);
        float open=sat(reflect(-eye,n).y);
        float fresnel=.022+.186*rim;
        #if SPECIES==0
          color+=vec3(.067,.093,.041)*shield*glare*tip*dapple*opacity;
        #else
          float wet=.46+.47*maturity;
          color+=light*beam*sheen*wet*.195;
          color+=vec3(.219,.302,.325)*fresnel*open*wet;
          color+=light*shield*rim*(.018+.056*glare)*tip;
        #endif
        color=sqrt(max(color,vec3(0.)));
        color=mix(color,vec3(.022,.023,.048)+.146*color,dark*.998);
        gl_FragColor=vec4(color,1.);
      }
    `,
  });
}
