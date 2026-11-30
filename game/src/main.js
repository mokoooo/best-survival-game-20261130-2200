// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the island's layout. ?shot=start|play|night|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_BUILD, EVENT_DAWN, EVENT_DENIED, EVENT_EAT, EVENT_HIT, EVENT_OVER, EVENT_PICKUP } from './world.js';
import { ACTION_CAMPFIRE, ACTION_CONFIRM, ACTION_EAT, ACTION_GATHER, ACTION_PAUSE, ACTION_SHELTER, ACTION_SLEEP, ACTION_TORCH, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// Exposed for playtesting and screenshots: the live world and a ready flag.
window.__game = { world, seed };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood, stone and berries; build a campfire before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.day > best) {
      best = world.state.day;
      saveBest(best);
    }
    announce(`The island keeps you. You survived ${world.state.day} days. Best ${best}.`);
  }

  function playEvents(events) {
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_HIT) audio.hurt();
    if (events & EVENT_DAWN) audio.dawn();
    if (events & EVENT_DENIED) audio.denied();
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClickPoint();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      // The pause key must work from the paused screen itself: P, Escape,
      // Space or a click resumes. Checking this after the play-screen guard
      // below would soft-lock the game once paused.
      if (actions & ACTION_PAUSE || actions & ACTION_CONFIRM || click) {
        screen = SCREEN_PLAY;
        announce('Playing. Gather wood, stone and berries; build a campfire before dark.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    // Space is both "confirm" (start/restart) and "eat" — on the play screen
    // it eats a berry; a mouse click only ever sets CONFIRM, never EAT, so
    // clicking never eats by accident.
    if (actions & ACTION_EAT) playEvents(world.step(0, { x: 0, y: 0 }, null, ACTION_EAT));
    if (actions & ACTION_CAMPFIRE) playEvents(world.step(0, { x: 0, y: 0 }, null, ACTION_CAMPFIRE));
    if (actions & ACTION_SHELTER) playEvents(world.step(0, { x: 0, y: 0 }, null, ACTION_SHELTER));
    if (actions & ACTION_TORCH) playEvents(world.step(0, { x: 0, y: 0 }, null, ACTION_TORCH));
    if (actions & ACTION_SLEEP) playEvents(world.step(0, { x: 0, y: 0 }, null, ACTION_SLEEP));
    if (actions & ACTION_GATHER) playEvents(world.step(0, { x: 0, y: 0 }, null, ACTION_GATHER));
    if (click) {
      // Translate the click from screen pixels into world coordinates.
      const scale = renderer.view.scale;
      const wx = (click.x - renderer.view.x) / scale + renderer.view.camX;
      const wy = (click.y - renderer.view.y) / scale + renderer.view.camY;
      world.clickAt(wx, wy);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen's backdrop: the island lives, nothing can hurt you.
      world.step(STEP, { x: 0, y: 0 }, null, 0);
      return;
    }
    const steer = input.hasKeys() ? input.steer() : { x: 0, y: 0 };
    if (input.hasKeys()) input.clearWalk();
    const target = input.takeClickTarget();
    let clickWorld = null;
    if (target) {
      const scale = renderer.view.scale;
      clickWorld = {
        x: (target.x - renderer.view.x) / scale + renderer.view.camX,
        y: (target.y - renderer.view.y) / scale + renderer.view.camY,
      };
    }
    const events = world.step(STEP, steer, clickWorld, 0);
    playEvents(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce('A wolf bit you! Get to the fire!');
    else if (events & EVENT_DAWN) announce(`Dawn of day ${world.state.day}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Isle. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
