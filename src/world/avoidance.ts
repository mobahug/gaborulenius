import { FinMotion, type Fin } from "./fin-motion";
import type { Instances } from "./instances";
import { type Object3D, type Ray, Vector3 } from "three";
import { clamp, smooth } from "../lib/math";

// A capsule can connect points on two different joints. Bind the endpoints
// once, then use the same pose for picking and for the whole shoal.
type Anchor = { node: Object3D; local: Vector3 };
type Endpoint = Vector3 | Anchor;
interface Capsule {
  from: Anchor;
  to: Anchor;
  girth: number;
  start: Vector3;
  end: Vector3;
  axis: Vector3;
  length: number;
  radius: number;
}
interface Hull {
  body: Object3D;
  center: Vector3;
  span: number;
  parts: Capsule[];
}

export class Swimmers {
  readonly fins: FinMotion[] = [];
  private hulls: Hull[] = [];
  private offset = new Vector3();

  segment(body: Object3D, a: Endpoint, b: Endpoint, girth: number, wake?: Fin) {
    let hull = this.hulls.find((h) => h.body === body);
    if (!hull) {
      hull = { body, center: new Vector3(), span: 0, parts: [] };
      this.hulls.push(hull);
    }
    const anchor = (p: Endpoint) =>
      p instanceof Vector3 ? { node: body, local: p } : p;
    const end = new Vector3();
    if (wake) this.fins.push(new FinMotion(body, end, wake));
    hull.parts.push({
      from: anchor(a),
      to: anchor(b),
      girth,
      start: new Vector3(),
      end,
      axis: new Vector3(),
      length: 0,
      radius: 0,
    });
  }

  update() {
    for (const hull of this.hulls) {
      const { body, center } = hull;
      if (!body.visible) continue;
      body.updateMatrixWorld(true);
      center.setFromMatrixPosition(body.matrixWorld);
      hull.span = 0;
      for (const h of hull.parts) {
        h.start.copy(h.from.local).applyMatrix4(h.from.node.matrixWorld);
        h.end.copy(h.to.local).applyMatrix4(h.to.node.matrixWorld);
        h.axis.subVectors(h.end, h.start);
        h.length = h.axis.length();
        h.axis.normalize();
        h.radius = body.scale.x * h.girth;
        hull.span = Math.max(
          hull.span,
          h.radius +
            Math.max(center.distanceTo(h.start), center.distanceTo(h.end)),
        );
      }
    }
  }

  // A small angular allowance keeps a distant fin reachable on a phone.
  pick(ray: Ray) {
    const nearest = this.offset;
    let hit: Object3D | undefined;
    let distance = Infinity;
    for (const { body, parts } of this.hulls) {
      if (!body.visible) continue;
      for (const h of parts) {
        const gap = ray.distanceSqToSegment(h.start, h.end, nearest);
        const range = nearest.distanceTo(ray.origin);
        if (
          range <= 0 ||
          range >= distance ||
          gap > (h.radius + range * 0.012) ** 2
        )
          continue;
        hit = body;
        distance = range;
      }
    }
    return hit;
  }

  // First predict where each fish is heading and give it room to turn.
  // On a rapid scroll, a whale can travel several metres between frames.
  // Project any overlaps out of the hull and turn the fish along its edge.
  steer(point: Vector3, direction: Vector3, size: number, impulse?: Vector3) {
    let urgency = 0;
    const delta = this.offset;
    const halfLength = size * 0.535;
    const alert = impulse ? 0.58 + size * 1.78 : 0;
    for (const { body, center, span, parts } of this.hulls) {
      // Reject a distant animal once, before testing individual fins.
      const bow = alert * (1 + 0.37 * smooth(0.718, 6.127, span));
      if (
        !body.visible ||
        point.distanceToSquared(center) > (span + halfLength + bow) ** 2
      )
        continue;
      for (const h of parts) {
        const margin = h.radius + halfLength;
        const reach = margin + bow;
        delta.subVectors(point, h.start);
        if (delta.lengthSq() > (reach + h.length) ** 2) continue;
        delta.addScaledVector(h.axis, -clamp(h.axis.dot(delta), 0, h.length));
        const d2 = delta.lengthSq();
        if (d2 >= reach * reach) continue;
        const d = Math.sqrt(d2);
        if (d < 0.00001) delta.set(0, 1, 0);
        else delta.divideScalar(d);
        const closing = direction.dot(delta);
        if (impulse) {
          const pressure = 1 - smooth(margin * 0.68, reach, d);
          urgency = Math.max(urgency, pressure);
          impulse.addScaledVector(delta, pressure * (4.68 - 2.16 * closing));
          if (closing < -0.94) impulse.y += pressure * 2.83;
        } else {
          point.addScaledVector(delta, margin - d);
          if (closing < 0)
            direction.addScaledVector(delta, 0.215 - closing).normalize();
        }
      }
    }
    return urgency;
  }
}

// Index the fixed rock volumes by two-metre cells. Each fish only has
// to consider the nearby part of the reef as it passes the shelf.
export type AvoidTerrain = (pos: Vector3, force: Vector3, size: number) => void;
export function reefObstacles(rocks: Instances[]): AvoidTerrain {
  type Obstacle = {
    x: number;
    y: number;
    z: number;
    w: number;
    h: number;
    l: number;
  };
  const cells = new Map<number, Obstacle[]>();
  const p = new Vector3(),
    r = new Vector3(),
    n = new Vector3();
  const key = (x: number, z: number) =>
    Math.floor(x * 0.5) + Math.floor(z * 0.5) * 256;
  for (const rock of rocks)
    for (const m of rock.transforms) {
      p.setFromMatrixPosition(m);
      r.setFromMatrixScale(m);
      if (Math.abs(p.x) > 10.74 || p.z < -26) continue;
      const o = {
        x: p.x,
        y: p.y,
        z: p.z,
        w: r.x * 1.14 + 0.09,
        h: r.y * 1.09 + 0.29,
        l: r.z * 1.15 + 0.09,
      };
      const radius = Math.max(o.w, o.l) + 1.4;
      for (
        let i = Math.floor((p.x - radius) * 0.5);
        i <= Math.floor((p.x + radius) * 0.5);
        i++
      )
        for (
          let j = Math.floor((p.z - radius) * 0.5);
          j <= Math.floor((p.z + radius) * 0.5);
          j++
        ) {
          const k = i + j * 256;
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k)!.push(o);
        }
    }
  return (pos, force, size) => {
    if (pos.z < -24.4) return;
    const list = cells.get(key(pos.x, pos.z));
    if (!list) return;
    for (const o of list) {
      n.set(
        (pos.x - o.x) / (o.w + size),
        (pos.y - o.y) / (o.h + size),
        (pos.z - o.z) / (o.l + size),
      );
      const d = n.lengthSq();
      if (d < 1.6) force.addScaledVector(n, Math.min(5.1, 3.8 * (1.6 - d)));
    }
  };
}
