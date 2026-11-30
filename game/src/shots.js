// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (walk to the nearest resource, gather it, build a campfire once the
// materials are in hand), so each frame is what a short game really looks like and
// the same seed always gives the same frame.

import { STEP } from './config.js';
import { ACTION_CRAFT_FIRE, ACTION_EAT, ACTION_GATHER } from './input.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 35;
const NIGHT_SECONDS = 9;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** Steer toward the nearest harvestable node; gather when close enough. */
function autopilot(world) {
  const state = world.state;
  const p = state.player;
  // Rest when exhausted instead of hammering a denied gather.
  if (p.energy < 22) return { move: null, actions: 0 };
  if (p.hunger < 40 && p.food > 0) return { move: null, actions: ACTION_EAT };
  if (p.wood >= 5 && p.stone >= 3 && state.fires.length === 0) {
    return { move: null, actions: ACTION_CRAFT_FIRE };
  }
  let best = null;
  let bestDist = Infinity;
  for (const node of state.nodes) {
    if (node.amount <= 0) continue;
    const d = Math.hypot(node.x - p.x, node.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  if (!best) return { move: null, actions: 0 };
  if (bestDist < 70) {
    p.facing = Math.atan2(best.y - p.y, best.x - p.x);
    return { move: null, actions: ACTION_GATHER };
  }
  return {
    move: { x: (best.x - p.x) / bestDist, y: (best.y - p.y) / bestDist },
    actions: 0,
  };
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  const p = state.player;

  if (name !== 'play' && name !== 'night' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, null, 0);
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'play') {
    state.time = 0.12;
    for (let i = 0; i < PLAY_SECONDS / SAMPLE; i += 1) {
      const { move, actions } = autopilot(world);
      world.step(SAMPLE, move, actions);
      if (state.over) break;
    }
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.day };
  }

  if (name === 'night') {
    state.time = 0.72;
    p.hasAxe = true;
    p.wood = 6;
    p.stone = 4;
    p.food = 3;
    p.facing = Math.PI / 4;
    world.step(SAMPLE, null, ACTION_CRAFT_FIRE);
    // Two wolves closing in on the firelight.
    const wolves = state.wolves;
    wolves.length = 0;
    for (let i = 0; i < 2; i += 1) {
      const angle = -0.6 + i * 1.4;
      wolves.push({
        x: p.x + Math.cos(angle) * 330,
        y: p.y + Math.sin(angle) * 330,
        hp: 3, angle: angle + Math.PI, biteCd: 0, kx: 0, ky: 0, dead: false, phase: i * 2,
      });
    }
    state.wasNight = true;
    // Stand by the fire while the wolves close in — the player stays in frame.
    for (let i = 0; i < NIGHT_SECONDS / SAMPLE; i += 1) {
      world.step(SAMPLE, null, 0);
      if (state.over) break;
    }
    return { screen: SCREEN_PLAY, best: state.day };
  }

  // end: a doomed run — starving, wounded, wolves already on top of the player.
  state.time = 0.72;
  state.day = 3;
  p.hp = 14;
  p.hunger = 2;
  p.wood = 2;
  p.stone = 1;
  p.food = 0;
  const wolves = state.wolves;
  wolves.length = 0;
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2;
    wolves.push({
      x: p.x + Math.cos(angle) * 190,
      y: p.y + Math.sin(angle) * 190,
      hp: 3, angle: angle + Math.PI, biteCd: 0, kx: 0, ky: 0, dead: false, phase: i * 1.7,
    });
  }
  state.wasNight = true;
  for (let i = 0; i < END_LIMIT_SECONDS / SAMPLE; i += 1) {
    world.step(SAMPLE, null, 0);
    if (state.over) break;
  }
  if (!state.over) {
    // The rules guarantee death here; this only guards the frame if a tuning
    // change ever makes starvation too slow.
    state.player.hp = 0;
    state.over = true;
    state.cause = 'Starved on the island';
  }
  return { screen: SCREEN_OVER, best: state.day };
}
