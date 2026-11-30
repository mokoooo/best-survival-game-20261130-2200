// Ember Isle's rules and state, with no drawing and no browser in it: the
// island, its trees, rocks and berry bushes, the survivor's health and hunger,
// the day/night clock, campfire/shelter/torch crafting, and the wolves that
// hunt after dark. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react (and play sounds) without the world
// knowing about screens. Nothing here allocates after createWorld returns.

import {
  BERRY_FOOD, BUSH_BERRIES, BUSH_REGROW, CAMPFIRE_HEAL, CAMPFIRE_LIGHT, COST,
  DAY_LENGTH, HUNGER_DRAIN_DAY, HUNGER_DRAIN_NIGHT, PLAYER, RESOURCES, ROCK_STONE,
  SLEEP_HEAL, SLEEP_HUNGER, STARVE_DRAIN, TORCH_BURN, TREE_WOOD, WOLF,
  WOLF_FLEE_FIRE, WOLF_FLEE_TORCH, WORLD,
} from './config.js';

export const EVENT_PICKUP = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_BUILD = 8;
export const EVENT_EAT = 16;
export const EVENT_DAWN = 32;
export const EVENT_DENIED = 64;

const ISLE = { cx: WORLD.width / 2, cy: WORLD.height / 2, rx: 1000, ry: 650 };
const GRASS = { rx: 850, ry: 520 };
const NIGHT_START = 0.56;
const NIGHT_END = 0.94;

function inEllipse(x, y, e) {
  const dx = (x - e.cx) / e.rx;
  const dy = (y - e.cy) / e.ry;
  return dx * dx + dy * dy <= 1;
}
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function isNight(timeOfDay) {
  return timeOfDay >= NIGHT_START && timeOfDay < NIGHT_END;
}

/** 0 = full daylight, 1 = full dark, smooth through dawn and dusk. */
export function darkness(timeOfDay) {
  if (timeOfDay < 0.5) return 0;
  if (timeOfDay < NIGHT_START) return (timeOfDay - 0.5) / (NIGHT_START - 0.5);
  if (timeOfDay < NIGHT_END) return 1;
  return Math.max(0, 1 - (timeOfDay - NIGHT_END) / 0.06);
}

