'use strict';
/* Siraj — painting: themes, parallax, terrain, characters, light + post-processing. Everything is drawn in code. */
let VW = 1280; // visible width follows the window's shape; height is always 720 world units
const SW = 1280, VH = 720, LW = 2048, LH = 900, TAU = Math.PI * 2;
let RS = 1.5, BS = 1; // render scale of the scene, and of the parallax layers

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const SOFT = { willReadFrequently: true }; // painted once by the processor, so big one-off paintings never stall the graphics card
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
const mix = (a, b, t) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), f = s => Math.round(lerp(x >> s & 255, y >> s & 255, t)); return '#' + ((1 << 24) + (f(16) << 16) + (f(8) << 8) + f(0)).toString(16).slice(1); };
const lg = (c, x0, y0, x1, y1, ...st) => { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(st.length > 1 ? i / (st.length - 1) : 0, s)); return g; };
const rg = (c, x, y, r, ...st) => { const g = c.createRadialGradient(x, y, 0, x, y, r); st.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (st.length - 1), s)); return g; };
const ell = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); c.fill(); };
const poly = (c, pts) => { c.beginPath(); for (let i = 0; i < pts.length; i += 2) i ? c.lineTo(pts[i], pts[i + 1]) : c.moveTo(pts[0], pts[1]); c.closePath(); c.fill(); };
function rng(s) { const f = () => hash(++f.i, s, 77); f.i = 0; return f; }

/* ---------- themes ---------- */
const THEMES = {
  desert: { lit: 0.3, sky: ['#2b2a63', '#8a4a86', '#f0836a', '#ffd08a'], sun: { x: 860, y: 330, r: 62, c: '#fff1c4', g: '#ffb066' }, stars: 60, amb: [.60, .55, .58], tint: [1.05, 1, .95], thr: .84,
    rock: ['#c98052', '#8f4f45', '#4c2a3f'], cap: ['#ffdf9f', '#e8a562', '#b86a48'], tex: 'brick', plank: ['#8d5a3b', '#f3c274'], liq: ['#1fb7b0', '#0b4a6a', '#c8fff0'], glow: '#ffc36b', fog: '#f59a72', weather: 'dust', shaft: .5 },
  forest: { lit: 0.6, sky: ['#041a2c', '#0b4350', '#1b7f78', '#7fd9b0'], sun: { x: 900, y: 190, r: 46, c: '#f2fff2', g: '#8fffe0' }, stars: 110, amb: [.40, .52, .56], tint: [.96, 1.03, 1.02], thr: .72,
    rock: ['#4a4a45', '#2b3336', '#101c24'], cap: ['#a5f07c', '#3fa75a', '#1a5a4a'], tex: 'earth', plank: ['#4c3a30', '#8ce08a'], liq: ['#3b2f7a', '#170f3a', '#b69cff'], glow: '#7dffcf', fog: '#2f9a8a', weather: 'fireflies', shaft: .42 },
  cave: { lit: 0.9, sky: ['#0a0720', '#17103a', '#2a1a5c', '#3c2a7d'], stars: 0, amb: [.27, .25, .40], tint: [1, 1, 1.06], thr: .62,
    rock: ['#4d4376', '#2e2753', '#120e2c'], cap: ['#8fe9ff', '#5a74d6', '#3a3a8c'], tex: 'facet', plank: ['#3c3566', '#7fe6ff'], liq: ['#1ad0d8', '#0a2c66', '#d2ffff'], glow: '#6fe3ff', fog: '#3a2f86', weather: 'motes', shaft: 0 },
  sky: { lit: 0.1, sky: ['#2f6fcb', '#6fb4ee', '#bfe4f7', '#fff0d8'], sun: { x: 330, y: 170, r: 54, c: '#ffffff', g: '#fff0b8' }, stars: 0, amb: [.56, .56, .57], tint: [1.03, 1.02, 1], thr: .93,
    rock: ['#e4d3c4', '#a88fa6', '#5d5688'], cap: ['#d8f28a', '#6cc26a', '#2f8f78'], tex: 'marble', plank: ['#c9a36a', '#fff0b0'], liq: ['#ffffff', '#cfe6ff', '#ffffff'], glow: '#fff2b0', fog: '#ffffff', weather: 'petals', shaft: .4 },
  ice: { lit: 0.32, sky: ['#081236', '#16346e', '#3a75ad', '#b4dcee'], sun: { x: 1010, y: 150, r: 34, c: '#ffffff', g: '#a9d6ff' }, stars: 170, aurora: true, amb: [.47, .53, .62], tint: [.97, 1, 1.06], thr: .86,
    rock: ['#7fb0d8', '#40679f', '#1b2b5c'], cap: ['#ffffff', '#d4ecff', '#8fbfe8'], tex: 'ice', plank: ['#6c8fb8', '#ffffff'], liq: ['#4aa0d8', '#12305f', '#e8fbff'], glow: '#bfeaff', fog: '#8fc4e6', weather: 'snow', shaft: .22 },
  forge: { lit: 0.75, sky: ['#0d0610', '#2c0d1a', '#6e1f1c', '#e05a24'], sun: { x: 700, y: 560, r: 0, c: '#ffb050', g: '#ff5a1a' }, stars: 0, amb: [.42, .34, .36], tint: [1.06, .98, .95], thr: .66,
    rock: ['#574349', '#33252f', '#120b14'], cap: ['#8c6b66', '#5a4148', '#33252f'], tex: 'basalt', plank: ['#43333a', '#ff9a4a'], liq: ['#ff8420', '#a81a08', '#ffe08a'], glow: '#ff8a3a', fog: '#8c2c1c', weather: 'embers', shaft: .3 }
};

/* ---------- glow sprites ---------- */
const glowCache = {};
function glow(col) { return glowCache[col] || (glowCache[col] = (() => { const c = mk(128, 128), x = c.getContext('2d'); x.fillStyle = rg(x, 64, 64, 64, [0, rgba(col, 1)], [.18, rgba(col, .62)], [.45, rgba(col, .2)], [1, rgba(col, 0)]); x.fillRect(0, 0, 128, 128); return c; })()); }
const dots = {};
function dot(col) { return dots[col] || (dots[col] = (() => { const c = mk(32, 32), x = c.getContext('2d'); x.fillStyle = col; ell(x, 16, 16, 15, 15); return c; })()); }
function drawGlow(c, x, y, r, col, a = 1) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= a; c.drawImage(glow(col), x - r, y - r, r * 2, r * 2); c.restore(); }

