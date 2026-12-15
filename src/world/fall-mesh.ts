import { BufferGeometry, Float32BufferAttribute } from "three";
import { random } from "../lib/math";
import { ribbon, parcel, type River } from "./cascade-profile";

// Build disconnected strips in one indexed mesh, in back-to-front order.
// The moving surface, churn and spray all sample the same release profile.
function strips() {
  const vertices: number[] = [],
    data: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  function point(
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    a: number,
    b: number,
    c: number,
    d: number,
  ) {
    vertices.push(x, y, z);
    uv.push(u, v);
    data.push(a, b, c, d);
  }
  function join(nx: number, ny: number) {
    const start = vertices.length / 3,
      stride = ny + 1;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const k = start + i * stride + j;
        indices.push(k, k + 1, k + stride, k + stride, k + 1, k + stride + 1);
      }
  }
  function finish(padding: number) {
    const shape = new BufferGeometry();
    shape.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    shape.setAttribute("flow", new Float32BufferAttribute(data, 4));
    if (indices.length) shape.setIndex(indices);
    shape.computeBoundingSphere();
    shape.boundingSphere!.radius += padding;
    return shape;
  }
  return { point, join, finish };
}

export function fallingWater(channels: River) {
  const water = strips();
  for (const front of [0, 1]) {
    for (const channel of channels) {
      if (front && channel.flow < 0.7) continue;
      const nx = Math.ceil(channel.width * 16) + 2;
      const ny = Math.ceil(15 + 1.6 * (channel.lip - channel.base));
      water.join(nx, ny);
      for (let i = 0; i <= nx; i++) {
        const u = i / nx,
          jet = ribbon(channel, u, front);
        for (let j = 0; j <= ny; j++) {
          const v = (j / ny) * 1.147 - 0.105;
          const { x, y, z } = parcel(jet, v);
          water.point(
            x,
            y,
            z,
            jet.x,
            jet.duration * v,
            v,
            jet.strength,
            front,
            Math.min(u, 1 - u),
          );
        }
      }
    }
  }
  return water.finish(0.57);
}

export function whitewater(channels: River) {
  const boil = strips();
  for (const river of channels) {
    const nx = Math.ceil(11 * river.width) + 7,
      ny = 14;
    const scale = Math.min(
      1,
      river.flow * Math.sqrt((river.lip - river.base) * 0.133),
    );
    const width = river.width + scale * 1.781;
    const at = parcel(ribbon(river, 0.5), 1);
    boil.join(nx, ny);
    for (let i = 0; i <= nx; i++) {
      const x = (i / nx - 0.5) * width;
      for (let j = 0; j <= ny; j++) {
        const z = ((j / ny) * 3.48 - 1.42) * scale;
        const d = Math.hypot(
          Math.max(0, Math.abs(x) - river.width * 0.462),
          z * 0.709,
        );
        boil.point(
          at.x + x,
          river.base,
          at.z + z,
          x,
          z,
          scale,
          d / scale,
          river.flow,
          river.x,
        );
      }
    }
  }
  return boil.finish(0.97);
}

export function spindrift(channels: River, seed: number) {
  const mist = strips(),
    rand = random(seed);
  for (const river of channels) {
    const rows = Math.ceil((104 + 417 * river.flow) * river.width);
    const size = Math.sqrt((river.lip - river.base) / 11.48) * river.flow;
    for (let i = 0; i < rows; i++) {
      const stream = ribbon(river, rand(), rand());
      const site = parcel(stream, 1);
      // Most spray is low and ballistic. A small fraction is carried up
      // by the air or detaches from the outside of the falling water.
      const type = i < rows * 0.024 ? 1 : i < rows * 0.266 ? 2 : 0;
      const at = type === 2 ? stream : site;
      mist.point(
        at.x,
        at.y,
        at.z,
        stream.duration,
        stream.vz,
        rand(),
        rand(),
        size,
        type,
      );
    }
  }
  return mist.finish(5.3);
}
