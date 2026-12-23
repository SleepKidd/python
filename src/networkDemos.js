import { foundations } from "./networkDemosFoundations.js";
import { protocols } from "./networkDemosProtocols.js";
import { extras } from "./networkDemosExtras.js";

// A lesson ID is stable: adding a model does not change any stored course progress.
export const networkDemos = Object.freeze({
  ...foundations,
  ...protocols,
  ...extras,
});
export const defaultParameters = (model) =>
  Object.fromEntries(model.params.map(({ id, default: value }) => [id, value]));

// Coordinates are normalized and independent of the screen width. Lines represent
// logical message exchange, not a physical wiring diagram.
export function diagramPositions(nodes) {
  const layouts = {
    1: [[50, 50]],
    2: [
      [25, 50],
      [75, 50],
    ],
    3: [
      [17, 50],
      [50, 50],
      [83, 50],
    ],
    4: [
      [25, 25],
      [75, 25],
      [25, 75],
      [75, 75],
    ],
    5: [
      [17, 25],
      [50, 25],
      [83, 25],
      [25, 75],
      [75, 75],
    ],
  };
  return Object.fromEntries(
    nodes.map((n, i) => [n.id, layouts[nodes.length][i]]),
  );
}

export function messageEdges(steps) {
  const edges = new Map();
  for (const { from, to } of steps) {
    if (!from || !to || from === to) continue;
    const key = [from, to].sort().join("\u0000");
    if (!edges.has(key)) edges.set(key, [from, to]);
  }
  return [...edges.values()];
}

export function packetPosition(from, to, elapsed) {
  // Keep the marker outside the node centres; spend the rest of the stage reading.
  const t = 0.19 + 0.62 * Math.max(0, Math.min(1, elapsed / 0.72));
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
}
