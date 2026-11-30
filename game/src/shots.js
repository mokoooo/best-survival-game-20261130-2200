// The screenshot scenes behind ?shot=start|play|night|end. Each one stages a
// real world state — the same rules, the same renderer — and returns the
// screen to draw over it and the best run to show, so the frame is what a
// real game looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * Set `world` to the named scene (start, play, night or end; any other name
 * is start) and return the screen to draw over it and the best run to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  const player = state.player;
  if (name !== 'play' && name !== 'night' && name !== 'end') {
    // Title: a bright morning, the survivor among trees and bushes.
    state.timeOfDay = 0.1;
    player.x = 1100;
    player.y = 760;
    return { screen: SCREEN_TITLE, best: 3 };
  }
  if (name === 'play') {
    // Mid-play on day 2: a campfire is burning, the pack is full, a wolf
    // prowls at the tree line and berries are ripe on the bush beside camp.
    // Staged on the densest patch of the island (seed 1) so the frame is
    // full of trees, bushes and rocks, not empty grass.
    state.day = 2;
    state.timeOfDay = 0.3;
    state.health = 92;
    state.hunger = 78;
    state.inventory = { wood: 7, stone: 5, berries: 4, torch: 1, torchLeft: 96 };
    player.x = 1250;
    player.y = 690;
    player.face = -Math.PI / 2;
    state.structures.push({ kind: 'campfire', x: 1250, y: 600, lit: true });
    state.structures.push({ kind: 'shelter', x: 1360, y: 730, lit: false });
    // A gathered tree (a stump) and a wolf at the edge of the clearing.
    const tree = world.nearestResource(1200, 660, 400);
    if (tree) tree.amount = 0;
    state.wolves.push({ x: 1000, y: 510, biteCd: 0, growled: true, speed: 178 });
    for (let i = 0; i < 30; i += 1) world.step(STEP, { x: 0, y: 0 }, null, 0);
    return { screen: SCREEN_PLAY, best: 3 };
  }
  if (name === 'night') {
    // Night on day 3: three wolves close in on the firelight, the survivor
    // stands by the campfire with a torch, moon high, stars out.
    state.day = 3;
    state.timeOfDay = 0.78;
    state.health = 64;
    state.hunger = 41;
    state.inventory = { wood: 4, stone: 2, berries: 1, torch: 1, torchLeft: 58 };
    player.x = 1100;
    player.y = 780;
    player.face = Math.PI;
    state.structures.push({ kind: 'campfire', x: 1100, y: 700, lit: true });
    state.structures.push({ kind: 'shelter', x: 1220, y: 840, lit: false });
    state.wolves.push({ x: 940, y: 700, biteCd: 0, growled: true, speed: 178 });
    state.wolves.push({ x: 1280, y: 660, biteCd: 0, growled: true, speed: 185 });
    state.wolves.push({ x: 1120, y: 960, biteCd: 0, growled: true, speed: 172 });
    state.toast = '3 wolves hunting — stay near the fire!';
    state.toastTtl = 30;
    for (let i = 0; i < 30; i += 1) world.step(STEP, { x: 0, y: 0 }, null, 0);
    return { screen: SCREEN_PLAY, best: 3 };
  }
  // End: daylight on day 4, the run is over, wolves circle the cold camp.
  // (0.55 looked like night while the HUD still read DAY.)
  state.day = 4;
  state.timeOfDay = 0.5;
  state.health = 0;
  state.hunger = 6;
  state.over = true;
  state.overCause = 'the wolves got you';
  state.stats = { gathered: 41, built: 3, eaten: 9, nights: 3 };
  state.inventory = { wood: 1, stone: 0, berries: 0, torch: 0, torchLeft: 0 };
  player.x = 1100;
  player.y = 780;
  state.structures.push({ kind: 'campfire', x: 1100, y: 700, lit: true });
  state.wolves.push({ x: 960, y: 720, biteCd: 0, growled: true, speed: 178 });
  state.wolves.push({ x: 1260, y: 700, biteCd: 0, growled: true, speed: 185 });
  return { screen: SCREEN_OVER, best: 4 };
}
