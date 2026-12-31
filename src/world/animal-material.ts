import { cetaceanSkin } from "./cetacean-skin";
import { eyeSettings, eyeVaryings, eyeVertex, eyeFragment } from "./eyes";
import { coverFragment } from "./detail";
import { DoubleSide, ShaderMaterial, Vector2, Vector3 } from "three";
import { commonGLSL, detailGLSL, heightGLSL, type Environment } from "./core";
import { placeGLSL } from "./instances";
import type { Specimen, Wildlife } from "./resources";
import { lightingGLSL } from "./sun";
import { seaLighting } from "./sea";

// Each model compiles a single material variant. Only the matching
// deformation and lighting code runs for that species.
const animalGLSL = `
uniform float attention,flight,call;
#if defined(MACAW) || defined(TOUCAN)
 uniform vec3 perch;
 uniform float unfurl,tuck;
#endif
uniform vec2 gaze;
mat2 turn(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
void swim(inout vec3 p,inout vec3 n,float t,float effort){
  float side=sign(p.x);
  float fin=smoothstep(.099,.186,abs(p.x))*smoothstep(.016,.158,p.z);
  float flutter=side*fin*(.52-.22*effort)*sin(t*1.52-5.433*abs(p.x));
  vec2 shoulder=vec2(.079*side,.21);
  p.xz=shoulder+turn(flutter)*(p.xz-shoulder);
  n.xz=turn(flutter)*n.xz;
  float z=p.z;
  for(int i=0;i<3;i++){
    vec2 pivot=vec2(0.,.056-.175*float(i));
    float flex=.172*(.18+1.17*effort)*sin(t-1.11*float(i))*(1.-smoothstep(pivot.y-.11,pivot.y+.13,z));
    p.xz=pivot+turn(flex)*(p.xz-pivot);
    n.xz=turn(flex)*n.xz;
  }
}
void hover(inout vec3 p,inout vec3 n,float t){
  float side=sign(p.x);
  // Open the tail into a fan to brake after a backwards departure.
  float fan=flight*(1.-smoothstep(-.428,-.193,p.z));
  vec2 tail=vec2(-.157,-.201);
  p.yz=tail+turn(.327*fan)*(p.yz-tail);
  n.yz=turn(.327*fan)*n.yz;
  p.x*=1.+.342*fan;
  n.x/=1.+.342*fan;
  float wingWeight=smoothstep(.143,.208,abs(p.x)) * smoothstep(-.144,-.099,p.z);
  float arm=smoothstep(.11,.714,abs(p.x));
  vec3 shoulder=vec3(side*.119,.119,.034);
  // A hummingbird reverses its wrist on each sweep. Flex the primaries
  // a fraction behind the shoulder to draw a shallow figure of eight.
  float phase=t-.512*arm;
  float sweep=side*wingWeight*(.881*sin(phase)-.263);
  float angle=side*wingWeight*(.321*sin(phase*2.)-.319-.183*sin(phase));
  vec2 root=shoulder.yz;
  float twist=.992*cos(phase)*arm;
  p.yz=root+turn(twist)*(p.yz-root);n.yz=turn(twist)*n.yz;
  p-=shoulder;
  p.xy=turn(angle)*p.xy;n.xy=turn(angle)*n.xy;
  p.xz=turn(sweep)*p.xz;n.xz=turn(sweep)*n.xz;
  p+=shoulder;
}
void glance(inout vec3 p,inout vec3 n,float t){
  float head=smoothstep(.198,.309,p.y);
  float angle=head*(gaze.x+.021*sin(t*.713)+.54*attention);
  float tilt=head*(gaze.y+.019*sin(t*1.427)+.087*attention-.128*call);
  vec2 pivot=vec2(.016,.313);
  p.xy=turn(tilt)*(p.xy-pivot)+pivot;
  n.xy=turn(tilt)*n.xy;
  vec2 neck=vec2(0.,.31);
  p.xz=neck+turn(angle)*(p.xz-neck);
  n.xz=turn(angle)*n.xz;
  p.x+=.014*sin(t*1.92)*(1.-smoothstep(-.41,-.11,p.z));
  float ruffle=smoothstep(.047,.154,abs(p.x))*(1.-head)*smoothstep(-.21,-.019,p.y);
  p.x+=ruffle*sign(p.x)*(.004*sin(t*3.1)+.018*call);
}
`;
export function animalMaterial(
  skin: Specimen,
  kind: Wildlife,
  env: Environment,
  individual = 0,
) {
  const socket = eyeSettings(kind);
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
      ...socket,
      individual: { value: individual },
      ...(kind === "humpback" ? { fullness: { value: new Vector2() } } : {}),
      ...(kind === "frog" ? { toeLift: { value: new Vector2() } } : {}),
      fur: { value: skin.color },
      bump: { value: skin.normal },
      beat: { value: 0 },
      call: { value: 0 },
      golden: { value: 0 },
      attention: { value: 0 },
      gaze: { value: new Vector2() },
      blink: { value: 0 },
      flight: { value: 0 },
      ...(kind === "macaw" || kind === "toucan"
        ? {
            perch: { value: new Vector3() },
            unfurl: { value: 0 },
            tuck: { value: 0 },
          }
        : {}),
    },
    side: DoubleSide,
    vertexColors: kind === "humpback",
    defines: {
      [kind.toUpperCase()]: 1,
      ...(socket ? { CORNEA: 1 } : {}),
      ...(!terrestrial && kind !== "brain" ? { SWIMMER: 1 } : {}),
      RELIEF: skin.normal ? 1 : 0,
    },
    vertexShader:
      commonGLSL +
      placeGLSL +
      animalGLSL +
      eyeVaryings +
      `
    #include <skinning_pars_vertex>
    varying vec3 vW,vN;
    varying vec2 coord;
    varying float variation;
    #if defined(HUMPBACK)
      varying vec4 tissue;
    #endif
    uniform float beat;
    #if defined(FROG)
      uniform vec2 toeLift;
    #endif
    #if defined(SARDINE) || defined(HUMMINGBIRD) || defined(HUMPBACK) || defined(DOLPHIN)
      varying vec3 local;
    #endif
    void main(){
      #if defined(SARDINE) || defined(HUMMINGBIRD) || defined(HUMPBACK) || defined(DOLPHIN)
        local=position;
      #endif
      vec3 p=position,n=normal;
      float t=beat;
      variation=.5;
      #if defined(USE_INSTANCING_COLOR) && !defined(BRAIN)
        variation=fract(instanceColor.r);
        float effort=floor(instanceColor.r)/63.;
        t=instanceColor.g;
      #endif
      #if defined(FROG)
        // The leap rig drives whole feet. Curl only the long hind toe
        // in bind space, keeping the other pads in contact with the post.
        float toe=smoothstep(.63,.699,abs(p.x))*smoothstep(-.332,-.214,p.z)
                 *(1.-smoothstep(-.04,.024,p.z))*(1.-smoothstep(-.76,-.654,p.y));
        mat2 curl=turn(-toe*(p.x<0.?toeLift.x:toeLift.y));
        vec2 joint=vec2(-.786,-.299);
        p.yz=joint+curl*(p.yz-joint);
        n.yz=curl*n.yz;
      #endif
      #if defined(USE_SKINNING)
        vec3 transformed=p, objectNormal=n;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        p=transformed; n=objectNormal;
      #elif defined(MACAW)
        // The scanned head faces to the bird's left on the branch.
        // Look along the flight line as the feet tuck into the plumage.
        float head=smoothstep(.183,.314,p.y);
        float feet=(1.-smoothstep(-.149,.003,p.y))*smoothstep(.145,.231,p.z);
        float tail=1.-smoothstep(-.392,-.051,p.z);
        // Keep a small curled foot under the feathers. Lift the
        // tibiotarsus into the flank as the toes fold back.
        vec2 closed=vec2(-.046,.188)+turn(-.21)*((p.yz-vec2(-.15,.282))*vec2(.543,.231));
        p.yz=mix(p.yz,closed,tuck*feet);
        p.x*=1.-.369*tuck*feet;
        // The wing-shaped bulk in the resting scan is part of the torso.
        // Pull the folded tips in under the moving upper coverts.
        float primary=smoothstep(.049,.139,abs(p.x))*(1.-smoothstep(.029,.271,p.z));
        p.x*=1.-.399*unfurl*primary;
        p.y+=.058*flight*primary;
        variation=unfurl*(1.-head)*(1.-feet)*smoothstep(-.162,-.006,p.z);
        p.y-=.042*perch.x*smoothstep(-.173,.096,p.y);
        p.x*=1.+tail*(.641*perch.y+.187*flight);
        float vane=tail*(.143*perch.y+.114*flight+.071*perch.z);
        p.yz=vec2(-.063,.017)+turn(vane)*(p.yz-vec2(-.063,.017));
        n.yz=turn(vane)*n.yz;
        p.x*=1.-.236*unfurl*(1.-head)*smoothstep(.098,.189,abs(p.x));
        glance(p,n,t);
        float turnHead=head*1.352*max(flight,smoothstep(.04,.973,unfurl));
        vec2 swivel=vec2(-.005,.35);
        p.xz=turn(turnHead)*(p.xz-swivel)+swivel;
        n.xz=turn(turnHead)*n.xz;
        float counter=-.429*head*flight;
        p.yz=vec2(.302,.358)+turn(counter)*(p.yz-vec2(.302,.358));
        n.yz=turn(counter)*n.yz;
        p.xy=turn(-.79*head*perch.z)*(p.xy-vec2(0.,.333))+vec2(0.,.333);
        n.xy=turn(-.79*head*perch.z)*n.xy;
      #elif defined(CONURE)
        // The feet tuck against the belly in flight. The neck counters
        // the pitch of the torso so the bird can keep its destination in view.
        float feet=(1.-smoothstep(-.301,-.222,p.y))*smoothstep(-.018,.06,p.z);
        p.yz+=(vec2(-.165,.007)-p.yz)*feet*flight*.891;
        float head=smoothstep(.133,.306,p.y+.314*p.z);
        vec2 axis=vec2(.218,.192);
        float pitch=(-.624*flight+gaze.y*(1.-flight))*head;
        p.yz=axis+turn(pitch)*(p.yz-axis); n.yz=turn(pitch)*n.yz;
        float angle=head*((1.-.951*flight)*(1.392*gaze.x+.038*sin(t*2.39))+.441*attention);
        p.xz=turn(angle)*(p.xz-vec2(0.,.179))+vec2(0.,.179);
        n.xz=turn(angle)*n.xz;
        p.x+=.037*sin(2.571*t)*(1.-smoothstep(-.439,-.147,p.z));
      #elif defined(HUMMINGBIRD)
        hover(p,n,t);
      #elif defined(TOUCAN)
        float head=smoothstep(.094,.246,p.y);
        float feet=(1.-smoothstep(-.268,-.142,p.y))*smoothstep(-.368,-.305,p.z);
        float tail=1.-smoothstep(-.444,-.292,p.z);
        vec2 closed=vec2(-.142,-.209)+turn(-1.064)*((p.yz-vec2(-.279,-.234))*.362);
        p.yz=mix(p.yz,closed,tuck*feet);
        p.x*=1.-.396*tuck*feet;
        p.x*=1.+tail*(.719*perch.y+.218*flight);
        float folded=(1.-head)*smoothstep(.096,.206,abs(p.x));
        p.x*=1.-.228*unfurl*folded;
        float remex=(1.-smoothstep(-.298,-.19,p.z))*smoothstep(.066,.177,abs(p.x));
        p.z+=.117*flight*remex;
        p.y-=.046*perch.x*smoothstep(-.287,-.037,p.y);
        p.xy=turn(-.734*head*perch.z)*(p.xy-vec2(0.,.25))+vec2(0.,.25);
        n.xy=turn(-.734*head*perch.z)*n.xy;
        float angle=head*(.829*gaze.x+.013*cos(t*3.)+.477*attention);
        p.xz=turn(angle)*(p.xz-vec2(0.,-.073))+vec2(0.,-.073);
        n.xz=turn(angle)*n.xz;
        float nod=head*(gaze.y+.023*sin(t*1.275)-.163*call-.854*flight);
        p.yz=turn(nod)*(p.yz-vec2(.212,-.084))+vec2(.212,-.084);
        n.yz=turn(nod)*n.yz;
      #elif defined(BRAIN)
        variation=.54+.43*sin(13.*instanceMatrix[3].x);
      #else
        #ifdef IDOL
          float streamer=smoothstep(.193,.44,p.y);
          p.x+=.057*streamer*sin(t*.6-p.z*11.);
          p.z+=.028*streamer*sin(t*.4+p.y*9.);
        #endif
        #ifdef USE_INSTANCING_COLOR
          swim(p,n,t,effort);
          float flex=instanceColor.b*(1.-smoothstep(-.381,.182,p.z));
          p.xz=turn(.311*flex)*p.xz;
          n.xz=turn(.311*flex)*n.xz;
        #endif
      #endif
      vec4 v=worldPoint(p);
      ${eyeVertex}
      #if defined(HUMPBACK)
        // The opposite rack is in the lee of the palate.
        tissue=vec4(color.rgb,localView.x*sign(position.x));
      #endif
      vW=v.xyz;vN=worldNormal(n);
      coord=uv;
      gl_Position=projectionMatrix*viewMatrix*v;
    }`,
    fragmentShader:
      coverFragment +
      commonGLSL +
      detailGLSL +
      (terrestrial ? lightingGLSL : seaLighting) +
      eyeFragment +
      `
      uniform sampler2D fur,bump;
      uniform float individual;
      varying vec3 vW,vN;
      varying vec2 coord;
      varying float variation;
    #if defined(HUMPBACK)
      varying vec4 tissue;
    #endif
      #if defined(SARDINE) || defined(HUMMINGBIRD) || defined(HUMPBACK) || defined(DOLPHIN)
        varying vec3 local;
      #endif
      #if defined(SARDINE)
        uniform float golden;
      #endif
      ${kind === "humpback" ? heightGLSL + cetaceanSkin : kind === "dolphin" ? cetaceanSkin : ""}
      void main(){
        if(baking){
          #ifdef SWIMMER
            gl_FragColor=blocker();
          #else
            gl_FragColor=vec4(0.);
          #endif
          return;
        }
        cover();
        vec3 n=normalize(vN);
        #ifdef HUMPBACK
          if(tissue.r<.84){gl_FragColor=vec4(liningLight(),1.);return;}
        #endif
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
            // Stagger the short rows on the mantle. Anchor the rows in the
            // resting mesh and fade them before they can shimmer in flight.
            float arm=abs(local.x);
            float wing=smoothstep(.141,.223,arm);
            float tail=1.-smoothstep(-.348,-.149,local.z);
            vec2 film=vec2(.694*local.y-.719*local.z+arm*.71,
                           .719*local.y+.694*local.z);
            vec2 rows=film*vec2(79.,66.);
            float fine=1.-smoothstep(.25,1.04,length(fwidth(rows)));
            rows.y+=.76*noise(rows*.61)+.73*sin(31.*arm+13.*local.z);
            rows.x+=.5*floor(rows.y);
            float tip=2.*fract(rows.x)-1.;
            float edgeLight=fract(rows.y-.47*tip*tip);
            float plume=noise(floor(rows));
            float barb=sin(film.y*321.+28.*tip);
            float blade=.84+.175*smoothstep(.03,.81,edgeLight)+.21*(plume-.5)+.053*barb;
            float coverts=mix(1.,blade,1.-tail);
            float flash=pow(sat(dot(normalize(n+vec3(.0,.51,.0)),toEye)),3.);
            float emerald=smoothstep(.03,.135,c.g-c.r);
            float ruby=smoothstep(.073,.22,c.r-c.g);
            float mantle=emerald*(1.-wing);
            float pale=mod(individual,2.);
            float hue=fract(individual*.38197);
            float throat=smoothstep(.071,.23,local.y)*(1.-smoothstep(.261,.36,local.y));
            throat*=smoothstep(.096,.19,local.z)*(1.-smoothstep(.23,.282,local.z));
            c*=mix(1.,coverts,fine*mantle)*(.961+.158*fleck);
            c*=mix(vec3(1.),mix(vec3(.703,.876,.882),vec3(.96,1.063,.666),hue),mantle);
            // Pale gorget and white tips on the outer tail feathers
            // distinguish a second visitor even while hovering in shade.
            float speckle=noise(floor(rows*1.32));
            float tips=tail*smoothstep(.333,.468,-local.z)*smoothstep(.031,.094,arm);
            float bib=max(ruby,throat*(1.-mantle))*(1.-wing);
            vec3 ivory=vec3(.838,.804,.723)*(.71+.221*speckle+.122*fleck);
            c=mix(c,ivory,pale*max(bib,tips));
            ruby*=1.-pale;
            c*=1.-.422*tail;
            // Cool flight feathers fan out past the warmer shoulder.
            float shaft=2.*local.y-1.42*local.z-.948*arm;
            float primaries=.91+.094*cos(shaft*54.)*(1.-smoothstep(.019,.071,fwidth(shaft)))+.043*fleck;
            float fan=wing*smoothstep(.174,.43,arm+.1*tail);
            c=mix(c,vec3(.293,.237,.207)*(.77+.27*above),fan*.756);
            c*=mix(1.,primaries,wing);
            glint+=mix(vec3(.132,.129,.027),vec3(.0,.133,.153),flash)*mantle*(.246+.852*above)*(1.-tail);
            glint+=vec3(.39,.04,.019)*ruby*(.45+flash)+.117*shine;
            // Preserve a thin bill when the neighbouring feathers merge at distance.
            float beak=smoothstep(.285,.327,local.z);
            c=mix(c,vec3(.031,.024,.016),beak*.91);
            glint*=1.-beak;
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
            #ifdef MACAW
              // Expose the mottled scarlet flank as the blue and gold
              // feathers lift away. Preserve lightness detail from the scan.
              float mask=smoothstep(.011,.242,max(c.b-c.r*.61,c.g-c.r*.319));
              vec3 flank=vec3(.879,.083,.061)*(.356+.482*length(c)+.129*fleck);
              c=mix(c,flank,variation*mask);
            #endif
          #endif
          vec3 reflected=vec3(.297,.359,.289)+vec3(.617,.641,.676)*above;
          vec3 light=directDay(c,n,vW,wet,.961,.079);
          light=mix(light,c*reflected,.379)+glint+c*vec3(.107,.081,.061);
          light+=vec3(.682,.429,.186)*edge*(.814+.352*fleck);
          gl_FragColor=vec4(cornea(light,vW),1.);
        #else
          float glare=.439;
          #if defined(HUMPBACK)
            c=humpbackSkin(c,n);
            glare=.64;
          #elif defined(SARDINE)
            c=mix(c,vec3(dot(c,vec3(.22,.62,.16))),.56);
            c*=mix(vec3(.963,1.,1.076),vec3(1.054,1.028,.949),variation);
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
              float silver=1.-smoothstep(.007,.088,abs(local.y-.037*local.z));
              c+=silver*vec3(.113,.132,.133)*(.422+.723*variation);
            }
            glare=1.343;
          #elif defined(TURTLE)
            // Warm scutes in shallow light, with a satin edge at the flippers.
            c*=mix(vec3(1.),vec3(1.42,1.21,1.057),smoothstep(-.12,.71,normalize(vN).y));
            glare=.716;
          #elif defined(DOLPHIN)
            c=dolphinSkin(c);
            glare=.929;
          #elif defined(BRAIN)
            c*=mix(vec3(1.11,.8,.55),vec3(.428,.847,.769),variation)*(.68+.46*noise(vW.xz*7.58+vW.y));glare=.218;
          #elif defined(CLOWNFISH)
            c*=vec3(1.32,1.046+.13*variation,.967);
            c+=vec3(.08,.069,.043)*smoothstep(.08,.777,c.r);
            glare=.467;
          #elif defined(BUTTERFLYFISH)
            c=mix(c,vec3(dot(c,vec3(.29,.596,.114))),.126)*vec3(1.011,.928,.916);
          #elif defined(PARROTFISH)
            c*=mix(vec3(.976,1.014,.96),vec3(1.072,1.05,1.144),variation);
          #elif defined(IDOL)
            c*=mix(vec3(.878,.914,.912),vec3(1.036,.948,.757),variation);glare=.575;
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
          vec3 lit=litWater(c,vW,n,glare,.887+.2*variation,normalize(vN));
          gl_FragColor=vec4(cornea(lit,vW),1.);
        #endif
      }`,
  });
}
