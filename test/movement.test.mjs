import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChair, stepChair, kickChair, speedOf, tuning } from '../src/chair.js';
import { probeWall, rayRect } from '../src/probe.js';
import { createWobble, stepWobble, wobbleTarget } from '../src/wobble.js';

const DT = 1 / 60;

function run(chair, input, seconds, floor = 'carpet') {
  let worstDrop = 0;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const before = speedOf(chair);
    stepChair(chair, input, DT, floor);
    worstDrop = Math.max(worstDrop, before - speedOf(chair));
  }
  return worstDrop;
}

test('turning alone never moves the chair', () => {
  const c = createChair();
  run(c, { turn: 1, thrust: 0 }, 2);
  assert.equal(speedOf(c), 0);
  assert.ok(Math.abs(c.angle - tuning.turnRate * 2) < 1e-9);
});

test('forward scooch settles below its cap', () => {
  const c = createChair();
  run(c, { turn: 0, thrust: 1 }, 10);
  assert.ok(c.vx > 80 && c.vx < tuning.forwardCap, `forward ${c.vx}`);
  assert.ok(Math.abs(c.vy) < 1e-9);
});

test('backward push is faster than forward and moves opposite the facing', () => {
  const fwd = createChair();
  const back = createChair();
  run(fwd, { turn: 0, thrust: 1 }, 10);
  run(back, { turn: 0, thrust: -1 }, 10);
  assert.ok(back.vx < 0);
  assert.ok(-back.vx > fwd.vx * 1.5, `back ${back.vx}, fwd ${fwd.vx}`);
  assert.ok(-back.vx < tuning.backwardCap);
});

test('plastic is faster than carpet', () => {
  const carpet = createChair();
  const plastic = createChair();
  run(carpet, { turn: 0, thrust: -1 }, 10, 'carpet');
  run(plastic, { turn: 0, thrust: -1 }, 10, 'plastic');
  assert.ok(-plastic.vx > -carpet.vx);
});

test('a kick is not clipped by holding thrust, and never snaps', () => {
  const c = createChair();
  c.vx = 600;
  const worstDrop = run(c, { turn: 0, thrust: 1 }, 1);
  assert.ok(speedOf(c) > 390, `after 1s ${speedOf(c)}`);
  assert.ok(worstDrop < 5, `worst frame drop ${worstDrop}`);
});

test('turning hard during a kick bleeds speed through the casters', () => {
  // Documents current behavior: grip removes sideways speed rather than
  // redirecting it along the new facing. See the plan's open questions.
  const c = createChair();
  c.vx = 600;
  run(c, { turn: 1, thrust: 0 }, 1);
  assert.ok(speedOf(c) < 200, `after 1s ${speedOf(c)}`);
});

test('casters grip sideways on carpet, much less on plastic', () => {
  const carpet = createChair();
  const plastic = createChair();
  carpet.vy = 300;
  plastic.vy = 300;
  run(carpet, { turn: 0, thrust: 0 }, 0.5, 'carpet');
  run(plastic, { turn: 0, thrust: 0 }, 0.5, 'plastic');
  assert.ok(carpet.vy < 100, `carpet ${carpet.vy}`);
  assert.ok(plastic.vy > 240, `plastic ${plastic.vy}`);
});

test('pushing against the roll brakes harder than coasting', () => {
  const braking = createChair();
  const coasting = createChair();
  braking.vx = 100;
  coasting.vx = 100;
  run(braking, { turn: 0, thrust: -1 }, 0.5);
  run(coasting, { turn: 0, thrust: 0 }, 0.5);
  assert.ok(braking.vx < 20, `braking ${braking.vx}`);
  assert.ok(coasting.vx > 75, `coasting ${coasting.vx}`);
});

test('kick goes along the normal and keeps half the wall-parallel speed', () => {
  const c = createChair();
  c.vx = -50;
  c.vy = 80;
  kickChair(c, { x: 1, y: 0 });
  assert.equal(c.vx, tuning.kickImpulse);
  assert.equal(c.vy, 40);
});

test('ray hits the near face of a rectangle with the right normal', () => {
  const hit = rayRect(0, 5, 1, 0, 20, { x: 10, y: 0, w: 10, h: 10 });
  assert.equal(hit.distance, 10);
  assert.deepEqual(hit.normal, { x: -1, y: 0 });
  assert.equal(rayRect(0, 5, -1, 0, 20, { x: 10, y: 0, w: 10, h: 10 }), null);
  assert.equal(rayRect(0, 5, 1, 0, 5, { x: 10, y: 0, w: 10, h: 10 }), null);
});

test('probe finds the wall in front or behind depending on mode', () => {
  const wallRight = { x: 30, y: -50, w: 10, h: 100 };
  const wallLeft = { x: -40, y: -50, w: 10, h: 100 };
  const c = createChair(0, 0, 0); // facing +x
  const front = probeWall(c, 16, [wallRight, wallLeft], 'front');
  const behind = probeWall(c, 16, [wallRight, wallLeft], 'behind');
  assert.equal(front.object, wallRight);
  assert.deepEqual(front.normal, { x: -1, y: 0 });
  assert.equal(behind.object, wallLeft);
  assert.deepEqual(behind.normal, { x: 1, y: 0 });
});

test('probe returns null when nothing is in range', () => {
  const c = createChair(0, 0, Math.PI / 2);
  assert.equal(probeWall(c, 16, [{ x: 30, y: -50, w: 10, h: 100 }], 'front'), null);
});

test('wobble is zero at scooch speeds and full at kick speed', () => {
  assert.equal(wobbleTarget(190, 1), 0);
  assert.equal(wobbleTarget(600, 1), 1);
  assert.equal(wobbleTarget(600, 0), 2.5);
  assert.equal(wobbleTarget(600, 0.5), 1);
});

test('wobble eases in and peaks near the tuned offsets', () => {
  const peak = (comfort) => {
    const w = createWobble();
    let max = 0;
    for (let i = 0; i < 240; i++) {
      const o = stepWobble(w, 600, comfort, DT);
      max = Math.max(max, Math.abs(o.x), Math.abs(o.y));
    }
    return max;
  };
  const w = createWobble();
  stepWobble(w, 600, 1, DT);
  assert.ok(w.strength < 0.2, 'eases in rather than jumping');
  assert.ok(Math.abs(peak(1) - 3) < 0.15, `full comfort ${peak(1)}`);
  assert.ok(Math.abs(peak(0) - 7.5) < 0.4, `zero comfort ${peak(0)}`);
});
