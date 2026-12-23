// main.js — Turbo Tropika Kart: pseudo-3D kart racing, 4 tracks, 8 racers.
// Drive with arrows/WASD, drift with SHIFT for a boost, fire items with SPACE.
// Modes: Grand Prix cup, Single Race, Time Trial, Mirror Cup. Original art/names.

import { TRACKS, MINIMAPS } from './tracks.js';
import { RACERS, ITEMS, MODES, drawItem } from './racers-items.js';
import { W, H, rr, panel, bigText, drawSky, drawProp, drawKart, drawItemBox,
         drawBanana, drawRocket, confettiBurst, drawConfetti } from './render.js';
import { ensureAudio, setEngine, sfx, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ---- road constants (world units; segment = one slice of road) ----
const SEG = 200, RUMBLE = 3, ROAD_W = 2100, CAM_H = 1150, CAM_DEPTH = 0.84;
const PLAYER_Z = CAM_H * CAM_DEPTH, DRAW = 110, FOG = 5;
const MAX_SPEED = SEG * 60, CENTRIFUGAL = 0.31;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const overlap = (x1, w1, x2, w2, p = 1) => { const h1 = w1 * p / 2, h2 = w2 * p / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2); };
function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---- game state ----
const G = {
  screen: 'menu', mode: MODES[0], trackIndex: 0, mirror: false,
  segments: [], trackLength: 1, racers: [], boxes: [], traps: [], rockets: [],
  particles: [], position: 0, playerX: 0, speed: 0, steerVis: 0,
  countdown: 0, raceTime: 0, lapTime: 0, bestLap: null, finished: false,
  item: null, itemCount: 0, boostT: 0, shield: false, starT: 0, spinT: 0,
  driftDir: 0, driftCharge: 0, offroad: false, skyOff: 0, hillOff: 0,
  message: '', messageT: 0, cupPoints: RACERS.map(() => 0), cupRound: 0,
  results: [], paused: false, frozen: false, shake: 0, finalLapShown: false,
  keys: {}, buttons: [], hover: -1, time: 0, countdownStage: 4,
};
const player = () => G.racers[0];
const track = () => TRACKS[G.trackIndex];

