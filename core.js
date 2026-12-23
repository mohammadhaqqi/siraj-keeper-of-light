'use strict';
/* Siraj — core: tiles, physics, level data. No drawing here. */
const T = 48;
// tile kinds
const AIR = 0, ROCK = 1, PLANK = 2, SPIKE = 3, LIQUID = 4, CRACK = 6;

const PH = {
  run: 335, acc: 2700, airAcc: 2100, fric: 3000, airFric: 900, iceAcc: 900, iceFric: 260,
  g: 2300, gFall: 2650, vmax: 1000, jump: 890, jump2: 780,
  dash: 800, dashT: 0.17, dashCd: 0.42, wallSlide: 130, wjx: 390, wjy: 830, spring: 1420, w: 26, h: 42
};

function hash(x, y = 0, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

/* ---------- level builder ---------- */
class Build {
  constructor(w, h) {
    this.w = w; this.h = h; this.g = new Uint8Array(w * h);
    this.ents = []; this.springs = []; this.winds = []; this.signs = [];
    this.x = 0; this.start = [3, 10]; this.ice = false;
  }
  set(x, y, v) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y * this.w + x] = v; }
  // ground: advance the cursor by w columns with the surface at row `top`; returns the first column
  G(w, top) { const a = this.x; this.block(a, top, w, this.h - top); this.x += w; return a; }
  // gap, optionally filled with liquid from row `liq`
  gap(w, liq = this.h - 2) { const a = this.x; for (let x = a; x < a + w; x++) for (let y = liq; y < this.h; y++) this.set(x, y, LIQUID); this.x += w; return a; }
  block(x, y, w, h, v = ROCK) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, v); }
  ceil(x, w, bottom) { this.block(x, 0, w, bottom); }
  plat(x, y, w) { this.block(x, y, w, 1, PLANK); }
  spikes(x, y, w) { this.block(x, y - 1, w, 1, SPIKE); }
  crack(x, y, w, h) { this.block(x, y, w, h, CRACK); }
  e(k, x, y, o) { this.ents.push(Object.assign({ k, x: x * T + T / 2, y: y * T }, o)); }
  sp(x, y, n, dy = 0) { for (let i = 0; i < n; i++) this.e('spark', x + i, y + i * dy); }
  arc(x, y, n, h) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : .5; this.e('spark', x + i, y - Math.sin(t * Math.PI) * h); } }
  shard(x, y) { this.e('shard', x, y); }
  cp(x, y) { this.e('cp', x, y); }
  jar(x, y, has = 'spark') { this.e('jar', x, y, { has }); }
  cage(x, y) { this.e('cage', x, y); }
  braz(x, y) { this.e('braz', x, y); }
  spring(x, y) { this.springs.push({ x: x * T + T / 2, y: y * T, t: 9 }); }
  mv(x, y, w, dx, dy, per, ph = 0) { this.e('mover', x, y, { w: w * T, bx: x * T, by: y * T, dx: dx * T, dy: dy * T, per, ph }); }
  cr(x, y, w) { this.e('crumble', x, y, { w: w * T, bx: x * T, by: y * T }); }
  wind(x, y, w, h) { this.winds.push({ x: x * T, y: y * T, w: w * T, h: h * T }); }
  sign(x, y, text) { this.signs.push({ x: x * T + T / 2, y: y * T, text }); }
  exit(x, y) { this.e('exit', x, y); }
}

