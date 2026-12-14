import { DoubleSide, ShaderMaterial } from "three";
import { commonGLSL, type Environment } from "./core";
import { eyeSettings, eyeVaryings, eyeVertex, eyeFragment } from "./eyes";
import { flexWing, type rayWings } from "./ray-wings";
import { seaLighting } from "./sea";

const varyings = `
  varying vec3 localPosition,vW,vN;
  varying float part;
  varying vec2 fin;
`;
const vertexShader =
  commonGLSL +
  varyings +
  eyeVaryings +
  `
  uniform float stroke,feed,turn;
  attribute float kind;
  attribute vec3 fedPosition,fedNormal;
  ${flexWing}

  void main(){
    float intake=feed;
    if(abs(kind-2.)<.5)intake=clamp(feed+.09*sign(position.x)*sin(stroke*.68),0.,1.);
    vec3 p=mix(position,fedPosition,intake);
    vec3 n=normalize(mix(normal,fedNormal,intake));
    localPosition=position;
    part=kind;
    fin=uv;
    if(kind<.5||abs(kind-4.)<.5)flexWing(p,n);
    if(abs(kind-1.)<.5){
      // Passive whip trailing the banking body, not a propulsive tail.
      float back=max(0.,-p.z-.392);
      float bend=stroke*.52-back*2.7;
      p.xy+=back*back*vec2(.068*cos(bend)-.181*turn,.042*sin(bend-.6));
    }
    if(abs(kind-2.)<.5){
      float tip=smoothstep(.35,1.,uv.x);
      p.y+=tip*.012*cos(stroke*.63+.67*sign(p.x));
    }
    if(kind>6.5){
      float tail=smoothstep(.272,1.,uv.x);
      float flick=sin(seconds*7.51-5.73*uv.x);
      p.x+=tail*(.014*flick+.036*turn);
      p.y+=tail*.009*cos(stroke-.72);
    }
    vN=normalize(mat3(modelMatrix)*n);
    vec4 v=modelMatrix*vec4(p,1.);
    ${eyeVertex}
    vW=v.xyz;
    gl_Position=projectionMatrix*viewMatrix*v;
  }`;

const pigment = `
  // Mobula birostris. Broad T-shaped black saddle between the shoulders,
  // mottling on the abdomen and a charcoal V along the trailing edges.
  vec3 hide(vec3 p,vec3 ink,vec3 pearl,float grit,float cloud){
    float w=abs(p.x), z=p.z;
    float seam=.023*(cloud-.5)+.009*(grit-.5);
    float inner=.083+.037*smoothstep(-.05,.191,z);
    float shoulder=min(z+.089-.504*(w-.092),.176-.026*w-z);
    shoulder=min(shoulder,w-inner)-seam;
    float white=smoothstep(-.009,.013,shoulder)*(1.-smoothstep(.443,.645,w));
    float soften=.76+.24*smoothstep(.019,.079,shoulder);
    float stripe=smoothstep(.88,.975,fin.x)*(1.-smoothstep(.955,1.,fin.x));
    vec3 back=mix(ink,pearl,white*soften*.922);
    back+=vec3(.025,.034,.039)*stripe*smoothstep(.219,.516,w);
    float freckle=noise(p.xz*26.+vec2(.661*cloud,.296*grit));
    float specks=smoothstep(.684,.772,freckle)*smoothstep(.021,.071,-z)
      *(1.-smoothstep(.132,.233,w));
    float fringe=.249+.103*cloud+.047*grit+.143*smoothstep(.7,1.,w);
    float border=1.-smoothstep(fringe-.09,fringe+.068,fin.x+.033*cloud);
    float chin=smoothstep(.216,.337,z+seam)*(1.-smoothstep(.141,.252,w));
    float dark=max(border,max(specks,chin));
    float edge=smoothstep(.944,.989,fin.x)*smoothstep(.216,.398,w);
    vec3 belly=mix(pearl,ink,max(dark,.839*edge));
    float lower=1.-smoothstep(-.039,.061,fin.y-.008*grit);
    vec3 tone=mix(back,belly,lower);
    // The dark mask follows the cheek down into the rolled fins.
    float mask=length((p.zy-vec2(.342,.009))/vec2(.079,.045));
    float cheek=smoothstep(.151,.199,w)*(1.-smoothstep(.65,1.1,mask+.055*cloud));
    vec2 fold=p.zy-vec2(.292,.018);
    fold.y+=fold.x*(.363+5.*fold.x);
    float spiracle=length(fold/vec2(.018,.0041));
    float slot=(1.-smoothstep(.651,1.21,spiracle))*smoothstep(.18,.218,w);
    return mix(tone,ink,cheek)*(1.-.831*slot);
  }
  // Fine, irregular ridges at the margin of the filtering cavity.
  vec3 mouth(vec3 ink,vec3 p,float grit){
    float d=abs(fin.y);
    float folds=pow(.5+.5*cos(p.x*382.+p.z*27.+.496*grit),3.);
    vec3 tissue=vec3(.189,.142,.151)*(.45+.5*grit+.371*folds);
    float hood=smoothstep(.138,.516,d);
    vec3 lip=mix(tissue,ink,smoothstep(.337,.671,d));
    float rim=1.-smoothstep(.0,.109,abs(d-.513));
    return lip*hood+vec3(.133,.161,.176)*rim*(.36+.7*grit);
  }
`;