function lastY() { return G.segments.length === 0 ? 0 : G.segments[G.segments.length - 1].p2.world.y; }
function addSegment(curve, y) {
  const n = G.segments.length;
  G.segments.push({
    index: n, curve,
    p1: { world: { y: lastY(), z: n * SEG }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG }, camera: {}, screen: {} },
    sprites: [], boxes: [], fog: 0, clip: 0, looped: false,
  });
}
function addRoad(enter, hold, leave, curve, hill) {
  const startY = lastY(), endY = startY + hill * SEG, total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

function buildTrack(trackIndex, mirror) {
  G.segments = []; G.boxes = []; G.traps = []; G.rockets = [];
  const t = TRACKS[trackIndex];
  for (const [e, h, l, c, hill] of t.recipe) addRoad(e, h, l, mirror ? -c : c, hill);
  // close the loop smoothly back to y=0
  const dy = -lastY() / SEG;
  addRoad(25, 25, 25, 0, dy);
  G.trackLength = G.segments.length * SEG;
  const rng = mulberry(1234 + trackIndex * 777);
  // roadside scenery: alternating props, signs, cones, grandstands at start
  G.segments.forEach((seg, i) => {
    if (i % 6 === 0) seg.sprites.push({ kind: t.scenery, offset: -2.6 - rng() * 1.6, scale: 1.5 + rng() * 0.9, variant: i });
    if (i % 6 === 3) seg.sprites.push({ kind: t.scenery, offset: 2.6 + rng() * 1.6, scale: 1.5 + rng() * 0.9, variant: i + 2 });
    if (i % 47 === 20) seg.sprites.push({ kind: 'sign', offset: i % 94 < 47 ? -2.1 : 2.1, scale: 1.15, variant: (i / 47 | 0) % 4 });
    if (i % 31 === 12) seg.sprites.push({ kind: 'cone', offset: (i % 62 < 31 ? -1.25 : 1.25), scale: 0.55, variant: i });
    if (t.crowd && (i < 14 || i > G.segments.length - 14) && i % 5 === 0)
      seg.sprites.push({ kind: 'grandstand', offset: i % 10 === 0 ? -4.6 : 4.6, scale: 1.9, variant: i });
  });
  // item box rows: five across the road every ~1/6 lap, respawn after pickup
  const rows = 6;
  for (let r = 0; r < rows; r++) {
    const segIndex = Math.floor(G.segments.length * (r + 0.5) / rows);
    for (const lane of [-0.72, -0.36, 0, 0.36, 0.72]) {
      const box = { seg: segIndex, offset: lane, taken: 0 };
      G.segments[segIndex].boxes.push(box); G.boxes.push(box);
    }
  }
  // start/finish paint flags
  for (let i = 0; i < RUMBLE; i++) { G.segments[i].startLine = true; G.segments[G.segments.length - 1 - i].startLine = true; }
}

function findSegment(z) {
  return G.segments[Math.floor(z / SEG) % G.segments.length];
}

function setupRace(trackIndex, mode) {
  G.trackIndex = trackIndex; G.mode = mode; G.mirror = mode.id === 'mirror';
  buildTrack(trackIndex, G.mirror);
  const rivalCount = mode.rivals;
  G.racers = RACERS.slice(0, rivalCount + 1).map((r, i) => ({
    ...r, idx: i, isPlayer: i === 0,
    // grid: two columns behind the line, player in slot 5 — fight to the front
    dist: -(Math.floor(i / 2) + 1) * SEG * 2.2 - (i === 0 ? SEG * 4.4 : 0),
    offset: (i % 2 === 0 ? -0.42 : 0.42) + (i === 0 ? 0.0 : 0),
    speed: 0, lap: 1, finishedAt: null, spinT: 0, boostT: 0, shield: false,
    itemTimer: 4 + i * 2.3, wobble: i * 1.37, laneTarget: (i % 2 === 0 ? -0.42 : 0.42),
  }));
  if (rivalCount > 0) { // player starts 8th on the grid
    G.racers[0].dist = -SEG * 2.2 * 4 - SEG * 1.2; G.racers[0].offset = 0.42;
    G.racers.forEach((r, i) => { if (i > 0) { r.dist = -(Math.floor((i - 1) / 2) + 1) * SEG * 2.2; r.offset = (i - 1) % 2 === 0 ? -0.42 : 0.42; } });
  } else { G.racers[0].dist = -SEG * 2.2; G.racers[0].offset = 0; }
  G.position = 0; G.playerX = G.racers[0].offset; G.speed = 0; G.steerVis = 0;
  G.countdown = 3.6; G.countdownStage = 4; G.raceTime = 0; G.lapTime = 0; G.bestLap = null;
  G.finished = false; G.item = null; G.itemCount = 0; G.boostT = 0; G.shield = false;
  G.starT = 0; G.spinT = 0; G.driftDir = 0; G.driftCharge = 0; G.particles = [];
  G.message = ''; G.messageT = 0; G.paused = false; G.finalLapShown = false; G.results = [];
  G.screen = 'race';
}

function rankOf(racer) {
  return 1 + G.racers.filter(r => r !== racer && (r.finishedAt !== null
    ? (racer.finishedAt === null || r.finishedAt < racer.finishedAt)
    : r.dist > racer.dist)).length;
}
function fmtTime(sec) {
  if (sec === null || !isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
function showMessage(text, dur = 2.2) { G.message = text; G.messageT = dur; }

function fireItem() {
  if (!G.item || G.finished || G.countdown > 0) return;
  const kind = ITEMS[G.item].kind;
  if (kind === 'boost' || kind === 'boost3') { G.boostT = Math.max(G.boostT, 1.6); sfx.boost(); showMessage('PEPPER BOOST!', 1.2); }
  else if (kind === 'shield') { G.shield = true; sfx.shield(); showMessage('BUBBLE SHIELD UP!', 1.4); }
  else if (kind === 'star') { G.starT = 6; G.boostT = Math.max(G.boostT, 6); sfx.fanfare(); showMessage('COMET STAR!', 1.6); }
  else if (kind === 'trap') {
    G.traps.push({ dist: player().dist - SEG * 1.4, offset: G.playerX, owner: 0, armT: 0.8 });
    showMessage('PEEL DROPPED!', 1.2); sfx.click();
  } else if (kind === 'homing') {
    const ahead = G.racers.filter(r => !r.isPlayer && r.dist > player().dist && !r.finishedAt)
      .sort((a, b) => a.dist - b.dist)[0];
    G.rockets.push({ dist: player().dist + SEG, offset: G.playerX, target: ahead ? ahead.idx : -1, owner: 0, life: 7 });
    sfx.rocket(); showMessage(ahead ? `ROCKET → ${ahead.short}!` : 'ROCKET AWAY!', 1.4);
  }
  G.itemCount--;
  if (G.itemCount <= 0) { G.item = null; G.itemCount = 0; }
}

function hitRacer(r, cause) {
  if (r.isPlayer) {
    if (G.starT > 0) return;
    if (G.shield) { G.shield = false; showMessage('SHIELD BLOCKED IT!', 1.6); sfx.shield(); return; }
    if (G.spinT > 0) return;
    G.spinT = 1.15; G.shake = 14; sfx.spin(); showMessage(cause === 'peel' ? 'PEEL! YOU SPIN!' : 'ROCKET HIT! YOU SPIN!', 1.8);
  } else {
    if (r.shield) { r.shield = false; return; }
    if (r.spinT > 0) return;
    r.spinT = 1.15; if (Math.abs(r.dist - player().dist) < SEG * 30) sfx.spin();
  }
}

function updateRacerAI(r, dt) {
  const seg = findSegment(Math.max(0, r.dist));
  const curveAhead = findSegment(Math.max(0, r.dist) + SEG * 6).curve;
  let target = MAX_SPEED * r.skill * (G.mirror ? 1.03 : 1);
  target *= 1 - Math.min(0.34, Math.abs(curveAhead) * 0.045); // brake for corners
  // rubber-banding keeps the pack honest but beatable
  const gap = r.dist - player().dist;
  if (gap > SEG * 55) target *= 0.965; else if (gap < -SEG * 55) target *= 1.035;
  if (r.boostT > 0) { target = MAX_SPEED * 1.28; r.boostT -= dt; }
  if (r.spinT > 0) { r.spinT -= dt; target = MAX_SPEED * 0.12; }
  r.speed += clamp(target - r.speed, -MAX_SPEED * dt * 0.9, MAX_SPEED * dt * 0.42);
  // racing line: lean into the curve, wander a little, dodge traps
  r.wobble += dt * (0.5 + r.aggression * 0.4);
  let lane = clamp(-seg.curve * 0.14, -0.62, 0.62) + Math.sin(r.wobble) * 0.16;
  for (const trap of G.traps) {
    const dz = trap.dist - r.dist;
    if (dz > 0 && dz < SEG * 7 && Math.abs(trap.offset - r.offset) < 0.4)
      lane = trap.offset + (r.offset >= trap.offset ? 0.55 : -0.55);
  }
  // avoid stacking on the kart ahead
  for (const other of G.racers) {
    if (other === r) continue;
    const dz = other.dist - r.dist;
    if (dz > 0 && dz < SEG * 2.4 && Math.abs(other.offset - r.offset) < 0.42)
      lane = other.offset + (r.offset >= other.offset ? 0.6 : -0.6);
  }
  r.offset += clamp(clamp(lane, -0.82, 0.82) - r.offset, -dt * 1.5, dt * 1.5);
  r.dist += r.speed * dt;
  // AI item use
  r.itemTimer -= dt;
  if (r.itemTimer <= 0 && !r.finishedAt) {
    r.itemTimer = 6 + Math.random() * 7;
    const roll = Math.random();
    if (roll < 0.34) r.boostT = 1.5;
    else if (roll < 0.52) r.shield = true;
    else if (roll < 0.72 && r.aggression > 0.55) {
      const ahead = G.racers.filter(o => o !== r && o.dist > r.dist && !o.finishedAt).sort((a, b) => a.dist - b.dist)[0];
      if (ahead && ahead.dist - r.dist < SEG * 60)
        G.rockets.push({ dist: r.dist + SEG, offset: r.offset, target: ahead.idx, owner: r.idx, life: 7 });
    } else if (roll < 0.86) G.traps.push({ dist: r.dist - SEG * 1.4, offset: r.offset, owner: r.idx, armT: 0.8 });
  }
  checkLapFinish(r);
}

function checkLapFinish(r) {
  const lapsTotal = G.mode.laps;
  const lapNow = Math.floor(Math.max(0, r.dist) / G.trackLength) + 1;
  if (r.isPlayer && lapNow > r.lap && !G.finished) {
    if (G.bestLap === null || G.lapTime < G.bestLap) G.bestLap = G.lapTime;
    G.lapTime = 0;
    if (lapNow === lapsTotal) { showMessage('FINAL LAP!', 2.4); sfx.lap(); }
    else if (lapNow <= lapsTotal) { showMessage(`LAP ${lapNow} / ${lapsTotal}`, 1.8); sfx.lap(); }
  }
  r.lap = Math.min(lapNow, lapsTotal);
  if (!r.finishedAt && r.dist >= G.trackLength * lapsTotal) {
    r.finishedAt = G.raceTime;
    if (r.isPlayer) finishRace();
  }
}

function finishRace() {
  G.finished = true;
  const order = [...G.racers].sort((a, b) =>
    (a.finishedAt ?? 1e9) - (b.finishedAt ?? 1e9) || b.dist - a.dist);
  G.results = order;
  const points = [15, 12, 10, 8, 6, 4, 2, 1];
  order.forEach((r, i) => { G.cupPoints[r.idx] += points[i] || 0; });
  sfx.fanfare();
  confettiBurst(G.particles, W * 0.3, 180, 110);
  confettiBurst(G.particles, W * 0.7, 180, 110);
  setTimeout(() => { if (G.finished) G.screen = 'results'; }, G.frozen ? 0 : 2600);
}

function updatePlayer(dt) {
  const k = G.keys;
  const left = k.ArrowLeft || k.KeyA, right = k.ArrowRight || k.KeyD;
  const up = k.ArrowUp || k.KeyW, down = k.ArrowDown || k.KeyS;
  const drifting = (k.ShiftLeft || k.ShiftRight) && (left || right) && G.speed > MAX_SPEED * 0.42 && G.spinT <= 0;
  const seg = findSegment(G.position + PLAYER_Z);
  const speedRatio = G.speed / MAX_SPEED;
  const dx = dt * 2.1 * speedRatio;
  G.steerVis = lerp(G.steerVis, (right ? 1 : 0) - (left ? 1 : 0), dt * 10);
  if (G.spinT > 0) { G.spinT -= dt; }
  else {
    if (left) G.playerX -= dx * (drifting ? 1.35 : 1);
    if (right) G.playerX += dx * (drifting ? 1.35 : 1);
  }
  // drift: hold SHIFT through a corner, release for a mini-turbo
  if (drifting) {
    G.driftDir = left ? -1 : 1;
    G.driftCharge = Math.min(1.6, G.driftCharge + dt);
    if (Math.random() < 0.7) G.particles.push({
      x: W / 2 + G.driftDir * -70 + (Math.random() - 0.5) * 40, y: H - 92,
      vx: -G.driftDir * 120 + (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 90,
      w: 5, h: 5, rot: 0, vr: 0, color: G.driftCharge > 0.9 ? '#ff8a00' : '#7dd7ff', life: 0.45 });
  } else if (G.driftCharge > 0.45 && G.spinT <= 0) {
    G.boostT = Math.max(G.boostT, G.driftCharge > 1.1 ? 1.5 : 0.85);
    showMessage(G.driftCharge > 1.1 ? 'SUPER DRIFT BOOST!' : 'DRIFT BOOST!', 1.1); sfx.boost();
    G.driftCharge = 0; G.driftDir = 0;
  } else { G.driftCharge = Math.max(0, G.driftCharge - dt * 2); if (G.driftCharge === 0) G.driftDir = 0; }

  G.playerX -= dx * speedRatio * seg.curve * CENTRIFUGAL; // centrifugal push
  G.offroad = Math.abs(G.playerX) > 1.02;
  let maxSpeed = MAX_SPEED;
  if (G.boostT > 0) { maxSpeed = MAX_SPEED * 1.32; G.boostT -= dt; }
  if (G.starT > 0) G.starT -= dt;
  if (G.offroad && G.boostT <= 0) maxSpeed = MAX_SPEED * 0.36;
  if (G.spinT > 0) maxSpeed = MAX_SPEED * 0.1;
  if (up || (!down && G.countdown <= 0 && !G.finished)) // gentle auto-accelerate keeps it friendly
    G.speed += (up ? MAX_SPEED * 0.55 : MAX_SPEED * 0.34) * dt;
  if (down) G.speed -= MAX_SPEED * 1.1 * dt;
  if (!up && down) G.speed -= MAX_SPEED * 0.2 * dt;
  G.speed = clamp(G.speed, 0, maxSpeed);
  if (G.speed > maxSpeed) G.speed = Math.max(maxSpeed, G.speed - MAX_SPEED * dt);
  G.playerX = clamp(G.playerX, -2.4, 2.4);
  G.position = (G.position + G.speed * dt) % G.trackLength;
  const p = player();
  p.dist += G.speed * dt; p.offset = G.playerX; p.speed = G.speed;
  // bump rivals: side contact shoves both, star mode spins them
  for (const r of G.racers) {
    if (r.isPlayer) continue;
    if (Math.abs(r.dist - p.dist) < SEG * 1.1 && overlap(G.playerX, 0.62, r.offset, 0.62, 0.8)) {
      if (G.starT > 0) hitRacer(r, 'star');
      else { const push = G.playerX >= r.offset ? 1 : -1; G.playerX += push * dt * 2.2; r.offset -= push * dt * 1.4; G.speed *= 0.985; }
    }
  }
  // item boxes
  const segIdx = Math.floor(((p.dist % G.trackLength) + G.trackLength) % G.trackLength / SEG);
  for (const box of G.boxes) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    if (Math.abs(box.seg - segIdx) <= 1 && Math.abs(box.offset - G.playerX) < 0.34 && !G.item) {
      box.taken = 6;
      const id = drawItem(rankOf(p), Math.random);
      G.item = id; G.itemCount = id === 'triple' ? 3 : 1;
      sfx.pickup(); showMessage(`GOT: ${ITEMS[id].name.toUpperCase()} — SPACE!`, 1.9);
    }
  }
  checkLapFinish(p);
}

function updateProjectiles(dt) {
  for (const trap of G.traps) {
    if (trap.armT > 0) trap.armT -= dt;
    for (const r of G.racers) {
      if (r.idx === trap.owner && trap.armT > 0) continue;
      if (Math.abs(r.dist - trap.dist) < SEG * 0.8 && Math.abs(r.offset - trap.offset) < 0.34) {
        hitRacer(r, 'peel'); trap.dead = true; break;
      }
    }
  }
  G.traps = G.traps.filter(t => !t.dead && player().dist - t.dist < G.trackLength * 0.6);
  for (const rocket of G.rockets) {
    rocket.life -= dt;
    const target = G.racers[rocket.target];
    rocket.dist += MAX_SPEED * 1.45 * dt;
    if (target) rocket.offset += clamp(target.offset - rocket.offset, -dt * 2.4, dt * 2.4);
    for (const r of G.racers) {
      if (r.idx === rocket.owner) continue;
      if (Math.abs(r.dist - rocket.dist) < SEG * 0.9 && Math.abs(r.offset - rocket.offset) < 0.4) {
        hitRacer(r, 'rocket'); rocket.life = 0;
        if (rocket.owner === 0) showMessage(`DIRECT HIT ON ${r.short}!`, 1.6);
        break;
      }
    }
    if (Math.random() < 0.8) { /* smoke handled by render trail */ }
  }
  G.rockets = G.rockets.filter(r => r.life > 0);
}

function updateRace(dt) {
  if (G.countdown > 0) {
    G.countdown -= dt;
    const stage = Math.ceil(G.countdown - 0.6);
    if (stage !== G.countdownStage && stage >= 0) { G.countdownStage = stage; sfx.beep(stage === 0); }
    if (G.countdown <= 0) showMessage('GO!', 1.0);
    return;
  }
  G.raceTime += dt; G.lapTime += dt;
  updatePlayer(dt);
  for (const r of G.racers) if (!r.isPlayer && !r.finishedAt) updateRacerAI(r, dt);
  else if (!r.isPlayer && r.finishedAt) { r.dist += r.speed * dt * 0.6; }
  updateProjectiles(dt);
  const seg = findSegment(G.position + PLAYER_Z);
  G.skyOff += seg.curve * (G.speed / MAX_SPEED) * dt * 26;
  G.hillOff += seg.curve * (G.speed / MAX_SPEED) * dt * 60;
  if (G.messageT > 0) G.messageT -= dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 40);
  setEngine(G.speed / MAX_SPEED, true);
}

// ---- projection + road rendering ----
function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
}
function polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function renderSegment(seg, t) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const alt = Math.floor(seg.index / RUMBLE) % 2;
  ctx.fillStyle = t.grass[alt]; ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  const r1 = p1.w / 9, r2 = p2.w / 9, l1 = p1.w / 32, l2 = p2.w / 32;
  polygon(p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, t.rumble[alt]);
  polygon(p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, t.rumble[alt]);
  polygon(p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, t.road[alt]);
  if (seg.startLine) { // checkered finish band across the road
    const cols = 10;
    for (let c = 0; c < cols; c++) {
      const f0 = -1 + 2 * c / cols, f1 = -1 + 2 * (c + 1) / cols;
      polygon(p1.x + p1.w * f0, p1.y, p1.x + p1.w * f1, p1.y,
              p2.x + p2.w * f1, p2.y, p2.x + p2.w * f0, p2.y,
              (c + seg.index) % 2 ? '#ffffff' : '#15161f');
    }
  }
  if (alt && !seg.startLine) {
    polygon(p1.x - l1 / 2, p1.y, p1.x + l1 / 2, p1.y, p2.x + l2 / 2, p2.y, p2.x - l2 / 2, p2.y, t.lane);
    polygon(p1.x - p1.w / 2 - l1 / 2, p1.y, p1.x - p1.w / 2 + l1 / 2, p1.y, p2.x - p2.w / 2 + l2 / 2, p2.y, p2.x - p2.w / 2 - l2 / 2, p2.y, 'rgba(255,255,255,0.55)');
    polygon(p1.x + p1.w / 2 - l1 / 2, p1.y, p1.x + p1.w / 2 + l1 / 2, p1.y, p2.x + p2.w / 2 + l2 / 2, p2.y, p2.x + p2.w / 2 - l2 / 2, p2.y, 'rgba(255,255,255,0.55)');
  }
  if (seg.fog > 0) {
    ctx.globalAlpha = seg.fog; ctx.fillStyle = t.sky[2];
    ctx.fillRect(0, p2.y, W, p1.y - p2.y); ctx.globalAlpha = 1;
  }
}