/* ---------- the six worlds ---------- */
const LEVELS = [
  {
    id: 'oasis', name: 'Dusk Oasis', theme: 'desert', blurb: 'Where the first lantern went dark',
    missions: [{ k: 'shards', n: 3 }, { k: 'sparks', n: 70 }, { k: 'kills', n: 8 }],
    make() {
      const L = new Build(226, 20); let a;
      a = L.G(22, 15); L.start = [4, 15];
      L.sign(7, 15, 'move'); L.sp(10, 14, 4); L.sign(16, 15, 'jump');
      a = L.G(6, 13); L.sp(a + 1, 12, 4);
      a = L.G(14, 15); L.jar(a + 3, 15); L.jar(a + 4, 15); L.plat(a + 6, 12, 4); L.sp(a + 6, 11, 4); L.e('beetle', a + 9, 15);
      a = L.gap(3); L.arc(a - 1, 13, 5, 2);
      a = L.G(16, 15); L.sign(a + 2, 15, 'stomp'); L.e('beetle', a + 8, 15); L.e('beetle', a + 13, 15); L.sp(a + 5, 14, 3);
      a = L.G(7, 12); L.sp(a + 1, 11, 5);
      a = L.gap(7); L.sign(a - 3, 12, 'double'); L.arc(a, 10, 7, 2);
      a = L.G(18, 14); L.cp(a + 2, 14); L.plat(a + 6, 11, 3); L.plat(a + 10, 8, 4); L.shard(a + 11, 7.6); L.sp(a + 6, 10, 3); L.e('moth', a + 12, 11.5); L.e('beetle', a + 14, 14);
      a = L.gap(4); L.arc(a, 12, 4, 1.5);
      a = L.G(20, 14); L.sign(a + 2, 14, 'dash'); L.block(a + 9, 8, 3, 6); L.crack(a + 9, 12, 3, 2); L.sp(a + 12, 13, 4); L.jar(a + 13, 14, 'ember'); L.sign(a + 16, 14, 'fire');
      L.sp(a + 9, 7, 3);
      a = L.G(5, 16); L.spikes(a, 16, 5); L.arc(a, 12, 5, 1.5);
      a = L.G(16, 14); L.e('beetle', a + 5, 14); L.e('urchin', a + 11, 14); L.plat(a + 4, 11, 3); L.plat(a + 9, 10, 4); L.sp(a + 4, 10, 3); L.sp(a + 9, 9, 4);
      a = L.gap(9); L.mv(a + 1, 14, 3, 4, 0, 5); L.arc(a + 1, 12, 7, 2);
      a = L.G(12, 13); L.cp(a + 2, 13); L.spring(a + 8, 13); L.sp(a + 8, 11, 1); L.sp(a + 8, 9, 1); L.sp(a + 8, 7, 1); L.plat(a + 9, 5, 5); L.shard(a + 12, 4.6); L.sp(a + 9, 4, 2);
      a = L.G(14, 15); L.crack(a + 5, 15, 2, 1); L.block(a + 4, 16, 6, 3, AIR); L.sign(a + 2, 15, 'pound'); L.shard(a + 8, 18.6); L.sp(a + 5, 18, 2); L.e('beetle', a + 11, 15);
      a = L.G(3, 12); a = L.G(3, 9); L.sp(a, 8, 3);
      a = L.gap(5); L.cr(a + 1, 9, 3); L.sp(a + 1, 8, 3);
      a = L.G(12, 12); L.e('moth', a + 6, 9.5); L.e('beetle', a + 8, 12); L.sp(a + 3, 11, 5); L.jar(a + 10, 12, 'heart');
      a = L.G(30, 15); L.e('beetle', a + 5, 15); L.e('beetle', a + 9, 15); L.sp(a + 3, 14, 8); L.exit(a + 18, 15);
      return L;
    }
  },
  {
    id: 'forest', name: 'The Glowing Forest', theme: 'forest', blurb: 'Free the fireflies from their shadow cages',
    missions: [{ k: 'shards', n: 3 }, { k: 'cages', n: 5 }, { k: 'sparks', n: 75 }],
    make() {
      const L = new Build(230, 24); let a; L.start = [4, 18];
      a = L.G(16, 18); L.sign(8, 18, 'cage'); L.cage(a + 12, 18); L.sp(a + 6, 17, 4);
      a = L.G(6, 16); L.e('beetle', a + 3, 16); a = L.G(6, 14); L.sp(a + 1, 13, 4);
      a = L.gap(6); L.plat(a + 2, 13, 2); L.arc(a, 11, 6, 1);
      a = L.G(12, 15); L.e('spitter', a + 9, 15); L.block(a + 4, 14, 1, 1); L.sp(a + 2, 14, 2); L.jar(a + 11, 15);
      a = L.G(4, 18); a = L.G(14, 18); L.e('beetle', a + 3, 18); L.e('beetle', a + 9, 18); L.plat(a + 1, 15, 3); L.plat(a + 5, 12, 3); L.plat(a + 9, 9, 4); L.cage(a + 11, 9); L.sp(a + 5, 11, 3); L.sp(a + 1, 14, 3);
      L.plat(a + 3, 6, 4); L.shard(a + 4, 5.6); L.sp(a + 5, 5, 2);
      a = L.gap(8); L.mv(a + 1, 17, 2, 4, 0, 4.5); L.arc(a, 15, 8, 2);
      a = L.G(10, 17); L.cp(a + 2, 17); L.e('moth', a + 6, 14); L.sp(a + 4, 16, 4);
      // wall-jump shaft
      a = L.G(9, 17); L.block(a + 2, 5, 2, 9); L.block(a + 7, 9, 2, 8); L.sign(a, 17, 'wall'); L.sp(a + 5, 15, 1); L.sp(a + 5, 13, 1); L.sp(a + 5, 11, 1); L.sp(a + 5, 9, 1);
      a = L.G(12, 11); L.sp(a + 2, 10, 5); L.e('beetle', a + 7, 11); L.cage(a + 10, 11);
      a = L.gap(9); L.cr(a + 1, 11, 2); L.cr(a + 4, 10, 2); L.cr(a + 7, 11, 1); L.sp(a + 1, 10, 2); L.sp(a + 4, 9, 2);
      a = L.G(14, 13); L.e('charger', a + 10, 13); L.sp(a + 3, 12, 6); L.jar(a + 1, 13, 'ember');
      a = L.G(6, 16); L.spikes(a + 1, 16, 4); L.arc(a, 12, 6, 1);
      a = L.G(14, 16); L.cp(a + 1, 16); L.crack(a + 6, 16, 2, 1); L.block(a + 4, 17, 8, 4, AIR); L.cage(a + 10, 21); L.sp(a + 5, 20, 4); L.e('beetle', a + 11, 16); L.plat(a + 5, 19, 1);
      a = L.gap(12); L.mv(a + 1, 16, 2, 0, -5, 5); L.mv(a + 5, 12, 2, 4, 0, 5, .3); L.arc(a + 1, 10, 9, 2);
      a = L.G(10, 12); L.e('spitter', a + 7, 12); L.sp(a + 2, 11, 3); L.spring(a + 4, 12); L.plat(a + 4, 4, 4); L.shard(a + 6, 3.6); L.sp(a + 4, 3, 2);
      a = L.G(16, 16); L.e('beetle', a + 4, 16); L.e('urchin', a + 8, 16); L.e('moth', a + 11, 12.5); L.plat(a + 4, 13, 3); L.plat(a + 9, 12, 3); L.sp(a + 4, 12, 3); L.sp(a + 9, 11, 3);
      a = L.gap(5); L.arc(a, 13, 5, 1.5);
      a = L.G(14, 16); L.block(a + 5, 9, 3, 7); L.crack(a + 5, 14, 3, 2); L.shard(a + 6, 8.6); L.cage(a + 11, 16); L.sp(a + 9, 15, 2); L.jar(a + 3, 16, 'heart');
      a = L.G(L.w - L.x, 17); L.sp(a + 3, 16, 8); L.e('charger', a + 9, 17); L.exit(a + 17, 17);
      return L;
    }
  },
  {
    id: 'cave', name: 'Crystal Caves', theme: 'cave', blurb: 'Light all four braziers to open the gate', gate: 'braz',
    missions: [{ k: 'braz', n: 4 }, { k: 'shards', n: 3 }, { k: 'sparks', n: 60 }],
    make() {
      const L = new Build(214, 28); let a; L.start = [4, 20];
      a = L.G(14, 20); L.sign(8, 20, 'braz'); L.sp(a + 9, 19, 4);
      a = L.G(10, 22); L.braz(a + 4, 22); L.e('beetle', a + 7, 22);
      a = L.gap(5, 25); L.arc(a, 19, 5, 1.5);
      a = L.G(10, 21); L.e('urchin', a + 5, 21); L.plat(a + 4, 18, 3); L.sp(a + 4, 17, 3);
      a = L.G(4, 18); a = L.G(4, 15); L.sp(a, 14, 4);
      a = L.G(16, 23); L.cp(a + 2, 23); L.e('beetle', a + 6, 23); L.e('beetle', a + 11, 23); L.sp(a + 4, 22, 8); L.plat(a + 3, 19, 2); L.plat(a + 7, 16, 3); L.plat(a + 12, 13, 3); L.shard(a + 13, 12.6); L.sp(a + 7, 15, 3);
      a = L.gap(10, 26); L.cr(a + 1, 22, 2); L.cr(a + 4, 20, 2); L.cr(a + 7, 18, 2); L.sp(a + 1, 21, 2); L.sp(a + 4, 19, 2); L.sp(a + 7, 17, 2);
      a = L.G(12, 17); L.braz(a + 5, 17); L.e('spitter', a + 10, 17); L.jar(a + 2, 17, 'ember');
      a = L.G(12, 17); L.crack(a + 3, 17, 2, 1); L.block(a + 2, 18, 9, 5, AIR); L.sp(a + 3, 19, 1); L.sp(a + 4, 21, 5); L.shard(a + 9, 22.6); L.e('beetle', a + 7, 23); L.plat(a + 4, 20, 2);
      a = L.gap(8, 25); L.mv(a + 1, 17, 2, 4, 0, 4.5); L.arc(a, 15, 8, 1.5);
      a = L.G(12, 19); L.cp(a + 2, 19); L.e('charger', a + 8, 19); L.sp(a + 4, 18, 5);
      // tall shaft
      a = L.G(10, 22); L.block(a + 7, 10, 3, 12); L.block(a, 7, 3, 9); L.sp(a + 5, 20, 1); L.sp(a + 5, 17, 1); L.sp(a + 5, 14, 1); L.sp(a + 5, 11, 1); L.spring(a + 5, 22);
      a = L.G(12, 10); L.braz(a + 4, 10); L.e('moth', a + 8, 7.5); L.sp(a + 6, 9, 4);
      a = L.G(12, 14); L.spikes(a, 14, 3); L.e('urchin', a + 8, 14); L.sp(a + 4, 13, 3); L.jar(a + 11, 14, 'heart');
      a = L.gap(13, 25); L.mv(a + 1, 15, 2, 0, 6, 5); L.mv(a + 5, 18, 2, 0, -5, 5, .5); L.mv(a + 9, 15, 2, 0, 5, 5); L.sp(a + 1, 13, 2); L.sp(a + 5, 12, 2); L.sp(a + 9, 13, 2);
      a = L.G(12, 18); L.cp(a + 1, 18); L.e('spitter', a + 9, 18); L.block(a + 5, 16, 2, 2); L.sp(a + 5, 15, 2);
      a = L.G(12, 21); L.braz(a + 8, 21); L.e('beetle', a + 4, 21); L.plat(a + 2, 17, 2); L.plat(a + 6, 14, 3); L.shard(a + 7, 13.6); L.sp(a + 2, 16, 2);
      a = L.G(L.w - L.x, 21); L.sp(a + 2, 20, 8); L.exit(a + 16, 21);
      // rolling ceiling
      for (let x = 0; x < L.w; x++) L.ceil(x, 1, Math.round(3 + Math.sin(x * .13) * 1.4 + Math.sin(x * .37 + 2) * 1.2));
      return L;
    }
  },
  {
    id: 'sky', name: 'Cloud Gardens', theme: 'sky', blurb: 'Ride the wind above the clouds',
    missions: [{ k: 'time', n: 150 }, { k: 'shards', n: 3 }, { k: 'sparks', n: 75 }],
    make() {
      const L = new Build(232, 26); let a; L.start = [4, 18];
      const isl = (w, top, th) => { const x = L.x; for (let i = 0; i < w; i++) { const e = Math.min(i, w - 1 - i); L.block(x + i, top, 1, Math.max(1, Math.min(th, 1 + e))); } L.x += w; return x; };
      const gp = w => { const x = L.x; L.x += w; return x; };
      a = isl(14, 18, 5); L.sign(9, 18, 'wind'); L.sp(a + 6, 17, 4);
      a = gp(5); L.arc(a, 15, 5, 1.5);
      a = isl(9, 17, 4); L.e('beetle', a + 5, 17); L.sp(a + 2, 16, 3);
      a = gp(6); L.wind(a + 1, 6, 4, 19); L.sp(a + 2, 15, 1); L.sp(a + 3, 13, 1); L.sp(a + 2, 11, 1); L.sp(a + 3, 9, 1);
      a = isl(10, 10, 4); L.e('moth', a + 6, 7.5); L.sp(a + 3, 9, 4); L.jar(a + 8, 10);
      a = gp(9); L.mv(a + 1, 11, 2, 5, 0, 5); L.arc(a, 9, 9, 2);
      a = isl(8, 13, 4); L.cp(a + 2, 13); L.e('spitter', a + 6, 13);
      a = gp(8); L.cr(a + 1, 13, 2); L.cr(a + 5, 12, 2); L.sp(a + 1, 12, 2); L.sp(a + 5, 11, 2);
      a = isl(9, 12, 4); L.spring(a + 4, 12); L.sp(a + 4, 9, 1); L.sp(a + 4, 7, 1); L.plat(a + 5, 4, 4); L.shard(a + 7, 3.6);
      a = gp(6); L.arc(a, 10, 6, 1);
      a = isl(12, 15, 5); L.e('charger', a + 8, 15); L.sp(a + 3, 14, 5); L.jar(a + 2, 15, 'ember');
      a = gp(10); L.wind(a + 2, 5, 3, 20); L.wind(a + 6, 5, 3, 20); L.sp(a + 3, 12, 1); L.sp(a + 3, 10, 1); L.sp(a + 7, 9, 1); L.sp(a + 7, 7, 1); L.e('moth', a + 5, 12);
      a = isl(8, 8, 4); L.cp(a + 2, 8); L.sp(a + 4, 7, 3);
      a = gp(12); L.mv(a + 1, 8, 2, 0, 6, 4.5); L.mv(a + 5, 14, 2, 0, -6, 4.5); L.mv(a + 9, 9, 2, 0, 5, 4.5, .25); L.sp(a + 1, 7, 2); L.sp(a + 5, 8, 2); L.sp(a + 9, 8, 2);
      a = isl(12, 14, 5); L.e('beetle', a + 4, 14); L.e('urchin', a + 8, 14); L.plat(a + 3, 11, 3); L.plat(a + 7, 8, 3); L.shard(a + 8, 7.6); L.sp(a + 3, 10, 3);
      a = gp(7); L.plat(a + 3, 15, 1); L.arc(a, 12, 7, 1.5);
      a = isl(9, 16, 4); L.e('moth', a + 4, 13); L.e('moth', a + 7, 11.5); L.sp(a + 2, 15, 5);
      a = gp(5); L.wind(a + 1, 4, 3, 21); L.sp(a + 2, 13, 1); L.sp(a + 2, 11, 1); L.sp(a + 2, 9, 1); L.sp(a + 2, 7, 1);
      a = isl(7, 7, 4); L.cp(a + 1, 7); L.sp(a + 3, 6, 3);
      a = gp(14); L.cr(a + 1, 8, 2); L.cr(a + 4, 9, 2); L.cr(a + 7, 10, 2); L.cr(a + 10, 11, 2); for (const [i, y] of [[1, 7], [4, 8], [7, 9], [10, 10]]) L.sp(a + i, y, 2); L.plat(a + 7, 17, 2); L.shard(a + 8, 16.6); L.wind(a + 9, 8, 3, 17);
      a = isl(10, 13, 4); L.e('spitter', a + 7, 13); L.jar(a + 2, 13, 'heart'); L.sp(a + 3, 12, 3);
      a = gp(5); L.arc(a, 11, 5, 1.5);
      a = isl(L.w - L.x, 15, 8); L.sp(a + 3, 14, 8); L.e('charger', a + 8, 15); L.exit(a + 18, 15);
      return L;
    }
  },
  {
    id: 'ice', name: 'Aurora Peaks', theme: 'ice', blurb: 'Slippery ground and plenty of shadows',
    missions: [{ k: 'kills', n: 14 }, { k: 'shards', n: 3 }, { k: 'nohurt', n: 2 }],
    make() {
      const L = new Build(232, 26); let a; L.ice = true; L.start = [4, 19];
      a = L.G(18, 19); L.sign(8, 19, 'ice'); L.sp(a + 10, 18, 5); L.e('beetle', a + 14, 19);
      a = L.gap(4); L.arc(a, 17, 4, 1.5);
      a = L.G(12, 18); L.e('beetle', a + 4, 18); L.e('beetle', a + 8, 18); L.sp(a + 3, 17, 5);
      a = L.G(5, 15); a = L.G(5, 12); L.sp(a, 11, 5);
      a = L.G(6, 20); L.spikes(a + 1, 20, 4); L.plat(a + 2, 11, 2);
      a = L.G(14, 14); L.cp(a + 2, 14); L.e('charger', a + 9, 14); L.sp(a + 4, 13, 6); L.plat(a + 5, 10, 3); L.sp(a + 5, 9, 3); L.plat(a + 9, 7, 3); L.shard(a + 10, 6.6);
      a = L.gap(9); L.mv(a + 1, 14, 2, 5, 0, 4.2); L.arc(a, 12, 9, 2);
      a = L.G(12, 16); L.e('spitter', a + 9, 16); L.e('beetle', a + 5, 16); L.jar(a + 2, 16, 'ember'); L.sp(a + 3, 15, 4);
      a = L.G(8, 19); L.spikes(a + 2, 19, 1); L.spikes(a + 5, 19, 1); L.sp(a + 3, 17, 2);
      // climb shaft
      a = L.G(9, 19); L.block(a + 2, 6, 2, 10); L.block(a + 7, 9, 2, 10); L.sp(a + 5, 17, 1); L.sp(a + 5, 15, 1); L.sp(a + 5, 13, 1); L.sp(a + 5, 11, 1);
      a = L.G(12, 11); L.cp(a + 2, 11); L.e('moth', a + 5, 8.5); L.e('moth', a + 9, 7.5); L.sp(a + 4, 10, 5);
      a = L.gap(12); L.cr(a + 1, 11, 2); L.cr(a + 5, 12, 2); L.cr(a + 9, 11, 2); L.sp(a + 1, 10, 2); L.sp(a + 5, 11, 2); L.sp(a + 9, 10, 2);
      a = L.G(16, 13); L.e('charger', a + 6, 13); L.e('beetle', a + 11, 13); L.block(a + 12, 7, 4, 6); L.crack(a + 12, 11, 4, 2); L.shard(a + 14, 6.6); L.sp(a + 4, 12, 5); L.plat(a + 8, 10, 2);
      a = L.G(14, 17); L.e('urchin', a + 5, 17); L.e('spitter', a + 11, 17); L.jar(a + 2, 17, 'heart'); L.sp(a + 7, 16, 3);
      a = L.gap(10); L.mv(a + 1, 17, 2, 0, -5, 4); L.mv(a + 5, 12, 2, 0, 5, 4); L.plat(a + 8, 14, 2); L.sp(a + 1, 11, 2); L.sp(a + 5, 10, 2);
      a = L.G(14, 14); L.cp(a + 1, 14); L.e('beetle', a + 5, 14); L.e('beetle', a + 9, 14); L.e('moth', a + 7, 11); L.spring(a + 11, 14); L.plat(a + 12, 6, 4); L.shard(a + 14, 5.6); L.sp(a + 12, 5, 2);
      a = L.gap(6); L.arc(a, 11, 6, 1.5);
      a = L.G(16, 16); L.e('charger', a + 10, 16); L.e('beetle', a + 4, 16); L.sp(a + 3, 15, 8);
      a = L.G(L.w - L.x, 18); L.e('beetle', a + 4, 18); L.e('charger', a + 10, 18); L.sp(a + 3, 17, 6); L.exit(a + 19, 18);
      return L;
    }
  },
  {
    id: 'forge', name: 'Ash Castle', theme: 'forge', blurb: 'Face the Shadow Lord', boss: true, gate: 'boss',
    missions: [{ k: 'boss', n: 1 }, { k: 'shards', n: 3 }, { k: 'deaths', n: 3 }],
    make() {
      const L = new Build(206, 24); let a; L.start = [4, 17];
      a = L.G(14, 17); L.sp(a + 8, 16, 4); L.e('beetle', a + 11, 17);
      a = L.gap(5, 21); L.arc(a, 14, 5, 1.5);
      a = L.G(9, 16); L.e('spitter', a + 6, 16); L.sp(a + 2, 15, 3);
      a = L.gap(9, 20); L.cr(a + 1, 16, 2); L.cr(a + 4, 15, 2); L.cr(a + 7, 14, 1); L.sp(a + 1, 15, 2); L.sp(a + 4, 14, 2);
      a = L.G(14, 14); L.cp(a + 1, 14); L.e('charger', a + 9, 14); L.plat(a + 3, 11, 3); L.plat(a + 7, 8, 3); L.shard(a + 8, 7.6); L.sp(a + 3, 10, 3); L.sp(a + 5, 13, 4);
      a = L.G(6, 17); L.spikes(a + 1, 17, 4); L.arc(a, 12, 6, 1);
      a = L.G(12, 14); L.block(a + 5, 7, 2, 7); L.crack(a + 5, 12, 2, 2); L.e('urchin', a + 9, 14); L.sp(a + 5, 6, 2); L.jar(a + 2, 14, 'ember');
      a = L.gap(12, 20); L.mv(a + 1, 14, 2, 3, 0, 3.6); L.mv(a + 7, 12, 2, 3, 0, 3.6, .5); L.arc(a, 11, 12, 2); L.e('moth', a + 6, 9);
      a = L.G(10, 14); L.cp(a + 2, 14); L.e('beetle', a + 6, 14); L.sp(a + 4, 13, 4);
      a = L.G(9, 18); L.block(a + 7, 7, 2, 11); L.block(a + 1, 5, 2, 10); L.sp(a + 5, 16, 1); L.sp(a + 5, 13, 1); L.sp(a + 5, 10, 1); L.shard(a + 1.5, 4.6);
      a = L.G(12, 9); L.e('spitter', a + 9, 9); L.e('moth', a + 5, 6.5); L.sp(a + 3, 8, 4); L.crack(a + 5, 9, 2, 1); L.block(a + 4, 10, 6, 4, AIR); L.shard(a + 8, 13.6); L.sp(a + 5, 13, 2); L.plat(a + 5, 12, 1);
      a = L.gap(10, 20); L.mv(a + 1, 9, 2, 0, 6, 4); L.mv(a + 5, 15, 2, 0, -5, 4); L.plat(a + 8, 12, 2); L.sp(a + 1, 8, 2); L.sp(a + 5, 9, 2);
      a = L.G(16, 15); L.e('charger', a + 5, 15); L.e('charger', a + 11, 15); L.sp(a + 3, 14, 8); L.jar(a + 13, 15, 'heart');
      a = L.G(12, 17); L.cp(a + 5, 17); L.jar(a + 7, 17, 'ember'); L.jar(a + 8, 17, 'heart');
      // arena
      a = L.G(30, 17); L.arena = [a * T, (a + 30) * T, 17 * T]; L.plat(a + 4, 13, 4); L.plat(a + 22, 13, 4); L.plat(a + 13, 11, 4);
      L.e('boss', a + 21, 17);
      a = L.G(L.w - L.x, 17); L.exit(a + 8, 17); L.sp(a + 2, 16, 4);
      return L;
    }
  }
];

