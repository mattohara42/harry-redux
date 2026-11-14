import Phaser from 'phaser';
import { createChair, stepChair, kickChair, speedOf, tuning } from './chair.js';
import { probeWall, probeTuning } from './probe.js';
import { createWobble, stepWobble, wobbleTuning } from './wobble.js';
import room from './rooms/test-room.js';

const CHAIR_RADIUS = 16;
const COLORS = {
  void: 0x1b1d22,
  carpet: 0x5a6b7d,
  plastic: 0xb9c6cf,
  wall: 0x2f3440,
  pillar: 0x6d5f52,
  desk: 0x8a6a45,
  divider: 0x7b8a5c,
  chair: 0xd94f3d,
};

// Live tuning from the browser console, e.g. tuning.forwardThrust = 120
window.tuning = tuning;
window.wobbleTuning = wobbleTuning;
window.probeTuning = probeTuning;

if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
  wobbleTuning.enabled = false;
}

class TestRoom extends Phaser.Scene {
  constructor() {
    super('test-room');
  }

  create() {
    window.__scene = this; // console and smoke-test access
    this.cameras.main.setBackgroundColor(COLORS.void);
    this.world = [];
    this.solids = [];
    this.kickMode = 'front';
    this.comfort = 1;
    this.wobble = createWobble();

    // Floors
    this.track(this.add.rectangle(0, 0, room.width, room.height, COLORS.carpet).setOrigin(0));
    for (const f of room.floors) {
      this.track(this.add.rectangle(f.x, f.y, f.w, f.h, COLORS[f.type]).setOrigin(0));
    }

    // Walls and furniture, as data for the probe and as static bodies.
    const t = room.wallThickness;
    const walls = [
      { kind: 'wall', x: 0, y: 0, w: room.width, h: t },
      { kind: 'wall', x: 0, y: room.height - t, w: room.width, h: t },
      { kind: 'wall', x: 0, y: 0, w: t, h: room.height },
      { kind: 'wall', x: room.width - t, y: 0, w: t, h: room.height },
    ];
    const bodies = [];
    for (const s of [...walls, ...room.solids]) {
      const r = this.track(this.add.rectangle(s.x + s.w / 2, s.y + s.h / 2, s.w, s.h, COLORS[s.kind]));
      this.physics.add.existing(r, true);
      bodies.push(r);
      this.solids.push(s);
    }

    // Chair: a disc with a notch showing the facing.
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(COLORS.chair).fillCircle(CHAIR_RADIUS, CHAIR_RADIUS, CHAIR_RADIUS);
    g.fillStyle(0xffffff).fillTriangle(CHAIR_RADIUS * 2, CHAIR_RADIUS, CHAIR_RADIUS + 6, CHAIR_RADIUS - 6, CHAIR_RADIUS + 6, CHAIR_RADIUS + 6);
    g.generateTexture('chair', CHAIR_RADIUS * 2, CHAIR_RADIUS * 2);
    g.destroy();

    this.sprite = this.track(this.physics.add.image(room.start.x, room.start.y, 'chair'));
    this.sprite.body.setCircle(CHAIR_RADIUS);
    this.physics.add.collider(this.sprite, bodies);
    this.chair = createChair(room.start.x, room.start.y, room.start.angle);

    const cam = this.cameras.main;
    cam.startFollow(this.sprite, false, 0.15, 0.15);

    // HUD on its own camera so the wobble never moves it.
    this.hud = this.add.text(12, 10, '', { fontFamily: 'monospace', fontSize: '14px', color: '#e8e8e8', lineSpacing: 4 });
    cam.ignore(this.hud);
    this.hudCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.hudCam.ignore(this.world);

    // Held keys are polled each frame. One-shot keys are queued from key
    // events so a tap shorter than a frame is never missed.
    const kb = this.input.keyboard;
    this.keys = kb.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D');
    this.pressed = new Set();
    for (const name of ['SPACE', 'K', 'M', 'R', 'OPEN_BRACKET', 'CLOSED_BRACKET']) {
      kb.addKey(name); // captures the key so the page does not scroll
      kb.on(`keydown-${name}`, () => this.pressed.add(name));
    }
  }