/* ---------- parallax ---------- */
const per = (x, s, base = 2, oct = 4) => { let v = 0, a = 1, n = 0; for (let i = 0; i < oct; i++) { const k = Math.round(base * 1.9 ** i) + (i ? i : 0); v += a * Math.sin(x / LW * TAU * k + hash(i, s) * TAU); n += a; a *= .5; } return v / n; };
const tri = (x, s, base = 3, oct = 4) => { let v = 0, a = 1, n = 0; for (let i = 0; i < oct; i++) { const k = Math.round(base * 2.1 ** i) + i; const t = ((x / LW * k + hash(i, s)) % 1 + 1) % 1; v += a * (1 - Math.abs(t * 2 - 1)); n += a; a *= .46; } return v / n; };
// hill shaded by slope, column by column
function litHill(c, f, hi, mid, lo, o = {}) {
  const Q = 4, k = (o.k || 1.4) * 1.15, d = o.d || 260, n = LW / Q, b = mk(n, LH / 2), q = b.getContext('2d', SOFT), rim = mix(hi, '#ffffff', .35); q.scale(1 / Q, .5);
  for (let i = 0; i < n; i++) { // shading is smooth, so it is painted small and enlarged; only the outline is sharp
    const x = (i + .5) * Q, y = f(x), s = clamp(((f(x + 16) - f(x - 16)) / 64 + (f(x + 44) - f(x - 44)) / 176) * k * (o.dir || 1), -1, 1), top = s > 0 ? mix(mid, lo, s) : mix(mid, hi, -s), X = i * Q;
    q.fillStyle = lg(q, 0, y, 0, y + d, mix(top, rim, .42), [Math.min(.2, 9 / d), mix(top, rim, .2)], [Math.min(.4, 28 / d), top], [.5, mix(top, lo, .5)], [1, o.haze || lo]); q.fillRect(X, y - 60, Q, LH - y + 60);
    if (o.snow) { const sn = o.snow(x); if (y < sn) { q.fillStyle = lg(q, 0, y, 0, sn, s > 0 ? '#9dbfe6' : '#ffffff', [1, 'rgba(230,244,255,0)']); q.fillRect(X, y - 60, Q, sn - y + 60); } }
  }
  c.save(); c.beginPath(); c.moveTo(0, LH); for (let x = 0; x <= LW; x += 2) c.lineTo(x, f(x)); c.lineTo(LW, LH); c.closePath(); c.clip(); c.imageSmoothingEnabled = true; c.drawImage(b, 0, 0, LW, LH); c.restore();
}
// draws a prop, plus its copy across the seam with the same random numbers
// rock hanging from the ceiling, h(x) long
function hang(c, h, d, a, b) {
  const Q = 4, n = LW / Q, m = mk(n, LH / 2), q = m.getContext('2d', SOFT), rim = mix(b, '#b8a8ff', .4); q.scale(1 / Q, .5);
  for (let i = 0; i < n; i++) { const y = h((i + .5) * Q); q.fillStyle = lg(q, 0, y - d, 0, y, a, [.88, mix(a, b, .85)], [1, mix(b, rim, .45)]); q.fillRect(i * Q, 0, Q, y + 60); }
  c.save(); c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= LW; x += 2) c.lineTo(x, h(x)); c.lineTo(LW, 0); c.closePath(); c.clip(); c.drawImage(m, 0, 0, LW, LH); c.restore();
}
function wrapDraw(R, c, x, w, fn) { const at = R.i; for (const o of [0, -LW, LW]) if (x + o + w > 0 && x + o - w < LW) { R.i = at; c.save(); c.translate(x + o, 0); fn(c); c.restore(); } }
function puff(c, R, x, y, w, h, hi, lo, n = 26) {
  for (let i = 0; i < n; i++) {
    const t = R(), px = x + (t - .5) * w, q = Math.sin(t * Math.PI), r = h * (.25 + .45 * q * (.5 + R() * .7)), py = y - R() * h * .5 * q;
    c.fillStyle = rg(c, px - r * .25, py - r * .4, r * 1.25, [0, hi], [.45, rgba(hi, .8)], [.75, rgba(lo, .5)], [1, rgba(lo, 0)]); ell(c, px, py, r * 1.25, r * 1.1);
  }
}
function palm(c, x, y, h, col, lit, s) {
  const R = rng(s), lean = (R() - .5) * h * .5, tx = x + lean, ty = y - h, dk = mix(col, '#140a22', .45), mid = mix(col, lit, .45), hi = mix(lit, '#ffffff', .34);
  for (let i = 0; i < 15; i++) { const a = (i + .5) / 15, w = h * (.055 - .024 * a); orb(c, x + lean * a * a, y - h * a, w, h * .044, mix(mix(col, lit, .7), '#ffffff', .2), mix(col, lit, .3), dk); }
  const F = []; for (let i = 0; i < 9; i++) { let a = -Math.PI * .5 + (i - 4) * .47 + (R() - .5) * .2; if (i === 4) a += a > -Math.PI * .5 ? .3 : -.3; F.push([i, a, h * (.5 + R() * .16)]); }
  for (const front of [0, 1]) for (const [i, a, len] of F) { if (i % 2 !== front) continue;
    const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * .55 + len * .32, mx = tx + Math.cos(a) * len * .55, my = ty + Math.sin(a) * len * .8 - len * .12, w = len * .15, at = t => { const u = 1 - t; return [u * u * tx + 2 * u * t * mx + t * t * ex, u * u * ty + 2 * u * t * my + t * t * ey]; };
    const A = front ? [hi, mix(lit, mid, .3), dk] : [mix(mid, lit, .4), mid, dk]; c.fillStyle = rg(c, tx + (ex - tx) * .5, Math.min(ty, my) - len * .02, len * .72, ...A);
    c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(mx, my - w * .7, ex, ey); const n = 7; for (let j = n - 1; j >= 0; j--) { const [px, py] = at(j / n), [qx, qy] = at((j + .5) / n), d = w * 1.9 * Math.sin(Math.PI * Math.min(1, (j + .8) / n * .92)); c.quadraticCurveTo(qx + Math.cos(a) * w * .5, qy + d, px, py + (j ? d * .42 : 0)); } c.closePath(); c.fill();
    c.strokeStyle = rgba(front ? '#ffffff' : hi, front ? .3 : .22); c.lineCap = 'round'; c.lineWidth = Math.max(1, h * .012); c.beginPath(); for (let j = 1; j <= 8; j++) { const [px, py] = at(j / 10); j > 1 ? c.lineTo(px, py - w * .12) : c.moveTo(px, py - w * .12); } c.stroke(); }
  for (const [a, b] of [[-.035, .035], [.035, .04], [0, .055]]) orb(c, tx + h * a, ty + h * b, h * .034, h * .034, mix(mid, '#ffffff', .4), mix(col, lit, .3), dk, .3);
}
function pine(c, x, y, h, col, snow) {
  const dk = mix(col, '#050a22', .5), hi = mix(col, '#e8f6ff', .45); c.fillStyle = lg(c, x - h * .03, 0, x + h * .03, 0, dk, col, dk); c.fillRect(x - h * .03, y - h * .15, h * .06, h * .16);
  for (let i = 0; i < 6; i++) { const t = i / 6, w = h * .28 * (1 - t * .8), yy = y - h * .1 - t * h * .74, top = yy - h * .24; c.fillStyle = rg(c, x + w * .3, yy - h * .1, w * 1.35, hi, col, dk); c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo(x + w * .4, yy - h * .06, x + w, yy); c.quadraticCurveTo(x + w * .98, yy + h * .035, x + w * .62, yy + h * .03); c.quadraticCurveTo(x + w * .3, yy + h * .075, x, yy + h * .045); c.quadraticCurveTo(x - w * .3, yy + h * .075, x - w * .62, yy + h * .03); c.quadraticCurveTo(x - w * .98, yy + h * .035, x - w, yy); c.quadraticCurveTo(x - w * .4, yy - h * .06, x, top); c.fill();
    if (snow) { c.fillStyle = rg(c, x + w * .25, yy - h * .13, w * 1.25, '#ffffff', snow, mix(snow, '#4f86c4', .55)); c.beginPath(); c.moveTo(x, top); c.quadraticCurveTo(x + w * .36, yy - h * .07, x + w * .86, yy - h * .018); c.quadraticCurveTo(x + w * .6, yy + h * .015, x + w * .42, yy - h * .02); c.quadraticCurveTo(x + w * .2, yy + h * .03, x, yy - h * .012); c.quadraticCurveTo(x - w * .22, yy + h * .03, x - w * .42, yy - h * .02); c.quadraticCurveTo(x - w * .6, yy + h * .015, x - w * .86, yy - h * .018); c.quadraticCurveTo(x - w * .36, yy - h * .07, x, top); c.fill(); } }
}
function crystal(c, x, y, h, w, rot, a, b) { c.save(); c.translate(x, y); c.rotate(rot); const f = (p, q, pts) => { c.fillStyle = lg(c, 0, -h, 0, 0, p, q); poly(c, pts); }; w *= 1.12; f(mix(a, b, .25), mix(b, '#05030f', .25), [-w * .5, 0, -w * .5, -h * .72, 0, -h, -w * .16, -h * .66, -w * .16, 0]); f(mix(a, '#ffffff', .6), mix(b, a, .45), [-w * .16, 0, -w * .16, -h * .66, 0, -h, w * .24, -h * .64, w * .24, 0]); f(mix(a, '#ffffff', .12), mix(b, a, .12), [w * .24, 0, w * .24, -h * .64, 0, -h, w * .5, -h * .7, w * .5, 0]); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.roundRect(-w * .06, -h * .62, w * .09, h * .34, w * .045); c.fill(); ell(c, w * .01, -h * .2, w * .05, h * .035); c.restore(); }
function trunk(c, x, y, h, w, col, lit, s) {
  const R = rng(s), b = (R() - .5) * w * 1.6, dk = mix(col, '#02080c', .35);
  const arms = []; for (let i = 0; i < 4; i++) arms.push([y - h * (.45 + R() * .45), R() < .5 ? -1 : 1, w * (2 + R() * 4), w * (.2 + R() * .2)]); c.lineCap = 'round';
  for (const [yy, d, l, q] of arms) tube(c, x, yy, x + d * l * .6, yy - l * .15, x + d * l, yy - l * .6, q * 1.3, mix(lit, '#ffffff', .12), col, dk);
  c.fillStyle = lg(c, x - w, 0, x + w, 0, [0, mix(col, lit, .25)], [.22, col], [.62, mix(lit, '#ffffff', .1)], [.8, col], [1, dk]); c.beginPath(); c.moveTo(x - w * 1.7, y); c.bezierCurveTo(x - w * .5, y - h * .1, x - w * .6 + b, y - h * .5, x - w * .42, y - h); c.lineTo(x + w * .42, y - h); c.bezierCurveTo(x + w * .5 + b, y - h * .5, x + w * .5, y - h * .1, x + w * 1.7, y); c.fill();
}
function leaves(c, x, y, w, h, a, b, s, n = 60) { const R = rng(s), L = []; for (let i = 0; i < n * .7; i++) L.push([x + (R() + R() - 1) * w, y + (R() + R() - 1) * h, 17 + R() * 32, R()]); L.sort((p, q) => q[1] - p[1]); const k = Math.min(1, w / 60); for (const [px, py, r, v] of L) { const m = mix(b, a, clamp(.5 - (py - y) / h * .6 + (v - .5) * .4, 0, 1)), q = r * Math.max(.45, k); orb(c, px, py, q, q * .86, mix(m, '#ffffff', .3), m, mix(m, b, .85)); } }
function ruin(c, x, y, h, col, lit, s) {
  const R = rng(s), w = h * .3, dk = mix(col, '#2a1038', .4), hi = mix(lit, '#ffe6b8', .45), side = q => lg(c, x - q, 0, x + q, 0, [0, mix(col, lit, .3)], [.2, col], [.62, hi], [.8, lit], [1, dk]);
  if (R() < .5) { // domed tower
    c.fillStyle = side(w * .5); c.fillRect(x - w / 2, y - h * .7, w, h * .7); c.fillStyle = rg(c, x + w * .16, y - h * .88, w * 1.05, hi, lit, dk); c.beginPath(); c.moveTo(x - w * .5, y - h * .71); c.bezierCurveTo(x - w * .85, y - h * .92, x - w * .1, y - h * .92, x, y - h * 1.08); c.bezierCurveTo(x + w * .1, y - h * .92, x + w * .85, y - h * .92, x + w * .5, y - h * .71); c.fill(); tube(c, x - w * .55, y - h * .7, x, y - h * .685, x + w * .55, y - h * .7, h * .055, hi, lit, dk);
    for (let i = 0; i < 3; i++) { const wy = y - h * (.55 - i * .17); c.fillStyle = dk; c.beginPath(); c.arc(x, wy, w * .13, Math.PI, 0); c.rect(x - w * .13, wy, w * .26, w * .23); c.fill(); c.fillStyle = 'rgba(255,214,140,.85)'; c.beginPath(); c.arc(x, wy, w * .09, Math.PI, 0); c.rect(x - w * .09, wy, w * .18, w * .2); c.fill(); }
  } else { // arch
    c.fillStyle = lg(c, x - w, 0, x + w, 0, [0, mix(col, lit, .4)], [.1, lit], [.24, hi], [.4, col], [.6, mix(col, lit, .5)], [.88, hi], [1, dk]); c.beginPath(); c.rect(x - w, y - h * .8, w * 2, h * .8); c.moveTo(x + w * .6, y); c.lineTo(x + w * .6, y - h * .4); c.quadraticCurveTo(x + w * .55, y - h * .62, x, y - h * .7); c.quadraticCurveTo(x - w * .55, y - h * .62, x - w * .6, y - h * .4); c.lineTo(x - w * .6, y); c.closePath(); c.fill('evenodd');
    tube(c, x - w, y - h * .8, x, y - h * .79, x + w, y - h * .8, h * .06, hi, lit, dk); for (let i = -2; i <= 2; i++) orb(c, x + i * w * .45, y - h * .85, w * .14, h * .05, hi, lit, dk);
  }
}
const LAYERS = {
  desert: [
    [.06, c => { litHill(c, x => 470 - tri(x, 3, 3, 3) * 150 + per(x, 2) * 10, '#ff9d7e', '#c9708a', '#8d5590', { haze: '#f59a72', d: 340, k: 1 }); }],
    [.13, c => { const R = rng(5); for (let i = 0; i < 13; i++) wrapDraw(R, c, i * 158 + R() * 60, 200, k => ruin(k, 0, 660, 130 + R() * 170, '#8c4f77', '#e58273', i)); litHill(c, x => 590 + per(x, 7, 3, 3) * 34, '#ffb47c', '#cf7672', '#8a4d74', { haze: '#e2876c', k: 3 }); }],
    [.24, c => { const R = rng(9); for (let i = 0; i < 9; i++) wrapDraw(R, c, i * 230 + R() * 90, 200, k => palm(k, 0, 690, 130 + R() * 80, '#6b3560', '#a9566a', i)); litHill(c, x => 660 + per(x, 12, 2, 3) * 46, '#ffc684', '#c9695f', '#6f3a62', { haze: '#a5525f', k: 3.4 }); }],
    [.42, c => { const R = rng(19); for (let i = 0; i < 7; i++) wrapDraw(R, c, i * 292 + R() * 140, 320, k => palm(k, 0, 790, 250 + R() * 120, '#42234f', '#713a58', i + 40)); litHill(c, x => 765 + per(x, 21, 2, 3) * 42, '#e58c62', '#84425a', '#3a2048', { haze: '#3a2048', k: 3.6 }); }]
  ],
  forest: [
    [.05, c => { const R = rng(1); c.globalAlpha = .55; for (let i = 0; i < 26; i++) wrapDraw(R, c, i * 79 + R() * 40, 200, k => trunk(k, 0, 900, 900, 13 + R() * 14, '#2b8f88', '#5fc7b0', i)); c.globalAlpha = 1; c.fillStyle = lg(c, 0, 400, 0, 900, 'rgba(95,200,175,0)', 'rgba(95,200,175,.55)'); c.fillRect(0, 400, LW, 500); }],
    [.14, c => { const R = rng(2); for (let i = 0; i < 14; i++) wrapDraw(R, c, i * 147 + R() * 70, 320, k => { trunk(k, 0, 900, 900, 24 + R() * 20, '#135a62', '#2f9a8e', i + 30); leaves(k, 0, 60, 170, 120, '#2c9484', '#0f4f59', i, 34); }); litHill(c, x => 780 + per(x, 4, 4) * 26, '#3aa58c', '#15656a', '#0e4852', { haze: '#1d7a76' }); }],
    [.28, c => { const R = rng(3); for (let i = 0; i < 9; i++) wrapDraw(R, c, i * 228 + R() * 90, 420, k => { trunk(k, 0, 900, 900, 38 + R() * 26, '#0a3640', '#1c6f6e', i + 60); leaves(k, 0, 30, 250, 130, '#176a63', '#082c37', i + 9, 60);
      for (let v = 0; v < 5; v++) { const vx = (R() - .5) * 360, l = 180 + R() * 300; k.strokeStyle = '#0a3640'; k.lineWidth = 3; k.beginPath(); k.moveTo(vx, 60); k.quadraticCurveTo(vx + 16, l * .5, vx, l); k.stroke(); for (let q = 0; q < 6; q++) { const gy = l - q * 26; k.fillStyle = q % 2 ? '#8dffe0' : '#ffe59a'; drawGlow(k, vx, gy, 16, '#5fffd0', .6); ell(k, vx, gy, 2.6, 3.6); } } });
      litHill(c, x => 815 + per(x, 14, 4) * 24, '#1f7a6a', '#0b424a', '#062a34', {}); }],
    [.48, c => { const R = rng(4); for (let i = 0; i < 5; i++) wrapDraw(R, c, i * 410 + R() * 140, 520, k => { trunk(k, 0, 900, 900, 60 + R() * 30, '#05212b', '#0e4a50', i + 90); leaves(k, 0, 0, 330, 90, '#0e4b4b', '#041a24', i + 20, 70); });
      for (let i = 0; i < 40; i++) wrapDraw(R, c, R() * LW, 130, k => { const n = 7, h = 60 + R() * 70; for (let j = 0; j < n; j++) { const a = -Math.PI / 2 + (j - 3) * .32; k.strokeStyle = '#062a30'; k.lineWidth = 5; k.beginPath(); k.moveTo(0, 890); k.quadraticCurveTo(Math.cos(a) * h * .6, 890 + Math.sin(a) * h, Math.cos(a) * h * 1.2, 890 + Math.sin(a) * h * .7); k.stroke(); } }); }]
  ],
  cave: [
    [.05, c => { const R = rng(1); for (let i = 0; i < 30; i++) { const x = R() * LW, y = 200 + R() * 600; wrapDraw(R, c, x, 300, k => { k.fillStyle = rg(k, 0, y, 220, 'rgba(120,90,230,.18)', 'rgba(120,90,230,0)'); k.fillRect(-220, y - 220, 440, 440); }); } for (let i = 0; i < 16; i++) wrapDraw(R, c, i * 128 + R() * 50, 200, k => { const w = 40 + R() * 60, m = 420 + R() * 120; k.fillStyle = lg(k, -w, 0, w, 0, '#1a1242', '#2b1f63', [.64, '#4a3a98'], [.8, '#2e2168'], '#150e38'); poly(k, [-w, 0, w, 0, w * .25, m, w * .8, 900, -w * .8, 900, -w * .25, m]); }); }],
    [.14, c => { const R = rng(2); litHill(c, x => 690 - tri(x, 5, 8, 3) * 110, '#5a48a8', '#352a72', '#1d1548', { d: 200 }); for (let i = 0; i < 17; i++) wrapDraw(R, c, i * 120 + R() * 60, 200, k => { const col = ['#58dcff', '#b07cff', '#ff7fd0'][i % 3], y = 730 + R() * 40; drawGlow(k, 0, y - 60, 170, col, .5); for (let j = 0; j < 5; j++) crystal(k, (j - 2) * 15, y, 60 + R() * 100, 20 + R() * 12, (j - 2) * .23, col, '#2b2168'); });
      hang(c, x => 60 + tri(x, 8, 14, 3) ** 3 * 330, 150, '#1d1548', '#3b2f80'); }],
    [.28, c => { const R = rng(3); hang(c, x => 20 + tri(x, 18, 10, 3) ** 4 * 420, 140, '#120d30', '#281f5e'); litHill(c, x => 800 - tri(x, 15, 9, 3) ** 3 * 260, '#3d3282', '#1f1850', '#120d30', { d: 180 }); for (let i = 0; i < 8; i++) wrapDraw(R, c, i * 256 + R() * 120, 220, k => { const col = ['#46f0ff', '#9f6cff'][i % 2]; drawGlow(k, 0, 760, 200, col, .45); for (let j = 0; j < 6; j++) crystal(k, (j - 2.5) * 20, 850, 90 + R() * 120, 26 + R() * 14, (j - 2.5) * .2, col, '#1c1550'); }); }],
    [.48, c => { hang(c, x => tri(x, 28, 7, 3) ** 5 * 420, 90, '#0a0720', '#0a0720'); litHill(c, x => 870 - tri(x, 25, 6, 3) ** 4 * 220, '#1d1650', '#0e0a2a', '#0a0720', { d: 90 }); }]
  ],
  sky: [
    [.04, c => { const R = rng(1); for (let i = 0; i < 12; i++) wrapDraw(R, c, i * 170 + R() * 80, 400, k => puff(k, R, 0, 640 + R() * 70, 420, 150, '#ffffff', '#c3daf3', 30)); c.fillStyle = lg(c, 0, 620, 0, 900, 'rgba(255,255,255,0)', '#eef7ff'); c.fillRect(0, 620, LW, 280); }],
    [.12, c => { const R = rng(2); for (let i = 0; i < 5; i++) wrapDraw(R, c, i * 410 + R() * 160, 320, k => { const y = 300 + R() * 230, s = .6 + R() * .6; k.translate(0, y); k.scale(s, s); k.fillStyle = rg(k, 55, 20, 215, [0, '#f2deec'], [.35, '#c3a8cc'], [.75, '#8a80bc'], [1, '#6f74b4']); k.beginPath(); k.moveTo(-150, 0); k.bezierCurveTo(-120, 70, -40, 90, -20, 190); k.bezierCurveTo(30, 100, 110, 80, 150, 0); k.fill();
        k.fillStyle = lg(k, 0, 0, 40, 200, 'rgba(255,255,255,.75)', 'rgba(255,255,255,0)'); k.fillRect(60, 4, 16, 210); k.fillStyle = rg(k, 45, -20, 190, [0, '#efffc0'], [.35, '#b4e488'], [.8, '#5cb07c'], [1, '#3f9078']); k.beginPath(); k.moveTo(-158, 4); k.bezierCurveTo(-120, -34, 110, -34, 158, 4); k.bezierCurveTo(100, 22, -90, 24, -158, 4); k.fill();
        k.lineCap = 'round'; for (let q = 0; q < 6; q++) orb(k, -118 + q * 47, 9 - Math.abs(q - 2.5) * 2.4, 27, 11, '#d8f4a0', '#86cc80', '#4a9c78'); for (const q of [-66, -42, -18]) tube(k, q, -14, q, -50, q, -84, 11, '#ffffff', '#eadcd4', '#a892b4'); tube(k, -76, -90, -42, -90, -8, -90, 13, '#ffffff', '#eadcd4', '#a892b4'); leaves(k, 60, -56, 46, 32, '#b4e58a', '#5aa888', i, 26); }); }],
    [.24, c => { const R = rng(3); for (let i = 0; i < 9; i++) wrapDraw(R, c, i * 228 + R() * 80, 500, k => puff(k, R, 0, 800, 520, 190, '#ffffff', '#b8d2f2', 34)); c.fillStyle = lg(c, 0, 790, 0, 900, 'rgba(255,255,255,0)', '#ffffff'); c.fillRect(0, 790, LW, 110); }],
    [.46, c => { const R = rng(4); c.globalAlpha = .85; for (let i = 0; i < 7; i++) wrapDraw(R, c, i * 292 + R() * 120, 560, k => puff(k, R, 0, 900, 560, 170, '#ffffff', '#cfdff6', 30)); }]
  ],
  ice: [
    [.05, c => litHill(c, x => 610 - tri(x, 3, 4, 5) ** 1.5 * 430, '#a5cbe8', '#5f92c4', '#3a679f', { haze: '#8fc4e6', d: 380, k: .8, snow: x => 430 + per(x, 5, 12) * 40 })],
    [.13, c => litHill(c, x => 700 - tri(x, 13, 6, 5) ** 1.6 * 340, '#8fbbe0', '#41719f', '#264a80', { haze: '#5f97c6', d: 300, k: .8, snow: x => 560 + per(x, 6, 15) * 36 })],
    [.26, c => { const R = rng(3); for (let i = 0; i < 60; i++) wrapDraw(R, c, R() * LW, 120, k => pine(k, 0, 760 + R() * 30, 90 + R() * 110, '#24508a', '#9cc8ea')); litHill(c, x => 755 + per(x, 14, 3) * 24, '#f0faff', '#9cc6e8', '#5a8fc4', { haze: '#4b80b6', k: 3 }); }],
    [.46, c => { const R = rng(4); for (let i = 0; i < 26; i++) wrapDraw(R, c, R() * LW, 220, k => pine(k, 0, 860 + R() * 20, 200 + R() * 190, '#122c5e', '#5f93c8')); litHill(c, x => 835 + per(x, 24, 3) * 22, '#c8e6fa', '#5b8fc6', '#24477f', { k: 3 }); }]
  ],
  forge: [
    [.05, c => { litHill(c, x => 620 - tri(x, 3, 3, 5) ** 1.8 * 380, '#8c3026', '#4c1a22', '#2a0f1a', { haze: '#c8441e', d: 330 }); const R = rng(8); for (let i = 0; i < 9; i++) wrapDraw(R, c, i * 228 + R() * 90, 100, k => { let x = 0, y = 400 + R() * 60; k.strokeStyle = '#ffb04a'; k.lineWidth = 4; k.shadowColor = '#ff5a1a'; k.shadowBlur = 18; k.beginPath(); k.moveTo(x, y); while (y < 660) { x += (R() - .5) * 34; y += 22; k.lineTo(x, y); } k.stroke(); }); }],
    [.14, c => { const R = rng(2); for (let i = 0; i < 12; i++) wrapDraw(R, c, i * 170 + R() * 60, 220, k => { const h = 260 + R() * 260, w = 34 + R() * 26, y = 800; k.fillStyle = lg(k, -w, 0, w, 0, '#2c0f18', '#4a1a20', [.64, '#a8443a'], [.8, '#5c2024'], '#1a0912'); k.fillRect(-w, y - h, w * 2, h); poly(k, [-w * 1.3, y - h, w * 1.3, y - h, w * .9, y - h - 30, 0, y - h - 130, -w * .9, y - h - 30]); for (let q = 0; q < 6; q++) if (R() < .7) { const wy = y - h + 40 + q * 46; drawGlow(k, 0, wy + 8, 34, '#ff7a2a', .55); k.fillStyle = '#ffc266'; k.beginPath(); k.arc(0, wy, 6, Math.PI, 0); k.rect(-6, wy, 12, 16); k.fill(); } }); litHill(c, x => 760 - tri(x, 6, 7, 3) * 60, '#5a2024', '#2a101a', '#180912', { haze: '#8a2a18', d: 160 }); }],
    [.28, c => { const R = rng(3); for (let i = 0; i < 9; i++) wrapDraw(R, c, i * 228 + R() * 100, 160, k => { k.strokeStyle = '#1a0b14'; k.lineWidth = 5; const l = 160 + R() * 330; for (let q = 0; q < l; q += 16) { k.beginPath(); k.ellipse(0, q, q / 16 % 2 ? 2 : 6, 9, 0, 0, TAU); k.stroke(); } k.fillStyle = '#1a0b14'; poly(k, [-26, l, 26, l, 16, l + 46, -16, l + 46]); drawGlow(k, 0, l, 80, '#ff8a3a', .8); }); litHill(c, x => 820 - tri(x, 16, 6, 4) ** 2 * 240, '#431a20', '#1c0b14', '#12070e', { haze: '#5c1c14', d: 160 }); }],
    [.48, c => litHill(c, x => 875 - tri(x, 26, 5, 4) ** 3 * 250, '#26101a', '#0e060c', '#0a0409', { d: 90 })]
  ]
};
let bgKept = null;
function getBG(name, scale = BS) {
  if (bgKept && bgKept.name === name && bgKept.scale >= scale) return bgKept;
  const th = THEMES[name], sky = mk(SW * scale, VH * scale), c = sky.getContext('2d'), R = rng(33); c.scale(scale, scale);
  c.fillStyle = lg(c, 0, 0, 0, VH, ...th.sky); c.fillRect(0, 0, SW, VH);
  for (let i = 0; i < th.stars; i++) { const x = R() * SW, y = R() * VH * .6, r = .5 + R() * 1.3; c.fillStyle = `rgba(255,255,255,${(.25 + R() * .7) * (1 - y / VH / .65)})`; ell(c, x, y, r, r); }
  if (th.sun) { const s = th.sun; c.globalCompositeOperation = 'lighter'; c.fillStyle = rg(c, s.x, s.y, 560, rgba(s.g, .62), [.25, rgba(s.g, .28)], [1, rgba(s.g, 0)]); c.fillRect(0, 0, SW, VH); c.globalCompositeOperation = 'source-over'; if (s.r) { c.fillStyle = rg(c, s.x, s.y, s.r, s.c, [.82, s.c], [1, rgba(s.c, 0)]); ell(c, s.x, s.y, s.r, s.r); if (name === 'forest' || name === 'ice') { c.fillStyle = 'rgba(120,170,190,.25)'; ell(c, s.x - s.r * .3, s.y - s.r * .2, s.r * .22, s.r * .2); ell(c, s.x + s.r * .25, s.y + s.r * .3, s.r * .28, s.r * .22); } } }
  const layers = LAYERS[name].map(([p, fn]) => { const cv = mk(LW * scale, LH * scale); const k = cv.getContext('2d', SOFT); k.scale(scale, scale); fn(k); return { cv, p }; });
  return { sky, layers, th, name, scale };
}
function useBG(name) { return bgKept = getBG(name); }
// where the painted sky sits when the view is wider or narrower than 16:9
const skyK = () => Math.max(1, VW / SW), skyX = () => (VW - SW * skyK()) / 2;
function drawBG(c, bg, cx, cy, maxY, t) {
  const th = bg.th; c.drawImage(bg.sky, skyX(), 0, SW * skyK(), VH * skyK());
  if (th.aurora) { c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingEnabled = true; c.drawImage(aurora(t), 0, 0, VW, 520); c.restore(); }
  bg.layers.forEach((l, i) => {
    const H = l.cv.height, tp = l.top === undefined ? l.top = topOf(l.cv) : l.top, ty = tp / H * LH; let x = -((cx * l.p + (th.weather === 'petals' ? t * (3 + i * 4) : 0)) % LW); if (x > 0) x -= LW;
    const y = VH - LH + 90 + (maxY - cy) * l.p * .8 - 90 * (1 - i / 6);
    for (; x < VW; x += LW) { c.drawImage(l.cv, 0, tp, l.cv.width, H - tp, x, y + ty, LW, LH - ty); if (y + LH < VH) { c.drawImage(l.cv, 0, l.cv.height - 2, l.cv.width, 2, x, y + LH - 1, LW, VH - y - LH + 2); } }
    if (y > 0 && bg.name !== 'desert' && bg.name !== 'ice' && bg.name !== 'sky' && l.p < .5) for (let q = -((cx * l.p) % LW); q < VW; q += LW) c.drawImage(l.cv, 0, 0, l.cv.width, 2, q, 0, LW, y + 1);
    c.fillStyle = lg(c, 0, VH * .35, 0, VH, rgba(th.fog, 0), rgba(th.fog, .17 - i * .035)); c.fillRect(0, VH * .35, VW, VH * .65);
  });
}
// the aurora is soft light, so it is painted small and enlarged once
let auC = null, auT = -1;
function aurora(t) {
  const w = Math.ceil(VW / 8); if (!auC || auC.width !== w) { auC = mk(w, 65); auT = -1; } if (Math.abs(t - auT) < .1) return auC; auT = t;
  const k = auC.getContext('2d', SOFT); k.setTransform(1, 0, 0, 1, 0, 0); k.globalAlpha = 1; k.globalCompositeOperation = 'source-over'; k.clearRect(0, 0, w, 65); k.setTransform(w / VW, 0, 0, 1 / 8, 0, 0); k.globalCompositeOperation = 'lighter';
  for (let b = 0; b < 3; b++) for (let x = 0; x < VW; x += 16) { const y = 120 + b * 46 + Math.sin(x * .004 + t * .25 + b * 2) * 60 + Math.sin(x * .011 - t * .4 + b) * 22, h = 150 + 60 * Math.sin(x * .009 + t * .3); k.globalAlpha = (.5 + .5 * Math.sin(x * .017 + t * .7 + b * 1.7)) * .17; k.drawImage(auroraStrip(b), x, y - h * .5, 16, h * 1.5); }
  return auC;
}
// first painted row of a layer, so its empty top is never drawn
function topOf(cv) { const k = cv.getContext('2d', SOFT), w = cv.width; for (let y = 0; y < cv.height; y += 32) { const n = Math.min(32, cv.height - y), d = new Uint32Array(k.getImageData(0, y, w, n).data.buffer); for (let i = 0; i < d.length; i++) if (d[i] >>> 24) return Math.max(0, y + (i / w | 0) - 1); } return 0; }
const aStrips = [];
function auroraStrip(b) { return aStrips[b] || (aStrips[b] = (() => { const c = mk(4, 128), x = c.getContext('2d'), col = ['#4dffb8', '#46d8ff', '#b37bff'][b]; x.fillStyle = lg(x, 0, 0, 0, 128, rgba(col, 0), [.6, rgba(col, .8)], [.8, rgba('#eaffff', .9)], [1, rgba(col, 0)]); x.fillRect(0, 0, 4, 128); return c; })()); }

