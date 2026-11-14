// Camera wobble after a kick. No Phaser dependency.
//
// Strength = speed factor x comfort factor. Speed factor is zero up to
// speedStart and eases to 1 at speedFull, so normal scooching never wobbles.
// Comfort factor is 1 above comfortKnee and ramps to comfortMax at zero.

export const wobbleTuning = {
  speedStart: 200,
  speedFull: 600,
  comfortKnee: 0.3,
  comfortMax: 2.5,
  offsetPx: 3,
  rotationDeg: 0.4,
  freqX: 7,
  freqY: 11,
  easeRate: 6, // per second, how fast strength follows its target
  enabled: true,
};

function smoothstep(a, b, x) {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

export function wobbleTarget(speed, comfort, t = wobbleTuning) {
  if (!t.enabled) return 0;
  const speedFactor = smoothstep(t.speedStart, t.speedFull, speed);
  const c = Math.min(1, Math.max(0, comfort));
  const comfortFactor = c >= t.comfortKnee
    ? 1
    : 1 + (t.comfortMax - 1) * (t.comfortKnee - c) / t.comfortKnee;
  return speedFactor * comfortFactor;
}

export function createWobble() {
  return { strength: 0, time: 0 };
}

// Returns { x, y, rotation } with rotation in radians.
export function stepWobble(w, speed, comfort, dt, t = wobbleTuning) {
  const target = wobbleTarget(speed, comfort, t);
  w.strength += (target - w.strength) * (1 - Math.exp(-t.easeRate * dt));
  w.time += dt;
  const s = w.strength;
  const tau = Math.PI * 2;
  return {
    x: t.offsetPx * s * Math.sin(tau * t.freqX * w.time),
    y: t.offsetPx * s * Math.sin(tau * t.freqY * w.time + 1.3),
    rotation: (t.rotationDeg * Math.PI / 180) * s * Math.sin(tau * (t.freqX + t.freqY) * 0.5 * w.time + 0.7),
  };
}