  track(obj) {
    this.world.push(obj);
    this.hudCam?.ignore(obj);
    return obj;
  }

  update(_time, delta) {
    const dt = Math.min(delta / 1000, 0.05);
    const k = this.keys;
    const tapped = (name) => this.pressed.delete(name);

    if (tapped('R')) return this.scene.restart();
    if (tapped('K')) this.kickMode = this.kickMode === 'front' ? 'behind' : 'front';
    if (tapped('M')) wobbleTuning.enabled = !wobbleTuning.enabled;
    if (tapped('OPEN_BRACKET')) this.comfort = Math.max(0, +(this.comfort - 0.1).toFixed(2));
    if (tapped('CLOSED_BRACKET')) this.comfort = Math.min(1, +(this.comfort + 0.1).toFixed(2));

    // Read back position and velocity after Arcade resolved collisions.
    const body = this.sprite.body;
    const c = this.chair;
    c.x = this.sprite.x;
    c.y = this.sprite.y;
    c.vx = body.velocity.x;
    c.vy = body.velocity.y;

    const turn = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    const thrust = (k.UP.isDown || k.W.isDown ? 1 : 0) - (k.DOWN.isDown || k.S.isDown ? 1 : 0);
    const floor = this.floorAt(c.x, c.y);
    stepChair(c, { turn, thrust }, dt, floor);

    if (tapped('SPACE')) this.tryKick();

    body.setVelocity(c.vx, c.vy);
    this.sprite.rotation = c.angle;

    const speed = speedOf(c);
    const w = stepWobble(this.wobble, speed, this.comfort, dt);
    const cam = this.cameras.main;
    cam.setFollowOffset(-w.x, -w.y);
    cam.setRotation(w.rotation);

    this.hud.setText([
      `speed ${speed.toFixed(0).padStart(4)}   floor ${floor}`,
      `kick off wall ${this.kickMode} (K)   comfort ${Math.round(this.comfort * 100)}% ([ ])`,
      `wobble ${wobbleTuning.enabled ? 'on' : 'off'} (M)   reset (R)`,
      'left/right turn   up scooch   down push back   space kick',
    ]);
  }

  floorAt(x, y) {
    for (const f of room.floors) {
      if (x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h) return f.type;
    }
    return 'carpet';
  }

  tryKick() {
    const hit = probeWall(this.chair, CHAIR_RADIUS, this.solids, this.kickMode);
    if (!hit) return;
    kickChair(this.chair, hit.normal);
    this.cameras.main.shake(120, 0.004);

    // Small burst at the contact point.
    const sign = this.kickMode === 'behind' ? -1 : 1;
    const d = CHAIR_RADIUS + hit.distance;
    const px = this.chair.x + Math.cos(this.chair.angle) * d * sign;
    const py = this.chair.y + Math.sin(this.chair.angle) * d * sign;
    for (let i = 0; i < 8; i++) {
      const a = Math.atan2(hit.normal.y, hit.normal.x) + (Math.random() - 0.5) * 2.2;
      const dot = this.track(this.add.circle(px, py, 2 + Math.random() * 2, 0xffffff));
      this.tweens.add({
        targets: dot,
        x: px + Math.cos(a) * (20 + Math.random() * 25),
        y: py + Math.sin(a) * (20 + Math.random() * 25),
        alpha: 0,
        duration: 260,
        onComplete: () => {
          dot.destroy();
          this.world.splice(this.world.indexOf(dot), 1);
        },
      });
    }
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 800,
  height: 540,
  pixelArt: false,
  physics: { default: 'arcade', arcade: { debug: false } },
  scene: [TestRoom],
});
