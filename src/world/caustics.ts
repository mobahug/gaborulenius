import {
  AdditiveBlending,
  DoubleSide,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import { type Environment } from "./core";

// Refract a regular sheet of sunlight onto a plane in the water. As the
// surface tilts, neighbouring triangles can spread out, compress or fold
// over one another. Each carries the same energy as before refraction.
export function caustics(
  renderer: WebGLRenderer,
  env: Environment,
  compact: boolean,
) {
  const size = compact ? 384 : 512;
  const target = new WebGLRenderTarget(size, size, { depthBuffer: false });
  const map = target.texture;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  env.focused.value = map;
  const area = new Scene();
  const view = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const divisions = compact ? 131 : 165;
  // Extend past the tile edges so waves wrap with no missing light.
  const sheet = new Mesh(
    new PlaneGeometry(2.286, 2.286, divisions, divisions),
    new ShaderMaterial({
      uniforms: {
        swell: env.swell,
        seconds: env.seconds,
        width: { value: size },
      },
      side: DoubleSide,
      blending: AdditiveBlending,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
    uniform sampler2D swell;
    uniform float seconds;
    varying vec2 origin;
    void main(){
      origin=position.xy*.5+.5;
      vec2 a=textureLod(swell,origin+seconds*vec2(-.023,.015),1.).gb-.5;
      vec2 b=textureLod(swell,origin.yx+seconds*vec2(-.017,-.022),1.).bg-.5;
      vec2 c=textureLod(swell,2.*origin.yx-seconds*vec2(.031,.019),1.).bg-.5;
      vec2 slope=.0484*a+.0389*b+.0171*c;
      gl_Position=vec4(position.xy-2.*slope,0.,1.);
    }`,
      fragmentShader: `
    uniform float width;
    varying vec2 origin;
    void main(){
      vec2 a=dFdx(origin)*width,b=dFdy(origin)*width;
      float concentration=abs(a.x*b.y-a.y*b.x);
      gl_FragColor=vec4(vec3(.219*min(4.54,concentration)),1.);
    }`,
    }),
  );
  sheet.frustumCulled = false;
  sheet.material.forceSinglePass = true;
  area.add(sheet);
  return {
    scene: area,
    draw() {
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(area, view);
      renderer.setRenderTarget(previous);
    },
  };
}
