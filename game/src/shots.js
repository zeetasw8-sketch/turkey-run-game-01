// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (run toward the
// gate, sidestep the farmer and the knives, grab corn on the way), so the frame is what a
// short game really looks like and the same seed always gives the same frame. The end scene's
// pilot is careless: it walks straight at the farmer, so it is caught, as a hurried player is.
import { FIELD, STEP } from './config.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 18;
const END_LIMIT_SECONDS = 600;

function makeInput(vector) {
  return {
    vector() { return vector; },
    takeActions() { return 0; },
  };
}

function autopilot(world, careful) {
  const t = world.turkey;
  const f = world.farmer;
  let x = 0;
  let y = 0;
  // Run toward the gate (right), but keep a lane: drift to the middle when the farmer is near.
  x = 1;
  const gateY = world.gate.y + world.gate.h / 2;
  if (Math.abs(t.y - gateY) > 30) y = t.y < gateY ? 1 : -1;
  // The farmer: sidestep away from him when he is close.
  const dfx = t.x - f.x;
  const dfy = t.y - f.y;
  const df = Math.hypot(dfx, dfy);
  if (careful && df < 160 && df > 0) {
    x += (dfx / df) * 1.4;
    y += (dfy / df) * 1.4;
  }
  // Knives: step out of the blade's line.
  if (careful) {
    for (const k of world.knives) {
      const dx = t.x - k.x;
      const dy = t.y - k.y;
      const ux = k.vx !== 0 ? Math.sign(k.vx) : 0;
      const uy = k.vy !== 0 ? Math.sign(k.vy) : 0;
      const along = Math.abs(dx * ux + dy * uy);
      const across = Math.abs(dx * uy + dy * ux);
      if (along < 200 && across < 60) {
        // Step sideways out of the blade's path.
        if (ux !== 0) y += uy === 0 ? (dy > 0 ? 1 : -1) * 1.6 : 0;
        if (uy !== 0) x += (dx > 0 ? 1 : -1) * 1.6;
      }
    }
    // Corn: drift toward the nearest cob when it is close and safe.
    let bestCorn = null;
    let bestD = 120;
    for (const c of world.corn) {
      const d = Math.hypot(c.x - t.x, c.y - t.y);
      if (d < bestD) {
        bestD = d;
        bestCorn = c;
      }
    }
    if (bestCorn) {
      x += ((bestCorn.x - t.x) / bestD) * 0.5;
      y += ((bestCorn.y - t.y) / bestD) * 0.5;
    }
  }
  const len = Math.hypot(x, y) || 1;
  return { x: Math.max(-1, Math.min(1, x / len)), y: Math.max(-1, Math.min(1, y / len)) };
}

export function stageShot(shot, world, input, seed) {
  if (shot === 'start') {
    return { screen: SCREEN_TITLE, world, time: 0 };
  }
  if (shot === 'play') {
    const steps = Math.floor(PLAY_SECONDS / STEP);
    for (let i = 0; i < steps; i++) {
      if (world.over || world.escaped) break;
      const v = autopilot(world, true);
      world.update(STEP, makeInput(v), 0);
      world.takeEvents();
    }
    return { screen: SCREEN_PLAY, world, time: PLAY_SECONDS };
  }
  // end: the careless pilot walks into the farmer until it is caught.
  const maxSteps = Math.floor(END_LIMIT_SECONDS / STEP);
  for (let i = 0; i < maxSteps; i++) {
    if (world.over || world.escaped) break;
    const v = autopilot(world, false);
    world.update(STEP, makeInput(v), 0);
    world.takeEvents();
  }
  return { screen: world.escaped ? SCREEN_ESCAPED : SCREEN_OVER, world, time: 0 };
}