/* ---------- terrain ---------- */
function makeTex(name, rs) {
  const S = 384, cv = mk(S * rs, S * rs), c = cv.getContext('2d', SOFT), th = THEMES[name], [a, b, d] = th.rock, R = rng(name.length * 7); c.scale(rs, rs);
  c.fillStyle = mix(a, b, .5); c.fillRect(0, 0, S, S);
  const W = (x, y, r, fn) => { for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) if (x + ox > -r && x + ox < S + r && y + oy > -r && y + oy < S + r) { c.save(); c.translate(x + ox, y + oy); fn(); c.restore(); } };
  if (th.tex === 'brick' || th.tex === 'marble') {
    const rows = th.tex === 'brick' ? 12 : 8, h = S / rows;
    for (let r = 0; r < rows; r++) { let x = (r % 2) * 30 + R() * 10; const st = x; while (x < st + S - 2) { let w = 44 + R() * 44; if (x + w > st + S - 34) w = st + S - x; const k = R(), v = R(), X = x, g = R(); W(X, r * h, 100, () => { const m = mix(a, b, k * .7), W2 = w / 2; c.fillStyle = rgba(d, .55); c.beginPath(); c.roundRect(.4, .8, w - .8, h - .6, 8); c.fill(); c.fillStyle = lg(c, 0, 0, 0, h, [0, mix(m, '#ffffff', .3)], [.35, m], [.75, mix(m, d, .3)], [1, mix(m, d, .62)]); c.beginPath(); c.roundRect(1.4, 1, w - 2.8, h - 3, 7.5); c.fill(); c.save(); c.clip(); c.translate(W2, h * .4); c.scale(W2, h * .6); c.fillStyle = rg(c, .2, -.25, 1, 'rgba(255,255,255,.26)', 'rgba(255,255,255,.07)', 'rgba(255,255,255,0)'); c.fillRect(-1, -1, 2, 2); c.restore(); c.fillStyle = 'rgba(255,255,255,.42)'; c.beginPath(); c.roundRect(w * .56, 4, w * .28, 2.8, 1.4); c.fill(); ell(c, w * .9, 5.6, 1.7, 1.3); c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.roundRect(7, h - 5.6, w - 14, 1.5, .7); c.fill();
        if (v < .1 && th.tex === 'brick') { c.strokeStyle = rgba(d, .55); c.lineWidth = 2; const q = w / 2; c.beginPath(); if (g < .5) { c.arc(q, h / 2, 7, 0, TAU); c.moveTo(q - 14, h / 2); c.lineTo(q - 9, h / 2); c.moveTo(q + 9, h / 2); c.lineTo(q + 14, h / 2); } else { c.moveTo(q - 14, h - 9); c.lineTo(q - 7, 9); c.lineTo(q, h - 9); c.lineTo(q + 7, 9); c.lineTo(q + 14, h - 9); } c.stroke(); }
        if (v > .9 && th.tex === 'marble') { c.strokeStyle = 'rgba(222,176,92,.85)'; c.lineWidth = 2; c.strokeRect(8, 9, w - 16, h - 18); }
        if (v > .6 && v < .74) { c.strokeStyle = rgba(d, .5); c.lineWidth = 1.2; c.beginPath(); c.moveTo(w * g, 2); c.lineTo(w * g + 7, h * .4); c.lineTo(w * g + 2, h * .7); c.stroke(); } }); x += w; } }
  } else if (th.tex === 'earth') {
    for (let i = 0; i < 90; i++) { const x = R() * S, y = R() * S, r = 7 + R() * 21, k = R(), o = R() * 3; W(x, y, 40, () => { c.rotate(o); c.fillStyle = 'rgba(0,0,0,.25)'; c.rotate(-o * .85); ell(c, 1, 4, r * 1.06, r * .82); const m = mix(a, '#8a9a8c', k * .6); orb(c, 0, 0, r, r * .8, mix(m, '#e8fff0', .4), mix(m, b, .35), d, .22); }); }
    c.lineCap = 'round'; for (let i = 0; i < 14; i++) { const x = R() * S, y = R() * S, q = R() * 50 - 25, w = 1.5 + R() * 3; W(x, y, 90, () => { c.strokeStyle = 'rgba(94,70,52,.75)'; c.lineWidth = w; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(q, 20, -q, 40, q * .6, 76); c.stroke(); }); }
  } else if (th.tex === 'facet' || th.tex === 'ice') {
    const n = 8, q = S / n, P = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P.push([(i + (R() - .5) * .75) * q, (j + (R() - .5) * .75) * q]);
    const at = (i, j) => { const [x, y] = P[((j % n) + n) % n * n + ((i % n) + n) % n]; return [x + Math.floor(i / n) * S, y + Math.floor(j / n) * S]; };
    for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) for (let s = 0; s < 2; s++) { const p0 = at(i, j), p1 = at(i + 1, j), p2 = at(i, j + 1), p3 = at(i + 1, j + 1), f = s ? [...p1, ...p3, ...p2] : [...p0, ...p1, ...p2], k = hash((i + n) % n, (j + n) % n, s + 3); c.fillStyle = mix(mix(a, d, k * .75), '#ffffff', s ? 0 : .07); poly(c, f); c.strokeStyle = c.fillStyle; c.lineWidth = .8; c.stroke(); const gx = (f[0] + f[2] + f[4]) / 3, gy = (f[1] + f[3] + f[5]) / 3; c.fillStyle = rg(c, gx + 5, gy - 8, q * .62, rgba(mix(a, '#ffffff', .5), .34), rgba(a, 0)); poly(c, f); c.strokeStyle = rgba(mix(th.cap[0], '#ffffff', .3), k > .6 ? .4 : .13); c.lineWidth = k > .6 ? 1.8 : 1.2; c.beginPath(); c.moveTo(f[0], f[1] + 1); c.lineTo(f[2], f[3] + 1); c.stroke(); }
    if (th.tex === 'ice') for (let i = 0; i < 26; i++) { const x = R() * S, y = R() * S, l = 14 + R() * 40; W(x, y, 70, () => { c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1 + R() * 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(l * .7, -l); c.stroke(); }); }
  } else { // basalt columns with magma veins
    for (let i = 0; i < 12; i++) { let y = -R() * 60; const x = i * 32; while (y < S) { const h = 40 + R() * 60, k = R(), Y = y; W(x, Y, 120, () => { const m = mix(a, b, k); c.fillStyle = d; c.fillRect(0, 0, 32, h); c.fillStyle = lg(c, 0, 0, 32, 0, [0, mix(m, d, .5)], [.25, m], [.62, mix(m, '#ffd8c8', .24)], [.8, m], [1, d]); c.beginPath(); c.roundRect(1, 1, 30, h - 2.4, 8); c.fill(); c.fillStyle = lg(c, 0, h * .5, 0, h, rgba(d, 0), rgba(d, .7)); c.fill(); c.fillStyle = 'rgba(255,214,196,.3)'; c.beginPath(); c.roundRect(14, 4, 11, 2.8, 1.4); c.fill(); }); y += h; } }
    for (let i = 0; i < 9; i++) { const x = R() * S, y = R() * S, pts = [0, 0]; let px = 0, py = 0; for (let j = 0; j < 5; j++) pts.push(px += (R() - .5) * 26, py += 9 + R() * 8); W(x, y, 90, () => { for (const [w, col] of [[7, 'rgba(255,80,20,.18)'], [3, 'rgba(255,110,30,.7)'], [1.2, '#ffd27a']]) { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 0); for (let j = 2; j < pts.length; j += 2) c.lineTo(pts[j], pts[j + 1]); c.stroke(); } }); }
  }
  for (let i = 0; i < 500; i++) { c.fillStyle = R() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; const s = .8 + R() * 1.8; c.fillRect(R() * S, R() * S, s, s); }
  return cv;
}

