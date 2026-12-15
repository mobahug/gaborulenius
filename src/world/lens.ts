// Reconstruct view-space distances from the same projection used for
// colour and shadows. Both sides of the waterline use these planes.
export const near = 0.045;
export const far = 126;

const opticsGLSL = `
uniform sampler2D zbuffer;
float metres(float z){
  return ${near}*${far}./(${far}.-z*(${far}.-${near}));
}
float depthKey(float depth){return depth/(depth+8.);}
`;

// One reduced-resolution pass for contact shadows and scattered light.
// Reconstruct a normal using the closer neighbour on each axis so a
// silhouette doesn't shade the next leaf or a distant patch of water.
export const contactGLSL =
  opticsGLSL +
  `
uniform vec2 crop;
vec3 cameraPoint(vec2 uv){
  return metres(texture2D(zbuffer,uv).r)*vec3((uv*2.-1.)*lens,-1.);
}
vec3 tangent(vec3 point,vec2 uv,vec2 axis){
  vec3 a=cameraPoint(uv+axis)-point;
  vec3 b=point-cameraPoint(uv-axis);
  return abs(a.z)<abs(b.z)?a:b;
}
float occlusion(vec2 uv,float depth){
  if(depth>32.)return 0.;
  vec3 centre=depth*vec3((uv*2.-1.)*lens,-1.);
  vec2 texel=1.5/screen;
  vec3 dx=tangent(centre,uv,vec2(texel.x,0.));
  vec3 dy=tangent(centre,uv,vec2(0.,texel.y));
  vec3 n=normalize(cross(dx,dy));
  float spread=min(.9,.19+.034*depth);
  float phase=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 dir=vec2(cos(phase*6.283),sin(phase*6.283));
  vec2 extent=spread/(2.*depth*lens);
  float shade=0.;
  #ifdef AIR
    float wildlife=blockedSky(centre,dir);
  #endif
  for(int i=0;i<12;i++){
    float u=(float(i)+.55)/12.;
    vec2 sampleUv=uv+dir*extent*u*u;
    sampleUv.y=clamp(sampleUv.y,crop.x+texel.y,crop.y-texel.y);
    vec3 v=cameraPoint(sampleUv)-centre;
    float dist=dot(v,v);
    float h=max(0.,(dot(n,v)-(.0022+.00046*depth))*inversesqrt(dist+.00001)-.068);
    shade+=h*sat(1.-dist/(spread*spread));
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  }
  float nearby=min(.58,shade*.18)*(1.-smoothstep(14.,32.,depth));
  #ifdef AIR
    nearby+=wildlife*(1.-nearby);
  #endif
  return nearby;
}
varying vec2 corner;
void main(){
  vec2 uv=corner*.5+.5;
  float depth=metres(texture2D(zbuffer,uv).r);
  vec2 incident=vec2(0.);
  #ifdef AIR
    if(dark<.1)incident.x=scatter(uv,depth);
  #else
    // The abyss still has ambient light. Fade the shafts before skipping
    // their samples so the final few percent cannot flash on either side.
    float shafts=1.-smoothstep(.939,.999,dark);
    if(shafts>0.)incident=scatter(uv,depth)*shafts;
  #endif
  gl_FragColor=vec4(incident.x,depthKey(depth),occlusion(uv,depth),incident.y);
}
`;

// A depth-weighted reconstruction keeps contact shading from bleeding
// onto the background. The light shafts can use a wider filter.
export const resolveGLSL =
  opticsGLSL +
  `
uniform sampler2D shafts,envColor;
vec2 sampleContact(vec4 s,float key,float weight){
  float w=weight*max(0.,1.-21.*abs(key-s.y));
  return vec2(s.z*w,w);
}
vec3 illumination(vec2 uv,float depth){
  vec2 stepSize=1./vec2(textureSize(shafts,0));
  #ifndef WATER
    stepSize*=.937;
  #endif
  vec4 c=texture2D(shafts,uv);
  vec4 a=texture2D(shafts,uv+vec2(stepSize.x,0.));
  vec4 b=texture2D(shafts,uv-vec2(stepSize.x,0.));
  vec4 f=texture2D(shafts,uv+vec2(0.,stepSize.y));
  vec4 g=texture2D(shafts,uv-vec2(0.,stepSize.y));
  float key=depthKey(depth);
  vec2 contact=sampleContact(c,key,2.4)+sampleContact(a,key,1.)+sampleContact(b,key,1.)
               +sampleContact(f,key,1.)+sampleContact(g,key,1.);
  #ifdef WATER
    // Equal weights cancel the five sampling phases in scatter().
    // Only the light field is integrated, never the animal's colour.
    vec2 beam=(c.ra+a.ra+b.ra+f.ra+g.ra)*.2;
  #else
    vec2 beam=c.ra*.39+(a.ra+b.ra+f.ra+g.ra)*.1525;
  #endif
  return vec3(beam.x,contact.x/(.25+contact.y),beam.y);
}

// Limit subpixel shimmer on ropes and fern edges. Defocus grows with
// distance from the focal plane, leaving the subject and path in focus.
vec4 photograph(vec2 uv,float depth){
  vec4 pixelColor=texture2D(envColor,uv);
  vec3 c=pixelColor.rgb;
  float focus=1.8*sat(1.71/depth-.86)+.576*smoothstep(12.,38.,depth);
  vec2 pixel=(.506+focus*min(1.43,screen.y/886.))/screen;
  vec3 a=texture2D(envColor,uv-pixel.xy).rgb;
  vec3 b=texture2D(envColor,uv+vec2(pixel.x,-pixel.y)).rgb;
  vec3 f=texture2D(envColor,uv+pixel.xy).rgb;
  vec3 g=texture2D(envColor,uv+vec2(-pixel.x,pixel.y)).rgb;
  vec3 mean=(a+b+f+g)*.25;
  float contrast=dot(abs(c-mean),vec3(.243,.668,.089));
  float blend=smoothstep(.021,.164,contrast);
  return vec4(mix(c,mean,min(.756,.123+.415*blend+.543*focus)),pixelColor.a);
}
`;
