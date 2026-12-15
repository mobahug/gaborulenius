import { coastalWakeGLSL } from "./coastal-spray";
import { refractionGLSL } from "./pool-bed";
import { wavePatchGLSL } from "./wave-patch";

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
  wavePatchGLSL +
  coastalWakeGLSL +
  `
      uniform mat4 sceneToMirror;
      uniform sampler2D reflection;
      varying vec3 vWorld;
      uniform sampler2D foamMap;
      varying vec4 vImpact;
      void main(){
        vec3 p=vWorld;
        vec2 coord=p.xz;
        vec3 v=normalize(cameraPosition-p);
        float distanceEye=distance(cameraPosition,p);

        float t=seconds;
        float splash=vImpact.w;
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
        if(shore>.5&&p.z< -20.)coastalWake(coord,gradient,splash);
        gradient*=1.067+.851*splash-.095*shore;
        gradient-=vImpact.yz;
        vec4 agitation=disturbance(coord);
        gradient+=agitation.yz*(1.22-.19*shore)*(1.-smoothstep(.038,.171,length(fwidth(coord))));
        splash+=smoothstep(.35,1.,agitation.w)*.75;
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
        // A wind ripple can span many distant trees in a single pixel.
        // Filter over that angle, retaining a crisp image on calmer water.
        vec2 spread=fwidth(sampleUv)*vec2(textureSize(reflection,0));
        float lod=shore*clamp(log2(max(.1,dot(spread,vec2(.277)))),0.,3.84);
        vec4 mirror=textureLod(reflection,sampleUv,lod);
        vec3 reflected=mirror.rgb;
        // The stems meet the water a few centimetres along the ray,
        // well in front of the bank. The mirror stores their coverage in
        // inverse alpha so it filters exactly like the reflected colour.
        float nearby=0.;
        if(shore<.5&&distanceEye<15.&&p.z< -43.){
          vec4 contact=sceneToMirror*vec4(p+r*.154,1.);
          vec2 closeUV=.5+.5*contact.xy/max(.02,contact.w);
          vec4 sampleNear=textureLod(reflection,closeUV,0.);
          float border=max(abs(closeUV.x-.5),abs(closeUV.y-.5));
          nearby=(1.-sampleNear.a)*(1.-smoothstep(.48,.5,border));
          nearby*=1.-smoothstep(10.,15.,distanceEye);
          reflected=mix(reflected,sampleNear.rgb,nearby);
        }
        float fresnel=.022+.978*pow(1.-grazes,4.76);
        float cosR=sat(dot(r,sun));
        float spark=pow(cosR,mix(2376.,3757.,shore));
        float sparkle=pow(cosR,171.);
        float shadowing=shadow(p,n);
        float veil=leafLight(p);
        float light=shadowing*(.505+.611*veil);
        float depth=metresBelow(poolFloor(coord))+p.y+5.33;
        vec3 transmitted=throughWater(p,n,v,max(.012,depth),light,splash);
        vec3 sky=mix(vec3(.341,.692,.761),vec3(.923,.451,.269),shore);
        reflected=mix(reflected,sky,.074+.162*smoothstep(0.,.26,length(uv-sampleUv)));
        // A broken crest scatters light from a wider patch of sky.
        float scatter=smoothstep(.011,.227,length(agitation.yz));
        reflected=mix(reflected,sky,scatter*(.29-.18*shore));
        float reflectionWeight=.049+.91*fresnel*(1.-.514*hidden);
        vec3 color=sqrt(mix(transmitted*transmitted,reflected*reflected,reflectionWeight));
        color*=1.-.216*nearby;
        vec3 glitter=mix(vec3(1.,.927,.742),vec3(1.,.728,.467),shore);
        color+=glitter*((spark*1.58+sparkle*.126)*(.16+.874*mix(light,1.,shore)));
        if(shore>.5){
          float facing=dot(-v.xz,vec2(-sun.z,sun.x));
          float path=exp(-facing*facing*102.);
          float breakUp=smoothstep(.41,.736,.5+broad.y+.73*middle.y+detail.x);
          float shine=path*breakUp*(1.-smoothstep(.071,.436,v.y));
          color+=vec3(.621,.411,.167)*shine*(.5+.51*wind);
          // Reflections of the sky on small wavelets between the swells.
          float skim=pow(1.-sat(grazes+.048),2.);
          vec3 highSky=mix(vec3(.197,.174,.262),vec3(.394,.324,.397),skim);
          color=mix(color,highSky,(.083+.177*skim)*mirror.a);
        }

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
          // Low-pressure foam spreads out in patches, drifting with the current
          // instead of forming a fixed white disk below the rock.
          float froth=texture2D(foamMap,foamUV*.253+.068*detail+.047*boil).r;
          float roll=smoothstep(-.037,.044,vImpact.x);
          float island=smoothstep(.223,.758,.537*froth+.331*boil+.274*foamField);
          float wash=coast*(.467+.623*foamField+.156*sin(depth*42.-t*3.33));
          float force=splash*(.578+.647*island+.547*roll+.43*boil)+wash*(.568+.286*shore);
          float foam=smoothstep(.591,1.113,force+.232*fleck+.227*bubbles+.143*froth);
          vec3 white=mix(vec3(.817,.966,.951),vec3(.571,.384,.376),shore);
          color=mix(color,white*(.51+.181*fleck+.197*foamField+.264*froth),foam);
        }
        // The inverse alpha of the opaque scene marks the sunset sky
        // and sea. Solids and spray mask the far-water reconstruction.
        float land=mirror.a*(1.-smoothstep(41.,60.,distanceEye));
        gl_FragColor=vec4(color,1.-shore*(1.-land*.741));
      }
`;
