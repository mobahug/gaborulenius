interface Connection {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
}
type Transfer = Pick<
  PerformanceResourceTiming,
  "responseStart" | "responseEnd" | "transferSize"
>;

// Pick once, before the first scene request. Never swap a visible texture
// mid-walk. The screen dimensions say nothing about connection speed.
export function compactAssets(
  network: Connection | undefined,
  transfers: Transfer[],
) {
  if (
    network?.saveData ||
    ["slow-2g", "2g", "3g"].includes(network?.effectiveType ?? "")
  )
    return true;
  // Some browsers omit Network Information. Estimate payload throughput
  // from the concurrent font and app downloads, excluding cache hits and
  // initial response latency. Do not classify one tiny or stalled request.
  let start = Infinity,
    end = 0,
    bytes = 0;
  for (const t of transfers) {
    if (!t.responseStart || t.transferSize < 8192) continue;
    start = Math.min(start, t.responseStart);
    end = Math.max(end, t.responseEnd);
    bytes += t.transferSize;
  }
  if (bytes >= 60000)
    return end - start > 300 && 8 * bytes < 3000 * (end - start);
  return !!network?.downlink && network.downlink < 2.5;
}

export function constrained() {
  const { connection } = navigator as Navigator & { connection?: Connection };
  return compactAssets(
    connection,
    performance.getEntriesByType("resource") as PerformanceResourceTiming[],
  );
}
