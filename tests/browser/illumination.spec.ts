import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { commonGLSL } from "../../src/world/core";
import { seaLighting } from "../../src/world/sea";
import { resolveGLSL } from "../../src/world/lens";
import { scatterGLSL, volumeGLSL } from "../../src/world/underwater";

async function probe(page: Page, fragment: string) {
  return page.evaluateHandle((lighting) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const gl = canvas.getContext("webgl2")!;
    const program = gl.createProgram()!;
    function add(stage: number, source: string) {
      const shader = gl.createShader(stage)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader)!);
      gl.attachShader(program, shader);
    }
    add(
      gl.VERTEX_SHADER,
      `#version 300 es
      void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`,
    );
    add(
      gl.FRAGMENT_SHADER,
      `#version 300 es
      precision highp float;
      #define texture2D texture
      ${lighting}`,
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program)!);
    gl.useProgram(program);
    const location = (name: string) => gl.getUniformLocation(program, name);
    gl.uniform1f(location("place"), 4);
    gl.uniform3f(location("sun"), 0.6, 0.8, 0);
    gl.uniform3f(location("cameraPosition"), 0, -5, -19.5);

    const pixel = new Uint8Array(4);
    function intensity() {
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (gl.getError() !== gl.NO_ERROR)
        throw new Error("Lighting probe failed");
      return pixel[0] + pixel[1] + pixel[2];
    }

    function shadowDepth() {
      gl.uniform1i(location("reefDepth"), 1);
      gl.uniform1i(location("swimmerDepth"), 1);
      const texture = gl.TEXTURE_2D;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(texture, gl.createTexture());
      gl.texStorage2D(texture, 1, gl.DEPTH_COMPONENT16, 1, 1);
      gl.texParameteri(
        texture,
        gl.TEXTURE_COMPARE_MODE,
        gl.COMPARE_REF_TO_TEXTURE,
      );
      gl.texParameteri(texture, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.activeTexture(gl.TEXTURE0);
    }
    return { gl, location, intensity, shadowDepth };
  }, fragment);
}

// Exercise the GLSL on the GPU with two known intensities of surface light.
// A normal-map ripple faces the sun even on the body's lower flank. It
// must never let a bright caustic leak onto that part of the animal.
test("only the top of a swimmer catches moving surface light", async ({
  page,
}) => {
  const sample = await probe(
    page,
    `      #define SWIMMER 1
      #define HUMPBACK 1
      uniform vec3 shape,cameraPosition;
      out vec4 colour;
      ${commonGLSL + seaLighting}
      void main(){
        colour=vec4(litWater(vec3(.216),vec3(0.,-5.,-20.),sun,.67,1.,shape),1.);
      }`,
  );
  const {
    body: [belly, flank, back, occluded],
    contact,
    distant,
    open,
  } = await sample.evaluate(({ gl, location, intensity, shadowDepth }) => {
    gl.uniform1f(location("swimmerTexel"), 0.024);
    gl.uniform1i(location("swimmerBlockers"), 2);
    // A subpixel swimmer covers half a filtered footprint. Keep its
    // distance fixed while the receiver moves from contact into penumbra.
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([64, 128, 0, 255]),
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    const texture = gl.TEXTURE_2D;
    shadowDepth();
    gl.bindTexture(texture, gl.createTexture());
    gl.texStorage2D(texture, 1, gl.RGBA8, 1, 1);
    gl.texParameteri(texture, gl.TEXTURE_MIN_FILTER, gl.NEAREST);

    function brightness(red: number) {
      gl.texSubImage2D(
        texture,
        0,
        0,
        0,
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([red, 128, 128, 255]),
      );

      return intensity();
    }
    const result = [
      [-1, 0],
      [-0.28, 0.96],
      [1, 0],
      [1, 0],
    ].map(([up, x], i) => {
      gl.activeTexture(gl.TEXTURE1);
      gl.texParameteri(
        texture,
        gl.TEXTURE_COMPARE_FUNC,
        i === 3 ? gl.NEVER : gl.ALWAYS,
      );
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform3f(location("shape"), x, up, 0);
      return [brightness(0), brightness(180)];
    });
    const contact = brightness(180);
    const translate = new Float32Array(16);
    translate[14] = 0.146;
    gl.uniformMatrix4fv(location("swimmerProjection"), false, translate);
    const distant = brightness(180);
    translate[12] = 1.01;
    gl.uniformMatrix4fv(location("swimmerProjection"), false, translate);
    const open = brightness(180);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return { body: result, contact, distant, open };
  });
  expect(belly[0]).toBeGreaterThan(0);
  expect(belly[0]).toEqual(belly[1]);
  expect(flank[0]).toEqual(flank[1]);
  expect(back[1] - back[0]).toBeGreaterThan(90);
  expect(occluded[1]).toBeLessThan(back[1] * 0.65);
  expect(contact).toBeLessThan(distant - 30);
  expect(distant).toBeLessThan(open - 30);
  expect(open).toEqual(back[1]);
});

