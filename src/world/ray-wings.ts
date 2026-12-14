import { type Object3D, Vector3 } from "three";
import { smooth } from "../lib/math";
import type { Swimmers } from "./avoidance";

// Integrate the bend along each wing so the distance to the tip stays
// constant. Both the vertex shader and the fish use the same cross sections.
export function rayWings(body: Object3D, swimmers: Swimmers) {
  const root = 0.224,
    count = 12,
    step = (1 - root) / count;
  const wing = Array.from({ length: 2 * (count + 1) }, () => new Vector3());
  const ports = [-1, 1].map((side, i) => {
    const keel = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    const widths = [0.144, 0.112, 0.064];
    widths.forEach((girth, j) =>
      swimmers.segment(body, keel[j], keel[j + 1], girth),
    );
    return {
      side,
      keel,
      ribs: wing.slice(i * (count + 1), (i + 1) * (count + 1)),
    };
  });
  swimmers.segment(
    body,
    new Vector3(0, 0, -0.224),
    new Vector3(0, 0, 0.32),
    0.188,
  );
  return {
    wing,
    count,
    root,
    sweep(phase: number, steer: number, power: number) {
      for (const { side, keel, ribs } of ports) {
        let x = root,
          y = 0;
        ribs[0].set(x, y, 0);
        for (let i = 1; i <= count; i++) {
          const s = i * step;
          const wave = phase - 2.37 * s + 0.074 * side;
          const flex = smooth(-0.04, 0.531, s);
          const angle =
            flex *
            ((0.95 + 0.14 * power) * Math.sin(wave) +
              0.317 * Math.sin(wave - 0.86) +
              0.179 -
              steer * side * 0.163);
          const mid = (angle + ribs[i - 1].z) / 2;
          x += Math.cos(mid) * step;
          y += Math.sin(mid) * step;
          ribs[i].set(x, y, angle);
        }
        // Three tapering collision capsules follow the broadest part of
        // the disc. Their centres sweep back with the leading edge.
        for (let i = 0; i < keel.length; i++) {
          const rib = ribs[i * 4];
          keel[i].set(side * rib.x, rib.y, 0.073 - 0.022 * i - 0.022 * i * i);
        }
      }
    },
  };
}

export const flexWing = `
  uniform vec3 wing[2*(STRIPS+1)];
  mat2 hinge(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
  void flexWing(inout vec3 p,inout vec3 n){
    float w=abs(p.x);
    if(w<=ROOT)return;
    float s=clamp((w-ROOT)/(1.-ROOT),0.,1.)*float(STRIPS);
    int i=min(int(s),STRIPS-1);
    int k=i+(p.x>0.?STRIPS+1:0);
    vec3 section=mix(wing[k],wing[k+1],s-float(i));
    float side=sign(p.x);
    // The thin trailing edge lags the thicker front on each reversal.
    float twist=.297*(w-ROOT)*cos(stroke-2.37*(w-ROOT));
    float center=.074-.257*w*w;
    p.yz=vec2(0.,center)+hinge(twist)*(p.yz-vec2(0.,center));
    n.yz=hinge(twist)*n.yz;
    p.xy=vec2(side*section.x,section.y)+hinge(side*section.z)*vec2(0.,p.y);
    n.xy=hinge(side*section.z)*n.xy;
  }
`;
