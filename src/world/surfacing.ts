import { Group, ShaderMaterial, Vector3, type Texture } from "three";
import { smooth, mod } from "../lib/math";
import type { Frame, PlayEffect } from "../scene/timeline";
import { commonGLSL, type Environment } from "./core";
import type { Resources } from "./resources";
import { swimInstance, articulated } from "./rig";
import { waterY } from "./route";
import { waves } from "./water-shader";
import { coastalSpray } from "./coastal-spray";

function wetSkin(env: Environment, map: Texture) {
  return new ShaderMaterial({
    uniforms: { ...env, skin: { value: map } },
    vertexShader: `
      #include <skinning_pars_vertex>
      varying vec3 world,n;
      varying vec2 coord;
      void main(){
        vec3 transformed=position,objectNormal=normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 p=modelMatrix*vec4(transformed,1.);
        world=p.xyz;
        coord=uv;
        n=normalize(mat3(modelMatrix)*objectNormal);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:
      commonGLSL +
      waves +
      `
      uniform sampler2D skin;
      varying vec3 world,n;
      varying vec2 coord;
      void main(){
        float height=world.y-(${waterY})-wake(world.xz);
        if(height<-.022)discard;
        vec3 normal=normalize(n);
        vec3 eye=normalize(cameraPosition-world);
        vec3 halfVector=normalize(eye+sun);
        float sky=sat(normal.y*.73+.44);
        float silver=pow(1.-sat(dot(normal,eye)),3.);
        vec3 base=texture2D(skin,coord).rgb;
        vec3 light=vec3(.081,.036,.076)+base*mix(vec3(.091,.087,.179),vec3(.354,.203,.271),sky);
        light+=vec3(1.,.541,.236)*(.65*pow(sat(dot(normal,halfVector)),29.)+.28*sky*silver);
        light+=.437*vec3(.983,.638,.461)*(1.-smoothstep(.01,.109,height));
        gl_FragColor=vec4(light,1.);
      }`,
  });
}

const gravity = 9.81;
const interval = 53;
// Cycle an elapsed clock, never the wheel position. The second pass
// travels the other way, followed by a longer interval of empty sea.
export function surfaceVisitors(env: Environment) {
  const group = new Group();
  const { spray, breath } = coastalSpray(env);
  const wake = env.whaleWake.value;
  group.add(spray);
  const breaks = env.breakers.value;
  const updates: ((
    t: number,
    previous: number,
    sound: PlayEffect | undefined,
  ) => void)[] = [];
  let previous = 0;
  let began: number | undefined;

  function load(res: Pick<Resources, "rig">) {
    res.rig("dolphin", ({ scene, clip, skin }) => {
      const coat = wetSkin(env, skin.color);
      for (const i of [0, 1]) {
        const { animal, swim, skeleton } = swimInstance(
          "dolphin",
          scene,
          clip,
          coat,
        );
        const arch = articulated(skeleton, swim, [
          "Head",
          "Lumbar",
          "TailA",
          "TailB",
          "TailC",
          "Peduncle",
          "Flukes",
        ]);
        animal.name = i ? "Porpoising calf" : "Porpoising adult";
        animal.visible = false;
        animal.scale.setScalar(i ? 1.87 : 2.564);
        group.add(animal);
        updates.push((t, prior, sound) => {
          const second = t > 21;
          const sign = second ? -1 : 1;
          const apex = (second ? 27.81 : 2.481) + i * 1.411;
          const age = t - apex;
          const height = i ? 0.962 : 1.381;
          const speed = sign * (i ? 4.649 : 5.173);
          const at = Math.sqrt((2 * height) / gravity);
          // Both passes cross the open channel, to the left of the
          // shallow reef at the foot of the returning headland.
          const x = (second ? -3.27 : -2.937) - i * 0.957;
          const z = (second ? -32.64 : -28.42) - 1.967 * i;
          animal.visible = Math.abs(age) < 1.02 && (!second || !i);
          if (!second || !i)
            for (const j of [0, 1]) {
              const hit = (j ? 1 : -1) * at;
              const impact = apex + hit;
              const elapsed = t - impact;
              if (elapsed < -0.15 || elapsed > 3.217) continue;
              const force = (i ? 0.764 : 1) * (j ? 1 : 0.719);
              breaks[i * 2 + j].set(
                x + hit * speed,
                z - hit * 0.674,
                elapsed,
                sign * force,
              );
              if (elapsed < 1.38) spray.visible = true;
              if (prior < impact && elapsed >= 0)
                sound?.("spray", (x + hit * speed) * 0.088, force);
            }
          if (!animal.visible) return;
          animal.position.set(
            x + speed * age,
            waterY + height - 0.5 * gravity * age * age,
            z - 0.674 * age,
          );
          animal.rotation.set(
            Math.atan2(gravity * age, Math.hypot(speed, 0.674)),
            Math.atan2(speed, -0.674),
            0.146 * sign,
            "YXZ",
          );
          const joints = arch(0.613 * age + 0.17 * i);
          const air =
            smooth(-0.819, -0.186, age) * (1 - smooth(0.39, 0.922, age));
          for (let j = 0; j < joints.length; j++) {
            const { bone, bind } = joints[j];
            bone.quaternion.slerp(bind, air * 0.853);
            bone.rotateX((j === 0 ? 0.146 : j === 6 ? -0.136 : 0.079) * air);
          }
        });
      }
    });
    res.rig("humpback", ({ scene, clip, skin }) => {
      const { animal, skeleton, swim, outlet } = swimInstance(
        "humpback",
        scene,
        clip,
        wetSkin(env, skin.color),
      );
      group.add(animal);
      animal.name = "Surfacing humpback";
      animal.visible = false;
      outlet.name = "Blowhole";
      skeleton.position.y = -2.08;
      animal.scale.setScalar(0.841);
      const vent = new Vector3();
      updates.push((t, prior, sound) => {
        const second = t > 31;
        const exhale = second ? 41.43 : 13.717;
        const age = t - exhale;
        animal.visible = age > -3.4 && age < 6.483;
        if (!animal.visible) return;
        const sign = second ? 1 : -1;
        const dive = smooth(0.137, 4.91, age);
        const down = 1 - smooth(-3.17, -0.21, age);
        const reach = 4.4 * sign;
        animal.rotation.set(
          -0.088 + 0.396 * dive,
          sign * 1.566,
          0.046 * Math.sin(age * 0.917),
          "YXZ",
        );
        const speed = sign * 1.426;
        animal.position.set(
          speed * age - reach + (second ? -0.813 : 0.124),
          waterY - 1.153 - 2.946 * down - 3.68 * smooth(1.034, 5.981, age),
          second ? -47.86 : -40.54,
        );
        swim(1.338 + 0.328 * age);
        outlet.getWorldPosition(vent);
        const displacement =
          smooth(-2.01, -0.23, age) * (1 - smooth(1.33, 5.64, age));
        wake.set(vent.x, vent.z, speed, displacement);
        if (age >= 0 && age < 3.198) {
          if (prior < exhale) sound?.("blow", vent.x * 0.048);
          breath.set(vent.x, Math.max(waterY + 0.219, vent.y), vent.z, age);
          spray.visible = true;
        }
      });
    });
  }
  function update(f: Frame) {
    wake.w = 0;
    for (const hit of breaks) hit.w = 0;
    breath.w = -2;
    spray.visible = false;
    if (f.p < 5.493 || f.still) began = undefined;
    if (f.p >= 5.654 && !f.still) began ??= f.time;
    group.visible = began !== undefined;
    if (!group.visible) return;
    const time = mod(f.time - began!, interval);
    // Emit each sound only on the frame that crosses its visual cue.
    // Avoid replaying an entire sequence after a jump or tab restore.
    const sound = time - previous < 0.24 ? f.sound : undefined;
    for (const visit of updates) visit(time, previous, sound);
    previous = time;
  }
  group.visible = false;
  return { load, update, group };
}
