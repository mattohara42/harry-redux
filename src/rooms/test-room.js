// The milestone 1 test room as plain data. Levels move to Tiled in
// milestone 2; until then, new rooms are new files shaped like this one.

export default {
  width: 960,
  height: 640,
  start: { x: 160, y: 320, angle: 0 },
  wallThickness: 24,
  floors: [
    { type: 'plastic', x: 360, y: 260, w: 420, h: 120 },
  ],
  solids: [
    { kind: 'pillar', x: 300, y: 120, w: 40, h: 40 },
    { kind: 'pillar', x: 620, y: 480, w: 40, h: 40 },
    { kind: 'desk', x: 700, y: 110, w: 140, h: 70 },
    { kind: 'divider', x: 480, y: 440, w: 12, h: 176 },
  ],
};
