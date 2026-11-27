// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
// Gobble Run: a turkey escapes the farm — farmyard, barn, kitchen — chased by the farmer,
// dodging flying carving knives and the hot oven, grabbing corn on the way to the forest gate.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const TURKEY = {
  radius: 22,
  speed: 300,
  dashSpeed: 640,
  dashTime: 0.16,
  dashCooldown: 1.1,
  invulnerable: 1.6,
};

export const FARMER = {
  radius: 26,
  // Chases at these speeds per stage; searches slower, corners by cutting the turkey off.
  chaseSpeed: [185, 215, 250],
  searchSpeed: [95, 110, 125],
  // How close the turkey must be before the farmer spots it (and how far it gives up).
  spotRange: [300, 330, 360],
  loseRange: [430, 460, 490],
  // Seconds the farmer stands confused after the turkey dashes through him.
  staggerTime: 0.9,
};

export const KNIFE = {
  length: 54,
  speed: [260, 310, 370],
  interval: [1.15, 0.9, 0.7],
  warnTime: 0.55,
  dodgePoints: 5,
};

export const CORN = {
  radius: 13,
  points: 10,
  goldenPoints: 50,
  goldenChance: 0.12,
  // Corn on the field at once, per stage.
  count: [7, 8, 9],
};

export const LIVES = 3;

export const STAGES = [
  { name: 'FARMYARD', sub: 'Dodge the knives. Grab the corn. Reach the gate.', oven: false },
  { name: 'BARN', sub: 'The farmer is faster. Hay bales block his sight.', oven: false },
  { name: 'KITCHEN', sub: 'The oven burns. The knives fly faster. RUN.', oven: true },
];

/** How far the turkey must run to reach each stage's exit gate (in pixels of progress). */
export const STAGE_LENGTH = 2600;

export const OVEN = { x: 1060, y: 300, w: 170, h: 220, burnRange: 90 };

export const PALETTE = {
  // Autumn farm: straw gold ground, orange leaves, brown fences, red barn, warm kitchen tiles.
  yard: '#c9a35a',
  yardDark: '#b08d45',
  grass: '#7d9b4a',
  fence: '#8a5a2e',
  hay: '#e0b84f',
  barn: '#a83c2e',
  barnRoof: '#6e2a20',
  kitchenFloor: '#c98f5f',
  kitchenTile: '#d9a06b',
  oven: '#3a3f47',
  ovenGlow: '#ff7a2f',
  turkeyBody: '#8a5230',
  turkeyWing: '#6e3f22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c96a1e'],
  head: '#e8e2d0',
  wattle: '#e5534b',
  beak: '#f2a541',
  farmerShirt: '#3f6fb5',
  farmerOveralls: '#2e4a7a',
  farmerSkin: '#e8b98a',
  farmerHat: '#d9c27a',
  knife: '#dfe3ea',
  knifeHandle: '#5a3a1e',
  corn: '#f2c94c',
  cornHusk: '#5d8a3c',
  gate: '#2f7a3d',
  panel: '#2b2016',
  text: '#fff6e0',
  muted: '#d9c9a3',
  danger: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-run.best';
