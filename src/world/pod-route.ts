import { swimRoute } from "./swim-route";

// The return pass rises from deeper water into the sun. The shallow
// pass crosses the end of the coral shelf, then turns away from the reef.
export function podRoute(returning: boolean) {
  const waypoints = returning
    ? [
        [0.3, -2.65, -62.4],
        [-5.19, -1.62, -62.19],
        [-8.23, -2.63, -66.14],
        [-6.48, -3.87, -71.38],
        [-1.85, -6.41, -72.6],
        [4.62, -6.31, -71.89],
        [8.36, -5.7, -67.27],
        [5.49, -4.68, -62.71],
      ]
    : [
        [-0.46, -6.947, -23.28],
        [-4.71, -5.341, -23.59],
        [-8.35, -3.82, -26.84],
        [-6.15, -3.18, -31.44],
        [-1.09, -3.83, -32.58],
        [4.67, -4.74, -32.41],
        [8.04, -3.04, -28.79],
        [6.83, -3.98, -24.29],
        [3.32, -5.29, -22.94],
      ];
  return swimRoute(waypoints, 0.879);
}
