import { Color, Vector3 } from "three";
import { random } from "../lib/math";

import type { leaves } from "./leaves";
import type { Branches } from "./mesh";

export function epiphytes(
  set: ReturnType<typeof leaves>,
  branches: Branches,
  seed: number,
) {
  const rand = random(seed),
    stalk = new Color(0.471, 0.882, 0.361);
  const blade = set.locate("spear"),
    petals = set.locate("petal");
  const point = (x: number, y: number, z: number) => new Vector3(x, y, z);

  function rosette(p: Vector3, w: number, bloom = false) {
    for (let i = 0; i < 20; i++) {
      const depth = i / 19;
      const len = w * (1.12 - 0.624 * depth) * (0.76 + 0.383 * rand());
      const a = i * 2.3999 + rand() * 0.176;
      const lift = 0.923 - 1.355 * depth;
      const r = bloom && depth > 0.56 ? 1.194 : 0.336 + 0.123 * rand();
      const g =
        bloom && depth > 0.56 ? 0.063 + 0.288 * depth : 0.69 + 0.32 * rand();
      blade.put(
        p.x,
        p.y,
        p.z,
        len * 0.226,
        len,
        len * 0.681,
        a,
        0.11 * Math.cos(a * 2.4),
        lift,
        r,
        g,
        0.271,
      );
    }
    if (!bloom) return;
    for (let i = 0; i < 7; i++) {
      const a = i * 2.399,
        dist = w * (0.061 + 0.071 * rand());
      petals.put(
        p.x + dist * Math.cos(a),
        p.y + w * 0.34,
        p.z + dist * Math.sin(a),
        w * 0.072,
        w * 0.23,
        w * 0.153,
        a,
        0.287 * Math.cos(a),
        0.247,
        1,
        0.839,
        0.144,
      );
    }
  }

  function orchid(p: Vector3, size: number, angle: number, hue: number) {
    const sway = 0.276 * Math.sin(13.71 * p.x);
    const back = 1 + rand() * 0.13;
    for (let i = 0; i < 5; i++) {
      const large = i === 1 || i === 4;
      const len =
        (large ? 1.028 : 0.917) * size * (1 + 0.103 * Math.sin(i + angle));
      const a = i * Math.PI * 0.4 + sway;
      const v = large ? 1.253 : 0.727;
      petals.put(
        p.x,
        p.y,
        p.z,
        v * len,
        len,
        len,
        angle,
        a,
        0.2 + (large ? 0.102 : -0.382),
        1.164,
        hue * (large ? 1.06 : 0.746),
        back * (large ? 0.746 : 0.559),
      );
    }
    // A spotted lip folds toward the light, with a bright orange throat.
    petals.put(
      p.x,
      p.y,
      p.z + 0.011,
      size * 0.74,
      size * 0.674,
      size * 0.844,
      angle,
      sway + Math.PI,
      0.957,
      1.173,
      0.177,
      0.418,
    );
    petals.put(
      p.x,
      p.y,
      p.z + 0.024,
      size * 0.429,
      size * 0.4,
      size * 0.597,
      angle,
      sway,
      1.238,
      1.23,
      0.741,
      0.142,
    );
  }

  function spray(
    start: Vector3,
    w: number,
    side: number,
    count = 6,
    hue = 0.768,
  ) {
    rosette(start, w * 0.79);
    const points = [start],
      radii = [w * 0.033];
    const tilt = side * (0.526 + 0.354 * rand());
    const size = w * 0.138;
    for (let j = 1; j <= count + 3; j++) {
      const k = j / (count + 3);
      const p = point(
        start.x + tilt * w * k * k,
        start.y + w * (1.95 * k - 1.114 * k * k),
        start.z + w * (k * 0.319 + 0.067 * Math.sin(k * 5)),
      );
      points.push(p);
      radii.push(w * (0.019 - 0.011 * k));
      if (j < 4) continue;
      const facing = j % 2 ? 1 : -1;
      const bud = p
        .clone()
        .add(
          point(
            facing * size * 0.548,
            facing * size * 0.61,
            size * (0.21 + rand() * 0.566),
          ),
        );
      branches.tube([p, bud], [0.01 * w, 0.008 * w], 4, stalk, 1.692, 2);
      orchid(
        bud,
        size * (0.86 + 0.234 * rand()),
        -0.658 * side + 0.364 * facing,
        hue,
      );
    }
    branches.tube(points, radii, 5, stalk, 1.29, 2);
  }
  return { rosette, spray };
}
