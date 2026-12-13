import {
  type BufferGeometry,
  Color,
  Euler,
  Frustum,
  InstancedMesh,
  Matrix4,
  Quaternion,
  type PerspectiveCamera,
  Sphere,
  type Object3D,
  Vector3,
  type Material,
  type Scene,
} from "three";
import { detailMix, visibility, coverage } from "./detail";

// The lower part of the view is underwater during a crossing. Adjust the
// projection used for culling alone, without changing either camera lens.
export function visibleVolume(
  cam: PerspectiveCamera,
  height: number,
  matrix: Matrix4,
  volume: Frustum,
) {
  matrix.copy(cam.projectionMatrix);
  if (height < 1) {
    const h = Math.max(height, 0.001);
    const m = matrix.elements;
    for (let i = 1; i < 16; i += 4) m[i] = (m[i] + m[i + 2] * (1 - h)) / h;
  }
  return volume.setFromProjectionMatrix(
    matrix.multiply(cam.matrixWorldInverse),
  );
}

// Compose each placement directly. The batch only retains the matrix and
// tint, even for the thousands of ferns and blades of seagrass.
const scale = new Vector3(),
  rotation = new Euler(),
  up = new Vector3(0, 1, 0);
const orientation = new Quaternion(),
  spin = new Quaternion();
