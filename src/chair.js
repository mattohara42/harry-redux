// Chair movement model. No Phaser dependency, so it can be tested in Node.
//
// Controls: left and right turn the chair in place. Up scooches forward
// (slow), down pushes backward (faster). Both thrusts act along the facing.
//
// Caster model: velocity is split into a part along the facing (rolls, low
// drag) and a part sideways to it (casters grip, high drag). Floor type
// scales both. Thrust fades out as speed in the pushed direction nears that
// direction's cap, so kicks are never clipped and there is no snap.

export const tuning = {
  forwardThrust: 90,
  forwardCap: 110,
  backwardThrust: 170,
  backwardCap: 200,
  capFadeBand: 0.3, // thrust fades over the last 30% below the cap
  kickImpulse: 600,
  kickTangentKeep: 0.5, // share of speed along the wall kept on a kick
  rollDrag: 0.4, // per second, along the facing
  sideGrip: 2.5, // per second, sideways to the facing
  brakeDrag: 1.0, // per second, extra drag when pushing against the roll
  turnRate: 3.5, // radians per second
};

// Multipliers on rollDrag and sideGrip per floor type.
export const floors = {
  carpet: { roll: 1.0, grip: 1.0 },
  plastic: { roll: 0.66, grip: 0.12 },
};

export function createChair(x = 0, y = 0, angle = 0) {
  return { x, y, vx: 0, vy: 0, angle };
}

// input: { turn: -1 | 0 | 1, thrust: -1 | 0 | 1 }
// Updates velocity and angle in place. Position is left to the physics engine.
export function stepChair(chair, input, dt, floorName = 'carpet', t = tuning) {
  const floor = floors[floorName] ?? floors.carpet;

  chair.angle += (input.turn || 0) * t.turnRate * dt;

  const fx = Math.cos(chair.angle);
  const fy = Math.sin(chair.angle);
  let along = chair.vx * fx + chair.vy * fy;
  let side = -chair.vx * fy + chair.vy * fx;

  const dir = Math.sign(input.thrust || 0);
  let extraDrag = 0;
  if (dir !== 0) {
    const thrust = dir > 0 ? t.forwardThrust : t.backwardThrust;
    const cap = dir > 0 ? t.forwardCap : t.backwardCap;
    const pushed = along * dir; // speed in the pushed direction
    const band = cap * t.capFadeBand;
    const fade = Math.min(1, Math.max(0, (cap - pushed) / band));
    along += dir * thrust * fade * dt;
    if (pushed < 0) extraDrag = t.brakeDrag; // pushing against the roll
  }

  along *= Math.exp(-(t.rollDrag * floor.roll + extraDrag) * dt);
  side *= Math.exp(-t.sideGrip * floor.grip * dt);

  chair.vx = along * fx - side * fy;
  chair.vy = along * fy + side * fx;
  return chair;
}

// Push off a surface. normal points away from the surface, toward the chair.
export function kickChair(chair, normal, t = tuning) {
  const vn = chair.vx * normal.x + chair.vy * normal.y;
  const tx = chair.vx - vn * normal.x;
  const ty = chair.vy - vn * normal.y;
  chair.vx = normal.x * t.kickImpulse + tx * t.kickTangentKeep;
  chair.vy = normal.y * t.kickImpulse + ty * t.kickTangentKeep;
  return chair;
}

export function speedOf(chair) {
  return Math.hypot(chair.vx, chair.vy);
}
