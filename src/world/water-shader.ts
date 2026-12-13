import { refractionGLSL } from "./pool-bed";

export const waves = `
float wake(vec2 q){
  float t=seconds;
  float a=texture2D(swell,q*.048+t*vec2(.014,.007)).r-.5;
  float b=texture2D(swell,q.yx*.112+t*vec2(.01,-.015)).r-.5;
  float rolling=sin(dot(q,vec2(.394,1.307))-3.66*t);
  float surge=sin(dot(q,vec2(-1.026,2.447))-5.13*t);
  return .061*a+.039*b+.012*surge+dark*(.059*rolling+.014*surge+.039*a);
}
`;

export const waterGLSL =
  refractionGLSL +
  `
      uniform mat4 sceneToMirror;
      uniform sampler2D reflection;
      uniform vec4 rings[6];
      uniform bool disturbed;
      vec3 wavefront(vec2 p){
        vec2 perturbation=vec2(0.);
        float foam=0.;
        float aa=1.-smoothstep(.053,.21,length(fwidth(p)));
        for(int i=0;i<6;i++){
          vec4 pulse=rings[i];
          float age=seconds-pulse.z;
          if(age>2.65||age<0.)continue;
          vec2 offset=p-pulse.xy;
          float d=length(offset);
          float r=age*(.918+.18*pulse.w);
          float edge=d-r;
          if(edge>.211||edge<-.662)continue;
          float size=.035+age*.124;
          float behind=smoothstep(-.058,.294,-edge);
          float scale=exp(-abs(edge+size*.87)/(size+.063))*(1.-behind*.361)*pulse.w;
          scale*=smoothstep(0.,.079,d)*smoothstep(0.,.068,age)*(1.-smoothstep(.342,2.65,age));
          float freq=32.-age*3.1;
          float phase=edge*freq;
          perturbation+=offset/max(.001,d)*(.441*scale*aa*cos(phase));
          foam+=scale*(.29+.54*aa*sin(phase)+.61*exp(-abs(edge)*38.));
        }
        return vec3(perturbation,foam);
      }
      varying vec3 vWorld;
      float ring(vec2 st,vec2 origin,float w,float t){
        vec2 delta=st-origin;
        float d=length(vec2(delta.x*.59,delta.y));
        float r=.065*sin(8.7*d-4.24*t)+.087*sin(4.14*d-3.98*t);
        return (1.-smoothstep(.77,5.51,d/w))*(.814+r);
      }
      void main(){
        vec3 p=vWorld;
        vec2 coord=p.xz;
        vec3 v=normalize(cameraPosition-p);
        float distanceEye=distance(cameraPosition,p);

        float t=seconds;
        float splash=0.;
        if(dark<.5){
          splash=ring(coord,vec2(5.3,-63.64),1.27,t);
          splash+=ring(coord,vec2(-5.65,-65.62),.727,t);
          splash+=ring(coord,vec2(6.78,-22.91),.936,t);
        }
        float shore=dark;
        float rolling=dot(coord,vec2(.394,1.307))-3.66*t;
        float surge=dot(coord,vec2(-1.026,2.447))-5.13*t;
        vec2 broad=texture2D(swell,coord*.048+t*vec2(.014,.007)).gb-.5;
        vec2 middle=texture2D(swell,coord.yx*.112+t*vec2(.01,-.015)).bg-.5;
        vec2 detail=waveSlope(coord*3.71,t*1.17);
        vec2 ripples=waveSlope(coord*11.83,t*1.91);
        vec2 swellSlope=(.012+.014*shore)*cos(surge)*vec2(-1.026,2.447)
                        +.059*shore*cos(rolling)*vec2(.394,1.307);
        vec2 gradient=-swellSlope-broad*(.151+.126*shore)-.194*middle;
        float wind=.69+.44*texture2D(swell,coord*.079+vec2(.024,.012)*t).r;
        gradient-=wind*((.223+.146*shore)*detail+(.145+.086*shore)*ripples);
        gradient*=.971+.948*splash;
        vec3 disturbance=vec3(0.);
        if(disturbed)disturbance=wavefront(coord);
        gradient+=disturbance.xy;
        vec3 n=normalize(vec3(gradient.x,1.,gradient.y));
        float grazes=sat(dot(v,n));
        vec3 r=reflect(-v,n);
        // Trace the reflected direction into the mirrored camera. The
        // change of angle is greatest near the eye and dies off naturally
        // with distance to the real reflected surface.
        vec3 reach=p+r*mix(9.,19.,shore);
        // A trough sees the next crest, never the underside of the sky.
        // Fall back to the local shoreline at these grazing angles.
        float hidden=1.-smoothstep(-.046,.043,r.y);
        reach.y=max(reach.y,-5.263+.007*distanceEye);
        vec4 mirrorClip=sceneToMirror*vec4(reach,1.);
        vec2 uv=mirrorClip.xy/max(.027,mirrorClip.w)*.5+.5;
        vec2 sampleUv=clamp(uv,vec2(.004),vec2(.996));
        vec3 reflected=texture2D(reflection,sampleUv).rgb;
        float fresnel=.022+.978*pow(1.-grazes,4.76);
        float cosR=sat(dot(r,sun));
        float spark=pow(cosR,2376.);
        float sparkle=pow(cosR,171.);
        float shadowing=shadow(p,n);
        float veil=leafLight(p);
        float light=shadowing*(.505+.611*veil);
        float depth=metresBelow(poolFloor(coord))+p.y+5.33;
        vec3 transmitted=throughWater(p,n,v,max(.012,depth),light,splash);
        vec3 sky=mix(vec3(.341,.692,.761),vec3(.923,.451,.269),shore);
        reflected=mix(reflected,sky,.074+.162*smoothstep(0.,.26,length(uv-sampleUv)));
        float reflectionWeight=.049+.91*fresnel*(1.-.514*hidden);
        vec3 color=sqrt(mix(transmitted*transmitted,reflected*reflected,reflectionWeight));
        vec3 glitter=mix(vec3(1.,.927,.742),vec3(1.,.728,.467),shore);
        color+=glitter*((spark*1.58+sparkle*.126)*(.16+.874*mix(light,1.,shore)));

        // Traces of broken foam run up against real shore geometry.
        // Generate the bubbles in world space so they stay attached to
        // the crests when the viewer walks or tilts the camera.
        float coast=1.-smoothstep(.043,.417,abs(depth));
        if(splash>.001||coast>.001){
          vec2 foamUV=coord+detail*.214+vec2(.076,-.217)*t;
          float foamField=texture2D(swell,foamUV*.687).r;
          float bubbles=texture2D(swell,foamUV.yx*2.9+gradient*.116).a;
          float fleck=noise(foamUV*18.2);
          float boil=fbm(coord*3.06+detail*.88+vec2(-.26,.59)*t);
          float wash=coast*(.467+.623*foamField+.156*sin(depth*42.-t*3.33));
          float force=splash*(.74+.716*boil)+wash*(.541+.286*shore);
          float foam=smoothstep(.625,1.182,force+.244*fleck+.229*bubbles);
          vec3 white=mix(vec3(.817,.966,.951),vec3(.571,.384,.376),shore);
          color=mix(color,white*(.61+.221*fleck+.203*foamField),foam);
        }
        color+=mix(vec3(.356,.624,.679),vec3(.526,.383,.339),shore)*disturbance.z;
        gl_FragColor=vec4(color,1.);
      }
`;