function renderRace() {
  const t = track();
  const baseSeg = findSegment(G.position);
  const basePct = (G.position % SEG) / SEG;
  const playerSeg = findSegment(G.position + PLAYER_Z);
  const playerPct = ((G.position + PLAYER_Z) % SEG) / SEG;
  const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);
  drawSky(ctx, t, G.skyOff, G.hillOff, G.time);
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  let maxY = H, x = 0, dx = -(baseSeg.curve * basePct);
  const drawn = [];
  for (let n = 0; n < DRAW; n++) {
    const seg = G.segments[(baseSeg.index + n) % G.segments.length];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.pow(n / DRAW, 2) * 0.55;
    seg.clip = maxY;
    const camZ = G.position - (seg.looped ? G.trackLength : 0);
    project(seg.p1, G.playerX * ROAD_W - x, playerY + CAM_H, camZ);
    project(seg.p2, G.playerX * ROAD_W - x - dx, playerY + CAM_H, camZ);
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    renderSegment(seg, t);
    drawn.push(seg);
    maxY = seg.p1.screen.y;
  }
  // start gantry banner over the line when it is in view
  // sprites + boxes + traps + karts, far to near
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    for (const spr of seg.sprites) {
      const scale = seg.p1.screen.scale;
      const destX = seg.p1.screen.x + scale * spr.offset * ROAD_W * W / 2;
      const destY = seg.p1.screen.y;
      const size = Math.min(560, scale * W * 250 * spr.scale);
      if (size < 4 || destX < -size * 2 || destX > W + size * 2) continue;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
      drawProp(ctx, spr.kind, destX, destY, size, spr.variant, G.time);
      ctx.restore();
    }
    for (const box of seg.boxes) {
      if (box.taken > 0) continue;
      const scale = seg.p1.screen.scale;
      const bx = seg.p1.screen.x + scale * box.offset * ROAD_W * W / 2;
      const by = seg.p1.screen.y - scale * W * 60;
      const size = Math.min(160, scale * W * 150);
      if (size > 6) drawItemBox(ctx, bx, by, size, G.time);
    }
  }
  // traps, rockets, rival karts sorted by distance from player (far first)
  const p = player();
  const entities = [];
  for (const trap of G.traps) entities.push({ kind: 'trap', dist: trap.dist, offset: trap.offset });
  for (const rocket of G.rockets) entities.push({ kind: 'rocket', dist: rocket.dist, offset: rocket.offset });
  for (const r of G.racers) if (!r.isPlayer) entities.push({ kind: 'kart', dist: r.dist, offset: r.offset, racer: r });
  entities.sort((a, b) => b.dist - a.dist);
  for (const e of entities) {
    const rel = e.dist - p.dist;
    if (rel < -SEG * 1.5 || rel > SEG * DRAW * 0.92) continue;
    const z = ((e.dist % G.trackLength) + G.trackLength) % G.trackLength;
    const seg = findSegment(z);
    const pct = (z % SEG) / SEG;
    // interpolate screen position along the segment, offset by curve accumulation approx
    const scale = lerp(seg.p1.screen.scale || 0, seg.p2.screen.scale || 0, pct);
    if (!scale || scale <= 0) continue;
    const sx = lerp(seg.p1.screen.x, seg.p2.screen.x, pct) + scale * e.offset * ROAD_W * W / 2;
    const sy = lerp(seg.p1.screen.y, seg.p2.screen.y, pct);
    if (sy < 120 || sy > H + 80 || sx < -220 || sx > W + 220) continue;
    if (e.kind === 'trap') drawBanana(ctx, sx, sy, clamp(scale * W * 95, 8, 120));
    else if (e.kind === 'rocket') drawRocket(ctx, sx, sy - scale * W * 70, clamp(scale * W * 115, 10, 130), G.time);
    else {
      const size = clamp(scale * W * 330, 10, 340);
      drawKart(ctx, sx, sy, size, e.racer, {
        number: e.racer.idx + 1, boost: e.racer.boostT > 0 ? 1 : 0,
        shield: e.racer.shield, spin: e.racer.spinT > 0 ? (1.15 - e.racer.spinT) * 9 : 0,
        bounce: Math.sin(G.time * 14 + e.racer.idx * 2) * 0.012 * (e.racer.speed / MAX_SPEED),
        nameTag: size > 62 && G.countdown <= 0 ? `${rankOf(e.racer)} ${e.racer.short}` : null,
      });
    }
  }
  // player kart, big at bottom centre
  const speedRatio = G.speed / MAX_SPEED;
  const kartY = H - 44 + Math.sin(G.time * 18) * 2.2 * speedRatio + (G.offroad && G.speed > 0 ? Math.sin(G.time * 42) * 3 : 0);
  drawKart(ctx, W / 2 + G.steerVis * 26, kartY, 205, RACERS[0], {
    number: 1, steer: G.steerVis, drift: G.driftDir * clamp(G.driftCharge, 0, 1),
    boost: G.boostT > 0 ? 1 : 0, shield: G.shield, star: G.starT > 0,
    spin: G.spinT > 0 ? (1.15 - G.spinT) * 9 : 0,
  });
  ctx.restore();
  drawHUD();
  drawConfetti(ctx, G.particles, G.frozen ? 0 : 1 / 60);
  if (G.countdown > 0) drawCountdown();
  if (G.paused) { ctx.fillStyle = 'rgba(8,10,36,0.55)'; ctx.fillRect(0, 0, W, H);
    bigText(ctx, 'PAUSED', W / 2, H / 2 - 30, 84, '#ffe45e');
    bigText(ctx, 'P resume · R restart · M mute', W / 2, H / 2 + 44, 30); }
}

