// tracks.js — four original circuits as data: palette, scenery kind, curve recipe.
// A circuit is built from recipe rows [enter, hold, leave, curve, hill]; the road
// builder in main.js expands them into segments, so a new track is one data row.

export const TRACKS = [
  {
    id: 'tropika', name: 'Tropika Bay', cup: 'Palm Cup', laps: 3, difficulty: 'EASY',
    blurb: 'Beach straights and palm hairpins under a big sky.',
    sky: ['#37b6ff', '#8fe3ff', '#d8fbff'], sun: '#fff3a6', far: '#2e8f6e', near: '#1d6b4a',
    grass: ['#3ecf5f', '#35bd54'], road: ['#5b5f6e', '#545866'], rumble: ['#ffffff', '#e63b3b'],
    lane: '#ffe45e', scenery: 'palm', crowd: true,
    recipe: [[25,25,25,0,0],[30,30,30,2,8],[25,25,25,-3,-6],[40,40,40,0,14],[25,25,25,4,-10],
             [30,30,30,-2,4],[25,25,25,5,0],[35,35,35,0,-12],[25,25,25,-4,8],[30,30,30,3,-4],
             [25,25,25,0,0],[30,30,30,-5,6],[40,40,40,1,-8],[25,25,25,0,0]],
  },
  {
    id: 'mesa', name: 'Sunset Mesa', cup: 'Palm Cup', laps: 3, difficulty: 'MEDIUM',
    blurb: 'Red-rock switchbacks at golden hour. Drift the canyon rim.',
    sky: ['#ff9a3d', '#ffc46b', '#ffe9b8'], sun: '#fff7d6', far: '#b6502e', near: '#8a3a22',
    grass: ['#e8a558', '#dd9750'], road: ['#6b5a52', '#62534c'], rumble: ['#ffffff', '#ff7a1a'],
    lane: '#fff2c4', scenery: 'cactus', crowd: false,
    recipe: [[25,25,25,0,4],[30,30,30,-4,12],[25,25,25,5,-14],[25,25,25,-6,6],[40,40,40,0,-6],
             [30,30,30,4,16],[25,25,25,-3,-10],[35,35,35,6,0],[25,25,25,0,10],[30,30,30,-5,-16],
             [25,25,25,3,6],[40,40,40,0,0],[25,25,25,-2,-6],[25,25,25,0,0]],
  },
  {
    id: 'harbor', name: 'Neon Harbor', cup: 'Lantern Cup', laps: 3, difficulty: 'HARD',
    blurb: 'Night docks, lantern strings and a boost-pad causeway.',
    sky: ['#141b52', '#2c2a72', '#5b3a8f'], sun: '#f4f0ff', far: '#232a5e', near: '#171d47',
    grass: ['#2a3568', '#25305e'], road: ['#3d4258', '#383d52'], rumble: ['#22e6ff', '#ff3fa4'],
    lane: '#7df9ff', scenery: 'lantern', crowd: true,
    recipe: [[25,25,25,0,0],[25,25,25,6,6],[30,30,30,-6,-8],[25,25,25,0,12],[30,30,30,5,-12],
             [25,25,25,-4,4],[40,40,40,0,-4],[25,25,25,7,0],[30,30,30,-7,10],[25,25,25,2,-14],
             [35,35,35,0,6],[25,25,25,-3,-6],[30,30,30,4,8],[25,25,25,0,0]],
  },
  {
    id: 'frostpine', name: 'Frostpine Peak', cup: 'Lantern Cup', laps: 3, difficulty: 'MEDIUM',
    blurb: 'Snowy pines and icy S-curves above the clouds.',
    sky: ['#7fc4ff', '#c4e9ff', '#ffffff'], sun: '#ffffff', far: '#6f9fd8', near: '#3f6ea8',
    grass: ['#eef7ff', '#e2f0fd'], road: ['#7d8aa3', '#74829c'], rumble: ['#ffffff', '#2f7fe0'],
    lane: '#ffffff', scenery: 'pine', crowd: false,
    recipe: [[25,25,25,0,10],[30,30,30,3,-16],[25,25,25,-5,8],[40,40,40,0,-8],[25,25,25,6,14],
             [30,30,30,-6,-12],[25,25,25,2,6],[35,35,35,-3,-6],[25,25,25,0,16],[30,30,30,5,-18],
             [25,25,25,-4,8],[40,40,40,0,0],[25,25,25,3,-4],[25,25,25,0,0]],
  },
];

// Minimap outline per track (closed loop points, 0..1 space) drawn in the HUD.
export const MINIMAPS = {
  tropika: [[.18,.78],[.12,.45],[.30,.22],[.58,.14],[.84,.28],[.88,.58],[.66,.82],[.38,.88]],
  mesa: [[.20,.82],[.14,.40],[.38,.18],[.62,.34],[.50,.55],[.78,.62],[.86,.86],[.45,.90]],
  harbor: [[.16,.70],[.30,.30],[.55,.16],[.84,.30],[.72,.55],[.88,.78],[.50,.88],[.24,.86]],
  frostpine: [[.22,.85],[.12,.52],[.34,.24],[.58,.38],[.80,.20],[.88,.52],[.64,.80],[.40,.72]],
};
