// Every tuning number and colour in one place. The game simulates on a fixed
// 1280x720 logical viewport with a camera over a larger island; no rule below
// depends on the actual window size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Real seconds for one full day/night cycle. */
export const DAY_SECONDS = 110;

/** Brightness below this counts as night (wolves hunt, the dark overlay bites). */
export const NIGHT_BRIGHTNESS = 0.32;

export const PLAYER = {
  radius: 17,
  speed: 238,
  /** Speed multiplier while exhausted. */
  tiredSpeed: 0.55,
  gatherRange: 84,
  attackRange: 92,
  attackArc: 1.9,
  swingSeconds: 0.32,
  attackCooldown: 0.45,
  hurtSeconds: 0.6,
};

export const METERS = {
  maxHealth: 100,
  maxHunger: 100,
  maxEnergy: 100,
  /** Hunger points lost per second. */
  hungerDrain: 0.42,
  /** Health lost per second while starving. */
  starveDamage: 2.5,
  /** Health regained per second while well fed. */
  regenPerSecond: 1.4,
  /** Energy lost per second while walking. */
  moveDrain: 1.0,
  /** Energy regained per second while standing still. */
  idleRegen: 5,
  /** Energy regained per second while resting by a fire or shelter. */
  restRegen: 13,
  /** Energy spent on one gather hit. */
  gatherCost: 2,
  /** Hunger restored by eating one food. */
  foodValue: 34,
};

export const COSTS = {
  fire: { wood: 5, stone: 3 },
  axe: { wood: 3, stone: 2 },
  shelter: { wood: 8, stone: 4 },
};

export const NODE = {
  tree: { amount: 3, wood: 1 },
  rock: { amount: 3, stone: 1 },
  bush: { amount: 3, food: 1 },
};

export const WOLF = {
  radius: 18,
  speed: 152,
  hp: 3,
  biteDamage: 12,
  biteCooldown: 1.1,
  /** Wolves will not come closer than this to a lit campfire. */
  fireKeepAway: 250,
  /** Damage of one axe swing; bare hands do 1. */
  axeDamage: 2,
};

export const PALETTE = {
  waterDeep: '#123a5c',
  water: '#1b5a86',
  sand: '#e3cd8f',
  grass: '#69a84f',
  grassDark: '#568f3e',
  grassLight: '#7fb85e',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2f7a33',
  treeLeafLight: '#3f9a44',
  rock: '#8d9299',
  rockDark: '#6f747b',
  bush: '#2c6e31',
  berry: '#d43d4f',
  playerShirt: '#2e7f9e',
  playerSkin: '#e8b98a',
  playerHair: '#4a3220',
  wolf: '#4a4a55',
  wolfDark: '#33333d',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireOuter: '#e5481f',
  shelter: '#8a5a33',
  nightTint: 'rgba(6, 12, 42, 0.62)',
  panel: 'rgba(12, 18, 26, 0.78)',
  panelBorder: 'rgba(255, 255, 255, 0.16)',
  text: '#f4f1e6',
  muted: '#b9c2b2',
  hp: '#e5484d',
  hunger: '#f2a33c',
  energy: '#3ec6a7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'stranded-isle-of-embers.best';
