// render.js — all drawing: sky, roadside scenery, karts, item boxes, HUD panels.
// Karts are drawn as big chunky vector sprites so they read at thumbnail size.

export const W = 1280, H = 720;

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill = 'rgba(12,16,48,0.78)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 16); ctx.fillStyle = fill; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
  ctx.restore();
}

export function bigText(ctx, text, x, y, size, color = '#ffffff', align = 'center', weight = 900) {
  ctx.save();
  ctx.font = `${weight} ${size}px "Trebuchet MS","Segoe UI",system-ui,sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(4, size / 7); ctx.strokeStyle = 'rgba(10,12,40,0.9)'; ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawSky(ctx, track, skyOffset, hillOffset, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, track.sky[0]); g.addColorStop(0.55, track.sky[1]); g.addColorStop(1, track.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sun / moon with halo
  const sunX = W * 0.78 - (skyOffset % 60), sunY = 108;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  halo.addColorStop(0, 'rgba(255,255,230,0.95)'); halo.addColorStop(0.35, 'rgba(255,244,190,0.45)');
  halo.addColorStop(1, 'rgba(255,244,190,0)');
  ctx.fillStyle = halo; ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, Math.PI * 2); ctx.fillStyle = track.sun; ctx.fill();
  // clouds / stars
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 9; i++) {
    const cx = ((i * 173 - skyOffset * 0.6) % (W + 260) + W + 260) % (W + 260) - 130;
    const cy = 46 + (i % 4) * 34;
    if (track.id === 'harbor') { ctx.fillRect(cx, cy, 4, 4); ctx.fillRect(cx + 60, cy + 22, 3, 3); }
    else {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 42, cy + 6, 46, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 44, cy + 7, 42, 15, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // far mountains / skyline, then near hills — two parallax layers
  drawRidge(ctx, track.far, 330, 92, hillOffset * 0.35, 210, track.id === 'harbor');
  drawRidge(ctx, track.near, 392, 64, hillOffset * 0.7, 150, false);
}

function drawRidge(ctx, color, baseY, amp, offset, step, skyline) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, H);
  const off = ((offset % step) + step) % step;
  for (let x = -step; x < W + step; x += step) {
    const i = Math.round((x + offset) / step);
    const peak = amp * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.39)));
    if (skyline) { ctx.lineTo(x - off, baseY - peak); ctx.lineTo(x - off + step * 0.7, baseY - peak); ctx.lineTo(x - off + step * 0.7, baseY); }
    else { ctx.lineTo(x - off + step / 2, baseY - peak); ctx.lineTo(x - off + step, baseY); }
  }
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  if (skyline) { // lit windows
    ctx.fillStyle = 'rgba(255,220,120,0.95)';
    for (let i = 0; i < 70; i++) {
      const x = ((i * 97 - offset * 0.35) % W + W) % W, y = 258 + (i * 53) % 118;
      ctx.fillRect(x, y, 6, 8);
    }
  }
}

// Roadside prop drawn at screen x,y with size s (pixels tall).
export function drawProp(ctx, kind, x, y, s, variant, time) {
  ctx.save(); ctx.translate(x, y);
  if (kind === 'palm') {
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = s * 0.07; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.12, -s * 0.55, s * 0.3, -s * 0.92); ctx.stroke();
    ctx.strokeStyle = '#1fae54'; ctx.lineWidth = s * 0.055;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * (0.08 + i * 0.17);
      ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.92);
      ctx.quadraticCurveTo(s * 0.3 + Math.cos(a) * s * 0.42, -s * 0.92 + Math.sin(a) * s * 0.3 - s * 0.12,
        s * 0.3 + Math.cos(a) * s * 0.62, -s * 0.92 + Math.sin(a) * s * 0.42 + s * 0.1); ctx.stroke();
    }
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.arc(s * 0.24, -s * 0.86, s * 0.07, 0, Math.PI * 2); ctx.arc(s * 0.38, -s * 0.84, s * 0.07, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'cactus') {
    ctx.fillStyle = '#2e9e5b'; ctx.strokeStyle = '#1c6b3c'; ctx.lineWidth = s * 0.02;
    rr(ctx, -s * 0.09, -s, s * 0.18, s, s * 0.09); ctx.fill(); ctx.stroke();
    rr(ctx, -s * 0.34, -s * 0.72, s * 0.13, s * 0.34, s * 0.06); ctx.fill();
    rr(ctx, -s * 0.34, -s * 0.46, s * 0.27, s * 0.12, s * 0.06); ctx.fill();
    rr(ctx, s * 0.21, -s * 0.84, s * 0.13, s * 0.4, s * 0.06); ctx.fill();
    rr(ctx, s * 0.07, -s * 0.52, s * 0.27, s * 0.12, s * 0.06); ctx.fill();
    ctx.fillStyle = '#ff5fa2'; ctx.beginPath(); ctx.arc(0, -s * 1.02, s * 0.07, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'lantern') {
    ctx.strokeStyle = '#0e1230'; ctx.lineWidth = s * 0.045;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s); ctx.stroke();
    const cols = ['#ff3fa4', '#22e6ff', '#ffd23e', '#7CFC00'];
    for (let i = 0; i < 3; i++) {
      const ly = -s * (0.98 - i * 0.24), c = cols[(variant + i) % 4];
      const glow = ctx.createRadialGradient(0, ly, 2, 0, ly, s * 0.3);
      glow.addColorStop(0, c); glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.55; ctx.fillStyle = glow; ctx.fillRect(-s * 0.3, ly - s * 0.3, s * 0.6, s * 0.6);
      ctx.globalAlpha = 1; ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(0, ly, s * 0.11, s * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-s * 0.02, ly - s * 0.09, s * 0.04, s * 0.18);
    }
  } else if (kind === 'pine') {
    ctx.fillStyle = '#6b4423'; ctx.fillRect(-s * 0.045, -s * 0.22, s * 0.09, s * 0.22);
    for (let i = 0; i < 3; i++) {
      const wdt = s * (0.62 - i * 0.15), top = -s * (0.42 + i * 0.26);
      ctx.fillStyle = i % 2 ? '#1d7a4a' : '#23955c';
      ctx.beginPath(); ctx.moveTo(-wdt / 2, top + s * 0.34); ctx.lineTo(0, top - s * 0.12); ctx.lineTo(wdt / 2, top + s * 0.34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.moveTo(-wdt * 0.2, top + s * 0.1); ctx.lineTo(0, top - s * 0.12); ctx.lineTo(wdt * 0.2, top + s * 0.1); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'sign') {
    ctx.fillStyle = '#334155'; ctx.fillRect(-s * 0.03, -s * 0.8, s * 0.06, s * 0.8);
    const cols = ['#e63b3b', '#ff8a00', '#22b8ff', '#37d67a'];
    rr(ctx, -s * 0.42, -s * 1.06, s * 0.84, s * 0.34, s * 0.06);
    ctx.fillStyle = cols[variant % 4]; ctx.fill();
    ctx.lineWidth = s * 0.03; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    bigText(ctx, ['TURBO!', 'DRIFT →', 'ITEMS!', 'GO GO!'][variant % 4], 0, -s * 0.89, s * 0.19, '#ffffff');
  } else if (kind === 'cone') {
    ctx.fillStyle = '#ff6a00';
    ctx.beginPath(); ctx.moveTo(-s * 0.22, 0); ctx.lineTo(0, -s * 0.62); ctx.lineTo(s * 0.22, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-s * 0.13, -s * 0.34, s * 0.26, s * 0.12);
    ctx.fillStyle = '#d95400'; ctx.fillRect(-s * 0.3, -s * 0.06, s * 0.6, s * 0.07);
  } else if (kind === 'grandstand') {
    rr(ctx, -s * 1.5, -s * 1.05, s * 3, s * 1.05, s * 0.06);
    ctx.fillStyle = '#2b3a8f'; ctx.fill();
    ctx.fillStyle = '#ffd23e'; ctx.fillRect(-s * 1.5, -s * 1.05, s * 3, s * 0.14);
    const cols = ['#ff5fa2', '#22b8ff', '#ffe45e', '#37d67a', '#ffffff', '#ff7a1a'];
    for (let r2 = 0; r2 < 4; r2++) for (let i = 0; i < 22; i++) {
      ctx.fillStyle = cols[(i * 3 + r2 * 5 + variant) % 6];
      const bob = Math.sin(time * 6 + i * 1.7 + r2) * s * 0.012;
      ctx.beginPath(); ctx.arc(-s * 1.36 + i * s * 0.13, -s * 0.78 + r2 * s * 0.19 + bob, s * 0.045, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// The kart sprite: chunky body, fat wheels, helmeted driver, spoiler, flames.
export function drawKart(ctx, x, y, s, racer, opts = {}) {
  const { steer = 0, drift = 0, boost = 0, spin = 0, shield = false, star = false, nameTag = null, bounce = 0 } = opts;
  ctx.save(); ctx.translate(x, y + bounce * s);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.06, s * 0.62, s * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(spin + drift * 0.2 + steer * 0.05);
  if (star) { // comet glow
    const g = ctx.createRadialGradient(0, -s * 0.4, 4, 0, -s * 0.4, s * 1.05);
    g.addColorStop(0, 'rgba(255,240,150,0.85)'); g.addColorStop(1, 'rgba(255,200,0,0)');
    ctx.fillStyle = g; ctx.fillRect(-s * 1.1, -s * 1.5, s * 2.2, s * 2.2);
  }
  if (boost > 0) { // exhaust flames
    for (const fx of [-0.3, 0.3]) {
      const fl = s * (0.55 + boost * 0.5) * (0.85 + Math.random() * 0.3);
      const g = ctx.createLinearGradient(0, 0, 0, fl);
      g.addColorStop(0, '#fff7ae'); g.addColorStop(0.4, '#ffb300'); g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(fx * s - s * 0.11, -s * 0.05); ctx.lineTo(fx * s, fl); ctx.lineTo(fx * s + s * 0.11, -s * 0.05); ctx.closePath(); ctx.fill();
    }
  }
  // rear wheels (fat) + front wheels
  const wheel = (wx, wy, wr) => {
    ctx.fillStyle = '#15161f'; ctx.beginPath(); ctx.arc(wx, wy, wr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8ecf5'; ctx.beginPath(); ctx.arc(wx, wy, wr * 0.48, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = racer.body; ctx.beginPath(); ctx.arc(wx, wy, wr * 0.24, 0, Math.PI * 2); ctx.fill();
  };
  wheel(-s * 0.58, -s * 0.15, s * 0.23); wheel(s * 0.58, -s * 0.15, s * 0.23);
  wheel(-s * 0.5, -s * 0.5, s * 0.15); wheel(s * 0.5, -s * 0.5, s * 0.15);
  // spoiler high behind the seat, wider than the body
  ctx.fillStyle = racer.suit;
  ctx.fillRect(-s * 0.4, -s * 0.72, s * 0.08, s * 0.24); ctx.fillRect(s * 0.32, -s * 0.72, s * 0.08, s * 0.24);
  rr(ctx, -s * 0.64, -s * 0.86, s * 1.28, s * 0.15, s * 0.06); ctx.fill();
  ctx.strokeStyle = 'rgba(10,12,40,0.85)'; ctx.lineWidth = Math.max(2, s * 0.03); ctx.stroke();
  // seat back
  ctx.fillStyle = '#23263a'; rr(ctx, -s * 0.3, -s * 0.78, s * 0.6, s * 0.42, s * 0.12); ctx.fill(); ctx.stroke();
  // body shell: wide and low
  ctx.fillStyle = racer.body; ctx.strokeStyle = 'rgba(10,12,40,0.85)'; ctx.lineWidth = Math.max(2, s * 0.035);
  rr(ctx, -s * 0.56, -s * 0.56, s * 1.12, s * 0.46, s * 0.15); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; rr(ctx, -s * 0.56, -s * 0.56, s * 1.12, s * 0.14, s * 0.07); ctx.fill();
  // side pods
  ctx.fillStyle = racer.suit;
  rr(ctx, -s * 0.62, -s * 0.42, s * 0.2, s * 0.3, s * 0.08); ctx.fill();
  rr(ctx, s * 0.42, -s * 0.42, s * 0.2, s * 0.3, s * 0.08); ctx.fill();
  // nose stripe + number roundel
  ctx.fillStyle = racer.suit; rr(ctx, -s * 0.11, -s * 0.56, s * 0.22, s * 0.46, s * 0.07); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, -s * 0.26, s * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(10,12,40,0.8)'; ctx.lineWidth = Math.max(1.5, s * 0.025); ctx.stroke();
  bigText(ctx, String(opts.number ?? 1), 0, -s * 0.25, s * 0.19, '#141a45');
  // driver seated low: torso, arms to wheel, helmet + visor
  ctx.fillStyle = racer.suit;
  rr(ctx, -s * 0.2, -s * 0.72, s * 0.4, s * 0.3, s * 0.12); ctx.fill();
  ctx.strokeStyle = 'rgba(10,12,40,0.85)'; ctx.lineWidth = Math.max(2, s * 0.03); ctx.stroke();
  ctx.strokeStyle = racer.suit; ctx.lineWidth = s * 0.09; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s * 0.18, -s * 0.6); ctx.lineTo(-s * 0.26 + steer * s * 0.07, -s * 0.46); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.18, -s * 0.6); ctx.lineTo(s * 0.26 + steer * s * 0.07, -s * 0.46); ctx.stroke();
  ctx.strokeStyle = '#15161f'; ctx.lineWidth = s * 0.045;
  ctx.beginPath(); ctx.ellipse(steer * s * 0.07, -s * 0.46, s * 0.17, s * 0.085, steer * 0.4, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = racer.helmet; ctx.beginPath(); ctx.arc(0, -s * 0.88, s * 0.21, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(10,12,40,0.85)'; ctx.lineWidth = Math.max(2, s * 0.028); ctx.stroke();
  ctx.fillStyle = racer.body; ctx.beginPath(); ctx.arc(0, -s * 0.88, s * 0.21, Math.PI * 1.12, Math.PI * 1.88); ctx.lineTo(0, -s * 0.88); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1b2a4a'; rr(ctx, -s * 0.155, -s * 0.945, s * 0.31, s * 0.12, s * 0.06); ctx.fill();
  ctx.fillStyle = 'rgba(160,225,255,0.9)'; rr(ctx, -s * 0.12, -s * 0.93, s * 0.13, s * 0.05, s * 0.025); ctx.fill();
  if (shield) {
    ctx.strokeStyle = 'rgba(90,210,255,0.95)'; ctx.lineWidth = Math.max(3, s * 0.05);
    ctx.fillStyle = 'rgba(90,210,255,0.18)';
    ctx.beginPath(); ctx.arc(0, -s * 0.48, s * 0.74, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-s * 0.3, -s * 0.92, s * 0.14, s * 0.06, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (nameTag) {
    ctx.save();
    ctx.font = `900 ${Math.min(22, Math.max(15, s * 0.2))}px "Trebuchet MS",sans-serif`;
    const tw = ctx.measureText(nameTag).width + 18;
    rr(ctx, x - tw / 2, y - s * 1.42, tw, Math.max(24, s * 0.3), 8);
    ctx.fillStyle = 'rgba(12,16,48,0.72)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = racer.body; ctx.stroke();
    bigText(ctx, nameTag, x, y - s * 1.42 + Math.max(24, s * 0.3) / 2 + 1, Math.min(22, Math.max(15, s * 0.2)), '#ffffff');
    ctx.restore();
  }
}

// Floating rainbow item box with a big ? — readable before you hit it.
export function drawItemBox(ctx, x, y, s, time) {
  const bob = Math.sin(time * 3.2 + x * 0.01) * s * 0.1;
  ctx.save(); ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.75 - bob, s * 0.5, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  const hue = (time * 160 + x) % 360;
  const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  g.addColorStop(0, `hsl(${hue},95%,65%)`); g.addColorStop(0.5, `hsl(${(hue + 90) % 360},95%,60%)`);
  g.addColorStop(1, `hsl(${(hue + 180) % 360},95%,62%)`);
  ctx.rotate(Math.sin(time * 2.4 + x * 0.02) * 0.12);
  rr(ctx, -s / 2, -s / 2, s, s, s * 0.16); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = Math.max(3, s * 0.07); ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.strokeStyle = 'rgba(10,12,40,0.55)'; ctx.lineWidth = Math.max(2, s * 0.035);
  rr(ctx, -s * 0.36, -s * 0.36, s * 0.72, s * 0.72, s * 0.1); ctx.stroke();
  bigText(ctx, '?', 0, s * 0.03, s * 0.72, '#ffffff');
  ctx.restore();
}

export function drawBanana(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, s * 0.1, s * 0.42, s * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd23e'; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = Math.max(2, s * 0.05);
  for (const a of [-0.7, 0, 0.7]) {
    ctx.save(); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 0.34, -s * 0.3, s * 0.16, -s * 0.62);
    ctx.quadraticCurveTo(s * 0.02, -s * 0.34, -s * 0.12, -s * 0.05); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function drawRocket(ctx, x, y, s, time) {
  ctx.save(); ctx.translate(x, y);
  const fl = s * (0.7 + Math.random() * 0.35);
  const g = ctx.createLinearGradient(0, 0, 0, fl);
  g.addColorStop(0, '#fff7ae'); g.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-s * 0.16, s * 0.3); ctx.lineTo(0, fl); ctx.lineTo(s * 0.16, s * 0.3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5fa2'; rr(ctx, -s * 0.2, -s * 0.55, s * 0.4, s * 0.9, s * 0.18); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.4); ctx.quadraticCurveTo(0, -s * 0.95, s * 0.2, -s * 0.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#22b8ff'; ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e63b3b';
  ctx.beginPath(); ctx.moveTo(-s * 0.2, s * 0.1); ctx.lineTo(-s * 0.45, s * 0.45); ctx.lineTo(-s * 0.18, s * 0.35); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(s * 0.2, s * 0.1); ctx.lineTo(s * 0.45, s * 0.45); ctx.lineTo(s * 0.18, s * 0.35); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function confettiBurst(particles, x, y, n = 90) {
  const cols = ['#ff5fa2', '#22b8ff', '#ffe45e', '#37d67a', '#ff7a1a', '#9b5cff', '#ffffff'];
  for (let i = 0; i < n; i++) {
    particles.push({ x, y, vx: (Math.random() - 0.5) * 560, vy: -Math.random() * 520 - 120,
      w: 6 + Math.random() * 8, h: 4 + Math.random() * 6, rot: Math.random() * 6.28,
      vr: (Math.random() - 0.5) * 14, color: cols[i % cols.length], life: 2.6 + Math.random() });
  }
}

export function drawConfetti(ctx, particles, dt) {
  for (const p of particles) {
    p.life -= dt; p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    if (p.life <= 0) continue;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
  }
  for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0 || particles[i].y > H + 30) particles.splice(i, 1);
}