function decorate(L, name) { // scenery props, seeded from the map
  const out = [], G = new Grid(L), busy = new Set(); for (const e of L.ents) for (let q = -1; q <= 1; q++) if (e.k !== 'spark') busy.add((e.x / T | 0) + q); for (const s of L.signs) busy.add(s.x / T | 0); for (const s of L.springs) busy.add(s.x / T | 0);
  for (let x = 1; x < L.w - 1; x++) for (let y = 2; y < L.h; y++) {
    if (!G.solid(x, y) || G.at(x, y - 1) !== AIR || !G.solid(x + 1, y) || !G.solid(x - 1, y) || G.at(x, y) === CRACK || G.at(x, y - 2) !== AIR) continue;
    const h = hash(x, y, 5); if (h < (busy.has(x) ? .12 : .42)) out.push({ x: x * T + 24 + (hash(x, y, 6) - .5) * 30, y: y * T, s: .7 + hash(x, y, 7) * .7, k: hash(x, y, 8), id: x * 31 + y, open: G.at(x, y - 5) === AIR && G.at(x, y - 3) === AIR });
  }
  return out;
}
function drawDecor(c, d, name) {
  const { x, y, s, k } = d; c.save(); c.translate(x, y + 3); c.scale(s, s); c.lineCap = 'round'; const R = rng(d.id), shade = w => { c.fillStyle = 'rgba(10,6,24,.22)'; ell(c, 0, -1, w, w * .16); };
  const column = (h, hi, mid, lo, w = 11) => { c.fillStyle = lg(c, -w, 0, w, 0, [0, mix(mid, lo, .6)], [.25, mid], [.62, hi], [.8, mid], [1, lo]); c.fillRect(-w, -h, w * 2, h); c.fillStyle = rgba(lo, .4); for (const q of [-.55, -.1, .72]) { c.beginPath(); c.roundRect(q * w, -h + 8, 2, h - 18, 1); c.fill(); } tube(c, -w - 1, -h, 0, -h + 1.5, w + 1, -h, 9, hi, mid, lo); tube(c, -w - 2, -5, 0, -3.5, w + 2, -5, 10, hi, mid, lo); };
  if (name === 'desert') {
    if (k < .22 && d.open) { c.scale(1 / s, 1 / s); palm(c, 0, 0, 150 + R() * 90, '#5f4a34', '#9cc25c', d.id); }
    else if (k < .45) { const g = ['#dcf59c', '#6aa65a', '#1f4f40']; shade(26); tube(c, -20, -34, -20, -19, -6, -19, 11, ...g); tube(c, 19, -42, 20, -23, 6, -23, 11, ...g); tube(c, 0, -5, 0, -28, 0, -46, 18, ...g); c.strokeStyle = 'rgba(20,70,50,.4)'; c.lineWidth = 1.2; for (const q of [-4, 1]) { c.beginPath(); c.moveTo(q, -48); c.lineTo(q, -4); c.stroke(); } for (const [a, b] of [[-5, -54], [5, -54], [0, -57]]) orb(c, a, b, 4.4, 3.8, '#ffe0e4', '#ff7088', '#a82850', .3); }
    else if (k < .62) { shade(22); column(36 + R() * 42, '#ffd8a4', '#d08a58', '#6c3434', 13); }
    else { for (let i = 0; i < 9; i++) { const a = -1.57 + (R() - .5) * 1.7, l = 14 + R() * 20, g = R() < .5; tube(c, 0, 0, Math.cos(a) * l * .4, -l * .7, Math.cos(a) * l, Math.sin(a) * l, 3.6, '#ffeaa8', g ? '#d9b45f' : '#b98a48', '#7c5230'); } }
  } else if (name === 'forest') {
    if (k < .4) for (const i of [0, 8, 1, 7, 2, 6, 3, 5, 4]) { const a = -1.57 + (i - 4) * .3, l = 34 + R() * 26, ex = Math.cos(a) * l, ey = Math.sin(a) * l * .8, g = i % 2 ? ['#a8f0a0', '#38a066', '#0f4a3e'] : ['#7fd894', '#267c58', '#0c3c36']; for (let j = 8; j > 1; j--) { const t = j / 9, px = ex * t * (.8 * (1 - t) + t), py = ey * (2.4 * t * (1 - t) + t * t), r = 6.4 * (1.25 - t); orb(c, px + r * .7, py + r * .4, r, r * .5, ...g, 0, .7); orb(c, px - r * .7, py + r * .4, r, r * .5, ...g, 0, -.7); } tube(c, 0, 0, ex * .4, ey * 1.2, ex, ey, 2.6, ...g); }
    else if (k < .72) for (let i = 0; i < 3; i++) { const px = (i - 1) * 15, h = 18 + R() * 26, col = ['#5ff0d4', '#ffc85e', '#b888ff'][(d.id + i) % 3], dk = mix(col, '#10304a', .65); tube(c, px * .4, 0, px, -h * .5, px, -h, 6, '#fffbe8', '#cfd8b8', '#5f7a68'); drawGlow(c, px, -h, 26, col, .55); c.fillStyle = rg(c, px + 4, -h - 9, 19, mix(col, '#ffffff', .7), col, dk); c.beginPath(); c.moveTo(px - 13, -h + 1); c.bezierCurveTo(px - 13, -h - 18, px + 13, -h - 18, px + 13, -h + 1); c.quadraticCurveTo(px, -h + 6, px - 13, -h + 1); c.fill(); for (const [a, b, r] of [[-5, -5, 2.4], [3, -9, 2.8], [8, -3, 1.8]]) orb(c, px + a, -h + b, r, r * .85, '#ffffff', '#f4ffe8', mix(col, '#ffffff', .4)); }
    else { shade(32); orb(c, 15, -8, 17, 12, '#b8cabc', '#5b7068', '#1b2b2e'); orb(c, -5, -13, 25, 18, '#c4d6c8', '#64796e', '#1d2e30', .25); for (const [a, b, r] of [[-20, -21, 7], [-11, -27, 9], [1, -29, 9], [11, -23, 7]]) orb(c, a, b, r, r * .62, '#c4f59a', '#58b45c', '#1c6248'); }
  } else if (name === 'cave') { const col = ['#58e0ff', '#b57dff', '#ff86d4'][d.id % 3]; if (k < .62) { drawGlow(c, 0, -20, 70, col, .45); for (const i of [0, 4, 1, 3, 2]) crystal(c, (i - 2) * 9, 3, 22 + R() * 38, 12 + R() * 7, (i - 2) * .27, col, '#34296e'); } else { shade(20); const g = ['#a89ae8', '#54488e', '#1b1440']; cone(c, 9, 2, 9, 26 + R() * 10, 1, ...g); cone(c, -4, 2, 13, 46 + R() * 24, 1, ...g); } }
  else if (name === 'sky') {
    if (k < .3) { shade(30); leaves(c, 0, -18, 30, 16, '#c4ee86', '#3f9a72', d.id, 24); for (let i = 0; i < 7; i++) orb(c, (R() - .5) * 60, -10 - R() * 32, 4, 4, '#ffffff', '#ff9db8', '#c84878', .4); }
    else if (k < .48) { shade(20); column(60 + R() * 50, '#ffffff', '#e4d2cc', '#8c749a', 11); }
    else for (let i = 0; i < 5; i++) { const px = (i - 2) * 10, h = 14 + R() * 18, col = ['#ffffff', '#ffa0bc', '#ffd95e', '#b890ff'][(d.id + i) % 4]; tube(c, px * .6, 2, px * .8, -h * .5, px, -h, 3.2, '#c8f0a0', '#4fa268', '#1e5c48'); for (let j = 0; j < 5; j++) orb(c, px + Math.cos(j * 1.257 - .3) * 4.8, -h + Math.sin(j * 1.257 - .3) * 4.8, 3.8, 3.8, '#ffffff', col, mix(col, '#7a3a8a', .45)); orb(c, px, -h, 3, 3, '#fff6c0', '#ffc23a', '#b8701c', .5); }
  } else if (name === 'ice') { if (k < .4 && d.open) { c.scale(1 / s, 1 / s); shade(26); pine(c, 0, 0, 110 + R() * 100, '#2c5c86', '#e8f4ff'); } else if (k < .7) for (const i of [0, 3, 1, 2]) crystal(c, (i - 1.5) * 11, 3, 18 + R() * 30, 13, (i - 1.5) * .26, '#dff6ff', '#5f9ad0'); else { const g = ['#ffffff', '#e2f0fc', '#7fa8d8']; orb(c, -18, -5, 18, 11, ...g); orb(c, 19, -4, 15, 9, ...g); orb(c, 1, -9, 23, 16, ...g, .5); } }
  else { if (k < .4) { shade(20); column(44 + R() * 56, '#b0908c', '#5a4248', '#170e16', 12); } else if (k < .7) { const g = ['#b09aa0', '#54424a', '#1a1118']; tube(c, -12, -56, -13, -38, 0, -36, 5, ...g); tube(c, 12, -56, 13, -38, 0, -36, 5, ...g); tube(c, 0, -2, 0, -30, 0, -54, 6.4, ...g); orb(c, 0, -2, 13, 5, ...g, .3); orb(c, 0, -34, 5, 5, ...GOLD, .5); for (const q of [-12, 0, 12]) { orb(c, q, -56, 5, 3, ...GOLD); drawGlow(c, q, -63, 18, '#ff8a3a', .8); orb(c, q, -63, 3.2, 6.4, '#ffffff', '#ffd880', '#ff8a2a'); } } else { shade(28); const g = ['#8c7078', '#40303a', '#120a12']; orb(c, -14, -7, 14, 11, ...g, .15); orb(c, 14, -6, 13, 9, ...g, .15); orb(c, 2, -14, 15, 13, ...g, .2); c.strokeStyle = '#ff8a3a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-4, -20); c.lineTo(1, -13); c.lineTo(-2, -7); c.stroke(); } }
  c.restore();
}

const CH = 10;
class Terrain {
  constructor(L, name, rs = RS) { this.rs = rs; this.G = new Grid(L); this.name = name; this.th = THEMES[name]; this.tex = makeTex(name, rs); this.decor = decorate(L, name); this.cache = new Map(); }
  invalidate(tx, ty) { for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) this.cache.delete(Math.floor((tx + a) / CH) + ',' + Math.floor((ty + b) / CH)); }
  chunk(cx, cy) { const k = cx + ',' + cy; let v = this.cache.get(k); if (v === undefined) { v = this.render(cx, cy); if (this.cache.size > 36) this.cache.delete(this.cache.keys().next().value); } else this.cache.delete(k); this.cache.set(k, v); return v; }
  render(cx, cy) {
    const G = this.G, x0 = cx * CH, y0 = cy * CH, px = CH * T, th = this.th, name = this.name, solid = (x, y) => y >= G.h ? G.solid(x, G.h - 1) : G.solid(x, y);
    const dec = this.decor.filter(d => d.x > x0 * T - 190 && d.x < x0 * T + px + 190 && d.y > y0 * T - 10 && d.y - 260 < y0 * T + px); let any = dec.length > 0;
    for (let y = y0 - 1; y <= y0 + CH && !any; y++) for (let x = x0 - 1; x <= x0 + CH; x++) { const v = G.at(x, y); if (x >= 0 && x < G.w && v && v !== LIQUID) { any = true; break; } }
    if (!any) return null;
    const rs = this.rs, cv = mk(px * rs, px * rs), c = cv.getContext('2d', SOFT); c.scale(rs, rs); c.translate(-x0 * T, -y0 * T);
    for (const d of dec) drawDecor(c, d, name);
    const path = new Path2D(), cast = new Path2D(); let n = 0;
    for (let y = y0 - 1; y <= y0 + CH; y++) for (let x = x0 - 1; x <= x0 + CH; x++) if (solid(x, y)) { n++; const u = solid(x, y - 1), dn = solid(x, y + 1), l = solid(x - 1, y), r = solid(x + 1, y), q = 13; path.roundRect(x * T, y * T, T, T, [!u && !l ? q : 0, !u && !r ? q : 0, !dn && !r ? q : 0, !dn && !l ? q : 0]); if (x >= 0 && x < G.w) cast.roundRect(x * T + (l ? 0 : 2), y * T + (u ? 0 : 2), T - (l ? 0 : 2) - (r ? 0 : 2), T - (u ? 0 : 2) - (dn ? 0 : 2), [!u && !l ? q : 0, !u && !r ? q : 0, !dn && !r ? q : 0, !dn && !l ? q : 0]); }
    if (n) {
      c.save(); c.shadowColor = 'rgba(8,4,22,.5)'; c.shadowBlur = 16 * rs; c.shadowOffsetX = -3 * rs; c.shadowOffsetY = 7 * rs; c.fillStyle = th.rock[2]; c.fill(cast); c.restore();
      c.save(); c.clip(path);
      const pat = c.createPattern(this.tex, 'repeat'); pat.setTransform(new DOMMatrix().scale(1 / rs)); c.fillStyle = pat; c.fillRect(x0 * T - T, y0 * T - T, px + 2 * T, px + 2 * T);
      // depth shading, one texel per tile, smoothed
      const P = 2, dn = CH + P * 2, dc = mk(dn, dn), dx = dc.getContext('2d'); const col = th.rock[2];
      for (let j = 0; j < dn; j++) for (let i = 0; i < dn; i++) { const x = x0 + i - P, y = y0 + j - P; let d = 5; for (let r = 1; r < 5 && d === 5; r++) for (let q = -r; q <= r; q++) if (!solid(x + q, y - r) || !solid(x + q, y + r) || !solid(x - r, y + q) || !solid(x + r, y + q)) { d = r; break; } dx.fillStyle = rgba(col, clamp((d - 1) * .24, 0, .93)); dx.fillRect(i, j, 1, 1); }
      c.imageSmoothingEnabled = true; c.drawImage(dc, (x0 - P) * T, (y0 - P) * T, dn * T, dn * T);
      for (let y = y0 - 1; y <= y0 + CH; y++) for (let x = x0 - 1; x <= x0 + CH; x++) if (solid(x, y)) { const X = x * T, Y = y * T;
        const lit = mix(th.rock[0], '#ffffff', .45), side = (sx, from, stops) => { c.fillStyle = lg(c, from, 0, from + 26, 0, ...stops); const n = 12, up = solid(x + sx, y - 1), dn = solid(x + sx, y + 1); for (let i = 0; i < n; i++) { c.globalAlpha = dn && y < G.h ? 1 - i / n * .9 : 1; c.fillRect(from, Y + i * T / n, 26, T / n); } c.globalAlpha = 1; };
        if (!solid(x - 1, y)) side(-1, X, [[0, rgba(col, .5)], [.2, rgba(lit, .1)], [.42, rgba(lit, .36)], [1, rgba(lit, 0)]]);
        if (!solid(x + 1, y)) side(1, X + T - 26, [[0, rgba(col, 0)], [.45, rgba(lit, .16)], [.7, rgba(col, .2)], [1, rgba(col, .75)]]);
        if (!solid(x, y + 1)) { c.fillStyle = lg(c, 0, Y + 22, 0, Y + T, rgba(col, 0), rgba(col, .75)); c.fillRect(X, Y + 22, T, 26); }
        if (!solid(x, y - 1)) { c.fillStyle = lg(c, 0, Y, 0, Y + 34, rgba(col, .5), rgba(col, 0)); c.fillRect(X, Y, T, 34); }
        if (G.at(x, y) === CRACK) { c.fillStyle = 'rgba(255,225,170,.16)'; c.fillRect(X, Y, T, T); c.strokeStyle = rgba(col, .95); c.lineWidth = 3; c.lineJoin = 'round'; const h = i => hash(x, y, i) * T; c.beginPath(); c.moveTo(X + h(1), Y); c.lineTo(X + 24, Y + 20); c.lineTo(X, Y + h(2)); c.moveTo(X + 24, Y + 20); c.lineTo(X + 30, Y + 32); c.lineTo(X + h(3), Y + T); c.moveTo(X + 30, Y + 32); c.lineTo(X + T, Y + h(4)); c.stroke(); c.strokeStyle = rgba(th.glow, .75); c.lineWidth = 1.2; c.stroke(); }
      }
      c.restore();
      for (let y = y0 - 1; y <= y0 + CH; y++) for (let x = x0 - 1; x <= x0 + CH; x++) if (solid(x, y) && !solid(x, y - 1) && y < G.h) this.cap(c, x, y, solid(x - 1, y), solid(x + 1, y));
    }
    for (let y = y0 - 1; y <= y0 + CH; y++) for (let x = x0 - 1; x <= x0 + CH; x++) { const v = G.at(x, y); if (x < 0 || x >= G.w) continue; if (v === PLANK) this.plank(c, x, y, G.at(x - 1, y) !== PLANK, G.at(x + 1, y) !== PLANK); if (v === SPIKE) this.spike(c, x, y); }
    return cv;
  }
  cap(c, x, y, l, r) { // a thick soft topping with rounded lobes, like icing
    const X = x * T, Y = y * T, [a, b, d] = this.th.cap, nm = this.name, amp = { desert: 9, forest: 13, cave: 7, sky: 12, ice: 14, forge: 5 }[nm], base = { desert: 13, forest: 13, cave: 9, sky: 13, ice: 15, forge: 9 }[nm], n = nm === 'forge' ? 2 : 3, w = T / n;
    const x0 = l ? X : X - 6, x1 = r ? X + T : X + T + 6, lobe = i => base + amp * (.3 + .7 * hash(x, i, 21)), hi = mix(a, '#ffffff', .45), bot = Y + base + amp;
    const shape = o => { c.beginPath(); if (l) c.moveTo(x0, Y - 1); else { c.moveTo(x0, Y + 9); c.quadraticCurveTo(x0, Y - 1, x0 + 11, Y - 1); } if (r) c.lineTo(x1, Y - 1); else { c.lineTo(x1 - 11, Y - 1); c.quadraticCurveTo(x1, Y - 1, x1, Y + 9); } c.lineTo(x1, Y + base * .7 + o); for (let i = n - 1; i >= 0; i--) { const A = i === n - 1 ? x1 : X + (i + 1) * w, B = i === 0 ? x0 : X + i * w, q = Y + lobe(i) * 1.12 + o; c.bezierCurveTo(A - 1, q, B + 1, q, B, Y + base * .7 + o); } c.closePath(); };
    c.fillStyle = rgba(this.th.rock[2], .28); shape(8); c.fill(); shape(4); c.fill(); c.fillStyle = lg(c, 0, Y - 1, 0, bot, [0, mix(a, b, .25)], [.22, hi], [.5, mix(a, b, .5)], [.8, b], [1, d]); shape(0); c.fill();
    c.save(); shape(0); c.clip(); for (let i = 0; i < n; i++) { const m = X + (i + .5) * w, q = Y + lobe(i); c.fillStyle = rg(c, m + w * .14, q - w * .62, w * .72, [0, rgba(hi, .75)], [.5, rgba(a, .25)], [1, rgba(a, 0)]); c.fillRect(m - w * .5, q - w * 1.1, w, w * 1.2); c.strokeStyle = rgba(d, .5); c.lineWidth = 1.6; c.beginPath(); c.moveTo(m - w * .44, Y + base * .78); c.bezierCurveTo(m - w * .4, q * 1.0 - 1, m + w * .4, q - 1, m + w * .44, Y + base * .78); c.stroke(); } c.restore();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.roundRect(l ? X : X + 5, Y + 1.6, T - (l ? 0 : 5) - (r ? 0 : 5), 2.6, l && r ? 0 : 1.3); c.fill(); const g = hash(x, y, 31); if (g < .6) { c.fillStyle = 'rgba(255,255,255,.5)'; ell(c, X + 12 + g * 34, Y + 8.4, 5.4, 1.7); }
    if (nm === 'ice') for (let i = 0; i < n; i++) if (hash(x, i, y) < .4) { const m = X + (i + .5) * w, h = 12 + hash(x, i, 9) * 16; c.save(); c.translate(m, Y + lobe(i) - 4); c.scale(1, -1); cone(c, 0, 0, 4.6, h, 0, '#ffffff', '#c8e8ff', '#6aa4dc'); c.restore(); }
    if (nm === 'forge' && hash(x, y, 2) < .5) { c.fillStyle = '#ff9a4a'; c.beginPath(); c.roundRect(X + 8, Y + 6, 24, 2.4, 1.2); c.fill(); }
  }
  plank(c, x, y, le, re) {
    const X = x * T, Y = y * T, [a, g] = this.th.plank, x0 = X + (le ? 1 : 0), w = T - (le ? 1 : 0) - (re ? 1 : 0); c.fillStyle = 'rgba(8,4,18,.22)'; c.beginPath(); c.roundRect(x0, Y + 12, w, 12, [le ? 7 : 0, re ? 7 : 0, re ? 7 : 0, le ? 7 : 0]); c.fill();
    c.fillStyle = lg(c, 0, Y, 0, Y + 19, [0, mix(a, g, .35)], [.26, mix(a, '#ffffff', .5)], [.55, a], [.92, mix(a, '#0a0614', .6)], [1, mix(a, '#0a0614', .35)]); c.beginPath(); c.roundRect(x0, Y, w, 19, [le ? 9 : 0, re ? 9 : 0, re ? 9 : 0, le ? 9 : 0]); c.fill();
    c.fillStyle = lg(c, 0, Y - 1, 0, Y + 6, mix(g, '#ffffff', .6), g, mix(g, a, .6)); c.beginPath(); c.roundRect(x0 + (le ? 4 : 0), Y - 1, w - (le ? 4 : 0) - (re ? 4 : 0), 6.4, [le ? 3 : 0, re ? 3 : 0, re ? 3 : 0, le ? 3 : 0]); c.fill(); for (const q of [12, 36]) orb(c, X + q, Y + 11.6, 3, 2.8, mix(g, '#ffffff', .6), g, mix(g, '#1a0c24', .6), .5);
    if (le || re) { const q = le ? X + 11 : X + T - 11; c.save(); c.translate(q, Y + 17); c.scale(1, -1); cone(c, 0, 0, 7, 14, 0, mix(a, '#ffffff', .45), a, mix(a, '#0a0614', .6)); c.restore(); orb(c, q, Y + 20, 3.2, 3.2, mix(g, '#ffffff', .6), g, mix(g, '#1a0c24', .6), .5); }
  }
  spike(c, x, y) {
    const X = x * T, Y = (y + 1) * T, n = this.name, [hi, mid, lo] = { desert: ['#fff4dc', '#e0a27c', '#6e3440'], forest: ['#fbeaff', '#b274dc', '#3c1a58'], cave: ['#ffffff', '#9c84f0', '#3a2494'], sky: ['#ffffff', '#cfc6ec', '#776ca8'], ice: ['#ffffff', '#a4d4f8', '#3a78bc'], forge: ['#ffe4c0', '#d07848', '#3a1418'] }[n];
    for (const i of [0, 2, 1, 3]) cone(c, X + 6 + i * 12, Y + 1, 7.4, 25 + hash(x, i, 1) * 13, (hash(x, i, 2) - .5) * 8, hi, mid, lo);
  }
  draw(c, cx, cy) { const px = CH * T; for (let j = Math.floor(cy / px); j <= Math.floor((cy + VH) / px); j++) for (let i = Math.floor(cx / px); i <= Math.floor((cx + VW) / px); i++) { const k = this.chunk(i, j); if (k) c.drawImage(k, i * px, j * px, px, px); } }
  prefetch(cx, cy, dir) { const px = CH * T, i = Math.floor((cx + (dir > 0 ? VW + 260 : -260)) / px); for (let j = Math.floor(cy / px); j <= Math.floor((cy + VH) / px); j++) if (!this.cache.has(i + ',' + j)) { this.chunk(i, j); return; } }
  // living details: swaying grass + liquid surface
  live(c, cx, cy, t, px, py) {
    const G = this.G, x0 = Math.floor(cx / T), x1 = Math.ceil((cx + VW) / T), y0 = Math.max(0, Math.floor(cy / T)), y1 = Math.min(G.h - 1, Math.ceil((cy + VH) / T)), n = this.name;
    const B = { forest: ['#5fd070', '#2c8a58', 6, 17], sky: ['#c6ee7c', '#5fb866', 5, 13], desert: ['#e0b65f', '#a87c46', 1, 15], cave: ['#7ff0ff', '#5a6ad8', 1, 10] }[n];
    if (B) { c.lineCap = 'round'; for (const pass of [0, 1]) { c.strokeStyle = B[pass]; c.lineWidth = 3.4; c.beginPath(); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (G.at(x, y) === ROCK && x >= 0 && x < G.w && y > 0 && G.at(x, y - 1) === AIR) for (let i = pass; i < B[2] + 1; i += 2) { if (B[2] < 3 && hash(x, i, y) > .4) continue; const bx = (x + hash(x, i, 11)) * T, by = y * T + 1, h = B[3] * (.5 + hash(x, i, 12)), dd = bx - px, near = Math.abs(by - py) < 30 && Math.abs(dd) < 34 ? (dd > 0 ? 1 : -1) * (34 - Math.abs(dd)) * .32 : 0, sw = Math.sin(t * 1.8 + bx * .021) * 3.2 + near; c.moveTo(bx, by); c.quadraticCurveTo(bx + sw * .3, by - h * .6, bx + sw, by - h + Math.abs(near) * .5); } c.stroke(); } }
    const [a, b, hi] = this.th.liq;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (G.at(x, y) === LIQUID && G.at(x, y - 1) !== LIQUID && (x === x0 || G.at(x - 1, y) !== LIQUID)) {
      let e = x; while (e <= x1 && G.at(e, y) === LIQUID) e++; const X = x * T, W = (e - x) * T, Y = y * T + 12, w = q => Math.sin(q * .03 + t * 2) * 3.4 + Math.sin(q * .071 - t * 2.9) * 2;
      c.fillStyle = lg(c, 0, Y - 6, 0, G.h * T + 80, rgba(a, n === 'forge' ? .98 : .82), rgba(b, .97)); c.beginPath(); c.moveTo(X, G.h * T + 300); for (let q = X; q <= X + W; q += 8) c.lineTo(q, Y + w(q)); c.lineTo(X + W, G.h * T + 300); c.fill();
      for (const [lw, al, o] of [[16, .16, 8], [9, .26, 4.5], [4, .95, 1]]) { c.strokeStyle = rgba(hi, al); c.lineWidth = lw; c.beginPath(); for (let q = X; q <= X + W; q += 8) q === X ? c.moveTo(q, Y + w(q) + o) : c.lineTo(q, Y + w(q) + o); c.stroke(); }
      c.strokeStyle = rgba(hi, .4); c.lineWidth = 2; for (let i = 0; i < W / 40; i++) { const q = X + ((hash(x, i) * W + t * 14) % Math.max(1, W - 34)), yy = Y + 16 + hash(x, i, 3) * 50; c.globalAlpha = .4 + .4 * Math.sin(t * 2 + i); c.beginPath(); c.moveTo(q, yy); c.quadraticCurveTo(q + 14, yy - 3, q + 30, yy); c.stroke(); } c.globalAlpha = 1;
    }
  }
}

/* ---------- the hero: Siraj, a young lamplighter, shaded like a glossy figure ---------- */
// rounded volume: key light upper front, dark core, warm bounce along the lower edge
function orb(c, x, y, rx, ry, hi, mid, lo, gloss = 0, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(rx, ry); c.fillStyle = rg(c, .3, -.4, 1.55, [0, hi], [.38, mix(hi, mid, .7)], [.62, mid], [.9, lo], [1, mix(lo, mid, .35)]); c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill();
  if (gloss) { c.fillStyle = `rgba(255,255,255,${gloss})`; ell(c, .32, -.5, .27, .15, .5); } c.restore();
}
// rounded limb: stacked strokes from shadow to highlight
function tube(c, x0, y0, qx, qy, x1, y1, w, hi, mid, lo) {
  for (const [k, col, o] of [[1, lo, 0], [.8, mix(lo, mid, .6), .05], [.6, mid, .1], [.34, mix(mid, hi, .6), .16], [.13, hi, .2]]) { const d = w * o; c.strokeStyle = col; c.lineWidth = w * k; c.beginPath(); c.moveTo(x0 + d, y0 - d); c.quadraticCurveTo(qx + d, qy - d, x1 + d, y1 - d); c.stroke(); }
}
// Parts are painted once per pose and kept as sprites; only their placement changes from frame to frame.
function drawHero(c, f, t) { // f: x,y,face,anim,ph,sx,sy,ear(hair bounce),blink,lamp,hurt,power
  c.save(); c.translate(f.x, f.y); c.scale(f.face, 1);
  if (f.rot) { c.translate(0, -28); c.rotate(f.rot); c.translate(0, 28); }
  c.scale(f.sx, f.sy); c.lineCap = 'round'; c.lineJoin = 'round';
  const skin = ['#ffd0a0', '#d08f60', '#84472f'], skinB = ['#c98a60', '#a0623f', '#5e2f25'], cloth = ['#ffffff', '#efdfc8', '#a48a96'], clothB = ['#d8c6bd', '#b7a09f', '#75606f'], tun = ['#ffe07a', '#f39a26', '#a24a1c'], tunB = ['#d98a35', '#b9621f', '#73311c'], boot = ['#b9707a', '#6b3a4c', '#2f172c'], bootB = ['#7a4555', '#4a2739', '#241124'], hair = ['#8a5c70', '#3a2236', '#170c1c'], teal = ['#a8fff2', '#23c4b6', '#0a6a70'], gold = ['#fff3b8', '#f5b93c', '#94591c'], ink = '#22132a';
  const A = f.anim, run = A === 'run', turn = (v, n) => ((Math.round(v / TAU * n) % n) + n) % n, pq = run ? turn(f.ph, 32) : turn(t * 2.6, 16), ph = run ? pq / 32 * TAU : f.ph, pose = A + pq, bob = run ? Math.abs(Math.sin(ph)) * 3 : Math.sin(pq / 16 * TAU) * .7, lean = run ? .13 : A === 'dash' ? .5 : A === 'fall' ? -.07 : 0;
  const leg = (c, hx, off, back) => {
    let fx, fy, ft = 0; if (run) { fx = Math.sin(ph + off) * 14; fy = -Math.max(0, Math.cos(ph + off)) * 11; ft = -Math.sin(ph + off) * .3 + (fy < -3 ? .4 : 0); } else if (A === 'jump') { fx = back ? -10 : 8; fy = back ? -1 : -9; ft = back ? .5 : -.1; } else if (A === 'fall') { fx = back ? -8 : 8; fy = back ? -5 : -2; } else if (A === 'dash') { fx = back ? -18 : -11; fy = -7; ft = .6; } else if (A === 'wall') { fx = back ? 4 : 10; fy = back ? 0 : -9; } else { fx = back ? -6 : 6; fy = 0; }
    const hy = -17 - bob * .6; tube(c, hx, hy, hx + (fx - hx) * .5 + 3, (hy + fy) / 2 - 3, fx, fy - 9, 11.5, ...(back ? clothB : cloth));
    c.save(); c.translate(fx, fy - 5); c.rotate(ft); const [h, m, l] = back ? bootB : boot;
    c.fillStyle = rg(c, 5, -4, 17, h, m, l); c.beginPath(); c.moveTo(-6, -4); c.bezierCurveTo(-7.5, 1, -7, 5, -5, 5); c.lineTo(11, 5); c.bezierCurveTo(15, 4, 13.5, -4, 6.5, -4.6); c.closePath(); c.fill(); c.fillStyle = l; c.beginPath(); c.roundRect(-6, 3.2, 19, 2.2, 1); c.fill();
    if (!back) { c.fillStyle = 'rgba(255,255,255,.5)'; ell(c, 8, -1.6, 2.6, 1.1, .35); } tube(c, -5, -5, 0, -4.2, 5.4, -5, 3.6, ...(back ? tunB : gold)); c.restore();
  };
  const armA = run ? Math.sin(ph) * 1.05 : A === 'jump' ? -2.2 : A === 'fall' ? -2.4 + Math.sin(t * 22) * .2 : A === 'dash' ? 1.5 : A === 'wall' ? -1.7 : .1 + Math.sin(t * 2.6) * .06;
  const arm = (ang, back) => { c.save(); c.translate((back ? 9 : -8) + lean * 14, -29 - bob); c.rotate(-ang); sprite(c, back ? 'hArmB' : 'hArm', -10, -8, 24, 34, c => { const s = back ? skinB : skin; tube(c, 0, 7, 1, 9, 2, 12, 6.4, ...s); tube(c, 0, 0, 0, 3, 1, 6, 10, ...(back ? tunB : tun)); tube(c, -1.6, 10.4, 1.5, 11.2, 4.6, 10.2, 2.6, ...gold); orb(c, 2.6, 15.6, 5.4, 5.1, ...s, back ? 0 : .4); orb(c, 6.4, 13.6, 2.1, 2.7, ...s, 0, -.5); if (!back) { c.strokeStyle = 'rgba(110,55,36,.45)'; c.lineWidth = .8; c.beginPath(); c.moveTo(.8, 18.6); c.lineTo(1.4, 16.4); c.moveTo(3.6, 19); c.lineTo(3.9, 16.8); c.stroke(); } }); c.restore(); };
  sprite(c, 'hLeg' + pose, -40, -52, 80, 62, k => leg(k, 4, Math.PI, true)); arm(-armA, true);
  // satchel, round body, sash
  sprite(c, 'hBody' + pose, -40, -52, 80, 62, c => {
  c.save(); c.translate(0, -17 - bob); c.rotate(lean); const fl = run ? Math.sin(ph * 2) * 1.5 : A === 'fall' ? -2.5 : 0;
  orb(c, -14, -6, 7, 8.4, '#c98a5a', '#7d4b34', '#3c2020', .22); orb(c, -17, -5, 1.6, 1.8, ...gold);
  const body = () => { c.beginPath(); c.moveTo(-7, -17); c.bezierCurveTo(-15, -13, -16, -4, -14.5, 4 - fl); c.quadraticCurveTo(0, 9.5, 15, 4 + fl); c.bezierCurveTo(17, -4, 14, -14, 7, -17); c.quadraticCurveTo(0, -20, -7, -17); c.closePath(); };
  body(); c.fillStyle = rg(c, 6, -11, 27, [0, tun[0]], [.35, '#fbb640'], [.62, tun[1]], [.95, tun[2]], [1, '#c4662a']); c.fill(); c.save(); body(); c.clip();
  c.strokeStyle = 'rgba(255,214,150,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-15.4, -6); c.quadraticCurveTo(-15.6, 0, -14.2, 4); c.stroke(); // rim light
  c.strokeStyle = 'rgba(130,60,22,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(6, -18); c.quadraticCurveTo(9, -10, 8, -3); c.stroke(); c.strokeStyle = '#fff0c4'; c.lineWidth = 2; c.beginPath(); c.moveTo(-15, 2.6 - fl); c.quadraticCurveTo(0, 8, 15.4, 2.6 + fl); c.stroke();
  tube(c, 9, -18, -2, -10, -15, -5, 3, '#b87a50', '#6f4130', '#3c2020'); tube(c, -16, -3, 0, 2.4, 17, -3, 6.2, '#b87ad0', '#6d3c88', '#371a4e'); c.restore();
  for (const [y, r] of [[-12.4, 1.5], [-7.6, 1.5]]) orb(c, 8.4, y, r, r, ...gold, .7); orb(c, 9, -.6, 3.2, 3, ...gold, .7); c.fillStyle = 'rgba(255,255,255,.42)'; ell(c, 3.4, -12, 3.6, 1.7, -.35); c.restore();
  leg(c, -4, 0, false); });
  // head
  c.save(); c.translate(lean * 28 + 1, -48 - bob * 1.1); c.rotate(lean * .3); const hb = clamp(Math.round(f.ear * 12) / 12, -1.6, 1.6), wow = A === 'jump' || A === 'dash';
  sprite(c, 'hHead' + hb + (f.hurt ? 'h' : f.blink ? 'b' : '') + wow, -38, -58, 68, 92, c => { const curl = (x, y, r, k, g = 0) => orb(c, x - Math.abs(hb) * k * 3, y - hb * k * 9, r, r * .96, ...hair, g);
  for (const q of [[-14, -1, 6.6], [-15, -9, 7.4], [-11.5, 6, 5], [-9, -16, 8]]) curl(...q, 1);
  orb(c, 2.5, 0, 14.6, 14.2, ...skin); orb(c, 6, 6.6, 9.4, 6.8, '#ffd3a6', '#d99a6b', '#a86a48'); orb(c, 2.6, -2.4, 12.6, 9.6, '#ffd2a4', '#d6976a', '#c08055');
  orb(c, -9.4, 1.6, 3.7, 4.7, ...skin); orb(c, -9, 1.8, 1.9, 2.8, '#b06a4a', '#9a563c', '#7a3f2e');
  c.fillStyle = 'rgba(244,96,78,.3)'; ell(c, 1, 5.6, 3.6, 2.4); ell(c, 13.4, 5, 2.2, 2);
  if (f.blink || f.hurt) { c.strokeStyle = ink; c.lineWidth = 2; c.beginPath(); for (const x of [4, 11.6]) if (f.hurt) { c.moveTo(x - 2, -3); c.lineTo(x + 2, .6); c.moveTo(x + 2, -3); c.lineTo(x - 2, .6); } else { c.moveTo(x - 2.4, -1); c.quadraticCurveTo(x, 1, x + 2.4, -1); } c.stroke(); }
  else for (const [x, w] of [[4, 3.5], [11.6, 2.8]]) { orb(c, x, -1, w, 4.7, '#ffffff', '#fbf4ee', '#c8b4bc'); c.fillStyle = rg(c, x + .8, .8, 3.4, '#e0913c', '#7a3d1e', '#3a1a18'); ell(c, x + .8, -.6, w * .7, 3.4); c.fillStyle = ink; ell(c, x + .9, -.6, w * .4, 2); c.fillStyle = '#fff'; ell(c, x + 1.6, -2.3, 1, 1.2); ell(c, x + .1, 1, .5, .6); }
  orb(c, 15.4, 3, 3.5, 3.1, '#ffdcb4', '#d9946a', '#9c5a40', .55);
  tube(c, .6, -7.4, 3.4, -9.2, 6.6, -7.6, 2.4, ...hair); tube(c, 9.8, -7.8, 12, -9, 14, -7, 2.1, ...hair);
  if (wow) { c.fillStyle = '#6d2433'; c.beginPath(); c.moveTo(5.4, 7); c.quadraticCurveTo(9.4, 7.8, 13, 6.6); c.quadraticCurveTo(11.6, 12.4, 8.4, 11.6); c.quadraticCurveTo(6, 11, 5.4, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(6.2, 7.3); c.quadraticCurveTo(9.4, 7.9, 12.4, 6.9); c.lineTo(12, 8.3); c.quadraticCurveTo(9.4, 9, 6.6, 8.6); c.fill(); }
  else { c.strokeStyle = '#7d3a30'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(5.6, 7.8); c.quadraticCurveTo(9.6, 10.6, 13, 7.2); c.stroke(); c.strokeStyle = 'rgba(255,225,190,.55)'; c.lineWidth = 1; c.beginPath(); c.moveTo(7.4, 10.6); c.quadraticCurveTo(9.6, 11.8, 11.6, 10.2); c.stroke(); }
  for (const q of [[13, -10, 4.6, .7, .25], [-10, -12, 6.8, .8, .15], [-3, -17, 8, .9, .3], [10, -14.5, 6.2, .8, .35], [4, -18, 7.4, .9, .4], [0, -11.4, 4.6, .6, .2], [7, -11.6, 4, .6, .25], [-1, -24, 5, 1.6, .4]]) curl(...q); }); c.restore();
  // scarf: a fat glossy roll with folds
  c.save(); c.translate(lean * 19, -33 - bob); c.rotate(lean * .6); sprite(c, 'hScarf', -18, -9, 36, 22, c => { tube(c, -9.5, -.4, 0, 3.4, 11, -.6, 9.6, ...teal); c.strokeStyle = 'rgba(6,84,92,.5)'; c.lineWidth = 1; c.beginPath(); for (const x of [-6, -.5, 5.5]) { c.moveTo(x, -2.6); c.quadraticCurveTo(x + 1.8, 1, x + .4, 4.4); } c.stroke(); c.fillStyle = 'rgba(255,255,255,.6)'; ell(c, 4, -1.8, 3.4, 1, .05); }); c.restore();
  // lantern on the belt, then the front arm
  c.save(); c.translate(13.5 + lean * 3, -18 - bob + lean * 4); c.rotate(f.lamp); sprite(c, 'hLamp' + !!f.power, -8, -6, 16, 24, c => { c.strokeStyle = gold[1]; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 3, Math.PI, 0); c.stroke(); c.fillStyle = lg(c, -5, 0, 5, 0, gold[2], gold[1], gold[0], gold[2]); poly(c, [-5.4, 4, -2.5, 0, 2.5, 0, 5.4, 4]); c.beginPath(); c.roundRect(-5.4, 12.6, 10.8, 3, 1.2); c.fill(); c.fillStyle = f.power ? rg(c, 0, 9, 7, '#fff0c0', '#ff9a4a', '#e8561e') : rg(c, 0, 9, 7, '#ffffff', '#ffe58c', '#f5a22c'); c.beginPath(); c.roundRect(-4.4, 4, 8.8, 9, 3); c.fill(); c.strokeStyle = gold[2]; c.lineWidth = 1; c.beginPath(); c.moveTo(-1.6, 4); c.lineTo(-1.6, 13); c.moveTo(1.8, 4); c.lineTo(1.8, 13); c.stroke(); c.fillStyle = 'rgba(255,255,255,.8)'; ell(c, 2.8, 6.6, .8, 1.8); }); drawGlow(c, 0, 8, f.power ? 26 : 18, f.power ? '#ff8a3a' : '#ffb84a', .5); c.restore();
  arm(armA, false); c.restore();
}
function drawRibbon(c, pts, w, a, b) { if (pts.length < 2) return; c.fillStyle = lg(c, pts[0].x, pts[0].y, pts[pts.length - 1].x, pts[pts.length - 1].y + .1, a, b); const L = [], R = []; pts.forEach((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)], dx = q.x - o.x, dy = q.y - o.y, l = Math.hypot(dx, dy) || 1, k = w * (.55 + .6 * i / pts.length); L.push([p.x - dy / l * k, p.y + dx / l * k]); R.unshift([p.x + dy / l * k, p.y - dx / l * k]); }); c.beginPath(); [...L, ...R].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fill(); }

