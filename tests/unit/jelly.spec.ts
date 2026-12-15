import { test, expect } from "@playwright/test";
import {
  type BufferGeometry,
  OneFactor,
  OneMinusSrcAlphaFactor,
  CustomBlending,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
} from "three";
import type { Frame } from "../../src/scene/timeline";
import { environment } from "../../src/world/core";
import { medusae } from "../../src/world/jelly";
import { dive } from "../../src/world/sea";

function procession() {
  const scene = new Scene(),
    env = environment(),
    camera = new PerspectiveCamera(55, 1.58, 0.1, 80);
  const move = medusae(scene, camera);
  const bells = scene.children as Mesh<BufferGeometry, ShaderMaterial>[];
  function step(time: number, target?: number, press = 1) {
    const f: Frame = {
      time,
      p: 5,
      activity: 0,
      still: false,
      pointerX: 0,
      pointerY: 0,
    };
    dive(camera, f, env);
    if (target !== undefined) {
      const xy = bells[target].position.clone().project(camera);
      Object.assign(f, {
        hitX: xy.x,
        hitY: -xy.y,
        press,
        pressTime: time,
        wetPress: true,
      });
    }
    move(f);
    return bells.map((bell) => bell.material.uniforms.charge.value as number);
  }
  return { bells, step };
}

test("translucent bells shade the glow behind them, without hiding the distant water", () => {
  const { bells, step } = procession();
  step(0.32);
  for (const { material, geometry } of bells) {
    expect(material.depthWrite).toBe(false);
    expect(material.blending).toBe(CustomBlending);
    expect(material.blendSrc).toBe(OneFactor);
    expect(material.blendDst).toBe(OneMinusSrcAlphaFactor);
    expect(geometry.boundingSphere?.center.length()).toBeLessThan(0.86);
  }
});

test("a tap on a small bell in a crowded group only excites the nearer animal", () => {
  const { step } = procession();
  step(81);
  step(81.01, 14);
  let charge: number[] = [];
  for (let i = 1; i <= 16; i++) charge = step(81.01 + i / 60);
  expect(charge[14]).toBeGreaterThan(0.43);
  expect(charge.filter((c) => c > 0.05)).toHaveLength(1);
});

test("a startled jellyfish completes a faster stroke and settles without restarting it", () => {
  const one = procession(),
    many = procession(),
    quiet = procession();
  for (const view of [one, many, quiet]) view.step(69.7);
  const clock = (view: ReturnType<typeof procession>) =>
    view.bells[0].material.uniforms.time.value as number;
  let previous = clock(one);
  for (let i = 1; i < 239; i++) {
    const t = 69.7 + i / 60;
    one.step(t, i === 1 ? 0 : undefined);
    many.step(t, i % 11 === 1 && i < 56 ? 0 : undefined, i);
    quiet.step(t);
    const now = clock(one);
    expect(now - previous).toBeGreaterThan(0.006);
    expect(now - previous).toBeLessThan(0.092);
    expect(now).toBeCloseTo(clock(many), 5);
    previous = now;
  }
  expect(clock(one) - clock(quiet)).toBeGreaterThan(0.53);
  expect(one.bells[0].material.uniforms.charge.value).toBeLessThan(0.002);
});
test("short-fringed, long-tentacled and spotted bells keep distinct structures through a pulse", () => {
  const { bells, step } = procession();
  step(71.766);
  const forms = new Map<number, number>();
  const colours = new Set<number>();
  for (const bell of bells) {
    const kind = bell.material.uniforms.form.value;
    const { position } = bell.geometry.attributes;
    let longest = 0;
    for (let j = 0; j < position.count; j++) {
      if (position.getZ(j) === 1) longest = Math.max(longest, position.getY(j));
    }
    forms.set(kind, Math.max(forms.get(kind) ?? 0, longest));
    colours.add(bell.material.uniforms.tint.value);
  }
  expect(forms.size).toBe(3);
  expect(forms.get(0)).toBeGreaterThan(1.11);
  expect(forms.get(1)).toBeLessThan(0.17);
  expect(forms.get(2)).toBeLessThan(0.34);
  expect(colours.size).toBe(bells.length);
});
