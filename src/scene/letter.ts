import { mix, smooth } from "../lib/math";

// Measure the ink above the baseline, including the accent on á. Keep
// the name as a single text run so the original kerning stays intact.
function anchor(name: HTMLElement, letter: number) {
  const text = name.firstChild!;
  const range = new Range();
  range.setStart(text, letter);
  range.setEnd(text, letter + 1);
  const bounds = range.getBoundingClientRect();
  const style = getComputedStyle(name);
  const ctx = document.createElement("canvas").getContext("2d");
  if (ctx)
    ctx.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
  const ink = ctx?.measureText(text.textContent![letter]);
  const cap = ink?.actualBoundingBoxAscent ?? 0;
  const ascent = ink?.fontBoundingBoxAscent ?? 0;
  const floor = ink?.fontBoundingBoxDescent ?? 0;
  const top =
    cap && ascent
      ? (bounds.height * (ascent - cap)) / (ascent + floor)
      : bounds.height * 0.271;
  return {
    x: bounds.left + bounds.width * [0.537, 0.615, 0.169, 0.516, 0.716][letter],
    y: bounds.top + top,
    width: Math.max(27, Math.min(67, bounds.height * 0.367)),
    roll: [-8, 11, -7, 7, -11][letter],
  };
}

export function landOnName(
  flyer: HTMLElement,
  name: HTMLElement,
  letter: number,
  immediate = false,
) {
  const origin = flyer.getBoundingClientRect();
  const perch = anchor(name, letter);
  const x = perch.x - origin.left - origin.width * 0.5;
  const y = perch.y - origin.top - origin.height * 0.5 - perch.width * 0.248;
  const size = perch.width / origin.width;
  const arc = Math.min(67, innerWidth * 0.11);
  const path: Keyframe[] = [];
  for (let i = 0; i <= 36; i++) {
    const u = i / 36,
      blend = smooth(0, 1, u);
    const bend = Math.sin(Math.PI * u);
    const bank = Math.sin(2 * Math.PI * u) * bend;
    const dx = x * blend + arc * bank;
    const dy =
      y * blend -
      arc * 0.874 * bend * bend -
      6 * Math.sin(7 * Math.PI * u) * bend;
    const roll = perch.roll * blend + 27 * bank;
    path.push({
      transform: `translate(${dx}px,${dy}px) scale(${mix(1, size, blend)}) rotate(${roll}deg)`,
      offset: u,
    });
  }
  return flyer.animate(path, {
    duration: immediate ? 0 : 1170,
    fill: "forwards",
  });
}