/* ---------- shadow creatures, shaded as glossy figures ---------- */
const SH = ['#b9a0ff', '#5a3fa8', '#1a0e3a'], SHL = ['#7f68bf', '#35246a', '#130a2a'], GOLD = ['#fff3b8', '#f0b23c', '#8a5218'];
const eyes = (c, x, y, d, r, col, sq = 1) => { for (const s of [-1, 1]) { drawGlow(c, x + s * d, y, r * 3.4, col, .6); orb(c, x + s * d, y, r * 1.15, r * 1.15 * sq, '#ffffff', mix(col, '#ffffff', .25), col, 0, s * .3); c.fillStyle = '#1c0c24'; ell(c, x + s * d - r * .2, y + r * .1, r * .45, r * .6 * sq); c.fillStyle = '#fff'; ell(c, x + s * d + r * .25, y - r * .4 * sq, r * .28, r * .28); } };
// glossy spike standing on (x, y), tip shifted by dx
function cone(c, x, y, w, h, dx, hi, mid, lo) { c.fillStyle = lg(c, x - w, 0, x + w, 0, [0, mix(mid, lo, .55)], [.3, mid], [.6, hi], [.78, mid], [1, lo]); c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * .4 + dx * .4, y - h * .5, x + dx - w * .1, y - h); c.quadraticCurveTo(x + dx, y - h - w * .16, x + dx + w * .1, y - h); c.quadraticCurveTo(x + w * .4 + dx * .4, y - h * .5, x + w, y); c.quadraticCurveTo(x, y + w * .5, x - w, y); c.fill(); }
function drawFoe(c, e, t, acc) {
  c.save(); c.translate(e.x, e.y); const d = e.dir || 1; if (e.dead) { c.globalAlpha = clamp(1 - e.dead * 3, 0, 1); c.scale(1 + e.dead * 2, Math.max(.1, 1 - e.dead * 3.6)); } else if (e.hit > 0) c.translate(Math.sin(t * 90) * 3, 0);
  c.lineCap = 'round'; c.lineJoin = 'round'; const ac = [mix(acc, '#ffffff', .6), acc, mix(acc, '#2a1040', .55)];
  if (e.k !== 'moth' && e.k !== 'urchin' && !e.dead) { c.fillStyle = 'rgba(10,6,24,.3)'; ell(c, 0, 1, e.k === 'charger' ? 34 : 24, 4.5); }
  if (e.k === 'beetle') {
    c.scale(-d, 1); const p = e.x * .12, b = Math.sin(p * 3.2); for (let i = 0; i < 3; i++) { const a = Math.sin(p * 1.6 + i * 2.1) * 6, q = -11 + i * 11; orb(c, q + a - 1, -3, 5.4, 4, ...SHL, .25); }
    orb(c, 1, -9 + b, 22, 7, ...SHL);
    c.fillStyle = rg(c, 5, -31 + b, 38, [0, SH[0]], [.3, '#8264d0'], [.6, SH[1]], [.92, SH[2]], [1, '#4a3590']); c.beginPath(); c.moveTo(-21, -9 + b); c.bezierCurveTo(-25, -42 + b, 24, -43 + b, 25, -9 + b); c.quadraticCurveTo(2, -4 + b, -21, -9 + b); c.fill();
    c.strokeStyle = 'rgba(16,8,40,.55)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(3, -33.6 + b); c.quadraticCurveTo(7, -20 + b, 4, -7 + b); c.stroke();
    for (const [x, y, r] of [[-8, -20, 4.2], [13, -23, 4.4], [16, -12, 3], [-13, -11.5, 2.6]]) orb(c, x, y + b, r, r * .92, ...ac, .3);
    c.fillStyle = 'rgba(255,255,255,.55)'; ell(c, 7, -30 + b, 6.4, 2.2, .22); c.fillStyle = 'rgba(255,255,255,.35)'; ell(c, 17, -27 + b, 1.8, 1.3, .6);
    for (const [x, q] of [[-24, 0], [-19, 3]]) { tube(c, x, -21 + b, x - 6, -31 + b, x - 4 + q, -37 + b, 2.6, ...SHL); orb(c, x - 4 + q, -38 + b, 2.8, 2.8, ...ac, .5); }
    orb(c, -21, -14 + b, 11, 10.4, ...SH, .4); drawGlow(c, -25, -15 + b, 12, '#ff5a7a', .5); orb(c, -25.4, -15 + b, 4, 4.8, '#ffffff', '#fff0f2', '#e0a0b4'); c.fillStyle = '#b01c44'; ell(c, -26.4, -14.6 + b, 2.2, 3); c.fillStyle = '#fff'; ell(c, -25.4, -16.4 + b, .9, 1); tube(c, -31, -22 + b, -27, -22 + b, -22, -19 + b, 2.6, ...SHL);
  } else if (e.k === 'moth') {
    const fl = Math.sin(t * 17 + e.ph) * .75; c.scale(-d, 1); for (const s of [-1, 1]) { c.save(); c.translate(0, -18); c.scale(s, 1); c.rotate(-fl * .5 - .25);
        c.fillStyle = rg(c, 15, 6, 22, '#9a7ae0', SH[1], SH[2]); c.beginPath(); c.moveTo(0, 1); c.bezierCurveTo(18, 2, 31, 13, 21, 23); c.bezierCurveTo(10, 26, 2, 12, 0, 1); c.fill();
        c.fillStyle = rg(c, 24, -22, 34, [0, '#f0e6ff'], [.25, '#b795ff'], [.65, '#6d48c4'], [1, '#2a1660']); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(8, -36, 40, -34, 40, -12); c.bezierCurveTo(38, 2, 18, 8, 0, 3); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(10, -21); c.quadraticCurveTo(22, -31, 34, -23); c.stroke(); orb(c, 26, -14, 6, 6.6, ...ac, .4); orb(c, 26, -14, 2.6, 3, ...SHL); c.restore(); }
    for (let i = 3; i >= 0; i--) orb(c, 0, -17 + i * 4.6, 7.4 - i * 1.1, 4.6, ...(i % 2 ? ac : SH)); for (const s of [-1, 1]) { tube(c, s * 3, -31, s * 6, -40, s * 11, -40, 2, ...SHL); orb(c, s * 11.4, -40, 2.4, 2.4, ...ac, .5); } orb(c, 0, -26, 9.6, 8.6, ...SH, .35); eyes(c, 0, -26, 4.2, 3, '#ff6a86');
  } else if (e.k === 'urchin') {
    const s = 1 + Math.sin(t * 3 + e.ph) * .06; c.translate(0, -19); c.scale(s, s); for (const lay of [0, 1]) for (let i = lay; i < 14; i += 2) { c.save(); c.rotate(i / 14 * TAU + Math.sin(t * .6) * .15); cone(c, 0, -13, 5, 18 + Math.sin(t * 5 + i * 2) * 3, 0, ...(lay ? ['#ffe0ea', '#ff6f98', '#8a1f58'] : ['#ff9ac0', '#c03a78', '#5a1440'])); c.restore(); }
    orb(c, 0, 0, 19, 19, '#cfa6ee', '#6a3f96', '#22103e', .5); eyes(c, 0, -2, 6.8, 4.4, '#ffe07a', .85); tube(c, -11, -9, -7, -8, -3, -5.4, 2.6, ...SHL); tube(c, 11, -9, 7, -8, 3, -5.4, 2.6, ...SHL); c.fillStyle = '#1c0a24'; c.beginPath(); c.moveTo(-7, 7); c.quadraticCurveTo(0, 5, 7, 7); c.quadraticCurveTo(0, 15, -7, 7); c.fill(); c.fillStyle = '#fff'; for (const q of [-4, 0, 4]) poly(c, [q - 1.7, 6.6, q + 1.7, 6.6, q, 9.8]);
  } else if (e.k === 'spitter') {
    c.scale(-d, 1); const o = clamp(e.open || 0, 0, 1), st = ['#e6dcf4', '#8d7bab', '#2c2048']; cone(c, 0, -57, 7, 20, 0, ...GOLD); orb(c, 0, -78, 3.4, 3.4, ...ac, .6);
    c.fillStyle = lg(c, -25, 0, 25, 0, [0, '#54437a'], [.2, st[1]], [.62, st[0]], [.8, st[1]], [1, st[2]]); c.beginPath(); c.moveTo(-20, 1); c.bezierCurveTo(-28, -14, -25, -34, -23, -42); c.quadraticCurveTo(-16, -61, 0, -61); c.quadraticCurveTo(16, -61, 23, -42); c.bezierCurveTo(25, -34, 28, -14, 20, 1); c.quadraticCurveTo(0, 5, -20, 1); c.fill(); c.fillStyle = lg(c, 0, -30, 0, 3, 'rgba(26,14,58,0)', 'rgba(26,14,58,.6)'); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)'; ell(c, 9, -53, 6, 2.4, .4); tube(c, -24, -43, 0, -38, 24, -43, 5.6, ...GOLD); tube(c, -22, -4, 0, 1, 22, -4, 6, ...GOLD);
    eyes(c, -3, -31, 8, 4.6, acc, .9); orb(c, -4, -16, 11 + o * 3, 6 + o * 8, '#c0a8dc', '#5d4886', '#241640'); c.fillStyle = '#0c0618'; ell(c, -4, -16, 7.4 + o * 3, 2.8 + o * 8); if (o > .05) { drawGlow(c, -4, -16, 34 * o, '#ff7ae0', o); orb(c, -4, -16, 6 * o, 6 * o, '#ffffff', '#ffc0ee', '#d048a8'); }
  } else if (e.k === 'charger') {
    c.scale(-d, 1); const run = e.st === 'run', p = t * (run ? 26 : e.st === 'warn' ? 30 : 4), b = run ? Math.sin(p) * 3 : e.st === 'warn' ? Math.sin(t * 60) * 1.4 : Math.sin(t * 2.4);
    const legs = k => [-17, -9, 13, 21].forEach((q, i) => { if (i % 2 !== k) return; const a = Math.sin(p + i * 1.7) * (run ? 12 : e.st === 'warn' && i < 1 ? 7 : 0), f = -Math.max(0, a * .4); tube(c, q, -18 + b, q + a * .4, -11, q + a, -6 + f, 11, ...(k ? SHL : SH)); orb(c, q + a - 1.5, -3.4 + f, 7, 4.6, ...(k ? SHL : GOLD), .3); });
    legs(1); tube(c, 27, -34 + b, 38, -38 + b, 36, -48 + b + Math.sin(t * 6) * 2, 4, ...SHL); orb(c, 36, -49 + b + Math.sin(t * 6) * 2, 4.4, 4.4, ...ac, .4);
    orb(c, 10, -29 + b, 23, 19, ...SH); orb(c, -9, -33 + b, 23, 22, ...SH, .3); for (let i = 0; i < 6; i++) { const q = -13 + i * 7.6; cone(c, q, -51 + b + Math.abs(i - 1) * 2.4, 5, 14 - Math.abs(i - 2) * 1.6, 4 + Math.sin(t * 6 + i) * 2, ...ac); } legs(0);
    orb(c, -29, -26 + b, 15, 14.6, ...SH, .3); orb(c, -38, -19 + b, 8.4, 7, '#d8c4ff', '#7a5cc4', '#2c1a58', .4); c.fillStyle = '#160a30'; ell(c, -43, -20.6 + b, 1.5, 2, .3); ell(c, -38.6, -21 + b, 1.4, 1.8, .3);
    for (let i = 0; i <= 11; i++) { const q = i / 11, a = -.7 + q * 4.1, r = 13 - q * 2.5; orb(c, -23 + Math.cos(a) * r, -32 + b + Math.sin(a) * r, 5.6 - q * 3.4, 5.6 - q * 3.4, '#fffbe8', '#ecd3a0', '#94683c', i % 3 ? 0 : .4); }
    const ec = e.st === 'warn' || run ? '#ff4a4a' : '#ffc46a'; drawGlow(c, -36, -30 + b, 16, ec, .6); orb(c, -36, -30 + b, 4.4, 4, '#ffffff', mix(ec, '#ffffff', .3), ec); c.fillStyle = '#1c0c24'; ell(c, -37, -29.6 + b, 1.8, 2.4); tube(c, -42, -33 + b, -37, -36 + b, -31, -34 + b, 3, ...SHL);
  }
  c.restore();
}
function drawBoss(c, b, t) {
  c.save(); c.translate(b.x, b.y); c.lineCap = 'round'; c.lineJoin = 'round'; const hurt = b.hit > 0, fade = b.dead ? clamp(1 - b.dead / 2.6, 0, 1) : 1; c.globalAlpha = fade; if (hurt || b.dead) c.translate(Math.sin(t * 80) * 5, 0);
  for (let i = 8; i >= 0; i--) { const q = i / 9, a = t * 1.6 + i; orb(c, Math.sin(a) * (10 + 26 * q), 50 + q * 96, 60 * (1 - q) + 11, 25 - q * 8, ['#7a5cc8', '#8f70dc', '#6448b0'][i % 3], ['#32205f', '#3d2874', '#281a52'][i % 3], '#100826'); }
  for (const s of [-1, 1]) for (let i = 0; i <= 30; i++) { const q = i / 30, u = 1 - q, x = u * u * 26 + 2 * u * q * 104 + q * q * 82, y = u * u * -92 + 2 * u * q * -106 + q * q * -172, r = 15 * (1 - q * .82); orb(c, s * x, y, r, r * .92, mix('#a78ae8', '#fff6d8', q), mix('#4d3590', '#f0b55c', q), mix('#1c1040', '#8a4a20', q), i % 8 ? 0 : .3); }
  const body = () => { c.beginPath(); c.moveTo(-86, 60); c.bezierCurveTo(-124, -20, -72, -94, 0, -98); c.bezierCurveTo(72, -94, 124, -20, 86, 60); for (let i = 0; i < 6; i++) { const x = 86 - i * 28.7, w = Math.sin(t * 4 + i) * 5; c.quadraticCurveTo(x - 4, 90 + w, x - 14.3, 88 + w); c.quadraticCurveTo(x - 25, 86 + w, x - 28.7, 60); } c.closePath(); };
  body(); c.fillStyle = rg(c, 30, -52, 175, [0, '#b99cff'], [.22, '#7f5fd2'], [.5, '#432a86'], [.88, '#150a34'], [1, '#3a2470']); c.fill(); c.strokeStyle = 'rgba(190,160,255,.35)'; c.lineWidth = 4; c.beginPath(); c.moveTo(-97, 30); c.bezierCurveTo(-106, -20, -78, -66, -44, -82); c.stroke();
  for (const s of [-1, 1]) { orb(c, s * 78, -22, 32, 27, '#cbb2ff', '#5f42ac', '#1a0e3c', .35); tube(c, s * 54, -4, s * 78, 12, s * 104, -6, 9, ...GOLD); for (const q of [-12, 8]) cone(c, s * (78 + q), -44 + Math.abs(q) * .3, 7, 20, s * 5, ...GOLD); }
  tube(c, -74, 24, 0, 66, 74, 24, 12, ...GOLD); for (const q of [-50, -27, 27, 50]) orb(c, q, 45 - Math.abs(q) * .23, 5, 5, ...GOLD, .6); drawGlow(c, 0, 46, 46, '#ff7a3a', .9); orb(c, 0, 46, 17, 17, ...GOLD); orb(c, 0, 46, 12, 12.6, '#fff0c0', '#ff7a34', '#9a2010', .7);
  const daze = b.st === 'daze'; c.save(); c.translate(0, -52 + (daze ? 10 : 0)); c.rotate(daze ? Math.sin(t * 5) * .12 : Math.sin(t * 1.3) * .05);
  const mask = o => { c.beginPath(); c.moveTo(0, 66 + o); c.bezierCurveTo(-40 - o, 44, -56 - o, 0, -46 - o, -44); c.quadraticCurveTo(0, -66 - o, 46 + o, -44); c.bezierCurveTo(56 + o, 0, 40 + o, 44, 0, 66 + o); c.closePath(); };
  mask(5); c.fillStyle = lg(c, 0, -60, 0, 72, '#a8652c', '#4a2214'); c.fill(); mask(0); c.fillStyle = rg(c, 16, -30, 112, [0, '#fffbe0'], [.25, '#ffd98a'], [.55, '#e09a3e'], [.92, '#7a3d1c'], [1, '#b06a30']); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; ell(c, 20, -45, 15, 4.6, .12); ell(c, 38, -34, 3.4, 2.4, .7);
  orb(c, 0, 8, 9, 14, '#fff3c4', '#e6a548', '#8f4d20', .4); for (const s of [-1, 1]) { tube(c, s * 5, -19, s * 22, -36, s * 42, -30, 9, '#fff0b4', '#d99238', '#7a3d1a'); orb(c, s * 30, 19, 11, 8, '#ffe6a4', '#e29c40', '#a86228', .25); }
  c.strokeStyle = 'rgba(70,26,20,.85)'; c.lineWidth = 3; c.beginPath(); if (b.hp <= b.max * .67) { c.moveTo(18, -56); c.lineTo(26, -42); c.lineTo(20, -32); c.moveTo(40, 6); c.lineTo(28, 16); c.lineTo(32, 28); } if (b.hp <= b.max * .34) { c.moveTo(-46, 6); c.lineTo(-24, 14); c.lineTo(-14, 40); } c.stroke();
  const ec = daze ? '#8fe6ff' : b.phase > 1 ? '#ff4a3a' : '#ff9a3a'; for (const s of [-1, 1]) { c.fillStyle = '#1a0c1c'; c.beginPath(); c.moveTo(s * 6, -8); c.quadraticCurveTo(s * 18, -24, s * 37, -23); c.quadraticCurveTo(s * 38, 1, s * 22, 5); c.quadraticCurveTo(s * 10, 5, s * 6, -8); c.fill(); drawGlow(c, s * 22, -8, daze ? 22 : 36, ec, .9); if (daze) { c.strokeStyle = ec; c.lineWidth = 3; c.beginPath(); c.arc(s * 22, -8, 6, t * 8, t * 8 + 4.5); c.stroke(); } else { orb(c, s * 22, -8, 9, 7, '#ffffff', mix(ec, '#ffffff', .25), ec, 0, -s * .4); c.fillStyle = '#2a0a10'; ell(c, s * 21, -7.6, 2.4, 4.6); } }
  c.fillStyle = '#1a0c1c'; c.beginPath(); c.moveTo(-21, 32); c.quadraticCurveTo(0, 38, 21, 32); c.quadraticCurveTo(14, 54, 0, 54); c.quadraticCurveTo(-14, 54, -21, 32); c.fill(); for (let i = -2; i <= 2; i++) { c.save(); c.translate(i * 7, 35 - Math.abs(i) * .8); c.scale(1, -1); cone(c, 0, 0, 3.4, 9 - Math.abs(i), 0, '#ffffff', '#f4e6cc', '#a8896c'); c.restore(); } c.restore(); c.restore();
  for (const h of b.hands) { c.save(); c.globalAlpha = fade; c.lineCap = 'round'; c.translate(h.x, h.y); c.scale(h.s, 1); c.rotate(h.r || 0); drawGlow(c, 0, 0, 64, '#8a5aff', .3); tube(c, 26, -8, 38, 0, 34, 14, 17, ...SH); for (let i = 0; i < 4; i++) { const x = -27 + i * 16; c.save(); c.translate(x, 24); c.scale(1, -1); cone(c, 0, 0, 5.4, 15, 0, ...GOLD); c.restore(); tube(c, x + 1, 4, x, 14, x, 21, 16, ...SH); } orb(c, -3, -8, 35, 23, ...SH, .35); for (let i = 0; i < 4; i++) orb(c, -25 + i * 14, 5, 6.4, 5, '#d8c6ff', '#6d50bc', '#2a1858', .4); tube(c, -28, -29, -3, -36, 24, -29, 11, ...GOLD); orb(c, -3, -33, 6, 6, '#fff0c0', '#ff7a34', '#9a2010', .7); c.restore(); }
}

