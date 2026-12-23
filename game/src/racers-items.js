// racers-items.js — the eight original racers and the item table.
// Items create comebacks: leaders draw defence, trailers draw rockets.

export const RACERS = [
  { name: 'YOU · Piko', short: 'PIKO', body: '#ffcf2e', suit: '#e63b3b', helmet: '#ffffff', skill: 1.00, aggression: 0.5 },
  { name: 'Brisa',  short: 'BRIS', body: '#22b8ff', suit: '#123a8f', helmet: '#bdf3ff', skill: 0.985, aggression: 0.7 },
  { name: 'Koko',   short: 'KOKO', body: '#ff5fa2', suit: '#7a1e5e', helmet: '#ffe0f0', skill: 0.972, aggression: 0.9 },
  { name: 'Tamar',  short: 'TAMA', body: '#37d67a', suit: '#14532d', helmet: '#d9ffe6', skill: 0.965, aggression: 0.4 },
  { name: 'Vega',   short: 'VEGA', body: '#9b5cff', suit: '#2e1065', helmet: '#e9ddff', skill: 0.958, aggression: 0.8 },
  { name: 'Orin',   short: 'ORIN', body: '#ff7a1a', suit: '#5e2b06', helmet: '#ffe8d1', skill: 0.950, aggression: 0.6 },
  { name: 'Luma',   short: 'LUMA', body: '#f4f6ff', suit: '#334155', helmet: '#ffd23e', skill: 0.942, aggression: 0.3 },
  { name: 'Zed',    short: 'ZED',  body: '#23263a', suit: '#0b0d1c', helmet: '#22e6ff', skill: 0.935, aggression: 1.0 },
];

// kind drives behaviour in main.js: boost / shield / trap / homing / star.
export const ITEMS = {
  pepper:  { name: 'Pepper Boost', icon: '🌶', color: '#ff4d2e', kind: 'boost',  blurb: 'Turbo flames, +speed' },
  bubble:  { name: 'Bubble Shield', icon: '🫧', color: '#39c2ff', kind: 'shield', blurb: 'Blocks one hit' },
  peel:    { name: 'Banana Peel', icon: '🍌', color: '#ffd23e', kind: 'trap',   blurb: 'Drop it behind you' },
  rocket:  { name: 'Homing Rocket', icon: '🚀', color: '#ff5fa2', kind: 'homing', blurb: 'Chases the kart ahead' },
  star:    { name: 'Comet Star', icon: '⭐', color: '#ffe45e', kind: 'star',   blurb: 'Invincible + fast' },
  triple:  { name: 'Triple Pepper', icon: '🔥', color: '#ff8a00', kind: 'boost3', blurb: 'Three boosts stored' },
};

// Comeback table: draw weight by current position (1st .. 8th).
export function drawItem(position, rng) {
  const table = position <= 2
    ? [['peel', 4], ['bubble', 4], ['pepper', 2]]
    : position <= 5
      ? [['pepper', 4], ['rocket', 3], ['bubble', 2], ['peel', 2], ['triple', 1]]
      : [['rocket', 4], ['star', 3], ['triple', 3], ['pepper', 2]];
  let total = 0; for (const [, w] of table) total += w;
  let roll = rng() * total;
  for (const [id, w] of table) { roll -= w; if (roll <= 0) return id; }
  return 'pepper';
}

export const MODES = [
  { id: 'gp', name: 'GRAND PRIX', blurb: '4 tracks · points cup', laps: 3, rivals: 7 },
  { id: 'single', name: 'SINGLE RACE', blurb: 'Pick a track · 3 laps', laps: 3, rivals: 7 },
  { id: 'trial', name: 'TIME TRIAL', blurb: 'You vs the clock', laps: 3, rivals: 0 },
  { id: 'mirror', name: 'MIRROR CUP', blurb: 'Flipped · faster rivals', laps: 3, rivals: 7 },
];