function drawCountdown() {
  const stage = Math.ceil(G.countdown - 0.6);
  // grid lights gantry
  panel(ctx, W / 2 - 190, 56, 380, 96);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(W / 2 - 110 + i * 110, 104, 34, 0, Math.PI * 2);
    ctx.fillStyle = stage <= 3 - i ? '#ff3b30' : '#3a3f5e'; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  }
  bigText(ctx, stage > 0 ? String(stage) : 'GO!', W / 2, 252, 128, stage > 0 ? '#ffffff' : '#37d67a');
  bigText(ctx, `${track().name.toUpperCase()} · ${G.mode.name} · ${G.mode.laps} LAPS`, W / 2, 336, 32, '#ffe45e');
}

function drawHUD() {
  const p = player(), t = track();
  const pos = rankOf(p), total = G.racers.length;
  // LAP panel top-left
  panel(ctx, 22, 20, 252, 104);
  bigText(ctx, 'LAP', 62, 48, 26, '#8fe3ff', 'left');
  bigText(ctx, `${p.lap}/${G.mode.laps}`, 128, 84, 62, '#ffffff', 'left');
  bigText(ctx, fmtTime(G.raceTime), 258, 48, 26, '#ffe45e', 'right');
  bigText(ctx, `BEST ${fmtTime(G.bestLap)}`, 258, 112, 20, '#c9d6ff', 'right');
  // POSITION panel top-right, huge
  panel(ctx, W - 274, 20, 252, 104);
  bigText(ctx, 'POS', W - 234, 48, 26, '#8fe3ff', 'left');
  const suffix = ['st', 'nd', 'rd'][pos - 1] || 'th';
  bigText(ctx, total > 1 ? `${pos}${suffix}` : 'SOLO', W - 150, 86, total > 1 ? 66 : 44,
    pos === 1 ? '#ffe45e' : '#ffffff');
  bigText(ctx, total > 1 ? `of ${total}` : 'time trial', W - 40, 112, 20, '#c9d6ff', 'right');
  // item slot bottom-left
  panel(ctx, 22, H - 168, 176, 146, G.item ? 'rgba(60,20,80,0.85)' : 'rgba(12,16,48,0.7)');
  bigText(ctx, 'ITEM [SPACE]', 110, H - 142, 19, '#8fe3ff');
  if (G.item) {
    const item = ITEMS[G.item];
    ctx.save(); ctx.beginPath(); ctx.arc(110, H - 88, 40, 0, Math.PI * 2);
    ctx.fillStyle = item.color; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore();
    bigText(ctx, item.icon, 110, H - 86, 46);
    bigText(ctx, item.name.toUpperCase(), 110, H - 36, 19, '#ffe45e');
    if (G.itemCount > 1) bigText(ctx, `×${G.itemCount}`, 168, H - 120, 30, '#ffffff');
  } else {
    bigText(ctx, '?', 110, H - 88, 58, 'rgba(255,255,255,0.4)');
    bigText(ctx, 'GRAB A BOX!', 110, H - 36, 19, '#c9d6ff');
  }
  if (G.shield) bigText(ctx, '🛡 SHIELD ON', 110, H - 188, 22, '#7dd7ff');
  if (G.starT > 0) bigText(ctx, `⭐ STAR ${G.starT.toFixed(0)}s`, 110, H - 188, 22, '#ffe45e');
  // speedometer bottom-right
  panel(ctx, W - 252, H - 168, 230, 146);
  const kmh = Math.round(G.speed / MAX_SPEED * 148);
  bigText(ctx, String(kmh), W - 160, H - 102, 76, G.boostT > 0 ? '#ffb300' : '#ffffff');
  bigText(ctx, 'km/h', W - 62, H - 82, 24, '#8fe3ff');
  // speed bar
  rr(ctx, W - 232, H - 52, 190, 18, 9); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
  rr(ctx, W - 232, H - 52, 190 * clamp(G.speed / (MAX_SPEED * 1.32), 0, 1), 18, 9);
  ctx.fillStyle = G.boostT > 0 ? '#ff8a00' : '#37d67a'; ctx.fill();
  if (G.driftCharge > 0.08) {
    bigText(ctx, 'DRIFT', W - 137, H - 196, 20, '#7dd7ff');
    rr(ctx, W - 232, H - 184, 190, 14, 7); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
    rr(ctx, W - 232, H - 184, 190 * clamp(G.driftCharge / 1.1, 0, 1), 14, 7);
    ctx.fillStyle = G.driftCharge > 1.1 ? '#ff8a00' : '#22b8ff'; ctx.fill();
  }
  drawMinimap();
  drawStandings();
  if (G.messageT > 0 && G.message) {
    ctx.save(); ctx.globalAlpha = clamp(G.messageT, 0, 1);
    bigText(ctx, G.message, W / 2, 176, 52, '#ffe45e');
    ctx.restore();
  }
  bigText(ctx, `${t.name} · ${t.cup}${G.mirror ? ' · MIRROR' : ''}`, W / 2, 34, 24, 'rgba(255,255,255,0.92)');
}

