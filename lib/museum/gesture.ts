const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

export type Swipe<P> = { id: number; x: number; y: number; index: number; width: number; from: P; dx: number; dy: number; axis: "x" | "y" | null; points: { x: number; time: number }[] };

export function beginSwipe<P>({ id, x, y, time, index, width, from }: { id: number; x: number; y: number; time: number; index: number; width: number; from: P }): Swipe<P> {
  return { id, x, y, index, width, from, dx: 0, dy: 0, axis: null, points: [{ x, time }] };
}
export function updateSwipe<P>(g: Swipe<P>, x: number, y: number, time: number) {
  g.dx = x - g.x; g.dy = y - g.y;
  const ax = Math.abs(g.dx), ay = Math.abs(g.dy);
  if (!g.axis && Math.max(ax, ay) >= 7) {
    if (ax >= ay * 1.05) g.axis = "x";
    else if (ay > ax * 1.3) g.axis = "y";
  }
  g.points.push({ x, time });
  while (g.points.length > 2 && g.points[1].time < time - 100) g.points.shift();
  return g;
}
/** Commit to the neighbour on a long enough drag or a quick flick; a near-still release is a tap. */
export function finishSwipe<P>(g: Swipe<P>, count: number) {
  const first = g.points[0], last = g.points[g.points.length - 1];
  const velocity = (last.x - first.x) / Math.max(1, last.time - first.time), distance = Math.abs(g.dx);
  const enough = distance >= clamp(g.width * 0.07, 22, 42);
  const flick = distance >= 12 && Math.abs(velocity) >= 0.35 && Math.sign(velocity) === Math.sign(g.dx);
  const commit = g.axis === "x" && (enough || flick);
  return { index: commit ? clamp(g.index + (g.dx < 0 ? 1 : -1), 0, count - 1) : g.index, commit, tap: Math.hypot(g.dx, g.dy) < 7 };
}
