import type { Messages } from "../content/messages";
import { chart, trek } from "../scene/chart";
import { deckLength } from "../scene/trail";

// Draw the route in metres over the baked contour map. The overlay moves
// as one with the phone. The screenshot and the gallery never change.
export function trailMap(t: Messages) {
  const { width, height, x, y, angle, scale } = chart;
  const points = Array.from({ length: 49 }, (_, i) =>
    trek(i / 24)
      .map((v) => +v.toFixed(2))
      .join(","),
  );
  const crossing = `M0 0V-${deckLength}`;
  return `<svg class="route-map" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false">
    <defs><path id="walked" pathLength="1" d="M${points.join(" ")}"/></defs>
    <g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})" fill="none" stroke="#19362e" stroke-linecap="round">
      <path d="${crossing}" stroke-width="2.64"/>
      <path d="${crossing}" stroke="#ecd6ab" stroke-width="2.26" stroke-dasharray=".21 .16"/>
      <use href="#walked" stroke-width="1.07"/>
      <use class="trace" href="#walked" stroke="#ffb330" stroke-width=".645"/>
      <use class="pin" href="#walked" stroke="#fff9d6" stroke-width="1.86"/>
      <circle cx="0" cy="14.5" r=".855" fill="#ffb330" stroke="#fff9d6" stroke-width=".36"/>
    </g>
    <g class="map-labels">
      <text x="231" y="95">${t.lagoon}</text>
      <text x="193" y="445">${t.bridge}</text>
      <text x="190" y="774">${t.trail}</text>
    </g>
    <g transform="translate(61 78)" fill="#fdf2d1">
      <circle r="28" fill="#173c36" stroke="#fdf2d1" stroke-width="2"/>
      <path d="M0 -21 14 14 0 7 -14 14Z"/>
      <path fill="#fcae42" d="M0 -21 14 14 0 7Z"/>
    </g>
  </svg>`;
}