function drawMinimap() {
  const pts = MINIMAPS[track().id];
  const mx = W - 238, my = 148, mw = 200, mh = 150;
  panel(ctx, mx - 14, my - 12, mw + 28, mh + 40, 'rgba(12,16,48,0.62)');
  bigText(ctx, 'TRACK MAP', mx + mw / 2, my + mh + 16, 17, '#8fe3ff');
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach(([px, py], i) => { const x = mx + px * mw, y = my + py * mh;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); });
  ctx.closePath();
  ctx.lineWidth = 15; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
  ctx.lineWidth = 9; ctx.strokeStyle = '#3d4258'; ctx.stroke();
  // start tick
  ctx.fillStyle = '#ffe45e'; ctx.fillRect(mx + pts[0][0] * mw - 3, my + pts[0][1] * mh - 9, 6, 18);
  for (const r of G.racers) {
    const frac = ((r.dist % G.trackLength) + G.trackLength) % G.trackLength / G.trackLength;
    const segF = frac * pts.length, i0 = Math.floor(segF) % pts.length, i1 = (i0 + 1) % pts.length, ft = segF - Math.floor(segF);
    const x = mx + lerp(pts[i0][0], pts[i1][0], ft) * mw;
    const y = my + lerp(pts[i0][1], pts[i1][1], ft) * mh;
    ctx.beginPath(); ctx.arc(x, y, r.isPlayer ? 9 : 6.5, 0, Math.PI * 2);
    ctx.fillStyle = r.body; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = r.isPlayer ? '#ffffff' : 'rgba(10,12,40,0.8)'; ctx.stroke();
  }
  ctx.restore();
}

