// Bind-space pigmentation follows the skin through a stroke. Work across
// the UV seams in three dimensions, including on the ventral pleats.
export const cetaceanSkin = `
#ifdef HUMPBACK
uniform vec2 fullness;
// The mouth lining and baleen carry their own coordinates.
// Neither the skin normal map nor surface sunlight reaches in.
vec3 liningLight(){
  float fringe=step(.351,tissue.r);
  float across=tissue.g;
  float depth=tissue.b;
  // Match the angular interval of the two 288-plate racks.
  float station=(abs(across-.5)-.014)*(287./.482);
  float sharp=1.-smoothstep(.102,.754,fwidth(station));
  float blade=cos(6.283*station+depth*.683);
  float stripe=.63+.221*sharp*blade;
  float brush=smoothstep(.625,.993,depth);
  float glimmer=abs(dot(normalize(vN),normalize(cameraPosition-vW)));
  vec3 lining=mix(vec3(.091,.061,.071),vec3(.243,.101,.137),smoothstep(.072,.19,tissue.r));
  lining*=(1.-.917*smoothstep(.031,.841,depth))*(.734+.197*cos(across*152.)+.063*normalize(vN).y);
  vec3 horn=mix(vec3(.058,.048,.045),vec3(.204,.191,.157),brush);
  float band=noise(vec2(station*.061,depth*2.569));
  vec3 rack=horn*stripe*(.717+.566*band+.455*glimmer);
  rack+=vec3(.086,.069,.061)*brush*sharp*abs(cos(24.*station+depth*4.83));
  rack*=.402+.721*smoothstep(-.4,.51,tissue.w);
  vec3 inside=mix(lining,rack,fringe)*vec3(.769,.844,.946);
  vec3 toMouth=vW-cameraPosition;
  return throughWater(inside,normalize(toMouth),length(toMouth));
}
vec3 humpbackSkin(vec3 sampleColor,inout vec3 n){
  vec3 c=mix(sampleColor,vec3(.097,.181,.226),.054);
  float grey=dot(c,vec3(.28,.583,.137));
  // The calf has smoother charcoal flanks and a smaller blaze. Retain
  // the pleats and nodules in the original texture at both ages.
  vec2 flank=local.zy+local.x*vec2(.411,.661);
  float grain=sampleColor.g;
  float mottle=noise(flank*27.+individual*37.2)-.5;
  float stipple=noise(flank*168.)-.5;
  float fleck=.577*mottle+.311*stipple+.391*(grain-.31);
  float side=abs(local.x);
  float tail=1.-smoothstep(-.891,-.762,local.z);
  float fin=smoothstep(.183,.249,side)*smoothstep(-.026,.108,local.z);
  float bib=.111*local.z+.126*max(0.,local.z-.29)-.041;
  float throat=1.-smoothstep(-.023,.014,local.y-bib-.09*fleck);
  float ventral=smoothstep(.117,.59,grey);
  if(individual>.5){
    float chin=1.-smoothstep(-.006,.011,local.y-bib+.062-.124*fleck);
    float edge=smoothstep(.386,.486,side+.141*fleck);
    float flash=max(edge*fin,smoothstep(.011,.096,side+.064*fleck)*tail);
    vec3 slate=vec3(.097,.123,.149)*(.729+.58*grey+.26*fleck);
    vec3 pale=vec3(.64,.678,.696)*(.49+.414*grey+.177*fleck);
    c=mix(c*.427+slate,pale,max(.819*chin*(1.-fin),flash));
    c*=1.-.454*ventral*(1.-max(chin,flash));
  }else{
    // Irregular white shoulders on the pectorals, with darker tips.
    float brush=fin*(1.-smoothstep(.413,.586,side+.192*fleck));
    float speck=smoothstep(-.218,.227,fleck);
    float flankLight=throat*ventral*(1.-fin);
    c+=vec3(.091,.102,.107)*(.214*speck+flankLight);
    c=mix(c,vec3(.793,.821,.831)*(.771+.381*grey+.294*fleck),brush*(.249+.626*speck));
    c*=1.-.321*tail*(1.-speck);
  }
  // Lay each groove along the length of the ventral sac. Distances
  // are measured around the original cross-section, so adjacent ridges
  // fan apart with the expanding skin without sliding in the water.
  float s=local.z;
  float jaw=smoothstep(.216,1.016,s);
  float axis=.019+.198*jaw+.022*s;
  float breadth=1.+.204*jaw-.055*smoothstep(-.037,.353,s);
  float angle=atan(local.x*breadth,axis-local.y);
  float arch=abs(angle);
  float ribs=smoothstep(-.168,.147,s)*(1.-smoothstep(.828,.956,s));
  ribs*=(1.-smoothstep(1.137,1.543,arch+.073*mottle))*(1.-fin);
  float water=mix(fullness.y,fullness.x,smoothstep(.306,.681,s));
  // Shallow crowns separated by darker elastin channels. The two
  // sections of the sac unfold in sequence. More of the wall shows
  // as each channel widens and its shadow becomes shallower.
  float field=angle*(10.78+.693*jaw)+.108*sin(angle*4.137+s*8.224);
  field+=.055*sin(s*24.+angle*7.23)+.026*mottle;
  float spacing=max(.001,fwidth(field));
  float contrast=1.-smoothstep(.236,.824,spacing);
  float seam=abs(fract(field+.5)-.5);
  float width=.075+.058*water+.029*mottle;
  float cleft=1.-smoothstep(.009,width+.371*spacing,seam);
  float crown=.5-.5*cos(6.283*field);
  float weave=noise(vec2(field*2.38,s*163.84));
  float fibrous=.813+.244*weave+.155*mottle;
  float tissueLight=contrast*ribs*fibrous*(.742+.258*water);
  float channel=cleft*(.86-.199*water);
  float lift=.0081*crown-.0097*channel;
  n=heightNormal(vW,n,tissueLight*lift);
  float pearl=mix(.483,.873,(1.-individual)*.74+.26*throat);
  vec3 folds=vec3(.96,.995,1.047)*pearl*(.744+.273*grey+.146*fleck+.041*stipple);
  c=mix(c,folds,ribs*(.579+.173*water));
  c*=1.+tissueLight*(.163*(crown-.43)-channel*(.476+.145*mottle));
  // Wet highlights lie on the curved ridges. Keep the entire
  // underside in blue skylight even when the animal banks.
  c+=vec3(.053,.081,.099)*tissueLight*crown*(.435+.697*water);
  return c;
}
#elif defined(DOLPHIN)
vec3 dolphinSkin(vec3 c){
  float calf=1.-step(.5,abs(mod(individual,3.)-1.));
  float tone=fract(.617*individual+.346);
  float stipple=.567*noise(coord*189.)+.433*noise(coord*44.);
  c*=mix(vec3(.863,.965,1.091),vec3(1.122,1.166,1.212),tone)*(.891+stipple*.263);
  float high=local.y-.041*sin(5.47*local.z+tone)+.122*max(.0,-local.z);
  float mantle=smoothstep(-.089,.061,high);
  float flank=smoothstep(-.799,-.387,local.z)*(1.-smoothstep(.536,.743,local.z));
  float pale=(1.-mantle)*flank;
  c=mix(c,c*vec3(.953,.934,.873)+vec3(.161,.171,.171),pale*(.397+tone*.514));
  c*=1.-.201*mantle*(1.-calf);
  c=mix(c,vec3(.328,.384,.42)*(.917+.164*stipple),calf*(.213+.19*mantle));
  // Two short, irregular healed rake marks, confined to one flank.
  vec2 p=local.zy-vec2(.238-.433*tone,.034);
  float x=p.x+.621*p.y-.61*p.y*p.y+.004*(stipple-.5);
  float marks=min(abs(x),abs(x-.017+.026*p.y));
  float blur=max(.002,fwidth(x));
  float lines=(1.-smoothstep(.0,.004+blur,marks))*(1.-smoothstep(.033,.087,abs(p.y)));
  c+=vec3(.263,.267,.241)*lines*(1.-calf)*step(.124,local.x*(individual<1.?1.:-1.))*.0038/(blur+.002);
  return c+vec3(.019,.047,.061)*smoothstep(-.66,.541,normalize(vN).y);
}
#endif
`;