const fragmentShader =
  commonGLSL +
  varyings +
  seaLighting +
  eyeFragment +
  pigment +
  `
  void main(){
    if(baking){gl_FragColor=blocker();return;}
    vec3 n=normalize(vN);
    vec3 p=localPosition;
    float w=abs(p.x),z=p.z;
    // Keep fine detail in material space as the disc bends and rolls.
    vec2 uv=p.xz+vec2(.39,.84)*p.y;
    float px=length(fwidth(uv));
    float detail=1.-smoothstep(.002,.009,px);
    float grit=mix(.5,noise(uv*273.),detail);
    float cloud=noise(uv*43.+.487*grit);
    float weather=noise(uv*13.+.345*cloud);
    vec3 ink=vec3(.064,.088,.109)*(.323+.545*grit+.517*cloud+.604*weather);
    vec3 pearl=vec3(.986,1.046,1.085)*(.77+.21*grit+.129*cloud+.084*weather);
    vec3 color=ink;
    float shine=.463;
    float absorption=1.;
    if(part<.5){
      color=hide(p,ink,pearl,grit,cloud);
      float opening=(1.-smoothstep(.118,.157,w))*(1.-smoothstep(.66,.93,abs(fin.y)));
      color=mix(color,mouth(ink,p,grit),opening);
      absorption=1.-opening*(1.-smoothstep(.17,.55,abs(fin.y)));
      // Minor scuffs in the skin around the shoulders.
      float line=abs(z+.304*w-.27+.012*cloud);
      float scratch=1.-smoothstep(.0008,.0032+px,line);
      color+=.147*scratch*smoothstep(.138,.245,p.x)*(1.-smoothstep(.25,.36,p.x))*detail;
      float under=1.-smoothstep(.221,.376,z);
      color*=1.-.104*under*exp(-abs(w-.133)*12.);
      float trail=(.176-z)/.241;
      float rider=abs(p.x+.017-.038*trail);
      color*=1.-.451*(1.-smoothstep(.006,.026,rider))
        *smoothstep(-.037,.056,trail)*(1.-smoothstep(.24,.81,trail))*step(.0,-p.y);
    }else if(part<1.5){
      color=mix(ink,pearl,.319*smoothstep(.51,1.25,fin.y));
    }else if(part<2.5){
      float lining=(1.-smoothstep(-.724,-.128,fin.y))*smoothstep(.29,.64,fin.x);
      float lip=1.-smoothstep(.04,.137,abs(fin.y));
      color=mix(ink,pearl,.956*lining+.76*lip*smoothstep(.52,.96,fin.x));
      color*=.81+.21*smoothstep(.148,.842,fin.x);
    }else if(part<3.5){
      float eye=length((p.zy-vec2(.33,.016))/vec2(.0127,.0117));
      float ridge=smoothstep(.891,1.127,eye)*(1.-smoothstep(1.184,1.678,eye));
      float groove=1.-smoothstep(.82,1.,eye);
      color=ink*(.978+.236*ridge-.47*groove)+.009*ridge;
      shine=.75;
    }else if(part<4.5){
      float slit=smoothstep(.468,.785,fin.y);
      float tip=1.-smoothstep(.016,.109,abs(fin.x-.078));
      color=mix(pearl,ink,sat(.928*slit+.842*tip*smoothstep(.341,.694,fin.y)));
      color*=.861+.233*sin(fin.y*3.14159);
      shine=.165;
    }else if(part<5.5){
      color=ink*(1.+.624*fin.y);
    }else if(part<6.5){
      color=mix(ink,pearl,.762*(1.-smoothstep(-.501,.02,n.y)));
    }else{
      float rim=abs(fin.y);
      float stripe=1.-smoothstep(.042,.131,abs(rim-.518));
      float side=smoothstep(.372,.71,rim);
      color=mix(ink*.466,ink*2.176,side);
      color=mix(color,pearl,.676*stripe*(1.-smoothstep(.76,.894,fin.x)));
      float iris=length((fin-vec2(.107,-.028))/vec2(.012,.36));
      color*=.31+.69*smoothstep(.57,1.21,iris);
      color+=.213*(1.-smoothstep(.08,.288,abs(iris-.957)));
      if(rim>1.5||fin.x>.852){
        float edge=rim>1.5?rim-2.:smoothstep(.875,1.,fin.x)*rim;
        color=mix(ink*.89,pearl,.469*smoothstep(.85,1.,edge));
      }
    }
    vec3 textureNormal=normalize(n+.051*vec3(grit-.5,weather-.5,cloud-.5));
    vec3 skin=litWater(color,vW,textureNormal,shine,1.051,n);
    skin=mix(throughWater(vec3(0.),normalize(vW-cameraPosition),distance(vW,cameraPosition)),skin,absorption);
    gl_FragColor=vec4(cornea(skin,vW),1.);
  }`;

export function mantaSkin(env: Environment, fins: ReturnType<typeof rayWings>) {
  return new ShaderMaterial({
    uniforms: {
      ...env,
      ...eyeSettings("manta"),
      stroke: { value: 0 },
      wing: { value: fins.wing },
      feed: { value: 0 },
      turn: { value: 0 },
    },
    defines: {
      SWIMMER: 1,
      MANTA: 1,
      CORNEA: 1,
      STRIPS: fins.count,
      ROOT: fins.root,
    },
    side: DoubleSide,
    vertexShader,
    fragmentShader,
  });
}