function drawStandings() {
  if (G.racers.length < 2) return;
  const order = [...G.racers].sort((a, b) => rankOf(a) - rankOf(b));
  const x = 22, y = 148;
  panel(ctx, x, y, 196, 34 + order.length * 30, 'rgba(12,16,48,0.62)');
  bigText(ctx, 'STANDINGS', x + 98, y + 19, 17, '#8fe3ff');
  order.forEach((r, i) => {
    const ry = y + 52 + i * 30;
    ctx.fillStyle = r.body; rr(ctx, x + 12, ry - 11, 22, 22, 6); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke();
    bigText(ctx, `${i + 1}. ${r.short}`, x + 46, ry + 1, 21, r.isPlayer ? '#ffe45e' : '#ffffff', 'left');
    if (r.finishedAt) bigText(ctx, '🏁', x + 172, ry + 1, 19);
  });
}

// ---- menu / results screens (mouse clickable) ----
function button(id, x, y, w, h, label, sub, active, color) {
  G.buttons.push({ id, x, y, w, h });
  const hover = G.hover === G.buttons.length - 1;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = hover ? 22 : 10; ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = active ? color : (hover ? 'rgba(50,62,150,0.95)' : 'rgba(18,24,72,0.88)');
  ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = active ? 5 : 3; ctx.strokeStyle = active ? '#ffffff' : 'rgba(255,255,255,0.65)'; ctx.stroke();
  bigText(ctx, label, x + w / 2, y + (sub ? h / 2 - 14 : h / 2), 30, active ? '#141a45' : '#ffffff');
  if (sub) bigText(ctx, sub, x + w / 2, y + h / 2 + 22, 19, active ? '#2b3a8f' : '#c9d6ff');
  ctx.restore();
}

