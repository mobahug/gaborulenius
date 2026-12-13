// Measure short windows to react within one demanding stretch of the
// trail. Keep a steady 30 Hz power-saving cadence and isolated hitches
// from reducing detail. Only the offscreen passes change resolution.
export function resolution() {
  const scale = [1, 0.84, 0.7, 0.59];
  let level = 0,
    previous = 0,
    count = 0,
    elapsed = 0,
    late = 0,
    capped = 0;
  let slow = 0,
    headroom = 0,
    recoverAfter = 10;
  return (time: number) => {
    const dt = time - previous;
    previous = time;
    if (dt <= 0 || dt > 0.12) return scale[level];
    count++;
    elapsed += dt;
    if (dt > 0.023) late++;
    if (Math.abs(dt - 1 / 30) < 0.001) capped++;
    if (elapsed < 0.52) return scale[level];
    const fps = count / elapsed;
    const struggling = fps < 51 && late > count * 0.16 && capped < count * 0.91;
    slow = struggling ? slow + 1 : 0;
    headroom = fps > 56 && late < count * 0.05 ? headroom + elapsed : 0;
    // A run of long frames needs a faster response than occasional
    // missed refreshes. Limit every change to one level.
    const severe = fps < 34 && late > count * 0.5 && capped < count * 0.78;
    if ((slow >= 2 || severe) && level < scale.length - 1) {
      level++;
      slow = 0;
    } else if (level > 0 && headroom >= recoverAfter) {
      level--;
      headroom = 0;
      // Back off after each trial to avoid oscillating on a busy GPU.
      recoverAfter = Math.min(54, recoverAfter * 2);
    }
    count = elapsed = late = capped = 0;
    return scale[level];
  };
}