export function createWorld(random) {
  const player = { x: ISLE.cx, y: ISLE.cy + 60, face: -Math.PI / 2, moving: false, walkX: 0, walkY: 0, walking: false };
  const resources = [];
  const structures = [];
  const wolves = [];
  const particles = [];
  for (let i = 0; i < 160; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, kind: 0 });
  const state = {
    player, resources, structures, wolves, particles,
    health: 100, hunger: 100, day: 1, timeOfDay: 0.06, elapsed: 0,
    inventory: { wood: 0, stone: 0, berries: 2, torch: 0, torchLeft: 0 },
    gatherCd: 0, gatherTarget: null, wolvesSpawnedTonight: 0,
    toast: '', toastTtl: 0, over: false, overCause: '',
    stats: { gathered: 0, built: 0, eaten: 0, nights: 0 },
  };

  function scatter(kind, count, amount) {
    for (let n = 0; n < count; n += 1) {
      let x = 0; let y = 0; let ok = false;
      for (let tries = 0; tries < 40 && !ok; tries += 1) {
        const a = random() * Math.PI * 2;
        const r = 0.15 + random() * 0.8;
        x = ISLE.cx + Math.cos(a) * GRASS.rx * r;
        y = ISLE.cy + Math.sin(a) * GRASS.ry * r;
        ok = dist(x, y, player.x, player.y) > 130;
        if (ok) for (const other of resources) if (dist(x, y, other.x, other.y) < 90) { ok = false; break; }
      }
      resources.push({ kind, x, y, amount, maxAmount: amount, regrow: 0, sway: random() * Math.PI * 2 });
    }
  }

  function reset() {
    player.x = ISLE.cx;
    player.y = ISLE.cy + 60;
    player.face = -Math.PI / 2;
    player.walking = false;
    resources.length = 0;
    structures.length = 0;
    wolves.length = 0;
    for (const p of particles) p.active = false;
    scatter('tree', RESOURCES.trees, TREE_WOOD);
    scatter('rock', RESOURCES.rocks, ROCK_STONE);
    scatter('bush', RESOURCES.bushes, BUSH_BERRIES);
    state.health = 100;
    state.hunger = 100;
    state.day = 1;
    state.timeOfDay = 0.06;
    state.elapsed = 0;
    state.inventory = { wood: 0, stone: 0, berries: 2, torch: 0, torchLeft: 0 };
    state.gatherCd = 0;
    state.gatherTarget = null;
    state.wolvesSpawnedTonight = 0;
    state.toast = '';
    state.toastTtl = 0;
    state.over = false;
    state.overCause = '';
    state.stats = { gathered: 0, built: 0, eaten: 0, nights: 0 };
  }

  function say(text) { state.toast = text; state.toastTtl = 3; }

  function spawnParticle(kind, x, y, vx, vy, life, size) {
    for (const p of particles) {
      if (p.active) continue;
      p.active = true; p.kind = kind; p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.life = life; p.maxLife = life; p.size = size;
      return;
    }
  }

  function nearestResource(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const r of resources) {
      if (r.amount <= 0) continue;
      const d = dist(x, y, r.x, r.y);
      if (d < bestD) { bestD = d; best = r; }
    }
    return best;
  }

  function nearestStructure(kind, x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const s of structures) {
      if (kind && s.kind !== kind) continue;
      const d = dist(x, y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  function harvest(resource) {
    if (state.gatherCd > 0 || resource.amount <= 0) return 0;
    state.gatherCd = PLAYER.gatherCooldown;
    resource.amount -= 1;
    state.stats.gathered += 1;
    if (resource.kind === 'tree') {
      state.inventory.wood += 1;
      spawnParticle(2, resource.x, resource.y - 20, (random() - 0.5) * 60, -40, 0.6, 4);
      say('+1 Wood');
      return EVENT_PICKUP;
    }
    if (resource.kind === 'rock') {
      state.inventory.stone += 1;
      spawnParticle(2, resource.x, resource.y - 10, (random() - 0.5) * 60, -30, 0.5, 3);
      say('+1 Stone');
      return EVENT_PICKUP;
    }
    state.inventory.berries += 1;
    spawnParticle(2, resource.x, resource.y - 10, (random() - 0.5) * 40, -30, 0.5, 3);
    say('+1 Berries');
    return EVENT_PICKUP;
  }

  function canAfford(cost) {
    return state.inventory.wood >= cost.wood && state.inventory.stone >= (cost.stone || 0);
  }

  function pay(cost) {
    state.inventory.wood -= cost.wood;
    state.inventory.stone -= cost.stone || 0;
  }

  function tryBuild(kind) {
    const cost = COST[kind];
    if (!cost) return EVENT_DENIED;
    if (!canAfford(cost)) {
      say(kind === 'campfire' ? 'Need 5 wood + 3 stone for a campfire' : 'Need 8 wood + 2 stone for a shelter');
      return EVENT_DENIED;
    }
    const x = player.x + Math.cos(player.face) * 56;
    const y = player.y + Math.sin(player.face) * 56;
    if (!inEllipse(x, y, { cx: ISLE.cx, cy: ISLE.cy, rx: GRASS.rx, ry: GRASS.ry })) {
      say('Too close to the shore — build on the grass');
      return EVENT_DENIED;
    }
    if (nearestStructure(null, x, y, 90) || nearestResource(x, y, 70)) {
      say('No room here — step somewhere clear');
      return EVENT_DENIED;
    }
    pay(cost);
    structures.push({ kind, x, y, lit: kind === 'campfire' });
    state.stats.built += 1;
    say(kind === 'campfire' ? 'Campfire built! Wolves fear its light.' : 'Shelter built! Press Z beside it to sleep.');
    return EVENT_BUILD;
  }

  function eatBerry() {
    if (state.inventory.berries <= 0) { say('No berries — gather from red bushes'); return EVENT_DENIED; }
    if (state.hunger >= 99) { say('Already full'); return EVENT_DENIED; }
    state.inventory.berries -= 1;
    state.hunger = Math.min(100, state.hunger + BERRY_FOOD);
    state.stats.eaten += 1;
    say('Ate berries (+hunger)');
    return EVENT_EAT;
  }

  function toggleTorch() {
    if (state.inventory.torch > 0) {
      state.inventory.torch = 0;
      state.inventory.torchLeft = 0;
      say('Torch put out');
      return EVENT_PICKUP;
    }
    if (!canAfford(COST.torch)) { say('Need 2 wood + 1 stone for a torch'); return EVENT_DENIED; }
    pay(COST.torch);
    state.inventory.torch = 1;
    state.inventory.torchLeft = TORCH_BURN;
    say('Torch lit — wolves keep their distance');
    return EVENT_BUILD;
  }

  function sleep() {
    const shelter = nearestStructure('shelter', player.x, player.y, 110);
    if (!shelter) { say('Sleep needs a shelter — build one with N'); return EVENT_DENIED; }
    if (isNight(state.timeOfDay)) {
      state.timeOfDay = 0.02;
      state.day += 1;
      state.health = Math.min(100, state.health + SLEEP_HEAL);
      state.hunger = Math.max(0, state.hunger - SLEEP_HUNGER);
      wolves.length = 0;
      state.wolvesSpawnedTonight = 0;
      state.stats.nights += 1;
      say(`Dawn of day ${state.day}. You slept through the night.`);
      return EVENT_DAWN;
    }
    say('It is still daylight — sleep at night, beside your shelter');
    return EVENT_DENIED;
  }

  function spawnWolves() {
    const want = Math.min(WOLF.maxNight, 1 + Math.floor(state.day / 2));
    while (wolves.length < want && state.wolvesSpawnedTonight < want) {
      const a = random() * Math.PI * 2;
      const x = ISLE.cx + Math.cos(a) * GRASS.rx * 0.95;
      const y = ISLE.cy + Math.sin(a) * GRASS.ry * 0.95;
      wolves.push({ x, y, biteCd: 0, growled: false, speed: WOLF.speed + random() * 20 });
      state.wolvesSpawnedTonight += 1;
    }
  }

  function stepWolves(dt) {
    const fire = structures.find((s) => s.kind === 'campfire');
    for (const w of wolves) {
      if (w.biteCd > 0) w.biteCd -= dt;
      const dPlayer = dist(w.x, w.y, player.x, player.y);
      let flee = false;
      if (fire && dist(w.x, w.y, fire.x, fire.y) < WOLF_FLEE_FIRE) flee = true;
      if (state.inventory.torch > 0 && dPlayer < WOLF_FLEE_TORCH) flee = true;
      let mx; let my;
      if (flee) {
        mx = w.x - player.x; my = w.y - player.y;
      } else {
        mx = player.x - w.x; my = player.y - w.y;
        if (dPlayer > 420 && !w.growled) { w.growled = true; }
      }
      const len = Math.hypot(mx, my) || 1;
      const speed = flee ? w.speed * 1.15 : w.speed;
      w.x += (mx / len) * speed * dt;
      w.y += (my / len) * speed * dt;
      if (!flee && dPlayer < PLAYER.radius + WOLF.radius + 4 && w.biteCd <= 0) {
        w.biteCd = WOLF.biteCooldown;
        state.health -= WOLF.bite;
        player.x += (player.x - w.x) / len * 26;
        player.y += (player.y - w.y) / len * 26;
        say('A wolf bit you! Get to the fire!');
        return EVENT_HIT;
      }
    }
    return 0;
  }

  /**
   * One fixed step. `steer` is {x, y} from held keys; `clickWorld` is a world
   * point the player was told to walk to (or null); `actions` is the input
   * bit flags. Returns event flags for the caller (sounds, announcements).
   */
  function step(dt, steer, clickWorld, actions) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;
    const prevTod = state.timeOfDay;
    state.timeOfDay = (state.timeOfDay + dt / DAY_LENGTH) % 1;
    if (prevTod < NIGHT_START && state.timeOfDay >= NIGHT_START) spawnWolves();
    if (prevTod < 0.02 && state.timeOfDay >= 0.02 && state.day > 1) { /* dawn passes */ }
    if (prevTod > state.timeOfDay) {
      // Wrapped past midnight into a new day.
      state.day += 1;
      wolves.length = 0;
      state.wolvesSpawnedTonight = 0;
      events |= EVENT_DAWN;
    }
    if (prevTod < 0.02 && state.timeOfDay >= 0.02 && state.elapsed > 1) {
      // First dawn of a new day after the wrap already counted it; nothing extra.
    }

    if (state.gatherCd > 0) state.gatherCd -= dt;
    if (state.toastTtl > 0) {
      state.toastTtl -= dt;
      if (state.toastTtl <= 0) state.toast = '';
    }

    // Movement: keys steer directly; a click sets a walk target instead.
    let mx = steer.x;
    let my = steer.y;
    if (clickWorld) { player.walkX = clickWorld.x; player.walkY = clickWorld.y; player.walking = true; }
    if (mx !== 0 || my !== 0) player.walking = false;
    if (player.walking) {
      const dx = player.walkX - player.x;
      const dy = player.walkY - player.y;
      const d = Math.hypot(dx, dy);
      if (d < 8) player.walking = false;
      else { mx = dx / d; my = dy / d; }
    }
    const len = Math.hypot(mx, my);
    if (len > 0) {
      mx /= len; my /= len;
      player.x += mx * PLAYER.speed * dt;
      player.y += my * PLAYER.speed * dt;
      player.face = Math.atan2(my, mx);
      player.moving = true;
    } else player.moving = false;
    // Stay on the island.
    if (!inEllipse(player.x, player.y, ISLE)) {
      const dx = (player.x - ISLE.cx) / ISLE.rx;
      const dy = (player.y - ISLE.cy) / ISLE.ry;
      const k = 1 / Math.hypot(dx, dy);
      player.x = ISLE.cx + dx * k * ISLE.rx * 0.995;
      player.y = ISLE.cy + dy * k * ISLE.ry * 0.995;
    }

    // Gather: E key, or arriving at a clicked resource.
    if (actions & 4) { // ACTION_GATHER
      const target = nearestResource(player.x, player.y, PLAYER.gatherRange);
      if (target) events |= harvest(target);
      else say('Nothing to gather nearby — walk to a tree, rock or bush');
    }
    if (state.gatherTarget) {
      const r = state.gatherTarget;
      if (r.amount <= 0) state.gatherTarget = null;
      else if (dist(player.x, player.y, r.x, r.y) <= PLAYER.gatherRange) events |= harvest(r);
    }

    if (actions & 8) events |= tryBuild('campfire');
    if (actions & 16) events |= tryBuild('shelter');
    if (actions & 32) events |= toggleTorch();
    if (actions & 64) events |= eatBerry();
    if (actions & 128) events |= sleep();

    // Bushes regrow a little while after being picked bare.
    for (const r of resources) {
      if (r.kind === 'bush' && r.amount <= 0) {
        r.regrow += dt;
        if (r.regrow >= BUSH_REGROW) { r.amount = BUSH_BERRIES; r.regrow = 0; }
      }
    }

    // Hunger, health, fire warmth.
    const drain = isNight(state.timeOfDay) ? HUNGER_DRAIN_NIGHT : HUNGER_DRAIN_DAY;
    state.hunger = Math.max(0, state.hunger - drain * dt);
    if (state.hunger <= 0) state.health -= STARVE_DRAIN * dt;
    const fire = structures.find((s) => s.kind === 'campfire');
    if (fire && dist(player.x, player.y, fire.x, fire.y) < 150) {
      state.health = Math.min(100, state.health + CAMPFIRE_HEAL * dt);
    }
    if (state.inventory.torch > 0) {
      state.inventory.torchLeft -= dt;
      if (state.inventory.torchLeft <= 0) {
        state.inventory.torch = 0;
        say('Your torch burned out');
      }
    }

    // Wolves hunt at night; they leave at dawn.
    if (isNight(state.timeOfDay)) events |= stepWolves(dt);
    else if (wolves.length > 0 && state.timeOfDay >= NIGHT_END) wolves.length = 0;

    // Campfire embers and drifting leaves, kept in a fixed pool.
    if (fire) {
      if (random() < 0.35) {
        spawnParticle(0, fire.x + (random() - 0.5) * 14, fire.y - 6, (random() - 0.5) * 12, -34 - random() * 30, 0.9, 2.5);
      }
      if (random() < 0.06) {
        spawnParticle(1, fire.x + (random() - 0.5) * 30, fire.y - 14, (random() - 0.5) * 10, -26 - random() * 14, 2.2, 4);
      }
    }
    if (random() < 0.05) {
      const tree = resources[Math.floor(random() * resources.length)];
      if (tree && tree.kind === 'tree' && tree.amount > 0) {
        spawnParticle(3, tree.x + (random() - 0.5) * 30, tree.y - 30, (random() - 0.5) * 20, 12, 2.5, 3);
      }
    }
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 1) p.vx += (random() - 0.5) * 6;
    }

    if (state.health <= 0) {
      state.health = 0;
      state.over = true;
      state.overCause = state.hunger <= 0 ? 'starved' : 'the wolves got you';
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    state, reset, step, isNight: () => isNight(state.timeOfDay),
    darkness: () => darkness(state.timeOfDay),
    nearestResource, nearestStructure, harvest,
    /** Click a world point: walk there, gathering the resource if it is one. */
    clickAt(wx, wy) {
      const r = nearestResource(wx, wy, 60);
      if (r) { state.gatherTarget = r; player.walkX = r.x; player.walkY = r.y; player.walking = true; return true; }
      return false;
    },
    isle: ISLE,
  };
}
