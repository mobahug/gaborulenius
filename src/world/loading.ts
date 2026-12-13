// Let input and animation progress between geometry builds, GL uploads
// and reflection passes. Timers also run in a background tab.
export function yieldThread() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0));
}

// Preserve the order of procedural generation while spreading expensive
// loops over multiple tasks on slower devices.
export function sliceWork(budget = 5) {
  let start = performance.now();
  return async () => {
    if (performance.now() - start < budget) return;
    await yieldThread();
    start = performance.now();
  };
}
