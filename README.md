# harry-redux

A top-down action game about an office chair: momentum, scooching, and kicking off walls. It started as a loose remake of Ambrosia Software's *Harry the Handsome Executive* (1998). The public release will have its own name, characters, art, and text. This is the working repo.

Phaser 4.2.1 with Vite, in plain JavaScript.

## Run it

    npm install
    npm run dev       # play in the browser
    npm test          # movement, probe, and wobble tests (Node, no browser)
    npm run build     # static build in dist/, runs from any folder

## Controls (milestone 1 test room)

- Left and right (or A and D): turn the chair in place
- Up (or W): scooch forward, slowly
- Down (or S): push backward, faster. Pushing against the roll brakes.
- Space: kick off a nearby wall or object
- K: kick off a wall in front of the chair, or behind it
- [ and ]: Comfort down and up by 10%. The camera wobble grows below 30%.
- M: wobble on or off. It starts off if the system asks for reduced motion.
- R: reset

## Layout

- `src/chair.js`: movement model and kick. Tuning values sit at the top.
- `src/probe.js`: finds the surface for a kick and its outward normal.
- `src/wobble.js`: camera wobble strength and offset after a kick.
- `src/rooms/test-room.js`: the test room as plain data.
- `src/main.js`: the Phaser scene. Arcade physics resolves collisions. The model reads velocity back from the body each frame, updates it, and writes it back. Arcade's own drag stays at zero.
- `test/movement.test.mjs`: tests for the three model modules.

The model modules have no Phaser dependency, so they are tested in Node and would port to another engine.

## Tuning

`tuning`, `wobbleTuning`, and `probeTuning` are live objects in the browser console. For example, `tuning.turnRate = 4` takes effect on the next frame. `__scene` is the running scene.

## Status

Milestone 1, the chair prototype. Placeholder shapes only, no art or audio, keyboard only. The design plan lives in the claude.ai project as `claude/harry-remake-plan.md`.
