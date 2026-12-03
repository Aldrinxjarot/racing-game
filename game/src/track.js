// track.js — circuit definitions and spline geometry for Cinderline GP.
//
// A circuit is a closed loop of control points. This module resamples the
// loop as a smooth Catmull-Rom spline of closely spaced samples; every
// sample knows its tangent, its normal and the road's half width there, so
// physics, AI and rendering all read the same geometry.

export const ROAD_HALF_WIDTH = 52;

const CIRCUITS = [
  {
    name: 'Cinderline Circuit',
    surface: 'ember flats',
    grass: '#3d6032',
    grassDark: '#33512a',
    kerbA: '#e8e3d8',
    kerbB: '#c33d2e',
    points: [
      [300, 900], [300, 420], [520, 240], [900, 300], [1080, 160],
      [1420, 240], [1560, 520], [1380, 760], [1560, 980], [1420, 1300],
      [1100, 1420], [760, 1300], [520, 1480], [300, 1240],
    ],
  },
  {
    name: 'Dunewatch Ring',
    surface: 'pale dunes',
    grass: '#8a7a48',
    grassDark: '#7c6c40',
    kerbA: '#f2ead6',
    kerbB: '#2e5f8a',
    points: [
      [350, 700], [420, 350], [800, 220], [1250, 260], [1650, 420],
      [1700, 760], [1450, 900], [1500, 1200], [1150, 1420], [700, 1380],
      [400, 1150], [330, 950],
    ],
  },
];

export function circuitCount() {
  return CIRCUITS.length;
}

export function circuitName(index) {
  return CIRCUITS[index].name;
}

// One interpolated point on a closed Catmull-Rom spline.
function splinePoint(points, segment, t) {
  const n = points.length;
  const p0 = points[(segment - 1 + n) % n];
  const p1 = points[segment % n];
  const p2 = points[(segment + 1) % n];
  const p3 = points[(segment + 2) % n];
  const t2 = t * t;
  const t3 = t2 * t;
  const axis = (a, b, c, d) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [axis(p0[0], p1[0], p2[0], p3[0]), axis(p0[1], p1[1], p2[1], p3[1])];
}

// Build the sampled track: positions, tangents, normals, cumulative length.
export function buildTrack(circuitIndex) {
  const def = CIRCUITS[circuitIndex];
  const perSegment = 18;
  const raw = [];
  for (let s = 0; s < def.points.length; s++) {
    for (let k = 0; k < perSegment; k++) {
      raw.push(splinePoint(def.points, s, k / perSegment));
    }
  }
  const count = raw.length;
  const samples = [];
  let length = 0;
  for (let i = 0; i < count; i++) {
    const [x, y] = raw[i];
    const [nx, ny] = raw[(i + 1) % count];
    const [px, py] = raw[(i - 1 + count) % count];
    let tx = nx - px;
    let ty = ny - py;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    if (i > 0) length += Math.hypot(x - raw[i - 1][0], y - raw[i - 1][1]);
    samples.push({
      x, y,
      tx, ty,
      nx: -ty, ny: tx,
      halfWidth: ROAD_HALF_WIDTH,
      dist: length,
    });
  }
  const totalLength = length + Math.hypot(raw[0][0] - raw[count - 1][0], raw[0][1] - raw[count - 1][1]);

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return {
    name: def.name,
    surface: def.surface,
    grass: def.grass,
    grassDark: def.grassDark,
    kerbA: def.kerbA,
    kerbB: def.kerbB,
    samples,
    count,
    totalLength,
    bounds: { minX: minX - 260, minY: minY - 260, maxX: maxX + 260, maxY: maxY + 260 },
  };
}

// Signed curvature at a sample: how sharply the road turns there.
export function curvatureAt(track, index) {
  const n = track.count;
  const a = track.samples[(index - 4 + n) % n];
  const b = track.samples[(index + 4) % n];
  const cross = a.tx * b.ty - a.ty * b.tx;
  const dot = a.tx * b.tx + a.ty * b.ty;
  return Math.atan2(cross, dot);
}

// Find the sample nearest to (x, y), searching a window around a hint index
// so a car that follows the road never snaps to a far-away part of it.
export function nearestSample(track, x, y, hint, window = 26) {
  const n = track.count;
  let best = hint;
  let bestDist = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = ((hint + k) % n + n) % n;
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestDist) };
}
