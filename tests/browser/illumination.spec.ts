import { test, expect } from "./fixtures";
import { commonGLSL } from "../../src/world/core";
import { seaLighting } from "../../src/world/sea";

// Exercise the GLSL on the GPU with two known intensities of surface light.
// A normal-map ripple faces the sun even on the body's lower flank. It
// must never let a bright caustic leak onto that part of the animal.
test("only the top of a swimmer catches moving surface light", async ({
  page,
}) => {
  const [belly, flank, back, occluded] = await page.evaluate((lighting) => {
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
      #define SWIMMER 1
      #define HUMPBACK 1
      uniform vec3 shape,cameraPosition;
      out vec4 colour;
      ${lighting}
      void main(){
        colour=vec4(litWater(vec3(.216),vec3(0.,-5.,-20.),sun,.67,1.,shape),1.);
      }`,
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program)!);
    gl.useProgram(program);
    const location = (name: string) => gl.getUniformLocation(program, name);
    gl.uniform1f(location("place"), 4);
    gl.uniform3f(location("sun"), 0.6, 0.8, 0);
    gl.uniform3f(location("cameraPosition"), 0, -5, -19.5);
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
    gl.bindTexture(texture, gl.createTexture());
    gl.texStorage2D(texture, 1, gl.RGBA8, 1, 1);
    gl.texParameteri(texture, gl.TEXTURE_MIN_FILTER, gl.NEAREST);

    const pixel = new Uint8Array(4);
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
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (gl.getError() !== gl.NO_ERROR)
        throw new Error("Lighting probe failed");
      return pixel[0] + pixel[1] + pixel[2];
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
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return result;
  }, commonGLSL + seaLighting);
  expect(belly[0]).toBeGreaterThan(0);
  expect(belly[0]).toEqual(belly[1]);
  expect(flank[0]).toEqual(flank[1]);
  expect(back[1] - back[0]).toBeGreaterThan(90);
  expect(occluded[1]).toBeLessThan(back[1] * 0.65);
});
