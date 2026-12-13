import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  type Color,
  Float32BufferAttribute,
  IcosahedronGeometry,
  type Matrix4,
  Vector3,
} from "three";
import { noise, ridge } from "./core";
import { random } from "../lib/math";

export function surface(
  nx: number,
  nz: number,
  point: (u: number, v: number) => number[],
) {
  const count = (nx + 1) * (nz + 1);
  const position = new Float32Array(count * 3);
  const tex = new Float32Array(count * 2);
  const info = new Float32Array(count);
  const indices =
    count > 65535 ? new Uint32Array(6 * nx * nz) : new Uint16Array(6 * nx * nz);
  let index = 0;
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const u = i / nx,
        v = j / nz,
        [x, y, z, a, b, c = 1] = point(u, v);
      const k = j * (nx + 1) + i;
      position[k * 3] = x;
      position[k * 3 + 1] = y;
      position[k * 3 + 2] = z;
      tex[k * 2] = a;
      tex[k * 2 + 1] = b;
      info[k] = c;
      if (i === nx || j === nz) continue;
      indices[index++] = k;
      indices[index++] = k + nx + 1;
      indices[index++] = k + 1;
      indices[index++] = k + 1;
      indices[index++] = k + nx + 1;
      indices[index++] = k + nx + 2;
    }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(position, 3));
  geo.setAttribute("uv", new BufferAttribute(tex, 2));
  geo.setAttribute("info", new BufferAttribute(info, 1));
  geo.setIndex(new BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

// Sample a transformed triangle without allocating scratch vectors for
// each attempt. The caller copies points kept after the next sample.
export function surfaceSampler(rand: () => number) {
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    point = new Vector3(),
    normal = new Vector3();
  return (geometry: BufferGeometry, transform: Matrix4) => {
    const index = geometry.index!,
      position = geometry.attributes.position;
    const k = 3 * Math.floor((rand() * index.count) / 3);
    a.fromBufferAttribute(position, index.getX(k)).applyMatrix4(transform);
    b.fromBufferAttribute(position, index.getX(k + 1)).applyMatrix4(transform);
    c.fromBufferAttribute(position, index.getX(k + 2)).applyMatrix4(transform);
    point
      .addVectors(a, b)
      .add(c)
      .multiplyScalar(1 / 3);
    normal.crossVectors(b.sub(a), c.sub(a)).normalize();
    return { point, normal };
  };
}

// All rock variants at a given resolution share the same topology. Weld
// the sphere once, before deforming it into the individual rock shapes.
const spheres = new Map<number, BufferGeometry>();
function rockTemplate(res: number) {
  const prior = spheres.get(res);
  if (prior) return prior;
  const source = new IcosahedronGeometry(1, res);
  const { position, uv } = source.attributes;
  const vertices: number[] = [],
    coords: number[] = [],
    indices: number[] = [];
  const corners = new Map<number, number>();
  for (let i = 0; i < position.count; i++) {
    // Pack the three rounded coordinates in 51 bits. The sphere's radius
    // is one and 17 bits hold every value from -50000 to 50000.
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const key =
      (Math.round(x * 5e4) * 131072 + Math.round(y * 5e4)) * 131072 +
      Math.round(z * 5e4);
    let idx = corners.get(key);
    if (idx === undefined) {
      idx = vertices.length / 3;
      corners.set(key, idx);
      vertices.push(x, y, z);
      coords.push(uv.getX(i), uv.getY(i));
    }
    indices.push(idx);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(coords, 2));
  geo.setIndex(indices);
  spheres.set(res, geo);
  return geo;
}

// A different eroded rock for each prototype. Reproject from a rounded box
// and use 3D coordinates for the cuts so the seams stay watertight.
export function stone(seed: number, res = 4, round = 0.73) {
  const source = rockTemplate(res);
  const geo = new BufferGeometry();
  const vertices = source.attributes.position.clone();
  const off = random(seed)() * 307.8;
  const v = new Vector3();
  for (let i = 0; i < vertices.count; i++) {
    v.fromBufferAttribute(vertices, i);
    const a = 1 / Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
    const r =
      (0.827 +
        0.37 * ridge(v.x * 1.6 + off + v.y * 2, v.z * 1.83 + off + v.y * 1.12) +
        0.08 * noise(v.z * 7, v.y * 3 + off)) *
      (round + (1 - round) * a);
    v.multiplyScalar(r);
    vertices.setXYZ(i, v.x + 0.08 * v.y, v.y, v.z);
  }
  geo.setAttribute("position", vertices);
  geo.setAttribute("uv", source.attributes.uv);
  geo.setIndex(source.index);
  geo.computeVertexNormals();
  return geo;
}

export class Branches {
  private p: number[] = [];
  private n: number[] = [];
  private uv: number[] = [];
  private ix: number[] = [];
  private color: number[] = [];
  private kind: number[] = [];
  get vertices() {
    return this.p.length / 3;
  }
  limb(
    points: Vector3[],
    rad: number[],
    sides: number,
    tint: Color,
    repeat = 1,
  ) {
    const sample = new CatmullRomCurve3(points, false, "centripetal").getPoints(
      (points.length - 1) * 5,
    );
    const radii = sample.map((_, k) => {
      const i = Math.floor(k / 5),
        t = k / 5 - i;
      const r = rad[i] + ((rad[i + 1] ?? rad[i]) - rad[i]) * t;
      return r * (1 + 0.064 * Math.sin(k * 1.214) + 0.013 * Math.cos(k * 2.7));
    });
    this.tube(sample, radii, sides, tint, repeat);
  }
  // Parallel transport keeps a tube's cross section from twisting at bends.
  tube(
    points: Vector3[],
    rad: number[],
    sides: number,
    tint: Color,
    repeat = 1,
    kind = 0,
  ) {
    const axis = new Vector3(),
      right = new Vector3(),
      up = new Vector3();
    const previous = new Vector3(0, 0, 1);
    let distance = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      axis
        .subVectors(
          points[Math.min(points.length - 1, i + 1)],
          points[Math.max(0, i - 1)],
        )
        .normalize();
      if (Math.abs(axis.dot(previous)) > 0.995) previous.set(1, 0, 0);
      right.crossVectors(axis, previous).normalize();
      up.crossVectors(right, axis).normalize();
      previous.copy(up);
      if (i) distance += p.distanceTo(points[i - 1]);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        const x = Math.cos(a),
          y = Math.sin(a);
        const nx = right.x * x + up.x * y,
          ny = right.y * x + up.y * y,
          nz = right.z * x + up.z * y;
        const k = this.vertices;
        this.p.push(p.x + nx * rad[i], p.y + ny * rad[i], p.z + nz * rad[i]);
        this.n.push(nx, ny, nz);
        this.uv.push(j / sides, distance * repeat);
        const l = 0.57 + 0.43 * Math.sqrt(i / (points.length - 1));
        this.color.push(tint.r * l, tint.g * l, tint.b * l);
        this.kind.push(kind);
        if (i && j)
          this.ix.push(
            k - sides - 2,
            k - 1,
            k,
            k - sides - 2,
            k,
            k - sides - 1,
          );
      }
    }
  }
  geometry() {
    const geo = new BufferGeometry();
    geo.setIndex(this.ix);
    geo.setAttribute("position", new Float32BufferAttribute(this.p, 3));
    geo.setAttribute("normal", new Float32BufferAttribute(this.n, 3));
    geo.setAttribute("uv", new Float32BufferAttribute(this.uv, 2));
    geo.setAttribute("color", new Float32BufferAttribute(this.color, 3));
    geo.setAttribute("kind", new Float32BufferAttribute(this.kind, 1));
    return geo;
  }
}