function renderMenu() {
  const t = track();
  drawSky(ctx, t, G.time * 4, G.time * 9, G.time);
  // ground + road wedge so the menu sits in the world, not on a blank page
  ctx.fillStyle = t.grass[0]; ctx.fillRect(0, 430, W, H - 430);
  ctx.fillStyle = t.grass[1];
  for (let i = 0; i < 8; i++) if (i % 2) ctx.fillRect(0, 430 + i * 37, W, 37);
  polygon(W * 0.30, H, W * 0.70, H, W * 0.545, 430, W * 0.455, 430, t.road[0]);
  polygon(W * 0.30, H, W * 0.325, H, W * 0.462, 430, W * 0.455, 430, t.rumble[1]);
  polygon(W * 0.675, H, W * 0.70, H, W * 0.545, 430, W * 0.538, 430, t.rumble[1]);
  for (let i = 0; i < 6; i++) { const y = 452 + i * i * 8.4; ctx.fillStyle = t.lane;
    ctx.fillRect(W / 2 - 3 - i, y, 6 + i * 2, 10 + i * 3); }
  drawProp(ctx, t.scenery, 64, 600, 210, 1, G.time);
  drawProp(ctx, t.scenery, 1216, 600, 210, 3, G.time);
  drawItemBox(ctx, 150, 640, 66, G.time); drawItemBox(ctx, 1130, 640, 66, G.time + 2);
  // hero karts flanking the start button
  drawKart(ctx, 212, 694, 112, RACERS[1], { number: 2, nameTag: 'BRISA' });
  drawKart(ctx, 1068, 694, 112, RACERS[2], { number: 3, nameTag: 'KOKO' });
  // title
  bigText(ctx, 'TURBO TROPIKA', W / 2, 84, 96, '#ffe45e');
  bigText(ctx, 'K A R T', W / 2, 168, 84, '#ffffff');
  bigText(ctx, '4 TRACKS · 8 RACERS · 6 ITEMS · DRIFT BOOSTS · GRAND PRIX CUP', W / 2, 228, 27, '#d8fbff');
  G.buttons = [];
  MODES.forEach((m, i) => {
    button(`mode:${m.id}`, 90 + i * 282, 258, 262, 84, m.name, m.blurb, G.mode.id === m.id,
      ['#ffe45e', '#7dd7ff', '#a7f3c9', '#ffb3d9'][i]);
  });
  TRACKS.forEach((tr, i) => {
    const x = 90 + i * 282, y = 362;
    G.buttons.push({ id: `track:${i}`, x, y, w: 262, h: 118 });
    const hover = G.hover === G.buttons.length - 1;
    ctx.save();
    rr(ctx, x, y, 262, 118, 16);
    const g = ctx.createLinearGradient(x, y, x, y + 118);
    g.addColorStop(0, tr.sky[0]); g.addColorStop(1, tr.sky[2]);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = G.trackIndex === i ? 6 : 3;
    ctx.strokeStyle = G.trackIndex === i ? '#ffe45e' : (hover ? '#ffffff' : 'rgba(255,255,255,0.6)'); ctx.stroke();
    ctx.fillStyle = tr.grass[0]; ctx.fillRect(x + 4, y + 76, 254, 38);
    // mini loop
    const pts = MINIMAPS[tr.id];
    ctx.beginPath(); pts.forEach(([px, py], j) => { const px2 = x + 16 + px * 76, py2 = y + 12 + py * 56;
      j === 0 ? ctx.moveTo(px2, py2) : ctx.lineTo(px2, py2); }); ctx.closePath();
    ctx.lineWidth = 8; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.lineWidth = 4.5; ctx.strokeStyle = '#3d4258'; ctx.stroke();
    bigText(ctx, tr.name.toUpperCase(), x + 100, y + 28, tr.name.length > 12 ? 17 : 20, '#141a45', 'left');
    bigText(ctx, `${tr.cup} · ${tr.difficulty}`, x + 100, y + 54, 16, '#2b3a8f', 'left');
    bigText(ctx, `${tr.laps} laps · items on`, x + 131, y + 96, 18, '#ffffff');
    ctx.restore();
  });
  button('start', W / 2 - 230, 500, 460, 78, '🏁  START RACE', null, true, '#37d67a');
  panel(ctx, W / 2 - 330, 592, 660, 44, 'rgba(12,16,48,0.72)');
  bigText(ctx, 'Arrows/WASD drive · SHIFT drift · SPACE item · P pause · M mute', W / 2, 615, 22, '#ffffff');
  drawConfetti(ctx, G.particles, 1 / 60);
}

function renderResults() {
  const t = track();
  drawSky(ctx, t, 40, 80, G.time);
  ctx.fillStyle = t.grass[0]; ctx.fillRect(0, 470, W, H - 470);
  drawProp(ctx, 'grandstand', 180, 520, 150, 1, G.time);
  drawProp(ctx, 'grandstand', 1100, 520, 150, 4, G.time);
  const order = G.results.length ? G.results : [...G.racers].sort((a, b) => rankOf(a) - rankOf(b));
  const mePos = order.findIndex(r => r.isPlayer) + 1;
  bigText(ctx, mePos === 1 ? '🏆 YOU WIN!' : `FINISHED ${mePos}${['st', 'nd', 'rd'][mePos - 1] || 'th'}`,
    W / 2, 78, 84, mePos === 1 ? '#ffe45e' : '#ffffff');
  bigText(ctx, `${t.name} · ${G.mode.name} · time ${fmtTime(G.raceTime)} · best lap ${fmtTime(G.bestLap)}`,
    W / 2, 140, 28, '#d8fbff');
  // podium: top 3 karts on blocks
  const podium = [[1, W / 2 - 300, 120], [0, W / 2, 176], [2, W / 2 + 300, 84]];
  for (const [place, px, ph] of podium) {
    const r = order[place]; if (!r) continue;
    ctx.fillStyle = ['#ffd23e', '#e8ecf5', '#e8935c'][place];
    rr(ctx, px - 105, 560 - ph, 210, ph, 10); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,12,40,0.7)'; ctx.stroke();
    bigText(ctx, String(place + 1), px, 560 - ph / 2, 64, '#141a45');
    drawKart(ctx, px, 560 - ph - 6, place === 0 ? 165 : 135, r,
      { number: r.idx + 1, boost: place === 0 ? 1 : 0, nameTag: r.short });
  }
  // full standings + cup points
  panel(ctx, W / 2 - 330, 176, 660, 44 + order.length * 34);
  order.forEach((r, i) => {
    const ry = 208 + i * 34;
    ctx.fillStyle = r.body; rr(ctx, W / 2 - 306, ry - 13, 26, 26, 7); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
    bigText(ctx, `${i + 1}. ${r.name}`, W / 2 - 264, ry + 1, 25, r.isPlayer ? '#ffe45e' : '#ffffff', 'left');
    bigText(ctx, r.finishedAt ? fmtTime(r.finishedAt) : 'DNF', W / 2 + 120, ry + 1, 23, '#c9d6ff', 'right');
    bigText(ctx, `cup ${G.cupPoints[r.idx]} pts`, W / 2 + 306, ry + 1, 23, '#ffe45e', 'right');
  });
  G.buttons = [];
  const cupDone = G.mode.id === 'gp' && G.cupRound >= 3;
  if (G.mode.id === 'gp' && !cupDone)
    button('next', W / 2 - 470, 592, 440, 72, `NEXT: ${TRACKS[(G.trackIndex + 1) % 4].name.toUpperCase()} →`, null, true, '#37d67a');
  else if (cupDone) {
    const champ = RACERS[G.cupPoints.indexOf(Math.max(...G.cupPoints))];
    bigText(ctx, `🏆 CUP CHAMPION: ${champ.name.toUpperCase()}`, W / 2 - 250, 628, 32, '#ffe45e');
  }
  button('menu', W / 2 + 40, 592, 400, 72, 'MENU', null, G.mode.id !== 'gp' || cupDone, '#7dd7ff');
  drawConfetti(ctx, G.particles, 1 / 60);
  if (Math.random() < 0.05) confettiBurst(G.particles, Math.random() * W, 120, 26);
}