/* ---------- pickups and props ---------- */
// props that never change are painted once and kept as sprites
let sprK = 0; const sprites = new Map();
function sprite(c, key, x, y, w, h, fn) { if (sprK !== RS) { sprK = RS; sprites.clear(); } let s = sprites.get(key); if (!s) { const z = Math.min(3.5, RS * 2); s = mk(w * z, h * z); const k = s.getContext('2d'); k.scale(z, z); k.translate(-x, -y); k.lineCap = 'round'; k.lineJoin = 'round'; fn(k); sprites.set(key, s); } c.drawImage(s, x, y, w, h); }
// a path stroked as a thick shiny roll
function roll(c, path, w, hi, mid, lo) { for (const [k, col, o] of [[1, lo, 0], [.8, mix(lo, mid, .6), .04], [.6, mid, .08], [.34, mix(mid, hi, .6), .13], [.12, hi, .18]]) { c.save(); c.translate(w * o, -w * o); c.strokeStyle = col; c.lineWidth = w * k; c.beginPath(); path(c); c.stroke(); c.restore(); } }
const WOOD = ['#f0c894', '#a86f46', '#4f2a26'], star = (c, r) => { c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 - Math.PI / 2, b = a + Math.PI / 4, q = a - .16, w = a + .16, R = i % 2 ? r * .88 : r; if (!i) c.moveTo(Math.cos(q) * R * .92, Math.sin(q) * R * .92); else c.quadraticCurveTo(Math.cos(a - Math.PI / 4) * r * .3, Math.sin(a - Math.PI / 4) * r * .3, Math.cos(q) * R * .92, Math.sin(q) * R * .92); c.quadraticCurveTo(Math.cos(a) * R * 1.08, Math.sin(a) * R * 1.08, Math.cos(w) * R * .92, Math.sin(w) * R * .92); } c.quadraticCurveTo(-r * .21, -r * .21, Math.cos(-Math.PI / 2 - .16) * r * .92, Math.sin(-Math.PI / 2 - .16) * r * .92); c.closePath(); };
function drawSpark(c, x, y, t) { const s = Math.cos(t * 3.4 + x * .02), yy = y - 16 + Math.sin(t * 3 + x * .03) * 3; drawGlow(c, x, yy, 25, '#ff9d2e', .35); c.save(); c.translate(x, yy); c.scale(.35 + .65 * Math.abs(s), 1); sprite(c, 'spark', -16, -18, 32, 36, k => { k.translate(0, 1.4); star(k, 14.6); k.fillStyle = '#9a4c12'; k.fill(); k.translate(0, -1.4); star(k, 14); k.fillStyle = rg(k, 3, -4, 17, [0, '#fffbe0'], [.35, '#ffd95a'], [.7, '#ffab26'], [1, '#d8701a']); k.fill(); k.fillStyle = 'rgba(255,255,255,.85)'; ell(k, 2.4, -4.4, 1.9, 3, .3); }); c.restore(); }
function drawShard(c, x, y, t, got) { const yy = y - 22 + Math.sin(t * 2) * 5; if (got) c.globalAlpha = .35; drawGlow(c, x, yy, 66, '#d040ff', .4); c.save(); c.translate(x, yy); c.rotate(Math.sin(t * 1.4) * .16); sprite(c, 'shard', -22, -34, 44, 74, k => { const f = (a, b, p) => { k.fillStyle = lg(k, 0, -28, 0, 34, a, b); poly(k, p); }; f('#ffd0f4', '#a040d8', [-15, -10, 0, -28, -5, -6]); f('#fff0fc', '#e070f0', [0, -28, 15, -10, 5, -6, -5, -6]); f('#e080f0', '#6a28c0', [-15, -10, -5, -6, 0, 34]); f('#ffb8f2', '#8a3ce0', [-5, -6, 5, -6, 0, 34]); f('#b458e8', '#3c168c', [5, -6, 15, -10, 0, 34]); k.strokeStyle = 'rgba(255,255,255,.6)'; k.lineWidth = 1; k.beginPath(); k.moveTo(-15, -10); k.lineTo(-5, -6); k.lineTo(5, -6); k.lineTo(15, -10); k.stroke(); k.fillStyle = 'rgba(255,255,255,.8)'; ell(k, 4, -15, 3.4, 1.6, .8); }); for (let i = 0; i < 3; i++) { const a = t * 1.8 + i * 2.1; c.fillStyle = '#fff'; ell(c, Math.cos(a) * 30, Math.sin(a) * 11, 2, 2); } c.restore(); c.globalAlpha = 1; }
function drawJar(c, x, y, has) { const g = { ember: '#ffa24a', heart: '#ff6f8c', spark: '#ffe09a' }[has]; c.save(); c.translate(x, y); sprite(c, 'jar' + has, -28, -54, 56, 60, k => { k.fillStyle = 'rgba(10,6,24,.3)'; ell(k, 0, 1, 20, 4); k.fillStyle = rg(k, 6, -26, 32, [0, '#ffd8b4'], [.3, '#ee9868'], [.65, '#b8573f'], [.95, '#5f2632'], [1, '#8f4640']); k.beginPath(); k.moveTo(-9, 1); k.bezierCurveTo(-26, -13, -23, -33, -8, -37); k.lineTo(-9, -43); k.lineTo(9, -43); k.lineTo(8, -37); k.bezierCurveTo(23, -33, 26, -13, 9, 1); k.quadraticCurveTo(0, 4, -9, 1); k.fill(); tube(k, -10, -44, 0, -42, 10, -44, 6.4, '#ffe2c0', '#e08a5c', '#7a3638'); tube(k, -18.6, -19, 0, -12, 18.6, -19, 4.6, mix(g, '#ffffff', .6), g, mix(g, '#5a1c30', .6)); for (const q of [-10, 0, 10]) orb(k, q, -27 + Math.abs(q) * -.1, 3, 3, mix(g, '#ffffff', .6), g, mix(g, '#5a1c30', .6), .5); k.fillStyle = 'rgba(255,255,255,.6)'; ell(k, 10, -31, 4.6, 2, .7); }); if (has !== 'spark') drawGlow(c, 0, -22, 40, g, .4); c.restore(); }
function heartPath(c, s) { c.beginPath(); c.moveTo(0, s * .9); c.bezierCurveTo(-s * 1.5, -s * .1, -s * .8, -s * 1.2, 0, -s * .4); c.bezierCurveTo(s * .8, -s * 1.2, s * 1.5, -s * .1, 0, s * .9); }
function drawPower(c, x, y, k, t) { const yy = y - 20 + Math.sin(t * 4) * 4; if (k === 'heart') { drawGlow(c, x, yy, 50, '#ff5f80', .6); c.save(); c.translate(x, yy); c.scale(1 + Math.sin(t * 6) * .06, 1); sprite(c, 'heart', -24, -22, 48, 42, q => { q.fillStyle = rg(q, 6, -8, 27, [0, '#ffe0e6'], [.3, '#ff7a94'], [.65, '#ec2c54'], [1, '#8a0f34']); heartPath(q, 17); q.fill(); q.fillStyle = 'rgba(255,255,255,.8)'; ell(q, 8.4, -7.4, 4, 2.4, .6); ell(q, -8, -7.6, 2.4, 1.6, -.6); }); c.restore(); } else { drawGlow(c, x, yy, 60, '#ff8a3a', .9); for (let i = 0; i < 3; i++) { const s = 16 - i * 4.8, w = Math.sin(t * 9 + i) * 3; c.fillStyle = rg(c, x + s * .3, yy, s * 1.7, ...[['#ff9a4a', '#ff5a1a', '#b02408'], ['#ffd27a', '#ffab3a', '#ff7a1e'], ['#ffffff', '#fff3c0', '#ffd870']][i]); c.beginPath(); c.moveTo(x + w, yy - s * 1.6); c.bezierCurveTo(x + s * 1.1, yy - s * .2, x + s, yy + s, x, yy + s); c.bezierCurveTo(x - s, yy + s, x - s * 1.1, yy - s * .2, x + w, yy - s * 1.6); c.fill(); } } }
function drawLamp(c, x, y, on, t) { c.save(); c.translate(x, y); sprite(c, 'post', -26, -108, 60, 116, k => { k.fillStyle = 'rgba(10,6,24,.3)'; ell(k, 0, 2, 22, 4); roll(k, q => { q.moveTo(0, -4); q.lineTo(0, -76); q.bezierCurveTo(0, -98, 12, -100, 20, -92); }, 9, ...GOLD); orb(k, 0, -2, 17, 6.4, ...GOLD, .5); orb(k, 0, -9, 10, 5, ...GOLD, .4); for (const q of [-30, -62]) orb(k, 0, q, 7, 4.4, ...GOLD, .5); }); c.translate(20, -90); c.rotate(Math.sin(t * 1.7 + x) * .09); sprite(c, on ? 'lampOn' : 'lampOff', -20, -8, 40, 52, k => { k.fillStyle = on ? rg(k, 2, 20, 17, '#ffffff', '#ffeaa0', '#ffa52e') : rg(k, 4, 16, 20, '#a8a0c8', '#575075', '#28223e'); k.beginPath(); k.moveTo(-9, 9); k.quadraticCurveTo(-15, 22, -8, 34); k.lineTo(8, 34); k.quadraticCurveTo(15, 22, 9, 9); k.fill(); k.strokeStyle = 'rgba(122,74,36,.75)'; k.lineWidth = 2; k.beginPath(); k.moveTo(-3, 9); k.quadraticCurveTo(-5, 22, -3, 34); k.moveTo(4, 9); k.quadraticCurveTo(6, 22, 4, 34); k.stroke(); k.fillStyle = 'rgba(255,255,255,.75)'; ell(k, 8, 17, 1.7, 4, -.15); k.fillStyle = rg(k, 4, 2, 17, ...GOLD); k.beginPath(); k.moveTo(-13, 11); k.quadraticCurveTo(-8, -1, 0, -3); k.quadraticCurveTo(8, -1, 13, 11); k.quadraticCurveTo(0, 15, -13, 11); k.fill(); tube(k, -8, 35, 0, 37, 8, 35, 6, ...GOLD); orb(k, 0, -3, 3.2, 3.2, ...GOLD, .6); }); if (on) drawGlow(c, 0, 22, 64, '#ff9a2e', .45); c.restore(); }
function drawCage(c, x, y, open, t) { c.save(); c.translate(x, y); if (!open) { const fx = Math.sin(t * 3 + x) * 8, fy = -27 + Math.cos(t * 4.1) * 7; drawGlow(c, fx, fy, 46, '#d8ff7a', .9); orb(c, fx, fy, 6, 6, '#ffffff', '#f2ffb0', '#a8d840'); sprite(c, 'cage', -32, -68, 64, 76, k => { for (let i = 0; i < 5; i++) { const q = -20 + i * 10; tube(k, q, -4, q * 1.35, -38, 0, -54, 5, ...SH); } orb(k, 0, -56, 6.4, 6.4, ...GOLD, .6); }); } sprite(c, 'cageB', -32, -14, 64, 20, k => { k.fillStyle = 'rgba(10,6,24,.3)'; ell(k, 0, 2, 28, 3.4); tube(k, -21, -4, 0, -2, 21, -4, 10, ...SH); for (const q of [-15, 0, 15]) orb(k, q, -3.4, 2.5, 2.5, ...GOLD, .5); }); c.restore(); }
function drawBraz(c, x, y, on, t) { c.save(); c.translate(x, y); sprite(c, 'braz', -40, -56, 80, 64, k => { const s = ['#e2d4ff', '#7d64bc', '#251a50']; k.fillStyle = 'rgba(10,6,24,.3)'; ell(k, 0, 2, 22, 4); orb(k, 0, -2, 17, 6, ...s, .4); k.fillStyle = lg(k, -9, 0, 9, 0, s[2], s[1], [.62, s[0]], s[1], [1, s[2]]); k.fillRect(-7, -24, 14, 20); k.fillStyle = rg(k, 9, -36, 42, [0, s[0]], [.4, s[1]], [1, s[2]]); k.beginPath(); k.moveTo(-29, -43); k.bezierCurveTo(-26, -14, 26, -14, 29, -43); k.fill(); orb(k, 0, -26, 4.4, 4.4, ...GOLD, .6); tube(k, -28, -43, 0, -39, 28, -43, 8, ...GOLD); k.fillStyle = 'rgba(255,255,255,.4)'; ell(k, 15, -33, 5, 2.2, -.6); }); if (on) { drawGlow(c, 0, -62, 110, '#5ff0ff', .85); for (let i = 0; i < 4; i++) { const s = 24 - i * 6, w = Math.sin(t * 8 + i * 1.3) * 5; c.fillStyle = ['#2a7fff', '#3fd0ff', '#b0fbff', '#ffffff'][i]; c.beginPath(); c.moveTo(w, -46 - s * 2.1); c.bezierCurveTo(s, -46 - s * .8, s * .9, -44, 0, -44); c.bezierCurveTo(-s * .9, -44, -s, -46 - s * .8, w, -46 - s * 2.1); c.fill(); } } c.restore(); }
function drawSpring(c, x, y, k, col) { const h = 20 - k * 13; c.save(); c.translate(x, y); c.lineCap = 'round'; const g = ['#d4ffb0', '#4cb878', '#17584a']; tube(c, 0, 0, 0, -h / 2, 0, -h, 12, ...g); for (const s of [-1, 1]) { c.fillStyle = rg(c, s * 18, -13, 26, ...g); c.beginPath(); c.moveTo(0, 1); c.quadraticCurveTo(s * 22, 0, s * 32, -15); c.quadraticCurveTo(s * 10, -19, 0, 1); c.fill(); } c.translate(0, -h); drawGlow(c, 0, -2, 46, col, .4); for (const i of [-3, 3, -2, 2, -1, 1, 0]) orb(c, i * 8.5, -2 + Math.abs(i) * 1.6, 9.6, 8, '#ffe0e8', i % 2 ? '#ff8fac' : '#ff6590', '#a8265a', .3, i * .2); orb(c, 0, -6, 17, 6.6 - k * 2, '#fffbd8', '#ffc648', '#b86a1c', .5); c.restore(); }
function drawSlab(c, x, y, w, th, k = 0) { const [a, g] = th.plank; c.save(); c.translate(x + w / 2, y); if (k) c.translate(Math.sin(k * 60) * 2.4, 0); sprite(c, 'slab' + w + a, -w / 2 - 6, -6, w + 12, 42, q => { q.fillStyle = lg(q, 0, 0, 0, 27, [0, mix(a, '#ffffff', .55)], [.3, mix(a, '#ffffff', .15)], [.6, a], [1, mix(a, '#0a0614', .65)]); q.beginPath(); q.moveTo(-w / 2 + 6, 0); q.lineTo(w / 2 - 6, 0); q.bezierCurveTo(w / 2 + 4, 0, w / 2 + 2, 16, w / 2 - 10, 18); q.quadraticCurveTo(0, 36, -w / 2 + 10, 18); q.bezierCurveTo(-w / 2 - 2, 16, -w / 2 - 4, 0, -w / 2 + 6, 0); q.fill(); tube(q, -w / 2 + 4, 3, 0, 3, w / 2 - 4, 3, 7, mix(g, '#ffffff', .7), g, mix(g, a, .7)); for (const s of [-1, 1]) orb(q, s * (w / 2 - 14), 11.6, 3, 3, mix(g, '#ffffff', .6), g, mix(g, '#1a0c24', .6), .5); }); if (!k) { orb(c, 0, 14, 6.4, 6.4, '#ffffff', g, mix(g, '#1a0c24', .5), .7); drawGlow(c, 0, 14, 24, g, .5); } else { c.strokeStyle = 'rgba(10,6,20,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-w * .2, 2); c.lineTo(-w * .12, 10); c.lineTo(-w * .2, 18); c.moveTo(w * .18, 2); c.lineTo(w * .1, 12); c.lineTo(w * .16, 17); c.stroke(); } c.restore(); }
function drawExit(c, x, y, open, t, col) {
  const inner = k => { k.moveTo(-42, -18); k.lineTo(-42, -118); k.bezierCurveTo(-42, -156, -14, -164, 0, -184); k.bezierCurveTo(14, -164, 42, -156, 42, -118); k.lineTo(42, -18); };
  c.save(); c.translate(x, y); c.save(); c.beginPath(); inner(c); c.clip(); c.fillStyle = open ? lg(c, 0, -184, 0, -18, '#fff6d0', col, '#7a4fe0') : rg(c, 0, -90, 110, '#33245c', '#120a24'); c.fillRect(-42, -190, 84, 172); if (open) for (let i = 0; i < 7; i++) { const q = (t * .35 + i / 7) % 1; c.strokeStyle = `rgba(255,255,255,${.6 * (1 - q)})`; c.lineWidth = 3; c.beginPath(); c.ellipse(0, -90, 44 * q, 90 * q, t * .4, 0, TAU); c.stroke(); } else for (let i = -1; i < 2; i++) tube(c, i * 24, -190, i * 24, -100, i * 24, -14, 10, ...SH); c.restore(); if (open) drawGlow(c, 0, -90, 190, col, .7);
  sprite(c, 'exit', -96, -226, 192, 236, k => { const s = ['#fff8e6', '#cfae9c', '#5a4378']; k.fillStyle = 'rgba(10,6,24,.3)'; ell(k, 0, 3, 90, 5); roll(k, q => { q.moveTo(-53, -20); q.lineTo(-53, -119); q.bezierCurveTo(-53, -166, -17, -176, 0, -199); q.bezierCurveTo(17, -176, 53, -166, 53, -119); q.lineTo(53, -20); }, 24, ...s); for (const m of [-1, 1]) { for (const y0 of [-50, -84, -118]) orb(k, m * 53, y0, 14, 5, ...GOLD, .4); orb(k, m * 53, -24, 17, 9, ...s, .3); } roll(k, q => { inner(q); }, 4.6, ...GOLD); tube(k, -74, -15, 0, -13, 74, -15, 13, ...s); tube(k, -84, -4, 0, -2, 84, -4, 14, ...s); orb(k, 0, -200, 13, 10, ...GOLD, .5); });
  drawGlow(c, 0, -224, 60, col, open ? .9 : .15); if (open) orb(c, 0, -222, 12, 13, '#ffffff', mix(col, '#ffffff', .4), col, .6); else orb(c, 0, -222, 12, 13, '#b8a8dc', '#5d4c84', '#241a40', .5); c.restore();
}
function drawSign(c, x, y) { c.save(); c.translate(x, y); sprite(c, 'sign', -34, -72, 68, 80, k => { k.fillStyle = 'rgba(10,6,24,.28)'; ell(k, 0, 2, 13, 3.4); tube(k, 0, 0, 1, -18, 0, -36, 10, ...WOOD); k.fillStyle = '#3c1f22'; k.beginPath(); k.roundRect(-27, -63, 54, 36, 11); k.fill(); k.fillStyle = rg(k, 9, -58, 50, [0, '#f2cb98'], [.4, '#b57a4c'], [1, '#6a3b2e']); k.beginPath(); k.roundRect(-27, -66, 54, 35, 11); k.fill(); roll(k, q => q.roundRect(-24, -63, 48, 29, 8), 4, ...GOLD); k.fillStyle = '#fff6da'; for (const [a, b, w] of [[-15, -56, 30], [-9, -50, 24], [-2, -44, 17]]) { k.beginPath(); k.roundRect(a, b, w, 3.4, 1.7); k.fill(); } for (const q of [-22, 22]) for (const w of [-61, -36]) orb(k, q, w, 2.2, 2.2, ...GOLD, .6); }); c.restore(); }

/* ---------- WebGL finishing: light, bloom, shafts, heat, colour ---------- */
class Post {
  constructor(cv) {
    this.cv = cv; const gl = this.gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) { this.c2 = cv.getContext('2d'); return; }
    const vs = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}', H = 'precision highp float;varying vec2 v;';
    const prog = fs => { const pr = gl.createProgram(); for (const [ty, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, H + fs]]) { const h = gl.createShader(ty); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); gl.attachShader(pr, h); } gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); const u = {}; for (let i = 0, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(pr, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(pr, a); } return { pr, u }; };
    this.bright = prog('uniform sampler2D s,l;uniform float thr;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<2;i++)for(int j=0;j<2;j++)c+=texture2D(s,v+px*(vec2(float(i),float(j))*2.-1.)).rgb;c=c*.25*texture2D(l,v).rgb*1.6;float m=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(thr,thr+.45,m),1.);}');
    this.blur = prog('uniform sampler2D s;uniform vec2 d;void main(){vec3 c=texture2D(s,v).rgb*.227;c+=(texture2D(s,v+d*1.385).rgb+texture2D(s,v-d*1.385).rgb)*.316;c+=(texture2D(s,v+d*3.231).rgb+texture2D(s,v-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
    // sun shafts are soft, so they are worked out at 160x90 and enlarged
    this.ray = prog('uniform sampler2D s;uniform vec3 sun;void main(){vec3 g=vec3(0.);vec2 q=v,st=(sun.xy-v)/22.;float w=1.;for(int i=0;i<16;i++){q+=st;g+=texture2D(s,q).rgb*w;w*=.9;}gl_FragColor=vec4(g*sun.z*.225,1.);}');
    this.fin = prog(`uniform sampler2D s,l,b1,b2,b3;uniform vec4 wv[4];uniform vec3 tint,sun,iris;uniform float t,heat,hurt,bloom,calm,asp;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.55);}
      void main(){vec2 u=v,as=vec2(asp,1.);float ca=0.;
      for(int i=0;i<4;i++)if(wv[i].w>0.){vec2 d=(u-wv[i].xy)*as;float r=length(d),k=(r-wv[i].z)/.05;float w=exp(-k*k)*wv[i].w;u-=d/max(r,.001)/as*w;ca+=abs(w)*.35;}
      float hz=heat*(1.-v.y)*(1.-v.y);u.x+=sin(v.y*70.+t*5.)*.0016*hz;u.y+=sin(v.x*46.+t*4.)*.0012*hz;
      vec2 cd=(v-.5)*(hurt*.012+ca);vec3 c=vec3(texture2D(s,u+cd).r,texture2D(s,u).g,texture2D(s,u-cd).b);
      c*=texture2D(l,u).rgb*1.6;
      vec3 g=vec3(0.);if(sun.z>0.)g=texture2D(b3,v).rgb*.3333;
      c+=texture2D(b1,u).rgb*.36*bloom+texture2D(b2,u).rgb*.42*bloom+g;
      c*=tint;c=c*(1.+c*.14)/(1.+c*.2);float y=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(y),c,1.14),0.);vec3 o=max(c-.7,0.);c=min(c,.7)+.3*(1.-exp(-o/.3));c=mix(c,c*c*(3.-2.*c),.3);
      vec2 q=v-.5;float vg=dot(q*vec2(1.,1.1),q*vec2(1.,1.1));c*=1.-vg*.85;c=mix(c,vec3(.85,.08,.16),hurt*vg*1.4);
      c+=(h(v+fract(t))-.5)*.022*calm;
      float d=length((v-iris.xy)*as);c*=smoothstep(iris.z,iris.z-.02,d);gl_FragColor=vec4(c,1.);}`);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    this.tS = this.tx(); this.tL = this.tx(); this.A = [this.fb(320, 180), this.fb(320, 180)]; this.B = [this.fb(160, 90), this.fb(160, 90)]; this.C = this.fb(160, 90);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); cv.addEventListener('webglcontextrestored', () => location.reload());
  }
  tx() { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  fb(w, h) { const gl = this.gl, t = this.tx(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }
  use(p, to, ...tex) { const gl = this.gl; gl.useProgram(p.pr); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : this.cv.width, to ? to.h : this.cv.height); tex.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[n], i); }); return p.u; }
  go() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  render(scene, light, o) {
    if (this.lost) return; const gl = this.gl;
    if (!gl) { const c = this.c2, W = this.cv.width, H = this.cv.height; c.globalCompositeOperation = 'source-over'; c.drawImage(scene, 0, 0, W, H); c.globalCompositeOperation = 'multiply'; c.drawImage(light, 0, 0, W, H); c.globalCompositeOperation = 'color-dodge'; c.fillStyle = '#444'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; if (o.iris[2] < 1.5) { c.fillStyle = '#000'; c.beginPath(); c.rect(0, 0, W, H); c.arc(o.iris[0] * W, (1 - o.iris[1]) * H, Math.max(0, o.iris[2]) * H, 0, TAU, true); c.fill(); } return; }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tS); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, scene); gl.bindTexture(gl.TEXTURE_2D, this.tL); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, light);
    const [a, b] = this.A, [e, f] = this.B; let u = this.use(this.bright, a, ['s', this.tS], ['l', this.tL]); gl.uniform1f(u.thr, o.thr); gl.uniform2f(u.px, 1 / 640, 1 / 360); this.go();
    const bl = (s, d, x, y) => { const q = this.use(this.blur, d, ['s', s.t]); gl.uniform2f(q.d, x, y); this.go(); }; bl(a, b, 1 / 320, 0); bl(b, a, 0, 1 / 180); bl(a, f, 1 / 200, 0); bl(f, e, 0, 1 / 110); bl(e, f, 2.4 / 160, 0); bl(f, e, 0, 2.4 / 90); bl(e, f, 4 / 160, 0); bl(f, e, 0, 4 / 90);
    if (o.sun[2] > 0) { u = this.use(this.ray, this.C, ['s', e.t]); gl.uniform3fv(u.sun, o.sun); this.go(); }
    u = this.use(this.fin, null, ['s', this.tS], ['l', this.tL], ['b1', a.t], ['b2', e.t], ['b3', this.C.t]); gl.uniform4fv(u.wv, o.waves); gl.uniform3fv(u.tint, o.tint); gl.uniform3fv(u.sun, o.sun); gl.uniform3fv(u.iris, o.iris); gl.uniform1f(u.t, o.t % 100); gl.uniform1f(u.heat, o.heat); gl.uniform1f(u.hurt, o.hurt); gl.uniform1f(u.bloom, 1); gl.uniform1f(u.calm, 1); gl.uniform1f(u.asp, VW / VH); this.go();
  }
}
