import { Euler, Matrix4, Vector3 } from "three";
import { mix, smooth } from "../lib/math";

// Shoulder, elbow, carpus and the base of the outer primaries. The points
// are measured on the open wing. Link successive rotations at these joints
// so a steep bank or a flexed wrist never stretches a flight feather.
const joints = [
  new Vector3(0.093, 0.134, 0.173),
  new Vector3(0.326, 0.148, 0.061),
  new Vector3(0.578, 0.151, 0.197),
  new Vector3(0.782, 0.125, 0.129),
];

export function flightSkeleton(macaw: boolean) {
  const bones = joints.map(() => new Matrix4());
  const contact = new Vector3(),
    tip = new Vector3(),
    rotation = new Euler();
  // Orient each segment in the stroke plane rather than accumulating
  // the preceding angle. Every distal joint follows its moving parent.
  function joint(i: number, rise: number, sweep: number, twist: number) {
    const root = joints[i],
      bone = bones[i];
    if (i === 0) contact.set(0.096, 0, 0);
    else contact.copy(root).applyMatrix4(bones[i - 1]);
    bone.makeRotationFromEuler(rotation.set(twist, sweep, rise, "ZXY"));
    tip.copy(root).applyMatrix4(bone);
    bone.setPosition(contact.sub(tip));
  }
  return {
    bones,
    pose(phase: number, effort: number, spread: number, flare: number) {
      const recovery = smooth(-0.21, 0.981, Math.cos(phase - 0.184)) * effort;
      const power = Math.max(0, -Math.cos(phase)) * effort;
      const reach = macaw ? 1 : 0.874;
      const lift = (lag: number) => reach * effort * Math.sin(phase - lag);
      const open = smooth(0.087, 0.97, spread);
      const sweep = 1 - open;
      const pitch = -0.081 + 0.163 * recovery - 0.167 * power - 0.271 * flare;
      // The humerus starts the upstroke. Fold the wrist behind the elbow
      // to shed drag, spread again as the hand catches up at the top.
      joint(
        0,
        mix(-0.27, 0.213 + 0.853 * lift(0) + 0.084 * flare, open),
        0.702 * sweep + 0.086 * recovery - 0.107 * power,
        pitch * 0.321,
      );
      joint(
        1,
        mix(0.296, 0.138 + 0.832 * lift(0.221) + 0.098 * recovery, open),
        -0.638 * sweep - 0.266 * recovery - 0.149 * power,
        pitch * 0.734,
      );
      joint(
        2,
        mix(-0.336, -0.067 + 0.889 * lift(0.426) - 0.408 * recovery, open),
        1.266 * sweep + 0.319 * recovery - 0.114 * power + 0.124 * flare,
        pitch,
      );
      joint(
        3,
        mix(-0.321, -0.162 + 0.829 * lift(0.711) - 0.456 * recovery, open),
        1.433 * sweep + 0.547 * recovery - 0.048 * power + 0.156 * flare,
        pitch + 0.251 * recovery,
      );
    },
  };
}

export const jointGLSL = `
uniform mat4 arm[4];
uniform float flare;
void articulate(inout vec3 p,inout vec3 n,float side){
 float span=p.x;
 float u=smoothstep(.22,.429,span);
 float v=smoothstep(.471,.717,span);
 float w=smoothstep(.723,.946,span);
 // Blend across the patagium. Each outer feather follows its own shaft
 // with a small additional bend towards the trailing edge.
 mat4 bone=arm[0]*(1.-u)+arm[1]*(u-v)+arm[2]*(v-w)+arm[3]*w;
 float flex=drive*cos(stroke-.692-.344*span);
 float tip=uv.y*uv.y;
 p.y-=.036*flex*tip;
 p.z-=.054*flex*tip;
 p.z+=.072*flare*smoothstep(.52,.988,span)*(.514-p.z);
 p.x+=.028*side*flex*smoothstep(.491,1.,span)*flare;
 p=(bone*vec4(p,1.)).xyz;
 n=mat3(bone)*n;
 // Tuck the closed hand beneath the resting coverts as the tips fold.
 float open=smoothstep(.012,.664,spread);
 vec3 closed=vec3(.113,-.182*span,-.422*span);
 p=mix(closed,p,open);
}`;