/* ---------- collisions + player motion (shared by the game and the reachability test) ---------- */
class Grid {
  constructor(L) { this.w = L.w; this.h = L.h; this.g = L.g; this.L = L; }
  at(tx, ty) { if (tx < 0 || tx >= this.w) return ROCK; if (ty < 0) return AIR; if (ty >= this.h) return AIR; return this.g[ty * this.w + tx]; }
  solid(tx, ty) { const v = this.at(tx, ty); return v === ROCK || v === CRACK; }
  solidPx(x, y) { return this.solid(Math.floor(x / T), Math.floor(y / T)); }
}

function newPlayer(x, y) {
  return { x, y, vx: 0, vy: 0, face: 1, ground: false, wall: 0, coy: 0, buf: 0, jumps: 1, canDash: true, dash: 0, dashCd: 0,
    pound: 0, lock: 0, drop: 0, jumping: false, ride: null, inWind: false, ev: [], idle: 0 };
}

// W: { grid, plats:[{x,y,w,vx,vy}], springs, winds, ice, breakTile(tx,ty) }
// p.x is the centre, p.y the feet
function stepPlayer(p, i, W, dt) {
  const G = W.grid, ev = p.ev, hw = PH.w / 2;
  p.buf -= dt; p.coy -= dt; p.dashCd -= dt; p.lock -= dt; p.drop -= dt;
  if (i.jumpP) p.buf = .13;
  const ax = p.lock > 0 ? 0 : i.ax;
  if (ax && p.dash <= 0) p.face = ax > 0 ? 1 : -1;

  if (i.dashP && p.dashCd <= 0 && p.canDash && p.lock <= 0) {
    if (ax) p.face = ax > 0 ? 1 : -1;
    p.dash = PH.dashT; p.dashCd = PH.dashCd; p.canDash = p.ground; p.pound = 0; ev.push('dash');
  }
  if (i.downP && !p.ground && p.dash <= 0 && !p.pound && p.lock <= 0) { p.pound = .12; p.vx = 0; p.vy = -80; ev.push('pound'); }

  // jump
  if (p.buf > 0 && p.lock <= 0) {
    if (p.coy > 0 && i.down && p.onPlank) { p.drop = .2; p.buf = 0; p.coy = 0; p.ground = false; }
    else if (p.coy > 0) { p.vy = -PH.jump; p.coy = 0; p.buf = 0; p.jumping = true; p.dash = 0; p.pound = 0; ev.push('jump'); if (p.ride) p.vx += p.ride.vx || 0; }
    else if (p.wall && !p.ground) { p.vy = -PH.wjy; p.vx = -p.wall * PH.wjx; p.face = -p.wall; p.buf = 0; p.jumping = true; p.lock = .13; p.dash = 0; p.jumps = 1; p.canDash = true; p.pound = 0; ev.push('wjump'); }
    else if (p.jumps > 0) { p.jumps--; p.vy = -PH.jump2; p.buf = 0; p.jumping = true; p.dash = 0; p.pound = 0; ev.push('jump2'); }
  }

  p.inWind = false;
  for (const w of W.winds) if (p.x > w.x && p.x < w.x + w.w && p.y > w.y && p.y - 20 < w.y + w.h) p.inWind = true;

  if (p.dash > 0) { p.dash -= dt; p.vy = 0; p.vx = p.face * PH.dash; if (p.dash <= 0) p.vx = p.face * PH.run; }
  else if (p.pound > 0 && p.pound < 1) { p.pound -= dt; p.vx = 0; if (p.pound <= 0) { p.pound = 1; p.vy = PH.vmax * 1.15; } }
  else {
    const ice = W.ice && p.ground;
    if (p.lock <= 0) {
      const tgt = ax * PH.run;
      if (ax) { const a = (ice ? PH.iceAcc : p.ground ? PH.acc : PH.airAcc) * dt; p.vx = p.vx < tgt ? Math.min(tgt, p.vx + a) : Math.max(tgt, p.vx - a); }
      else { const f = (ice ? PH.iceFric : p.ground ? PH.fric : PH.airFric) * dt; p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f; }
    }
    if (p.inWind && !p.pound) { p.vy += (p.vy > -430 ? -1500 : 400) * dt; p.jumps = 1; p.canDash = true; }
    else {
      let g = p.vy < 0 ? PH.g : PH.gFall;
      if (p.jumping && !i.jump && p.vy < -260) g *= 2.4;
      p.vy = Math.min(p.pound ? PH.vmax * 1.15 : PH.vmax, p.vy + g * dt);
    }
  }

  // carried by a platform
  if (p.ride) { p.x += (p.ride.vx || 0) * dt; const s = Math.sign(p.ride.vx || 0); if (s && (G.solidPx(p.x + s * hw, p.y - 4) || G.solidPx(p.x + s * hw, p.y - PH.h + 4))) p.x -= p.ride.vx * dt; }

  // ---- horizontal
  p.x += p.vx * dt; p.wall = 0;
  {
    const top = Math.floor((p.y - PH.h + 1) / T), bot = Math.floor((p.y - 1) / T);
    for (const s of [-1, 1]) {
      const tx = Math.floor((p.x + s * hw) / T);
      for (let ty = top; ty <= bot; ty++) if (G.solid(tx, ty)) {
        if (G.at(tx, ty) === CRACK && p.dash > 0) { W.breakTile(tx, ty); continue; }
        p.x = s > 0 ? tx * T - hw - .01 : (tx + 1) * T + hw + .01;
        if (p.vx * s > 0) { p.vx = 0; if (p.dash > 0) p.dash = 0; }
        break;
      }
      // touching a wall? (needs most of the body beside it)
      const wx = Math.floor((p.x + s * (hw + 3)) / T);
      if (wx >= 0 && wx < G.w && G.solid(wx, Math.floor((p.y - 8) / T)) && G.solid(wx, Math.floor((p.y - 32) / T))) { if (!p.wall || ax * s > 0) p.wall = s; }
    }
  }
  if (p.wall && !p.ground && p.vy > PH.wallSlide && ax * p.wall > 0 && !p.pound) { p.vy = PH.wallSlide; p.slide = true; } else p.slide = false;

  // ---- vertical
  const was = p.ground, oy = p.y; p.ground = false; p.onPlank = false; p.ride = null;
  p.y += p.vy * dt;
  if (p.y < -30) { p.y = -30; p.vy = Math.max(0, p.vy); }
  const l = Math.floor((p.x - hw + 2) / T), r = Math.floor((p.x + hw - 2) / T);
  if (p.vy >= 0) {
    const ty = Math.floor(p.y / T);
    let land = null, brk = false;
    for (let tx = l; tx <= r; tx++) {
      const v = G.at(tx, ty);
      if (v === CRACK && p.pound) { W.breakTile(tx, ty); brk = true; continue; }
      if (v === ROCK || v === CRACK) { land = ty * T; p.onPlank = false; break; }
      if (v === PLANK && p.drop <= 0 && oy <= ty * T + 2) { land = ty * T; p.onPlank = true; }
    }
    if (land === null && p.drop <= 0) for (const q of W.plats) {
      if (q.off) continue;
      if (p.x + hw - 2 > q.x && p.x - hw + 2 < q.x + q.w && oy <= q.y + 6 + Math.abs(q.vy || 0) * dt * 2 && p.y >= q.y - (was ? 6 : 0)) { land = q.y; p.ride = q; p.onPlank = true; if (q.touch) q.touch(); break; }
    }
    if (land !== null) {
      if (!was) { p.landV = p.vy; ev.push(p.pound ? 'poundLand' : 'land'); if (p.pound) p.lock = .12; }
      p.y = land; p.vy = 0; p.ground = true; p.jumping = false; p.pound = 0; p.jumps = 1; p.coy = .1; if (p.dash <= 0) p.canDash = true;
    }
  } else {
    const ty = Math.floor((p.y - PH.h) / T);
    let hit = false;
    for (let tx = l; tx <= r; tx++) if (G.solid(tx, ty)) hit = true;
    if (hit) { // corner forgiveness
      let fixed = false;
      for (const s of [1, -1]) for (let d = 2; d <= 14 && !fixed; d += 2) {
        const nl = Math.floor((p.x + s * d - hw + 2) / T), nr = Math.floor((p.x + s * d + hw - 2) / T);
        if (!G.solid(nl, ty) && !G.solid(nr, ty) && !G.solid(nl, ty + 1) && !G.solid(nr, ty + 1)) { p.x += s * d; fixed = true; }
      }
      if (!fixed) { p.y = (ty + 1) * T + PH.h + .01; p.vy = 0; ev.push('bump'); }
    }
  }
  for (const s of W.springs) if (p.vy >= 0 && Math.abs(p.x - s.x) < 32 && p.y > s.y - 24 && p.y <= s.y + 2) {
    p.vy = -PH.spring; p.y = s.y - 25; p.ground = false; p.ride = null; p.coy = 0; p.jumping = false; p.jumps = 1; p.canDash = true; p.pound = 0; p.dash = 0; s.t = 0; ev.push('spring');
  }
}

