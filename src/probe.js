// Finds the surface a kick pushes off. No Phaser dependency.
//
// Casts a short ray from the chair's edge, in front of the chair or behind
// it, against axis-aligned rectangles { x, y, w, h, ...anything }. Returns
// the nearest hit with its outward surface normal, or null.

export const probeTuning = {
  range: 16, // px beyond the chair's edge
};

export function probeWall(chair, radius, solids, mode = 'front', t = probeTuning) {
  const sign = mode === 'behind' ? -1 : 1;
  const dx = Math.cos(chair.angle) * sign;
  const dy = Math.sin(chair.angle) * sign;
  const ox = chair.x + dx * radius;
  const oy = chair.y + dy * radius;

  let best = null;
  for (const solid of solids) {
    const hit = rayRect(ox, oy, dx, dy, t.range, solid);
    if (hit && (!best || hit.distance < best.distance)) best = { ...hit, object: solid };
  }
  return best;
}

// Slab test. Returns { distance, normal } for the entry face, or null.
// A ray starting inside the rectangle counts as a hit at distance 0, with
// the normal of the nearest face.
export function rayRect(ox, oy, dx, dy, maxDist, r) {
  const minX = r.x, maxX = r.x + r.w, minY = r.y, maxY = r.y + r.h;

  if (ox >= minX && ox <= maxX && oy >= minY && oy <= maxY) {
    const faces = [
      { d: ox - minX, normal: { x: -1, y: 0 } },
      { d: maxX - ox, normal: { x: 1, y: 0 } },
      { d: oy - minY, normal: { x: 0, y: -1 } },
      { d: maxY - oy, normal: { x: 0, y: 1 } },
    ];
    faces.sort((a, b) => a.d - b.d);
    return { distance: 0, normal: faces[0].normal };
  }

  let tMin = 0, tMax = maxDist;
  let normal = null;
  for (const [o, d, lo, hi, axis] of [[ox, dx, minX, maxX, 'x'], [oy, dy, minY, maxY, 'y']]) {
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) return null;
      continue;
    }
    let t1 = (lo - o) / d;
    let t2 = (hi - o) / d;
    let n = -1; // entering through the low face
    if (t1 > t2) { [t1, t2] = [t2, t1]; n = 1; }
    if (t1 > tMin) {
      tMin = t1;
      normal = axis === 'x' ? { x: n, y: 0 } : { x: 0, y: n };
    }
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }
  return normal ? { distance: tMin, normal } : null;
}