export class Instances {
  transforms: Matrix4[] = [];
  colors: Color[] = [];
  geo: BufferGeometry;
  material: Material;
  constructor(geo: BufferGeometry, material: Material) {
    this.geo = geo;
    this.material = material;
  }
  put(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    yaw: number,
    roll = 0,
    pitch = 0,
    r = 1,
    g = 1,
    b = 1,
  ) {
    const matrix = new Matrix4()
      .makeRotationFromEuler(rotation.set(pitch, yaw, roll, "YXZ"))
      .scale(scale.set(width, height, depth))
      .setPosition(x, y, z);
    this.transforms.push(matrix);
    this.colors.push(new Color(r, g, b));
  }
  // Orient the base of a small object to the face it rests on.
  align(
    contact: Vector3,
    normal: Vector3,
    size: Vector3,
    turn: number,
    tint: Color,
  ) {
    orientation
      .setFromUnitVectors(up, normal)
      .multiply(spin.setFromAxisAngle(up, turn));
    this.transforms.push(new Matrix4().compose(contact, orientation, size));
    this.colors.push(tint);
  }
  // Three normally culls one InstancedMesh as a whole. For long passages
  // keep one draw per species and compact just the visible transforms.
  passage(
    scene: Scene,
    cam: PerspectiveCamera,
    lod?: {
      distant?: BufferGeometry;
      changeAt?: number;
      maxDistance?: number;
      detail?: boolean;
      movement?: number;
      castOn?: number;
    },
  ) {
    const stack = this.add(scene);
    if (!stack) return () => {};
    stack.frustumCulled = false;
    // Keep near and distant batches separate so a long line of trees or
    // reef colonies still costs just two draws, including while walking.
    const distant = lod?.distant
      ? new InstancedMesh(lod.distant, this.material, this.transforms.length)
      : null;
    if (distant) {
      distant.frustumCulled = false;
      distant.count = 0;
      scene.add(distant);
    }
    const nearWeight =
      distant || lod?.maxDistance ? coverage(stack) : undefined;
    const farWeight = distant ? coverage(distant) : undefined;
    if (lod?.detail) {
      stack.layers.set(2);
      distant?.layers.set(2);
    }
    const changeAt = lod?.changeAt ?? 16,
      limit = lod?.maxDistance ?? Infinity;
    if (!this.geo.boundingSphere) this.geo.computeBoundingSphere();
    // Only the visibility test needs an allowance for wind and currents.
    // Including that padding in the detail radius makes a tiny polyp as
    // expensive as a metre-wide coral head several metres down the reef.
    const padding = lod?.movement ?? 0.54;
    const volumes = this.transforms.map((m) => {
      const s = new Sphere().copy(this.geo.boundingSphere!).applyMatrix4(m);
      s.radius += padding;
      return s;
    });
    const updateShadows =
      lod?.castOn === undefined
        ? undefined
        : this.shadowBatch(
            scene,
            cam,
            lod.distant ?? this.geo,
            volumes,
            lod.castOn,
          );
    const frustum = new Frustum(),
      matrix = new Matrix4();
    const eye = new Vector3(Infinity, 0, 0),
      look = new Vector3(),
      forward = new Vector3();
    let fov = 0,
      aspect = 0,
      previousHeight = 0;
    return (show = true, height = 1) => {
      stack.visible = show && stack.count > 0;
      if (distant) distant.visible = show && distant.count > 0;
      if (!show) return;
      cam.getWorldDirection(forward);
      updateShadows?.();
      if (
        eye.distanceToSquared(cam.position) < 0.00015 &&
        look.dot(forward) > 0.999993 &&
        fov === cam.fov &&
        aspect === cam.aspect &&
        previousHeight === height
      )
        return;
      eye.copy(cam.position);
      look.copy(forward);
      fov = cam.fov;
      aspect = cam.aspect;
      previousHeight = height;
      visibleVolume(cam, height, matrix, frustum);
      let n = 0,
        far = 0;
      for (let i = 0; i < volumes.length; i++) {
        const bound = volumes[i];
        if (!frustum.intersectsSphere(bound)) continue;
        const distance = bound.center.distanceTo(eye);
        const radius = bound.radius - padding;
        const alpha = visibility(distance, limit, radius);
        if (alpha <= 0) continue;
        const t = distant ? detailMix(distance, changeAt, radius) : 0;
        if (distant && t > 0) {
          distant.setMatrixAt(far, this.transforms[i]);
          farWeight?.setX(far, -t * alpha);
          distant.setColorAt(far++, this.colors[i]);
        }
        if (t < 1) {
          stack.setMatrixAt(n, this.transforms[i]);
          nearWeight?.setX(n, (1 - t) * alpha);
          stack.setColorAt(n++, this.colors[i]);
        }
      }
      if (nearWeight && n) nearWeight.needsUpdate = true;
      if (farWeight && far) farWeight.needsUpdate = true;
      function commit(mesh: InstancedMesh, count: number) {
        mesh.count = count;
        mesh.visible = count > 0;
        if (!count) return;
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, count * 16);
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.clearUpdateRanges();
        mesh.instanceColor!.addUpdateRange(0, count * 3);
        mesh.instanceColor!.needsUpdate = true;
      }
      commit(stack, n);
      if (distant) commit(distant, far);
    };
  }
  private shadowBatch(
    scene: Scene,
    cam: PerspectiveCamera,
    geo: BufferGeometry,
    volumes: Sphere[],
    layer: number,
  ) {
    // At both ends of the route the sun is towards -Z, so shadows can
    // only travel towards +Z. Leaves to either side can still cast into
    // view. Only skip those entirely behind the furthest visible Z.
    const order = volumes
      .map(({ center, radius }, i) => ({ i, z: center.z - radius }))
      .sort((a, b) => a.z - b.z);
    const caster = new InstancedMesh(geo, this.material, order.length);
    caster.layers.set(layer);
    caster.frustumCulled = false;
    for (let k = 0; k < order.length; k++) {
      const i = order[k].i;
      caster.setMatrixAt(k, this.transforms[i]);
      caster.setColorAt(k, this.colors[i]);
    }
    scene.add(caster);
    return () => {
      // Include the furthest frustum corner when a wide lens looks back.
      // Reflection flips Y only and therefore has the same limit.
      const m = cam.matrixWorld.elements,
        lens = cam.projectionMatrix.elements;
      const back = Math.max(
        0,
        -m[10] + Math.abs(m[2] / lens[0]) + Math.abs(m[6] / lens[5]),
      );
      const limit = cam.position.z + cam.far * back + 3;
      let lo = 0,
        hi = order.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (order[mid].z < limit) lo = mid + 1;
        else hi = mid;
      }
      caster.count = lo;
      caster.visible = lo > 0;
    };
  }
  add(scene: Object3D) {
    if (!this.transforms.length) return;
    const items = new InstancedMesh(
      this.geo,
      this.material,
      this.transforms.length,
    );
    for (let i = 0; i < this.transforms.length; i++) {
      items.setMatrixAt(i, this.transforms[i]);
      items.setColorAt(i, this.colors[i]);
    }
    scene.add(items);
    return items;
  }
}

export const placeGLSL = `
#ifdef BLEND_DETAIL
  attribute float instanceCover;
  varying float vCover;
#endif
vec4 worldPoint(vec3 p){
  #ifdef BLEND_DETAIL
    vCover=instanceCover;
  #endif
  #ifdef USE_INSTANCING
    return modelMatrix*instanceMatrix*vec4(p,1.);
  #else
    return modelMatrix*vec4(p,1.);
  #endif
}
vec3 worldNormal(vec3 n){
  #ifdef USE_INSTANCING
    mat3 m=mat3(instanceMatrix);
    n=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
  #endif
  return normalize(mat3(modelMatrix)*n);
}
vec3 tint(){
  #ifdef USE_INSTANCING_COLOR
    return instanceColor;
  #else
    return vec3(1.);
  #endif
}
`;