function touchesHazard(p, G) {
  const x0 = Math.floor((p.x - 8) / T), x1 = Math.floor((p.x + 8) / T);
  for (let tx = x0; tx <= x1; tx++) {
    for (const yy of [p.y - 2, p.y - 24]) {
      const ty = Math.floor(yy / T), v = G.at(tx, ty);
      if (v === SPIKE && yy > ty * T + 20) return 'spike';
      if (v === LIQUID && yy > ty * T + 16) return 'liquid';
    }
  }
  return p.y > G.h * T + 60 ? 'fall' : null;
}

/* ---------- reachability test: which goals can the fox really get to? ---------- */
function explore(def, maxN = 4e6) {
  const L = def.make(), G = new Grid(L), plats = [];
  for (let k = 0; k < L.g.length; k++) if (L.g[k] === CRACK) L.g[k] = AIR;   // breakable
  for (const e of L.ents) {
    if (e.k === 'crumble') plats.push({ x: e.bx, y: e.by, w: e.w });
    if (e.k === 'mover') { if (e.dy) for (let y = 0; y <= Math.abs(e.dy); y += T) plats.push({ x: e.bx, y: e.by + Math.sign(e.dy) * y, w: e.w }); else plats.push({ x: Math.min(e.bx, e.bx + e.dx), y: e.by, w: e.w + Math.abs(e.dx) }); }
  }
  const W = { grid: G, plats, springs: L.springs.map(s => ({ ...s })), winds: L.winds, ice: L.ice, breakTile() { } };
  const goals = L.ents.filter(e => ['shard', 'cage', 'braz', 'exit', 'cp', 'spark', 'jar'].includes(e.k)).map(e => ({ k: e.k, x: e.x, y: e.k === 'shard' || e.k === 'spark' ? e.y - 14 : e.y - 24, tx: e.x / T | 0, ty: e.y / T, hit: false }));
  const byCol = new Map(); for (const g of goals) for (let c = g.tx - 1; c <= g.tx + 1; c++) { if (!byCol.has(c)) byCol.set(c, []); byCol.get(c).push(g); }
  const seen = new Set(), st = [newPlayer(L.start[0] * T, L.start[1] * T)]; let n = 0, far = 0;
  const acts = []; for (const ax of [-1, 0, 1]) for (const j of [0, 1]) acts.push({ ax, j, d: 0 }); acts.push({ ax: 1, j: 0, d: 1 }, { ax: -1, j: 0, d: 1 }, { ax: 1, j: 2, d: 0 }, { ax: -1, j: 2, d: 0 }, { ax: 0, j: 2, d: 0 });
  while (st.length && n < maxN) {
    const s = st.pop();
    for (const a of acts) {
      const p = { ...s, ev: [] }; let dead = false;
      for (let k = 0; k < 7; k++) {
        stepPlayer(p, { ax: a.ax, jump: a.j > 0, jumpP: a.j === 2 && k === 0, dashP: a.d && k === 0, down: false, downP: false }, W, 1 / 60);
        if (touchesHazard(p, G)) { dead = true; break; }
        const c = byCol.get(p.x / T | 0); if (c) for (const g of c) if (!g.hit && Math.abs(g.x - p.x) < 34 && Math.abs(g.y - (p.y - 21)) < 42) g.hit = true;
      }
      n++; if (dead) continue;
      if (p.x > far) far = p.x;
      const key = Math.round(p.x / 26) + ',' + Math.round(p.y / 26) + ',' + Math.round(p.vy / 400) + ',' + Math.sign(Math.round(p.vx / 240)) + ',' + p.jumps + (p.canDash ? 1 : 0) + (p.dash > 0 ? 1 : 0);
      if (!seen.has(key)) { seen.add(key); st.push(p); }
    }
  }
  const miss = goals.filter(g => !g.hit), cnt = {}; for (const e of L.ents) cnt[e.k] = (cnt[e.k] || 0) + 1;
  return { id: def.id, n, open: st.length, endX: L.x, w: L.w, far: far / T | 0, cnt, miss: miss.map(g => g.k + '@' + g.tx + ',' + g.ty.toFixed(1)) };
}