// ---- input (keyboard + mouse) ----
window.addEventListener('keydown', (e) => {
  ensureAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  G.keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'KeyE') { if (G.screen === 'race') fireItem(); }
  if (e.code === 'KeyM') { showMessage(toggleMute() ? 'MUTED' : 'SOUND ON', 1); }
  if (e.code === 'KeyP' && G.screen === 'race') G.paused = !G.paused;
  if (e.code === 'KeyR' && G.screen === 'race') setupRace(G.trackIndex, G.mode);
  if (e.code === 'Enter' && G.screen === 'menu') startFromMenu();
  if (e.code === 'Escape' && G.screen !== 'menu') { G.screen = 'menu'; setEngine(0, false); }
  if (G.screen === 'menu') {
    if (e.code === 'ArrowLeft') G.trackIndex = (G.trackIndex + 3) % 4;
    if (e.code === 'ArrowRight') G.trackIndex = (G.trackIndex + 1) % 4;
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      const i = MODES.findIndex(m => m.id === G.mode.id);
      G.mode = MODES[(i + (e.code === 'ArrowDown' ? 1 : 3)) % 4];
    }
  }
});
window.addEventListener('keyup', (e) => { G.keys[e.code] = false; });

function canvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) / rect.width * W, y: (e.clientY - rect.top) / rect.height * H };
}
canvas.addEventListener('mousemove', (e) => {
  const { x, y } = canvasPos(e);
  G.hover = G.buttons.findIndex(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
});
canvas.addEventListener('click', (e) => {
  ensureAudio();
  const { x, y } = canvasPos(e);
  if (G.screen === 'race') { fireItem(); return; } // mouse fires the item too
  const b = G.buttons.find(b2 => x >= b2.x && x <= b2.x + b2.w && y >= b2.y && y <= b2.y + b2.h);
  if (!b) return;
  sfx.click();
  if (b.id.startsWith('mode:')) G.mode = MODES.find(m => m.id === b.id.slice(5));
  else if (b.id.startsWith('track:')) G.trackIndex = Number(b.id.slice(6));
  else if (b.id === 'start') startFromMenu();
  else if (b.id === 'menu') { G.screen = 'menu'; G.cupRound = 0; G.cupPoints = RACERS.map(() => 0); }
  else if (b.id === 'next') { G.cupRound++; setupRace((G.trackIndex + 1) % 4, G.mode); }
});
function startFromMenu() {
  if (G.mode.id === 'gp') { G.cupRound = 0; G.cupPoints = RACERS.map(() => 0); setupRace(0, G.mode); }
  else setupRace(G.trackIndex, G.mode);
}

// ---- curated screenshot scenes (?scene=grid|boost|finish|menu) ----
// Real game states, frozen at their most readable moment for the dossier.
function applyScene(name) {
  G.frozen = true;
  if (name === 'menu') { G.screen = 'menu'; G.trackIndex = 0; return; }
  if (name === 'grid') {
    setupRace(0, MODES[0]); G.countdown = 2.4; G.countdownStage = 2;
    G.racers.forEach((r, i) => { if (i > 0) { r.dist = SEG * (23 - i * 1.7); r.offset = (i - 1) % 2 === 0 ? -0.48 : 0.48; } });
    player().dist = 0; G.position = 0; G.playerX = 0; G.speed = 0;
    G.item = 'pepper'; G.itemCount = 1;
  } else if (name === 'boost') {
    setupRace(1, MODES[0]); G.countdown = 0;
    player().dist = G.trackLength * 1.398; player().lap = 2; G.position = player().dist % G.trackLength;
    G.playerX = -0.18; G.speed = MAX_SPEED * 1.24; G.boostT = 1.4; G.driftCharge = 1.2; G.driftDir = 1;
    G.steerVis = 0.7; G.raceTime = 74.6; G.bestLap = 48.2; G.lapTime = 26.4;
    G.item = 'rocket'; G.itemCount = 1; G.shield = true;
    const offs = [[14, -0.45], [22, 0.38], [34, -0.1], [-9, 0.55], [-16, -0.5], [48, 0.2], [-26, 0.1]];
    G.racers.forEach((r, i) => { if (i > 0) { r.dist = player().dist + SEG * offs[i - 1][0]; r.offset = offs[i - 1][1]; r.speed = MAX_SPEED * 0.95; } });
    G.rockets.push({ dist: player().dist + SEG * 8, offset: 0.05, target: 1, owner: 0, life: 5 });
    G.traps.push({ dist: player().dist + SEG * 18, offset: 0.3, owner: 2, armT: 0 });
    showMessage('DRIFT BOOST!', 3);
  } else if (name === 'finish') {
    setupRace(2, MODES[0]); G.countdown = 0;
    player().dist = G.trackLength * 2.994; player().lap = 3; G.position = player().dist % G.trackLength;
    G.playerX = 0.05; G.speed = MAX_SPEED * 1.18; G.boostT = 1.2; G.starT = 4;
    G.raceTime = 142.8; G.bestLap = 46.9; G.item = 'star'; G.itemCount = 1;
    const offs = [[-13, -0.45], [-21, 0.4], [-33, -0.12], [-44, 0.55], [-58, -0.5], [-72, 0.15], [-88, -0.2]];
    G.racers.forEach((r, i) => { if (i > 0) { r.dist = player().dist + SEG * offs[i - 1][0]; r.offset = offs[i - 1][1]; r.speed = MAX_SPEED * 0.94; } });
    showMessage('FINAL LAP — YOU LEAD!', 3);
    confettiBurst(G.particles, W * 0.28, 300, 80);
    confettiBurst(G.particles, W * 0.72, 300, 80);
    for (const p of G.particles) { p.x += p.vx * 0.65; p.y += p.vy * 0.65 + 130; p.rot += p.vr * 0.65; }
  } else if (name === 'results') {
    setupRace(0, MODES[0]); G.countdown = 0; G.raceTime = 145.2; G.bestLap = 47.3;
    G.racers.forEach((r, i) => { r.dist = G.trackLength * 3 - i * SEG * 9; r.finishedAt = 145.2 + i * 1.7; });
    G.cupPoints = [15, 12, 10, 8, 6, 4, 2, 1];
    G.results = [...G.racers]; G.screen = 'results'; G.finished = true;
    confettiBurst(G.particles, W * 0.5, 160, 90);
  }
}

// ---- main loop ----
let lastTs = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
  lastTs = ts;
  if (!G.frozen) G.time += dt;
  else G.time += 0.0001; // near-still for screenshots, boxes still read alive
  if (G.screen === 'race') {
    if (!G.paused && !G.frozen) updateRace(dt);
    renderRace();
  } else if (G.screen === 'menu') { setEngine(0, false); renderMenu(); }
  else if (G.screen === 'results') { setEngine(0, false); renderResults(); }
}
window.__kart = G; // debug/testing handle
const scene = new URLSearchParams(location.search).get('scene');
if (scene) applyScene(scene);
else { buildTrack(0, false); G.screen = 'menu'; }
requestAnimationFrame(frame);

