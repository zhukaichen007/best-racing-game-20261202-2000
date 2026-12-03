// Emberline Circuit: the track itself. A closed Catmull-Rom loop through a set of
// control points, sampled into a centreline with a tangent, a curvature and a
// cumulative distance at every sample. Cars ask the track where they are (nearest
// sample), how sharp the road ahead is, and where the start/finish line sits.

export const ROAD_HALF_WIDTH = 54;
export const SAMPLES_PER_SEGMENT = 44;

// The circuit's shape, in world units (x right, y down). A long main straight
// along the bottom, a fast right-hand sweeper, a tight hairpin at the top left,
// and an S-bend back down the left side — a shape you can recognise at a glance.
const CONTROL_POINTS = [
  { x: 528, y: 2068 },
  { x: 1672, y: 2178 },
  { x: 2926, y: 2123 },
  { x: 3872, y: 1991 },
  { x: 4246, y: 1540 },
  { x: 4114, y: 946 },
  { x: 3564, y: 528 },
  { x: 2596, y: 418 },
  { x: 1672, y: 473 },
  { x: 1034, y: 660 },
  { x: 660, y: 1034 },
  { x: 792, y: 1452 },
  { x: 572, y: 1782 },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

export function buildTrack() {
  const n = CONTROL_POINTS.length;
  const points = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k += 1) {
      points.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  const count = points.length;
  const dist = new Float64Array(count + 1);
  const tangent = new Float64Array(count * 2);
  const curvature = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    dist[i + 1] = dist[i] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const length = dist[count];
  for (let i = 0; i < count; i += 1) {
    const a = points[(i - 1 + count) % count];
    const b = points[(i + 1) % count];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    tangent[i * 2] = dx / len;
    tangent[i * 2 + 1] = dy / len;
  }
  // Curvature: how much the tangent turns per unit of road, smoothed over a
  // short window so the AI and the speed hints read one number per corner.
  for (let i = 0; i < count; i += 1) {
    let turn = 0;
    for (let k = -4; k <= 4; k += 1) {
      const i0 = (i + k + count) % count;
      const i1 = (i + k + 1 + count) % count;
      const a0 = Math.atan2(tangent[i0 * 2 + 1], tangent[i0 * 2]);
      const a1 = Math.atan2(tangent[i1 * 2 + 1], tangent[i1 * 2]);
      let d = a1 - a0;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      turn += d;
    }
    curvature[i] = Math.abs(turn) / (9 * (length / count));
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }

  const track = {
    points,
    count,
    length,
    dist,
    tangent,
    curvature,
    bounds: { minX, minY, maxX, maxY },
    // Two boost pads: one on the main straight, one out of the hairpin.
    boostPads: [
      { s: length * 0.08, label: 'BOOST' },
      { s: length * 0.62, label: 'BOOST' },
    ],
  };
  return track;
}

// Distance along the track of sample i.
export function sampleDistance(track, i) {
  return track.dist[((i % track.count) + track.count) % track.count];
}

// Centreline point + tangent at distance s (wraps around the loop).
export function pointAt(track, s) {
  const wrapped = ((s % track.length) + track.length) % track.length;
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.dist[mid + 1] < wrapped) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.min(lo, track.count - 1);
  const segLen = track.dist[i + 1] - track.dist[i] || 1;
  const t = (wrapped - track.dist[i]) / segLen;
  const a = track.points[i];
  const b = track.points[(i + 1) % track.count];
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    tx: track.tangent[i * 2],
    ty: track.tangent[i * 2 + 1],
    index: i,
    curvature: track.curvature[i],
  };
}

// Nearest centreline sample to (x, y), searching a window around a previous
// index so a car can never jump across the infield by teleporting.
export function nearestSample(track, x, y, hintIndex) {
  const count = track.count;
  const window = 48;
  let best = hintIndex;
  let bestD2 = Infinity;
  const start = hintIndex === undefined || hintIndex === null ? 0 : hintIndex - window;
  const end = hintIndex === undefined || hintIndex === null ? count : hintIndex + window;
  for (let k = start; k <= end; k += 1) {
    const i = ((k % count) + count) % count;
    const p = track.points[i];
    const dx = p.x - x;
    const dy = p.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  // If the window found nothing close (a fresh spawn, or a big shunt), scan all.
  if (bestD2 > ROAD_HALF_WIDTH * ROAD_HALF_WIDTH * 9) {
    for (let i = 0; i < count; i += 1) {
      const p = track.points[i];
      const dx = p.x - x;
      const dy = p.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
  }
  const p = track.points[best];
  const tx = track.tangent[best * 2];
  const ty = track.tangent[best * 2 + 1];
  // Signed lateral offset: positive is to the left of the direction of travel.
  const lateral = (x - p.x) * -ty + (y - p.y) * tx;
  return { index: best, s: track.dist[best], lateral, distance: Math.sqrt(bestD2) };
}

// Sharpest bend in the next `ahead` units of road: the AI brakes for this.
export function maxCurvatureAhead(track, s, ahead) {
  const start = pointAt(track, s).index;
  const steps = Math.max(1, Math.round((ahead / track.length) * track.count));
  let worst = 0;
  for (let k = 0; k < steps; k += 1) {
    worst = Math.max(worst, track.curvature[(start + k) % track.count]);
  }
  return worst;
}
