// Ember Isle — every tuning number and colour in one place.
// The screen is a fixed 1280x720 logical area; the camera scrolls over a
// larger island, so no rule below depends on the window size.

export const VIEW = { width: 1280, height: 720 };

/** The island the survivor is stranded on, in world units. */
export const WORLD = { width: 2200, height: 1500 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** One full day (dawn to dawn) in real seconds. timeOfDay 0 = dawn, 0.25 = noon. */
export const DAY_LENGTH = 80;

export const PLAYER = {
  radius: 16,
  speed: 265,
  gatherRange: 96,
  gatherCooldown: 0.45,
  buildRange: 70,
};

export const COST = {
  campfire: { wood: 5, stone: 3 },
  shelter: { wood: 8, stone: 2 },
  torch: { wood: 2, stone: 1 },
};

export const TORCH_BURN = 120;
export const CAMPFIRE_LIGHT = 210;
export const CAMPFIRE_HEAL = 2.5;
export const WOLF_FLEE_FIRE = 175;
export const WOLF_FLEE_TORCH = 130;

export const WOLF = {
  radius: 15,
  speed: 178,
  bite: 14,
  biteCooldown: 1.2,
  maxNight: 3,
};

/** Hunger drains this fast (points per second); starving drains health. */
export const HUNGER_DRAIN_DAY = 0.42;
export const HUNGER_DRAIN_NIGHT = 0.6;
export const STARVE_DRAIN = 2.2;
export const BERRY_FOOD = 26;
export const SLEEP_HEAL = 40;
export const SLEEP_HUNGER = 30;

export const RESOURCES = { trees: 15, rocks: 11, bushes: 10 };
export const TREE_WOOD = 3;
export const ROCK_STONE = 2;
export const BUSH_BERRIES = 3;
export const BUSH_REGROW = 30;

export const PALETTE = {
  seaDeep: '#0d4d6e',
  sea: '#14708f',
  seaLight: '#1d8aa8',
  sand: '#e8d29a',
  sandWet: '#d9bf7e',
  grass: '#5da24a',
  grassDark: '#4c8a3d',
  grassDry: '#8aa653',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f7a33',
  treeLeafLight: '#4da34a',
  rock: '#8d9299',
  rockDark: '#6e737a',
  berry: '#d9394f',
  bushLeaf: '#2c6e2f',
  playerSkin: '#f0c08c',
  playerShirt: '#2e8b8b',
  playerHat: '#d9a441',
  wolf: '#7a7f87',
  wolfDark: '#565b63',
  wolfEye: '#ffd23e',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireOuter: '#e5533a',
  nightTint: '#0a1230',
  duskTint: '#7a3b1e',
  dawnTint: '#e8a34c',
  panel: '#1d2733',
  panelEdge: '#3d5a73',
  text: '#f4f1e6',
  muted: '#b8c4c9',
  health: '#e5534b',
  hunger: '#ff9f2e',
  gold: '#ffd23e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run (most days survived) is kept between visits. */
export const BEST_KEY = 'ember-isle.best-days';