test("a swimmer casts a soft shadow in sunlit open water without darkening the abyss", async ({
  page,
}) => {
  const sample = await probe(
    page,
    `
    ${commonGLSL + scatterGLSL}
    uniform vec2 column;
    out vec4 colour;
    void main(){
      vec3 ray=normalize(vec3(.16,.18,-1.));
      vec3 water=vec3(.21,.42,.53);
      colour=vec4(oceanLight(water,column.x,ray,vec3(0.,-13.,0.),.53,column.y),1.);
    }`,
  );
  const [sun, shade, near, short, dark, deep] = await sample.evaluate(
    ({ gl, location, intensity }) => {
      const values = [
        [18, 0, 0],
        [18, 0.24, 0],
        [0.025, 0, 0],
        [0.025, 0.24, 0],
        [18, 0, 1],
        [18, 0.24, 1],
      ].map(([distance, shadow, night]) => {
        gl.uniform2f(location("column"), distance, shadow);
        gl.uniform1f(location("dark"), night);
        return intensity();
      });
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return values;
    },
  );
  expect(shade).toBeLessThan(sun - 28);
  expect(shade).toBeGreaterThan(sun * 0.55);
  expect(Math.abs(short - near)).toBeLessThan(3);
  expect(dark).toEqual(deep);
});

// Give every pixel the same long ray through moving water. Its apparent
// brightness may change with the waves but must not depend on screen position.
test("reconstructing one submerged ray leaves no moving grid on the water", async ({
  page,
}) => {
  const sample = await probe(
    page,
    commonGLSL +
      volumeGLSL +
      "\n#define WATER\n" +
      resolveGLSL +
      `
    uniform bool resolve;
    out vec4 colour;
    void main(){
      if(resolve){
        vec2 uv=gl_FragCoord.xy/screen;
        colour=vec4(illumination(uv,70.).x,0.,0.,1.);
      }else{
        float light=scatter(vec2(.5),70.).x;
        colour=vec4(light,depthKey(70.),0.,1.);
      }
    }`,
  );
  const result = await sample.evaluate(({ gl, location, shadowDepth }) => {
    const n = 24;
    gl.canvas.width = gl.canvas.height = n;
    gl.viewport(0, 0, n, n);
    gl.uniform2f(location("screen"), n, n);
    gl.uniform3f(location("eye"), 0, -12, 0);
    gl.uniformMatrix4fv(
      location("rotation"),
      false,
      [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    );
    shadowDepth();
    const tex = gl.TEXTURE_2D;
    gl.bindTexture(tex, gl.createTexture());
    const waves = new Uint8Array(256 * 256 * 4);
    for (let i = 0; i < 256 * 256; i++) {
      const u = i % 256,
        v = i >> 8;
      waves.set(
        [
          127 +
            48 * Math.sin(0.147 * u) +
            76 * Math.cos(0.32 * v + 0.38 * Math.sin(0.82 * u)),
          128,
          128,
          63 + 61 * Math.sin(0.27 * u + 0.47 * v),
        ],
        4 * i,
      );
    }
    gl.texImage2D(
      tex,
      0,
      gl.RGBA,
      256,
      256,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      waves,
    );
    gl.generateMipmap(tex);
    gl.activeTexture(gl.TEXTURE2);
    gl.uniform1i(location("shafts"), 2);
    gl.bindTexture(tex, gl.createTexture());
    gl.texParameteri(tex, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const pixels = new Uint8Array(n * n * 4);
    const output = [0, 0.42, 1.12, 2.74, 6.17, 12.41].map((t) => {
      gl.uniform1f(location("seconds"), t);
      gl.uniform1i(location("resolve"), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.copyTexImage2D(tex, 0, gl.RGBA, 0, 0, n, n, 0);
      gl.uniform1i(location("resolve"), 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      if (gl.getError() !== gl.NO_ERROR)
        throw new Error("Underwater probe failed");
      let min = 255,
        max = 0;
      for (let y = 2; y < n - 2; y++)
        for (let x = 2; x < n - 2; x++) {
          const level = pixels[(x + n * y) * 4];
          min = Math.min(min, level);
          max = Math.max(max, level);
        }
      return { min, max };
    });
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return output;
  });
  const levels = result.map(({ max }) => max);
  expect(Math.max(...result.map(({ min, max }) => max - min))).toBeLessThan(3);
  expect(Math.max(...levels) - Math.min(...levels)).toBeGreaterThan(2);
});
