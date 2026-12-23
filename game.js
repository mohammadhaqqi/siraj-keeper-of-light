'use strict';
/* Siraj — the game: input, world simulation, camera, rendering order, menus */
{
  const $ = id => document.getElementById(id), DT = 1 / 120;
  /* ---------- save ---------- */
  const KEY = 'siraj-save-1';
  let save = { un: 1, m: {}, best: {}, music: .6, sfx: .8, q: 'auto', shake: true };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { } };
  const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- input: keyboard, gamepad, touch ---------- */
  const keys = {}, press = {}; let device = 'kb', touch = { ax: 0, down: false, jump: false }, padPrev = [], padId = '', padState = { ax: 0, down: false, jump: false }, navT = 0;
  const MAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'd', KeyS: 'd', ArrowUp: 'j', KeyW: 'j', Space: 'j', KeyZ: 'j', ShiftLeft: 'x', ShiftRight: 'x', KeyX: 'x', KeyK: 'x', KeyF: 'f', KeyC: 'f', KeyJ: 'f', Escape: 'p', KeyP: 'p' };
  const setDevice = d => { if (device !== d) { device = d; document.body.dataset.dev = d; } };
  addEventListener('keydown', e => {
    const m = MAP[e.code]; if (e.ctrlKey || e.metaKey || e.altKey) return; Snd.init(); setDevice('kb');
    if (e.code === 'KeyM' && !e.repeat) { const on = save.music + save.sfx > 0; save.music = on ? 0 : .6; save.sfx = on ? 0 : .8; applyOpts(); store(); toast(on ? 'Sound off' : 'Sound on'); }
    if (menu) { if (e.target.type === 'range' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) return; const n = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.code]; if (n) { nav(...n); e.preventDefault(); } if (e.code === 'Escape' && !e.repeat) back(); return; }
    if (m) { if (!e.repeat) { keys[m] = (keys[m] || 0) + 1; press[m] = true; } e.preventDefault(); }
  });
  addEventListener('keyup', e => { const m = MAP[e.code]; if (m && keys[m]) keys[m] = Math.max(0, keys[m] - 1); });
  const clearKeys = () => { for (const k in keys) keys[k] = 0; for (const k in press) press[k] = false; };
  addEventListener('blur', () => { clearKeys(); if (state === 'play' && !menu) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play' && !menu) pause(); });
  addEventListener('pointerdown', e => { Snd.init(); if (e.pointerType === 'touch') setDevice('touch'); });
  function pollPad(dt) {
    let gp = null; try { for (const g of navigator.getGamepads ? navigator.getGamepads() : []) if (g && g.connected && (!gp || g.mapping === 'standard')) gp = g; } catch (e) { }
    if (!gp) { padId = ''; padState = { ax: 0, down: false, jump: false }; padPrev = []; return; }
    padId = gp.id; const B = gp.buttons.map(b => b.pressed || b.value > .5), hit = i => B[i] && !padPrev[i]; let ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (gp.mapping !== 'standard' && gp.axes.length > 9) { const h = gp.axes[9]; if (h >= -1 && h <= 1) { const a = Math.round((h + 1) * 3.5); if (a >= 1 && a <= 3) ax = 1; if (a >= 5 && a <= 7) ax = -1; if (a >= 3 && a <= 5) ay = 1; if (a === 0 || a === 1 || a === 7) ay = -1; } }
    if (B[14]) ax = -1; if (B[15]) ax = 1; if (B[12]) ay = -1; if (B[13]) ay = 1; if (Math.abs(ax) < .25) ax = 0;
    if (ax || Math.abs(ay) > .5 || B.some(Boolean)) setDevice('pad');
    if (B.some((b, i) => b && !padPrev[i])) Snd.init();
    if (menu) { navT -= dt; const nx = Math.abs(ax) > .55 ? Math.sign(ax) : 0, ny = Math.abs(ay) > .55 ? Math.sign(ay) : 0; if (!nx && !ny) navT = 0; else if (navT <= 0) { navT = navT === 0 ? .32 : .16; nav(nx, ny, true); } if (hit(0)) { const a = document.activeElement; if (a && a.closest('.menu.on')) a.click(); else nav(0, 1); } if (hit(1)) back(); else if (hit(9) && menu === 'pause') resume(); }
    else { if (hit(0)) press.j = true; if (hit(2) || hit(5) || hit(7)) press.x = true; if (hit(1) || hit(3) || hit(4) || hit(6)) press.f = true; if (hit(9) || hit(8)) press.p = true; const dn = ay > .6; if (dn && !padState.down) press.d = true; padState = { ax: Math.abs(ax) > .85 ? Math.sign(ax) : ax, down: dn, jump: B[0] }; }
    padPrev = B; padGP = gp;
  }
  let padGP = null;
  function rumble(s, w, ms) { if (device !== 'pad' || !padGP) return; try { const v = padGP.vibrationActuator; if (v) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: w }).catch(() => { }); } catch (e) { } }
  function readInput() {
    const kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), i = { ax: kx || touch.ax || padState.ax, jump: !!keys.j || touch.jump || padState.jump, down: !!keys.d || touch.down || padState.down, jumpP: !!press.j, dashP: !!press.x, downP: !!press.d, fireP: !!press.f, pauseP: !!press.p };
    for (const k in press) press[k] = false; return i;
  }

  /* ---------- canvas ---------- */
  const view = $('view'), scene = mk(10, 10), sc = scene.getContext('2d', { alpha: false }), light = mk(320, 180), lc = light.getContext('2d', { alpha: false }), post = new Post(view);
  let autoCap = clamp((+save.cap || 1.5) + (save.cap ? .25 : 0), 1, 2); // start near what this computer managed last time
  // fill the window, and render at the screen's own pixel density
  function fit(soft) {
    const w = innerWidth, h = innerHeight, asp = clamp(w / h, 1.06, 2.5), st = $('stage').style, sw = Math.min(w, h * asp), sh = sw / asp; st.width = sw + 'px'; st.height = sh + 'px'; VW = Math.round(VH * asp / 4) * 4;
    const native = Math.ceil(sh * (devicePixelRatio || 1) / VH * 4) / 4; let q = { low: 1, high: clamp(native, 1.5, 2.5), ultra: clamp(native * 1.5, 2, 3) }[save.q] || clamp(native, 1, autoCap); q = Math.floor(Math.min(q, 4096 / VW) * 4) / 4;
    const changed = q !== RS || !W; RS = q; BS = RS >= 2 ? 2 : RS >= 1.5 ? 1.5 : 1; view.width = scene.width = Math.round(VW * RS); view.height = scene.height = Math.round(VH * RS); light.width = Math.ceil(VW / 4);
    if (W && changed && soft !== true) { W.ter = new Terrain(W.L, W.def.theme, terRS()); W.bg = useBG(W.def.theme); } if (W) { if (state === 'title') titleCam(); else [W.cam.x, W.cam.y] = camGoal(); }
  }
  const terRS = () => state === 'title' ? Math.min(3, RS * 2) : RS; let fitT = 0; addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fit, 120); });

  /* ---------- world ---------- */
  let W = null, state = 'title', menu = null, lvl = 0, clock = 0, iris = { x: .5, y: .5, r: 2, to: 2, cb: null };
  const SIZE = { beetle: [44, 32], moth: [44, 36], urchin: [40, 40], spitter: [44, 62], charger: [62, 52] }, HP = { beetle: 1, moth: 1, urchin: 1, spitter: 2, charger: 2 };
  const HINT = {
    move: { kb: 'Move with the arrow keys or A and D', pad: 'Move with the left stick or D-pad', touch: 'Drag the left circle to move' },
    jump: { kb: 'Press Space to jump. Hold it to jump higher', pad: 'Press A to jump. Hold it to jump higher', touch: 'Tap Jump. Hold it to jump higher' },
    stomp: { kb: 'Land on beetles to scatter them. Stay off anything with spikes!', all: 1 },
    double: { kb: 'Jump again in mid-air to cross wide gaps', all: 1 },
    dash: { kb: 'Dash with Shift or X. Dashing smashes cracked walls', pad: 'Dash with X or RT. Dashing smashes cracked walls', touch: 'Tap Dash to smash through cracked walls' },
    fire: { kb: 'Once you have the ember, fire light with F or C', pad: 'Once you have the ember, fire light with B', touch: 'Once you have the ember, tap Fire to shoot light' },
    pound: { kb: 'Press ↓ in mid-air to slam through cracked floors', pad: 'Push the stick down in mid-air to slam the ground', touch: 'Drag down in mid-air to slam the ground' },
    cage: { kb: 'Dash into cages or land on them to free the fireflies', all: 1 },
    wall: { kb: 'Slide on a wall, then jump to climb between the two walls', all: 1 },
    braz: { kb: 'Touch all four braziers to light them. The gate stays shut until you do', all: 1 },
    wind: { kb: 'Updrafts carry you up. Step in and let the wind lift you', all: 1 },
    ice: { kb: 'Ice is slippery. Start stopping early', all: 1 }
  };
  const MTXT = { shards: n => `Find ${n} hidden moon shards`, sparks: n => `Collect ${n} sparks`, kills: n => `Defeat ${n} shadows`, cages: n => `Free ${n} fireflies`, braz: n => `Light ${n} braziers`, time: n => `Finish within ${fmt(n)}`, nohurt: n => `Take no more than ${n} hits`, boss: () => 'Defeat the Shadow Lord', deaths: n => `Fall no more than ${n} times` };
  const fmt = s => { s = Math.floor(s); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
  const mval = (m, w) => ({ shards: w.shards, sparks: w.sparks, kills: w.kills, cages: w.cages, braz: w.braz, time: Math.floor(w.t), nohurt: w.hits, boss: w.bossDead ? 1 : 0, deaths: w.deaths })[m.k];
  const mdone = (m, w) => ['time', 'nohurt', 'deaths'].includes(m.k) ? mval(m, w) <= m.n : mval(m, w) >= m.n;

  function loadLevel(i) {
    lvl = i; const def = LEVELS[i], L = def.make(), grid = new Grid(L);
    W = { def, L, grid, th: THEMES[def.theme], ter: new Terrain(L, def.theme, terRS()), bg: useBG(def.theme), plats: [], springs: L.springs, winds: L.winds, ice: L.ice, foes: [], items: [], shots: [], bolts: [], parts: [], lights: [], waves: [], t: 0, sparks: 0, shards: 0, kills: 0, cages: 0, braz: 0, hits: 0, deaths: 0, hp: 4, maxHp: 4, ember: false, inv: 0, cam: { x: 0, y: 0, sh: 0, z: 1 }, stop: 0, hurtFx: 0, boss: null, bossDead: false, won: 0, dying: 0, hint: null, safe: null,
      breakTile(tx, ty) { const st = [[tx, ty]]; while (st.length) { const [x, y] = st.pop(); if (grid.at(x, y) !== CRACK) continue; L.g[y * L.w + x] = AIR; burst(x * T + 24, y * T + 24, 10, W.th.rock[0], 260); W.ter.invalidate(x, y); st.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); } Snd.play('break'); shake(.35); W.stop = .04; rumble(.6, .4, 120); } };
    for (const e of L.ents) {
      const o = { ...e };
      if (SIZE[e.k]) W.foes.push(Object.assign(o, { dir: -1, vy: 0, hp: HP[e.k], hx: e.x, hy: e.y, ph: hash(e.x | 0) * 6, cd: 1.2, w: SIZE[e.k][0], h: SIZE[e.k][1], st: 'idle', hit: 0, dead: 0 }));
      else if (e.k === 'mover') W.plats.push(Object.assign(o, { x: e.bx, y: e.by, vx: 0, vy: 0 }));
      else if (e.k === 'crumble') { const q = Object.assign(o, { x: e.bx, y: e.by, vx: 0, vy: 0, ct: 0, off: false }); q.touch = () => { if (!q.ct) q.ct = .001; }; W.plats.push(q); }
      else if (e.k === 'boss') W.boss = newBoss(e.x, L.arena);
      else W.items.push(o);
    }
    W.p = newPlayer(L.start[0] * T, L.start[1] * T); W.start = { x: W.p.x, y: W.p.y }; W.safe = { ...W.start }; W.cp = { ...W.start }; W.f = { ph: 0, sx: 1, sy: 1, tail: 0, ear: 0, earV: 0, lamp: 0, lampV: 0, rot: 0, trail: [] };
    W.rib = [0, 1].map(k => Array.from({ length: 8 }, (_, n) => ({ x: W.p.x - n * 6, y: W.p.y - 28, ox: W.p.x - n * 6, oy: W.p.y - 28 })));
    const [cx, cy] = camGoal(); W.cam.x = cx; W.cam.y = cy; $('boss').hidden = true; hudDirty = true;
  }
  function newBoss(x, arena) { return { x, y: arena[2] - 260, hx: x, max: 9, hp: 9, st: 'sleep', t: 0, n: 0, phase: 0, hit: 0, dead: 0, dz: 0, arena, hands: [{ x: x - 120, y: arena[2] - 180, s: 1 }, { x: x + 120, y: arena[2] - 180, s: -1 }], act: 0 }; }

  /* ---------- particles ---------- */
  const part = o => { if (W.parts.length < 420) W.parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, t: 0, d: .6, r: 5, c: '#ffffff', k: 'glow', dr: 0 }, o)); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  function burst(x, y, n, c, sp, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = sp * (.3 + Math.random() * .8); part({ x: x + rnd(-12, 12), y: y + rnd(-12, 12), vx: Math.cos(a) * s, vy: Math.sin(a) * s - sp * .4, g: 1300, d: rnd(.4, .9), r: rnd(3, 9), c, k: 'bit', a: Math.random() * 6, va: rnd(-12, 12), ...o }); } }
  const glowBurst = (x, y, n, c, sp, r = 14) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + Math.random(); part({ x, y, vx: Math.cos(a) * sp * rnd(.4, 1), vy: Math.sin(a) * sp * rnd(.4, 1), dr: 3, d: rnd(.35, .8), r: rnd(r * .5, r), c }); } };
  const dust = (x, y, n, vx = 0) => { for (let i = 0; i < n; i++) part({ k: 'dust', x: x + rnd(-14, 14), y: y - 3, vx: vx + rnd(-70, 70), vy: rnd(-60, -8), dr: 3, d: rnd(.3, .65), r: rnd(8, 18), c: W.th.cap[1] }); };
  const wave = (x, y, amp = .03) => { W.waves.push({ x, y, t: 0, amp }); if (W.waves.length > 4) W.waves.shift(); };
  const shake = a => { if (save.shake && !calmMotion) W.cam.sh = Math.min(1, W.cam.sh + a); };

  /* ---------- damage ---------- */
  function hurt(dir, hard) {
    if (W.inv > 0 || W.won || W.dying) return; const p = W.p; W.hp--; W.hits++; W.inv = 1.5; W.hurtFx = 1; W.stop = .07; shake(.6); rumble(1, .6, 220); Snd.play('hurt'); hudDirty = true;
    if (!hard) { p.vx = dir * 330; p.vy = -430; p.lock = .24; p.dash = 0; p.pound = 0; p.ground = false; } burst(p.x, p.y - 24, 8, '#ff6f8c', 220);
    if (W.hp <= 0) die();
  }
  function die() { if (W.dying) return; W.dying = 1; W.deaths++; W.p.vy = -520; closeIris(() => { const c = W.cp; respawn(c); W.hp = W.maxHp; W.ember = false; if (W.boss && !W.bossDead && W.boss.st !== 'sleep') { const hp = Math.min(W.boss.max, W.boss.hp + 1), a = W.L.arena; W.boss = newBoss(W.boss.hx, a); W.boss.hp = hp; $('boss').hidden = true; Snd.music('forge'); } W.shots = []; hudDirty = true; }, .5); }
  function hazard(kind) { if (W.dying || W.won) return; if (kind === 'spike') { if (W.inv > 0) { if (W.p.vy > -100) W.p.vy = -560; return; } hurt(-W.p.face); if (!W.dying) W.p.vy = -620; return; }
    if (kind === 'liquid') { for (let i = 0; i < 16; i++) part({ x: W.p.x + rnd(-16, 16), y: W.p.y - 8, vx: rnd(-130, 130), vy: rnd(-460, -140), g: 1200, d: rnd(.4, .8), r: rnd(5, 12), c: W.th.liq[0] }); Snd.play('break'); }
    W.inv = 0; hurt(0, true); if (W.dying) return; W.dying = 1; closeIris(() => respawn(W.safe), .28); }
  function respawn(c) { const p = newPlayer(c.x, c.y); W.p = p; W.dying = 0; W.inv = 1.4; W.hurtFx = 0; for (const r of W.rib) for (const n of r) { n.x = n.ox = p.x; n.y = n.oy = p.y - 28; } const [cx, cy] = camGoal(); W.cam.x = cx; W.cam.y = cy; openIris(); }
  function closeIris(cb, d = .5) { iris.v = -2 / d; iris.cb = cb; iris.r = Math.min(iris.r, 1.3); }
  function openIris() { iris.r = 0; iris.v = 2.6; iris.cb = null; }

  function killFoe(e, how) { if (e.dead) return; e.hp--; e.hit = .22; W.stop = .05; Snd.play('stomp'); shake(.25); rumble(.4, .5, 90); if (e.hp <= 0) { e.dead = .001; W.kills++; hudDirty = true; burst(e.x, e.y - e.h / 2, 9, '#4a3588', 260); glowBurst(e.x, e.y - e.h / 2, 12, W.th.glow, 260); wave(e.x, e.y - e.h / 2, .012); W.sparks += 2; } else if (e.k === 'charger') { e.st = 'idle'; e.cd = .8; } }
  function collect(it) {
    const x = it.x, y = it.y - 20; it.got = true; hudDirty = true;
    if (it.k === 'spark') { W.sparks++; Snd.play('spark'); glowBurst(x, y, 5, '#ffc04a', 120, 10); }
    if (it.k === 'shard') { W.shards++; Snd.play('shard'); glowBurst(x, y, 24, '#ff7ae0', 340, 18); wave(x, y, .03); W.stop = .1; toast(`Moon shard ${W.shards} of 3`); }
    if (it.k === 'heart') { W.hp = Math.min(W.maxHp + 1, W.hp + 1); Snd.play('power'); glowBurst(x, y, 14, '#ff5f80', 220); }
    if (it.k === 'ember') { W.ember = true; Snd.play('power'); glowBurst(x, y, 20, '#ff8a3a', 280); wave(x, y, .02); toast({ kb: 'You have the ember: press F to fire', pad: 'You have the ember: press B to fire', touch: 'You have the ember: tap Fire' }[device]); }
  }
  function smash(it) { if (it.got) return; it.got = true; Snd.play('break'); hudDirty = true; W.stop = .03;
    if (it.k === 'jar') { burst(it.x, it.y - 20, 12, '#c96f52', 260); if (it.has === 'spark') { for (let i = 0; i < 5; i++) { W.sparks++; part({ x: it.x, y: it.y - 24, vx: rnd(-120, 120), vy: rnd(-360, -180), g: 700, d: .7, r: 14, c: '#ffc04a' }); } Snd.play('spark'); } else W.items.push({ k: it.has, x: it.x, y: it.y, vy: -420, fy: it.y, age: 0 }); }
    if (it.k === 'cage') { W.cages++; burst(it.x, it.y - 30, 12, '#8a5fd0', 280); glowBurst(it.x, it.y - 30, 18, '#d8ff7a', 260); toast(`Firefly freed: ${W.cages} of 5`); for (let i = 0; i < 6; i++) part({ x: it.x, y: it.y - 30, vx: rnd(-50, 50), vy: rnd(-150, -60), d: 2.4, r: 14, c: '#d8ff7a' }); } }

  /* ---------- simulation step ---------- */
  function step(i) {
    const p = W.p, G = W.grid; clock += DT;
    if (W.stop > 0) { W.stop -= DT; return; } if (!W.won && !W.dying) W.t += DT; W.inv -= DT; W.hurtFx = Math.max(0, W.hurtFx - DT * 2.2);
    for (const q of W.plats) {
      if (q.k === 'mover') { const s = (1 - Math.cos(TAU * (W.t / q.per + q.ph))) / 2, nx = q.bx + q.dx * s, ny = q.by + q.dy * s; q.vx = (nx - q.x) / DT; q.vy = (ny - q.y) / DT; if (Math.abs(q.vx) > 900) q.vx = 0; q.x = nx; q.y = ny; }
      else if (q.ct) { q.ct += DT; if (!q.off && q.ct > .6) { q.off = true; burst(q.x + q.w / 2, q.y + 8, 10, W.th.plank[0], 160); Snd.play('break'); } if (q.ct > 3) { q.ct = 0; q.off = false; } }
    }
    for (const s of W.springs) s.t += DT;
    if (W.dying) { p.vy += PH.g * DT; p.y += p.vy * DT; if (W.hp > 0) p.y = Math.min(p.y, G.h * T + 200); }
    else if (W.won) { W.won += DT; p.vx = 0; p.x = damp(p.x, W.exitX, 5, DT); p.y -= 40 * DT; if (Math.random() < .4) glowBurst(p.x, p.y - 30, 1, '#fff2b0', 160); if (W.won > 1.6 && !W.shown) { W.shown = true; finish(); } }
    else {
      stepPlayer(p, i, W, DT); playerEvents(p);
      if (W.boss && W.boss.st !== 'sleep' && !W.bossDead) { const a = W.L.arena; p.x = clamp(p.x, a[0] + 20, a[1] - 20); }
      const hz = touchesHazard(p, G); if (hz) hazard(hz);
      if (p.ground && !p.ride && !hz) { const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T); if (G.at(tx, ty) === ROCK && G.at(tx - 1, ty) === ROCK && G.at(tx + 1, ty) === ROCK && G.at(tx, ty - 1) === AIR && G.at(tx - 1, ty - 1) !== SPIKE && G.at(tx + 1, ty - 1) !== SPIKE) W.safe = { x: p.x, y: p.y }; }
      if (i.fireP && W.ember && W.bolts.length < 4) { W.bolts.push({ x: p.x + p.face * 22, y: p.y - 24, vx: p.face * 700 + p.vx * .3, t: 0 }); Snd.play('fire'); W.f.sx = 1.12; }
    }
    interact(p); for (const e of W.foes) foe(e, p); W.foes = W.foes.filter(e => e.dead < .34);
    if (W.boss) boss(W.boss, p);
    for (const b of W.bolts) { b.t += DT; b.x += b.vx * DT; if (Math.random() < .5) part({ x: b.x, y: b.y + rnd(-4, 4), vx: b.vx * .15, d: .3, r: 11, c: '#ff8a3a' }); const tx = Math.floor(b.x / T), ty = Math.floor(b.y / T); if (G.solid(tx, ty)) { if (G.at(tx, ty) === CRACK) W.breakTile(tx, ty); b.t = 9; glowBurst(b.x, b.y, 8, '#ff8a3a', 180); } }
    W.bolts = W.bolts.filter(b => b.t < .95);
    for (const s of W.shots) { s.t += DT; s.vy += (s.g || 0) * DT; s.x += s.vx * DT; s.y += s.vy * DT; if (Math.random() < .3) part({ x: s.x, y: s.y, d: .35, r: s.r, c: s.c || '#ff7ae0' }); if (!s.low && G.solidPx(s.x, s.y)) { s.t = 99; glowBurst(s.x, s.y, 8, s.c || '#ff7ae0', 160); } if (s.low && !G.solidPx(s.x, s.y + 30)) s.t = 99; if (!W.dying && Math.abs(s.x - p.x) < s.r + 10 && Math.abs(s.y - (p.y - 21)) < s.r + 18) { if (p.dash > 0 && !s.low) { s.t = 99; glowBurst(s.x, s.y, 8, '#7dfff0', 200); } else hurt(Math.sign(p.x - s.x) || 1); } }
    W.shots = W.shots.filter(s => s.t < (s.life || 4));
    for (const q of W.parts) { q.t += DT; q.vy += q.g * DT; if (q.dr) { const k = Math.exp(-q.dr * DT); q.vx *= k; q.vy *= k; } q.x += q.vx * DT; q.y += q.vy * DT; if (q.va) q.a += q.va * DT; if (q.k === 'bit' && q.vy > 0 && G.solidPx(q.x, q.y + 3)) { q.vy *= -.35; q.vx *= .6; } }
    W.parts = W.parts.filter(q => q.t < q.d); for (const w of W.waves) w.t += DT; W.waves = W.waves.filter(w => w.t < .7);
    animate(p, i); camera(p);
  }
  function playerEvents(p) {
    const f = W.f; for (const e of p.ev) {
      if (e !== 'land' || p.landV > 300) Snd.play(e);
      if (e === 'jump' || e === 'wjump') { f.sx = .78; f.sy = 1.26; dust(p.x - (e === 'wjump' ? p.face * 14 : 0), p.y, 5); }
      if (e === 'jump2') { f.sx = .8; f.sy = 1.22; f.spin = .42; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; part({ x: p.x + Math.cos(a) * 12, y: p.y + Math.sin(a) * 4, vx: Math.cos(a) * 170, vy: Math.sin(a) * 50 + 40, dr: 4, d: .45, r: 11, c: '#5ff5e0' }); } }
      if (e === 'dash') { f.sx = 1.35; f.sy = .72; f.trail = []; shake(.12); rumble(.2, .5, 80); glowBurst(p.x, p.y - 22, 8, '#5ff5e0', 200); }
      if (e === 'land') { const k = clamp(p.landV / 1000, .1, 1); f.sx = 1 + .36 * k; f.sy = 1 - .34 * k; if (p.landV > 250) dust(p.x, p.y, 3 + k * 6 | 0); }
      if (e === 'poundLand') { f.sx = 1.5; f.sy = .55; shake(.55); rumble(1, .5, 160); wave(p.x, p.y, .03); dust(p.x - 14, p.y, 8, -160); dust(p.x + 14, p.y, 8, 160); for (const q of W.foes) if (!q.dead && Math.abs(q.x - p.x) < 120 && Math.abs(q.y - p.y) < 50 && q.k !== 'spitter') killFoe(q); }
      if (e === 'spring') { f.sx = .7; f.sy = 1.4; glowBurst(p.x, p.y, 10, '#ff9db4', 220); rumble(.4, .3, 90); }
    } p.ev.length = 0;
  }
  function interact(p) {
    const py = p.y - 21, atk = p.dash > 0 || p.pound > 0; W.hint = null;
    for (const s of W.L.signs) if (Math.abs(s.x - p.x) < 120 && Math.abs(s.y - p.y) < 130) W.hint = s;
    for (const it of W.items) {
      if (it.vy !== undefined) { it.age += DT; it.vy += 1400 * DT; it.y = Math.min(it.fy, it.y + it.vy * DT); if (it.age < .35) continue; } if (it.got || W.dying) continue;
      const dx = Math.abs(it.x - p.x), dy = it.y - p.y; if (dx > 120) continue;
      if (it.k === 'spark') { if (dx < 30 && Math.abs(it.y - 16 - py) < 38) collect(it); }
      else if (it.k === 'shard' || it.k === 'heart' || it.k === 'ember') { if (dx < 38 && Math.abs(it.y - 22 - py) < 46) collect(it); }
      else if (it.k === 'jar' || it.k === 'cage') { const h = it.k === 'jar' ? 44 : 58, hit = dx < 40 && dy > -30 && dy < h; for (const b of W.bolts) if (Math.abs(b.x - it.x) < 28 && b.y < it.y && b.y > it.y - h) { smash(it); b.t = 9; } if (hit && atk) smash(it); else if (hit && p.vy > 120 && dy > 12) { smash(it); p.vy = -560; p.jumps = 1; p.canDash = true; } }
      else if (it.k === 'cp') { if (dx < 40 && dy > -30 && dy < 110 && !it.on) { it.on = true; W.cp = { x: it.x, y: it.y }; W.hp = Math.max(W.hp, Math.min(W.maxHp, W.hp + 1)); hudDirty = true; Snd.play('cp'); glowBurst(it.x + 20, it.y - 68, 20, '#ffb84a', 260); wave(it.x + 20, it.y - 68, .018); toast('Lantern lit. Checkpoint saved'); } }
      else if (it.k === 'braz') { if (dx < 44 && dy > -30 && dy < 90 && !it.on) { it.on = true; W.braz++; hudDirty = true; Snd.play('cp'); glowBurst(it.x, it.y - 60, 28, '#5ff0ff', 320, 18); wave(it.x, it.y - 60, .03); toast(W.braz < 4 ? `Brazier lit: ${W.braz} of 4` : 'All braziers lit. The gate is open'); } }
      else if (it.k === 'exit') { if (dx < 40 && Math.abs(dy) < 60) { if (gateOpen()) { if (!W.won) { W.won = .001; W.exitX = it.x; Snd.play('win'); wave(it.x, it.y - 90, .05); glowBurst(it.x, it.y - 90, 40, '#fff2b0', 480, 22); shake(.3); } } else if (clock - (W.told || -9) > 2.5) { W.told = clock; toast(W.def.gate === 'braz' ? `The gate is shut. Braziers left to light: ${4 - W.braz}` : 'The gate is shut. Defeat the Shadow Lord'); } } }
    }
  }
  const gateOpen = () => W.def.gate === 'braz' ? W.braz >= 4 : W.def.gate === 'boss' ? W.bossDead : true;

  function foe(e, p) {
    if (e.dead) { e.dead += DT; return; } if (Math.abs(e.x - p.x) > 1100) return; const G = W.grid, dx = p.x - e.x; e.hit -= DT; e.cd -= DT;
    const walk = sp => { const a = e.x + e.dir * (e.w / 2 + 4); if (G.solidPx(a, e.y - 12) || !(G.solidPx(a, e.y + 6) || G.at(Math.floor(a / T), Math.floor((e.y + 6) / T)) === PLANK) || G.at(Math.floor(a / T), Math.floor((e.y - 6) / T)) === SPIKE) { e.dir *= -1; return true; } e.x += e.dir * sp * DT; return false; };
    if (e.k === 'beetle') walk(72);
    else if (e.k === 'moth') { e.x = e.hx + Math.sin(clock * .9 + e.ph) * 120; e.y = e.hy + Math.sin(clock * 2.3 + e.ph) * 34; e.dir = Math.cos(clock * .9 + e.ph) > 0 ? 1 : -1; }
    else if (e.k === 'urchin') walk(26);
    else if (e.k === 'spitter') { e.dir = dx > 0 ? 1 : -1; const near = Math.abs(dx) < 560 && Math.abs(p.y - e.y) < 300; e.open = near && e.cd < .55 ? 1 - Math.max(0, e.cd) / .55 : Math.max(0, (e.open || 0) - DT * 3); if (near && e.cd <= 0) { e.cd = 2.3; W.shots.push({ x: e.x + e.dir * 20, y: e.y - 20, vx: e.dir * 230, vy: clamp((p.y - 24 - e.y + 20) * .35, -110, 90), r: 10, t: 0 }); Snd.play('orb'); } }
    else if (e.k === 'charger') { if (e.st === 'idle') { if (e.cd <= 0 && Math.abs(dx) < 380 && Math.abs(p.y - e.y) < 70) { e.st = 'warn'; e.cd = .55; e.dir = Math.sign(dx) || 1; Snd.play('warn'); } } else if (e.st === 'warn') { if (e.cd <= 0) { e.st = 'run'; e.cd = 1.5; } } else { if (Math.random() < .2) dust(e.x - e.dir * 26, e.y, 1); if (walk(390)) { e.st = 'idle'; e.cd = 1.3; shake(Math.abs(dx) < 500 ? .2 : 0); } else if (e.cd <= 0) { e.st = 'idle'; e.cd = 1.1; } } }
    for (const b of W.bolts) if (b.t < 9 && Math.abs(b.x - e.x) < e.w / 2 + 8 && b.y > e.y - e.h - 6 && b.y < e.y + 4) { b.t = 9; killFoe(e); if (e.dead) return; }
    if (W.dying || W.won || e.hit > 0) return; const top = e.y - e.h, m = e.k === 'moth' ? 4 : 0;
    if (Math.abs(dx) < e.w / 2 + PH.w / 2 - 4 && p.y > top + m && p.y - PH.h < e.y - 4) {
      if (p.dash > 0) { killFoe(e); p.canDash = true; } else if (p.vy > 40 && p.y < top + 26 && e.k !== 'urchin') { killFoe(e); p.vy = keys.j || padState.jump || touch.jump ? -820 : -600; p.pound = 0; p.jumps = 1; p.canDash = true; p.jumping = false; p.ground = false; W.f.sx = 1.25; W.f.sy = .8; } else hurt(Math.sign(dx) || 1);
    }
  }

  function boss(b, p) {
    const [x0, x1, fl] = b.arena, mid = (x0 + x1) / 2; b.hit -= DT; b.t += DT; b.phase = b.hp <= 3 ? 2 : b.hp <= 6 ? 1 : 0; const H = b.hands, bobY = Math.sin(clock * 1.8) * 14; const home = k => [b.x + (k ? 130 : -130), b.y + 70 + Math.sin(clock * 2 + k * 2) * 12], to = (h, x, y, k) => { h.x = damp(h.x, x, k, DT); h.y = damp(h.y, y, k, DT); }; const go = s => { b.st = s; b.t = 0; b.did = false; };
    if (b.dead) { b.dead += DT; if (Math.random() < .3) { glowBurst(b.x + rnd(-80, 80), b.y + rnd(-90, 80), 5, ['#ff8a3a', '#b57dff', '#fff2b0'][Math.random() * 3 | 0], 260, 20); shake(.05); } if (b.dead > 2.6) { W.boss = null; wave(b.x, b.y, .06); glowBurst(b.x, b.y, 60, '#fff2b0', 700, 26); W.sparks += 20; $('boss').hidden = true; toast('The Shadow Lord is gone. The gate is open'); Snd.music('sky'); hudDirty = true; } return; }
    if (b.st === 'sleep') { if (p.x > x0 + 130 && !W.dying) { go('intro'); Snd.play('boss'); Snd.music('boss'); shake(.6); $('boss').hidden = false; hudDirty = true; W.cp = { x: x0 + 60, y: fl }; } return; }
    if (b.st === 'intro') { b.y = damp(b.y, fl - 290 + bobY, 2, DT); H.forEach((h, k) => to(h, ...home(k), 6)); if (b.t > 1.6) go('slam'); }
    if (b.st === 'float') { b.x = damp(b.x, clamp(p.x + Math.sin(clock) * 200, x0 + 180, x1 - 180), 1.1, DT); b.y = damp(b.y, fl - 290 + bobY, 3, DT); H.forEach((h, k) => to(h, ...home(k), 6)); if (b.t > 1 - b.phase * .22) { const seq = [['slam', 'slam', 'rain'], ['slam', 'sweep', 'slam', 'rain'], ['sweep', 'slam', 'rain', 'slam', 'sweep']][b.phase]; if (b.n >= 3 + b.phase) { b.n = 0; go('daze'); Snd.play('boss'); toast('He\'s dazed. Attack!'); } else go(seq[b.act++ % seq.length]); } }
    if (b.st === 'slam') { const k = b.act % 2, h = H[k], up = .85 - b.phase * .16; b.y = damp(b.y, fl - 290 + bobY, 3, DT); to(H[1 - k], ...home(1 - k), 6); if (b.t < up) { to(h, p.x, fl - 330, 7); h.r = Math.sin(clock * 40) * .05; } else if (!b.did) { h.y += 1900 * DT; if (h.y >= fl - 26) { h.y = fl - 26; b.did = true; shake(.7); rumble(.9, .6, 180); Snd.play('poundLand'); wave(h.x, fl, .035); dust(h.x, fl, 14); for (const s of [-1, 1]) W.shots.push({ x: h.x + s * 40, y: fl - 16, vx: s * (270 + b.phase * 50), vy: 0, r: 15, t: 0, low: true, c: '#ff8a3a', life: 3 }); } } else if (b.t > up + 1.05) { b.n++; go('float'); } }
    if (b.st === 'rain') { b.y = damp(b.y, fl - 340 + bobY, 3, DT); H.forEach((h, k) => to(h, b.x + (k ? 150 : -150), b.y - 120, 6)); const every = .24 - b.phase * .04; if (b.t > .5 && b.t < 2.7) { b.rt = (b.rt || 0) - DT; if (b.rt <= 0) { b.rt = every; W.shots.push({ x: Math.random() < .35 ? p.x : rnd(x0 + 40, x1 - 40), y: fl - 620, vx: 0, vy: 130, g: 330, r: 12, t: 0, c: '#b57dff', life: 5 }); Snd.play('orb'); } } if (b.t > 3.2) { b.n++; go('float'); } }
    if (b.st === 'sweep') { const s = b.sd || (b.sd = p.x > mid ? 1 : -1), h = H[s > 0 ? 0 : 1]; to(H[s > 0 ? 1 : 0], ...home(s > 0 ? 1 : 0), 6); b.y = damp(b.y, fl - 300 + bobY, 3, DT); if (b.t < .8) { to(h, s > 0 ? x0 + 40 : x1 - 40, fl - 30, 8); if (b.t > .4 && Math.random() < .2) dust(h.x, fl, 1); } else { h.x += s * (620 + b.phase * 90) * DT; h.y = fl - 30; if (Math.random() < .4) dust(h.x - s * 30, fl, 1); if (h.x > x1 + 40 || h.x < x0 - 40) { b.sd = 0; b.n++; go('float'); } } }
    if (b.st === 'daze') { b.y = damp(b.y, fl - 118, 4, DT); H.forEach((h, k) => to(h, b.x + (k ? 160 : -160), fl - 26, 5)); if (b.t > 4.2 || b.dz >= 3) { b.dz = 0; go('float'); } }
    if (W.dying) return; const py = p.y - 21, near = Math.abs(p.x - b.x) < 84 && py > b.y - 130 && py < b.y + (b.st === 'daze' ? 130 : 80);
    const strike = () => { if (b.hit > 0) return; b.hp--; b.dz++; b.hit = .55; Snd.play('stomp'); Snd.play('hurt'); shake(.5); rumble(.8, .8, 160); W.stop = .09; wave(b.x, b.y - 50, .035); glowBurst(b.x, b.y - 50, 22, '#ffcf8a', 380, 18); hudDirty = true; if (b.hp <= 0) { b.dead = .001; W.bossDead = true; W.shots = []; Snd.play('boss'); Snd.music(null); } };
    for (const o of W.bolts) if (o.t < 9 && Math.abs(o.x - b.x) < 76 && o.y > b.y - 130 && o.y < b.y + 70) { o.t = 9; if (b.st === 'daze') strike(); else glowBurst(o.x, o.y, 6, '#8a7ab8', 160); }
    if (near) { if (b.st === 'daze') { if (p.dash > 0) { strike(); p.dash = 0; p.vx = -p.face * 420; p.vy = -420; p.lock = .16; p.canDash = true; } else if (p.vy > 60 && p.y < b.y - 20) { strike(); p.vy = -760; p.pound = 0; p.jumps = 1; p.canDash = true; } } else if (b.st !== 'intro') hurt(Math.sign(p.x - b.x) || 1); }
    if (b.st !== 'daze' && b.st !== 'intro') for (const h of H) if (Math.abs(p.x - h.x) < 42 && Math.abs(py - h.y) < 44) hurt(Math.sign(p.x - h.x) || 1);
  }

  function animate(p, i) {
    const f = W.f, sp = Math.abs(p.vx); f.ph += sp * DT * .052; f.sx = damp(f.sx, 1, 11, DT); f.sy = damp(f.sy, 1, 11, DT);
    f.anim = W.dying ? 'fall' : p.dash > 0 ? 'dash' : !p.ground ? (p.slide ? 'wall' : p.vy < 60 ? 'jump' : 'fall') : sp > 30 ? 'run' : 'idle';
    if (f.spin > 0) { f.spin -= DT; f.rot = (1 - Math.max(0, f.spin) / .42) * TAU; if (f.spin <= 0) f.rot = 0; } else if (p.pound) f.rot += DT * (p.pound < 1 ? 26 : 0); else f.rot = damp(f.rot > 3 ? f.rot - TAU : f.rot, p.dash > 0 ? .25 : 0, 14, DT); if (p.pound >= 1) f.rot = Math.PI * 0;
    const te = clamp(-p.vy * .0006, -.5, .55) - sp * .0007; f.earV += ((te - f.ear) * 260 - f.earV * 15) * DT; f.ear += f.earV * DT; const tl = clamp(p.vx * -p.face * .0016 + p.vy * .0009, -.8, .8); f.lampV += ((tl - f.lamp) * 90 - f.lampV * 5) * DT; f.lamp += f.lampV * DT; f.tail = damp(f.tail, clamp(p.vy * .0011, -.8, .9), 9, DT);
    if (p.ground && sp > 250 && Math.random() < .07) dust(p.x - p.face * 8, p.y, 1, -p.vx * .2); if (p.slide && Math.random() < .2) dust(p.x + p.wall * 14, p.y - 20, 1);
    if (p.dash > 0) { f.tt = (f.tt || 0) - DT; if (f.tt <= 0) { f.tt = .026; f.trail.push({ x: p.x, y: p.y, face: p.face, t: 0 }); } } for (const q of f.trail) q.t += DT; f.trail = f.trail.filter(q => q.t < .3);
    W.rib.forEach((r, k) => { const a = r[0]; a.x = p.x - p.face * 7; a.y = p.y - 34 + k * 2; for (let n = 1; n < r.length; n++) { const q = r[n], vx = (q.x - q.ox) * .965, vy = (q.y - q.oy) * .965; q.ox = q.x; q.oy = q.y; q.x += vx + (-p.face * 90 + Math.sin(clock * 5 + n * .8 + k * 2) * 80) * DT * DT * 4; q.y += vy + (240 + Math.sin(clock * 6 + n + k) * 200) * DT * DT * 4; } for (let it = 0; it < 3; it++) for (let n = 1; n < r.length; n++) { const u = r[n - 1], q = r[n], dx = q.x - u.x, dy = q.y - u.y, d = Math.hypot(dx, dy) || 1, s = (d - (k ? 5.4 : 6.6)) / d; if (n === 1) { q.x -= dx * s; q.y -= dy * s; } else { q.x -= dx * s * .5; q.y -= dy * s * .5; u.x += dx * s * .5; u.y += dy * s * .5; } if (p.ground) q.y = Math.min(q.y, p.y - 2); } });
  }
  function camGoal() { const p = W.p, H = W.grid.h * T, w = VW / W.cam.z, h = VH / W.cam.z; let x = p.x - w / 2 + (W.look || 0), y = p.y - h * .62; if (W.boss && W.boss.st !== 'sleep') { const a = W.L.arena; x = (a[0] + a[1]) / 2 - w / 2 + (p.x - (a[0] + a[1]) / 2) * .35; y = H; } return [clamp(x, 0, W.grid.w * T - w), clamp(y, 0, H - h)]; }
  function camera(p) { W.look = damp(W.look || 0, p.face * 90 + p.vx * .16, 2.2, DT); const [x, y] = camGoal(), c = W.cam; c.x = damp(c.x, x, 7, DT); c.y = damp(c.y, y, p.vy > 700 ? 9 : 4.5, DT); c.sh = Math.max(0, c.sh - DT * 1.9); }

  /* ---------- draw ---------- */
  function lightAt(x, y, r, col, a = 1) { const s = .25, z = W.cam.z, X = (x - W.vx) * z * s, Y = (y - W.vy) * z * s, R = r * z * s; if (X < -R || Y < -R || X > light.width + R || Y > 180 + R) return; lc.globalAlpha = a * W.th.lit; lc.drawImage(glow(col), X - R, Y - R, R * 2, R * 2); }
  function weather(c, t) {
    const k = W.th.weather, n = { dust: 34, fireflies: 34, motes: 40, petals: 26, snow: 110, embers: 60 }[k], vx = W.vx, vy = W.vy; c.save();
    for (let i = 0; i < n; i++) {
      const a = hash(i, 1), b = hash(i, 2), d = .4 + hash(i, 3) * .9, wrap = (v, m) => ((v % m) + m) % m; let x, y;
      if (k === 'snow') { x = wrap(a * VW - vx * d + Math.sin(t * .8 + i) * 30 - t * 46 * d, VW + 40) - 20; y = wrap(b * VH - vy * d + t * 74 * d, VH + 20) - 10; const r = 1.5 + d * 2.45; c.globalAlpha = .35 + .5 * hash(i, 4); c.drawImage(dot('#ffffff'), x - r, y - r, r * 2, r * 2); }
      else if (k === 'petals') { x = wrap(a * VW - vx * d - t * 60 * d, VW + 40) - 20; y = wrap(b * VH - vy * d + t * 34 * d + Math.sin(t + i) * 20, VH + 20) - 10; c.save(); c.globalAlpha = .87; c.translate(x, y); c.rotate(t * 1.6 + i); c.drawImage(dot(i % 3 ? '#ffbed0' : '#ffffff'), -5.7 * d, -3 * d, 11.4 * d, 6 * d); c.restore(); }
      else if (k === 'embers') { x = wrap(a * VW - vx * d + Math.sin(t * 1.4 + i) * 24, VW + 40) - 20; y = wrap(b * VH - vy * d - t * 80 * d, VH + 20) - 10; drawGlow(c, x, y, 9 * d, '#ff8a3a', .5 + .5 * Math.sin(t * 6 + i * 2)); }
      else if (k === 'fireflies') { x = wrap(a * VW - vx * d + Math.sin(t * .7 + i) * 50, VW + 60) - 30; y = wrap(b * VH - vy * d + Math.cos(t * .9 + i * 2) * 36, VH + 60) - 30; const g = Math.max(0, Math.sin(t * 1.8 + i * 1.7)); if (g > .05) { drawGlow(c, x, y, 15 * d, i % 4 ? '#d8ff7a' : '#7dffe0', g); } }
      else { x = wrap(a * VW - vx * d - (k === 'dust' ? t * 38 * d : Math.sin(t * .5 + i) * 26), VW + 40) - 20; y = wrap(b * VH - vy * d + Math.sin(t * .6 + i) * 18, VH + 20) - 10; drawGlow(c, x, y, 8 * d, k === 'dust' ? '#ffdf9f' : '#8fd8ff', .3 + .25 * Math.sin(t * 2 + i)); }
    } c.restore();
  }
  function draw() {
    const c = sc, t = clock, cam = W.cam, p = W.p, th = W.th, z = cam.z, sh = cam.sh * cam.sh * 16; W.vx = cam.x + Math.sin(t * 61) * sh; W.vy = cam.y + Math.cos(t * 53) * sh; const vx = W.vx, vy = W.vy, maxY = W.grid.h * T - VH;
    c.setTransform(RS, 0, 0, RS, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; drawBG(c, W.bg, cam.x, z > 1 ? maxY : cam.y, maxY, t);
    // light map base
    lc.globalCompositeOperation = 'source-over'; lc.globalAlpha = 1; const [ar, ag, ab] = th.amb; lc.fillStyle = `rgb(${ar * 255 | 0},${ag * 255 | 0},${ab * 255 | 0})`; lc.fillRect(0, 0, light.width, 180); lc.globalCompositeOperation = 'lighter';
    c.setTransform(RS * z, 0, 0, RS * z, -vx * RS * z, -vy * RS * z);
    for (const w of W.winds) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = lg(c, w.x, 0, w.x + w.w, 0, 'rgba(255,255,255,0)', 'rgba(255,255,255,.16)', 'rgba(255,255,255,0)'); c.fillRect(w.x, w.y, w.w, w.h); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { const yy = w.y + w.h - ((t * 320 + hash(i, 4) * w.h) % w.h), xx = w.x + 12 + hash(i, 5) * (w.w - 24); c.lineWidth = 1 + hash(i, 6) * 2.4; c.beginPath(); c.moveTo(xx, yy); c.quadraticCurveTo(xx + Math.sin(t * 3 + i) * 10, yy + 26, xx, yy + 54); c.stroke(); } c.restore(); }
    W.ter.draw(c, vx, vy); const on = (x, m = 160) => x > vx - m && x < vx + VW / z + m;
    for (const it of W.items) if (it.k === 'exit' && on(it.x, 300)) { drawExit(c, it.x, it.y, gateOpen(), t, th.glow); lightAt(it.x, it.y - 100, gateOpen() ? 420 : 120, th.glow, .8); }
    for (const s of W.L.signs) if (on(s.x)) drawSign(c, s.x, s.y);
    for (const q of W.plats) if (!q.off && on(q.x + q.w / 2, 260)) { drawSlab(c, q.x, q.y, q.w, th, q.k === 'crumble' ? Math.max(.001, q.ct) : 0); }
    for (const s of W.springs) if (on(s.x)) drawSpring(c, s.x, s.y, s.t < .5 ? Math.cos(s.t * 24) * Math.exp(-s.t * 7) : 0, '#ff9db4');
    for (const it of W.items) { if (!on(it.x)) continue; const k = it.k; if (it.got && k !== 'cage') continue;
      if (k === 'spark') { drawSpark(c, it.x, it.y, t); lightAt(it.x, it.y - 16, 70, '#ffb84a', .22); } else if (k === 'shard') { drawShard(c, it.x, it.y, t); lightAt(it.x, it.y - 22, 190, '#c050ff', .4); } else if (k === 'jar') drawJar(c, it.x, it.y, it.has); else if (k === 'heart' || k === 'ember') { drawPower(c, it.x, it.y, k, t); lightAt(it.x, it.y - 20, 150, '#ff8a5a', .8); }
      else if (k === 'cp') { drawLamp(c, it.x, it.y, it.on, t); if (it.on) lightAt(it.x + 20, it.y - 68, 340, '#ffb84a', .85); } else if (k === 'cage') { drawCage(c, it.x, it.y, it.got, t); if (!it.got) lightAt(it.x, it.y - 28, 160, '#c8ff6a', .7); } else if (k === 'braz') { drawBraz(c, it.x, it.y, it.on, t); lightAt(it.x, it.y - 62, it.on ? 460 + Math.sin(t * 9) * 14 : 70, '#5fd8ff', it.on ? 1 : .4); } }
    if (W.boss) { drawBoss(c, W.boss, t); lightAt(W.boss.x, W.boss.y - 50, 330, W.boss.st === 'daze' ? '#8fe6ff' : '#ff8a3a', .7); }
    for (const e of W.foes) if (on(e.x)) { drawFoe(c, e, t, th.glow); if (e.k !== 'urchin') lightAt(e.x, e.y - e.h / 2, 90, th.glow, .35); }
    // hero
    const f = W.f; for (const q of f.trail) { c.globalAlpha = .4 * (1 - q.t / .3); c.globalCompositeOperation = 'lighter'; c.fillStyle = '#3fe8d8'; ell(c, q.x, q.y - 26, 25, 18); ell(c, q.x + q.face * 13, q.y - 36, 15, 13); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    if (!(W.won > .9)) { c.save(); if (W.won) c.globalAlpha = clamp(1 - W.won / .9, 0, 1); else if (W.inv > 0 && !W.dying && Math.sin(t * 34) > .2 && W.hurtFx < .5) c.globalAlpha = .4; if (p.ground) { c.fillStyle = 'rgba(10,6,24,.32)'; ell(c, p.x, p.y + 1, 19, 4.5); }
      drawRibbon(c, W.rib[1], 3.4, '#0b8582', '#0f9c98'); drawRibbon(c, W.rib[0], 4.4, '#14aaa3', '#4ff2dc'); drawHero(c, { x: p.x, y: p.y + 1, face: p.face, anim: f.anim || 'idle', ph: f.ph, sx: f.sx, sy: f.sy, rot: f.rot, tail: f.tail, ear: f.ear, lamp: f.lamp, blink: (t % 3.7) < .13, hurt: W.dying || W.hurtFx > .4, power: W.ember }, t); c.restore(); lightAt(p.x + p.face * 8, p.y - 24, W.def.theme === 'cave' ? 380 : 260, W.ember ? '#ff9a5a' : '#ffc070', W.def.theme === 'cave' ? .5 : .24); }
    for (const b of W.bolts) { drawGlow(c, b.x, b.y, 34, '#ff8a3a', 1); c.fillStyle = '#fff3c0'; ell(c, b.x, b.y, 9, 6); lightAt(b.x, b.y, 180, '#ff8a3a', .8); }
    for (const s of W.shots) { const col = s.c || '#ff7ae0'; drawGlow(c, s.x, s.y, s.r * 3.2, col, 1); if (s.low) { c.fillStyle = col; for (let i = 0; i < 3; i++) { const w = 13 - i * 4; c.fillStyle = ['#ff5a1a', '#ffab3a', '#fff3c0'][i]; c.beginPath(); c.moveTo(s.x - w, s.y + 16); c.quadraticCurveTo(s.x - w * .6, s.y - w * 1.5, s.x + Math.sin(t * 20 + i) * 4, s.y - w * 2.4); c.quadraticCurveTo(s.x + w * .8, s.y - w, s.x + w, s.y + 16); c.fill(); } } else { c.fillStyle = '#fff'; ell(c, s.x, s.y, s.r * .6, s.r * .6); } lightAt(s.x, s.y, 130, col, .7); }
    W.ter.live(c, vx, vy, t, p.x, p.y); if (th.weather === 'embers') for (let x = Math.floor(vx / T); x < (vx + VW) / T; x += 2) for (let y = W.grid.h - 5; y < W.grid.h; y++) if (W.grid.at(x, y) === LIQUID && W.grid.at(x, y - 1) !== LIQUID) lightAt(x * T, y * T, 210, '#ff6a2a', .6);
    for (const q of W.parts) { const k = 1 - q.t / q.d; if (q.k === 'glow') { drawGlow(c, q.x, q.y, q.r * (.5 + k * .8), q.c, k); } else if (q.k === 'dust') { c.globalAlpha = k * .35; c.fillStyle = q.c; ell(c, q.x, q.y, q.r * (1.4 - k * .7), q.r * (1.2 - k * .7)); c.globalAlpha = 1; } else { c.save(); c.globalAlpha = Math.min(1, k * 2); c.translate(q.x, q.y); c.rotate(q.a); c.fillStyle = q.c; c.fillRect(-q.r / 2, -q.r / 2, q.r, q.r * .8); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-q.r / 2, -q.r / 2, q.r, 1.5); c.restore(); } }
    c.setTransform(RS, 0, 0, RS, 0, 0); weather(c, t);
    const wv = new Float32Array(16); W.waves.forEach((w, i) => { wv[i * 4] = (w.x - vx) * z / VW; wv[i * 4 + 1] = 1 - (w.y - vy) * z / VH; wv[i * 4 + 2] = w.t * 1.1; wv[i * 4 + 3] = w.amp * (1 - w.t / .7); });
    const s = th.sun; post.render(scene, light, { waves: wv, tint: th.tint, sun: s ? [(skyX() + s.x * skyK()) / VW, 1 - s.y * skyK() / VH, th.shaft] : [0, 0, 0], thr: th.thr, heat: calmMotion ? 0 : W.def.theme === 'forge' ? 1.3 : W.def.theme === 'desert' ? .7 : 0, hurt: W.hurtFx, t, iris: [iris.x, iris.y, Math.max(0, iris.r)] });
  }

  /* ---------- HUD ---------- */
  let hudDirty = true, hudT = 0, toastT = 0, lastHint = null;
  const heart = on => `<svg viewBox="-20 -18 40 36" class="${on ? 'on' : ''}"><path d="M0 14C-24-2-13-19 0-7 13-19 24-2 0 14Z"/></svg>`;
  function hud() {
    if (hudDirty) { hudDirty = false; $('hearts').innerHTML = Array.from({ length: Math.max(W.maxHp, W.hp) }, (_, i) => heart(i < W.hp)).join(''); $('sparks').textContent = W.sparks; $('shards').innerHTML = [0, 1, 2].map(i => `<i class="${i < W.shards ? 'on' : ''}"></i>`).join(''); $('ember').hidden = !W.ember; $('tF').hidden = !W.ember; if (W.boss) $('bossbar').style.width = Math.max(0, W.boss.hp / W.boss.max * 100) + '%'; }
    if (clock - hudT > .25 || clock < hudT) { hudT = clock; $('time').textContent = fmt(W.t); $('goals').innerHTML = W.def.missions.map(m => { const d = mdone(m, W), low = ['time', 'nohurt', 'deaths'].includes(m.k); return `<li class="${d && !low ? 'done' : low && !d ? 'lost' : ''}">${MTXT[m.k](m.n)}${low ? '' : ` <b>${Math.min(m.n, mval(m, W))}/${m.n}</b>`}</li>`; }).join(''); }
    const h = W.hint; if (h !== lastHint) { lastHint = h; if (h) { const q = HINT[h.text]; $('hint').textContent = q[device] || q.kb; } $('hint').classList.toggle('on', !!h); }
    if (toastT > 0 && (toastT -= 1 / 60) <= 0) $('toast').classList.remove('on');
  }
  function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); toastT = 2.4; }

  /* ---------- menus ---------- */
  let from = 'title';
  function show(id) { menu = id; document.querySelectorAll('.menu').forEach(m => m.classList.toggle('on', m.id === id)); document.body.classList.toggle('playing', !id); clearKeys(); if (id) { const f = $(id).querySelector('[data-first]:not(:disabled)') || $(id).querySelector('button:not(:disabled)'); if (f) f.focus({ preventScroll: id !== 'map' }); } else if (document.activeElement) document.activeElement.blur(); }
  function nav(dx, dy, pad) {
    const els = [...$(menu).querySelectorAll('button:not(:disabled),input')].filter(e => e.offsetParent), a = document.activeElement; if (!els.includes(a)) { els[0] && els[0].focus(); return; }
    if (a.type === 'range' && dx && pad) { a.value = +a.value + dx * 10; a.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const r = a.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; let best = null, bd = 1e9; for (const e of els) { if (e === a) continue; const q = e.getBoundingClientRect(), x = q.x + q.width / 2 - cx, y = q.y + q.height / 2 - cy, m = dx ? x * dx : y * dy, o = dx ? Math.abs(y) : Math.abs(x); if (m < 6) continue; const d = m + o * 2.2; if (d < bd) { bd = d; best = e; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calmMotion ? 'auto' : 'smooth' }); Snd.play('ui'); }
  }
  function titleCam() { const z = W.cam.z = VW < 1000 ? 1.7 : 2.15; W.cam.x = Math.max(0, W.p.x - VW / z * .36); W.cam.y = W.p.y - VH / z * .86; }
  function title() { state = 'title'; loadLevel(0); W.p.x = 5.4 * T; W.p.face = 1; W.p.ground = true; titleCam(); W.L.signs = []; W.items.push({ k: 'cp', x: 7.4 * T, y: 15 * T, on: true }); W.foes = []; $('contTxt').textContent = Object.keys(save.m).length ? 'Continue' : 'Start game'; Snd.music('desert'); show('title'); iris.r = 2; iris.v = 0; }
  function play(i) { closeIris(() => { state = 'play'; loadLevel(i); show(null); Snd.music(W.def.theme); openIris(); $('cardN').textContent = W.def.name; $('cardB').textContent = W.def.blurb; $('card').classList.remove('on'); void $('card').offsetWidth; $('card').classList.add('on'); hudT = -9; }, .45); }
  function pause() { if (state !== 'play' || W.won) return; $('pmis').innerHTML = misHTML(W.def, W.def.missions.map(m => mdone(m, W))); $('pname').textContent = W.def.name; show('pause'); }
  function resume() { show(null); }
  function back() { Snd.play('ui'); if (menu === 'pause') resume(); else if (menu === 'opts' || menu === 'help') { show(from); } else if (menu === 'map') title(); }
  const misHTML = (d, ok) => d.missions.map((m, i) => `<li class="${ok[i] ? 'done' : ''}"><svg viewBox="-12 -12 24 24"><path d="M0-11 3-3 11 0 3 3 0 11-3 3-11 0-3-3Z"/></svg>${MTXT[m.k](m.n)}</li>`).join('');
  function map() {
    state = 'map'; $('cards').innerHTML = LEVELS.map((d, i) => { const open = i < save.un, m = save.m[d.id] || [], n = m.filter(Boolean).length; return `<button data-lvl="${i}" ${open ? '' : 'disabled'} ${i === Math.min(save.un, 6) - 1 ? 'data-first' : ''}><canvas width="480" height="300"></canvas><strong>${d.name}</strong><span>${open ? d.blurb : 'Finish the previous world first'}</span><em>${[0, 1, 2].map(k => `<svg viewBox="-12 -12 24 24" class="${m[k] ? 'on' : ''}"><path d="M0-11 3-3 11 0 3 3 0 11-3 3-11 0-3-3Z"/></svg>`).join('')}<small>${save.best[d.id] ? 'Best time ' + fmt(save.best[d.id]) : ''}</small></em></button>`; }).join('');
    const tot = Object.values(save.m).flat().filter(Boolean).length; $('mapN').textContent = `${tot} of 18 missions complete`; show('map'); thumbs();
  }
  const thumb = {};
  function thumbs() { LEVELS.forEach((d, i) => { const cv = $('cards').querySelectorAll('canvas')[i], x = cv.getContext('2d'); if (thumb[d.theme]) x.drawImage(thumb[d.theme], 0, 0); else { x.fillStyle = lg(x, 0, 0, 0, 300, ...THEMES[d.theme].sky); x.fillRect(0, 0, 480, 300); } }); const n = LEVELS.find(d => !thumb[d.theme]); if (n) setTimeout(() => { if (menu !== 'map') return; makeThumb(n.theme); thumbs(); }, 60); }
  function makeThumb(k) { const c = mk(480, 300), x = c.getContext('2d'); x.scale(.4167, .4167); const v = VW; VW = SW; drawBG(x, getBG(k, 1), 420, 0, 0, 3); VW = v; thumb[k] = c; }
  function finish() {
    const d = W.def, ok = d.missions.map(m => mdone(m, W)), old = save.m[d.id] || []; save.m[d.id] = ok.map((v, i) => v || !!old[i]); if (!save.best[d.id] || W.t < save.best[d.id]) save.best[d.id] = Math.floor(W.t); save.un = Math.max(save.un, Math.min(LEVELS.length, lvl + 2)); store();
    const end = lvl === LEVELS.length - 1; $('winT').textContent = end ? 'Light returns to all six worlds' : d.name + ' is lit'; $('winS').textContent = end ? 'The lanterns burn from the oasis to the castle, and Siraj heads home with the first flame. Finish the remaining missions to earn all 18 stars.' : ''; $('winM').innerHTML = misHTML(d, ok); $('winR').textContent = `Time ${fmt(W.t)}, sparks ${W.sparks}`; $('next').hidden = end; show('win');
  }
  function applyOpts() { Snd.vol.music = save.music; Snd.vol.sfx = save.sfx; Snd.setVol(); $('oMusic').value = save.music * 100; $('oSfx').value = save.sfx * 100; document.querySelectorAll('[data-q]').forEach(b => b.setAttribute('aria-pressed', b.dataset.q === save.q)); $('oShake').setAttribute('aria-pressed', save.shake); $('oShake').textContent = save.shake ? 'Screen shake: on' : 'Screen shake: off'; }
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; Snd.init(); const a = b.dataset.a; if (a) Snd.play('ok');
    if (b.dataset.lvl) { Snd.play('ok'); play(+b.dataset.lvl); } if (b.dataset.q) { save.q = b.dataset.q; store(); applyOpts(); fit(); }
    if (a === 'start') Object.keys(save.m).length ? map() : play(0); if (a === 'map') map(); if (a === 'title') title(); if (a === 'opts' || a === 'help') { from = menu; $('padS').textContent = padId ? 'Controller connected: ' + padId : 'No controller detected. Connect one, then press any button on it.'; show(a); } if (a === 'back') back(); if (a === 'resume') resume(); if (a === 'again') play(lvl); if (a === 'next') play(lvl + 1); if (a === 'pause') pause();
    if (a === 'full') { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast('Your browser doesn\'t allow full screen here')); } catch (x) { } } if (b.id === 'oShake') { save.shake = !save.shake; store(); applyOpts(); }
  });
  $('oMusic').addEventListener('input', e => { save.music = e.target.value / 100; Snd.vol.music = save.music; Snd.setVol(); store(); }); $('oSfx').addEventListener('input', e => { save.sfx = e.target.value / 100; Snd.vol.sfx = save.sfx; Snd.setVol(); Snd.play('spark'); store(); });
  // touch controls
  { const st = $('stick'), kn = $('knob'); let id = null; const mv = e => { const r = st.getBoundingClientRect(), x = clamp((e.clientX - r.x - r.width / 2) / (r.width / 2), -1, 1), y = clamp((e.clientY - r.y - r.height / 2) / (r.height / 2), -1, 1); touch.ax = Math.abs(x) > .28 ? Math.sign(x) : 0; const d = y > .62 && Math.abs(x) < .7; if (d && !touch.down) press.d = true; touch.down = d; kn.style.transform = `translate(${x * 34}px,${y * 34}px)`; }; st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); mv(e); e.preventDefault(); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); const up = e => { if (e.pointerId === id) { id = null; touch.ax = 0; touch.down = false; kn.style.transform = ''; } }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    for (const [b, k] of [['tJ', 'j'], ['tX', 'x'], ['tF', 'f']]) { $(b).addEventListener('pointerdown', e => { press[k] = true; if (k === 'j') touch.jump = true; e.preventDefault(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $(b).addEventListener(n, () => { if (k === 'j') touch.jump = false; }); } }

  /* ---------- loop ---------- */
  let last = 0, acc = 0, slow = 0, seen = 0, frames = 0; const idle = { ax: 0, jump: false, down: false, jumpP: false, dashP: false, downP: false, fireP: false };
  function advance(dt) {
    pollPad(dt); if (iris.v) { iris.r += iris.v * dt * .75; if (iris.v < 0 && iris.r <= 0) { iris.r = 0; iris.v = 0; const cb = iris.cb; iris.cb = null; if (cb) cb(); } else if (iris.r > 2) { iris.r = 2; iris.v = 0; } }
    const run = state === 'play' && (!menu || W.won); if (run) { const i = readInput(); if (i.pauseP) { pause(); return; } acc += dt; let first = true; while (acc >= DT) { acc -= DT; step(first ? i : { ...i, jumpP: false, dashP: false, downP: false, fireP: false }); first = false; } if (first) { if (i.jumpP) press.j = true; if (i.dashP) press.x = true; if (i.downP) press.d = true; if (i.fireP) press.f = true; } hud(); W.ter.prefetch(W.cam.x, W.cam.y, W.p.face); iris.x = clamp((W.p.x - W.cam.x) / VW, 0, 1); iris.y = clamp(1 - (W.p.y - 26 - W.cam.y) / VH, 0, 1); }
    else if (state === 'title') { clock += dt; for (let k = 0; k < 2; k++) animate(W.p, idle); }
  }
  function frame(now) {
    requestAnimationFrame(frame); const gap = (now - last) / 1000 || 0, dt = Math.min(.05, gap); last = now; advance(dt); if (state === 'map' && !iris.v) return; if (menu && state === 'play' && !W.won && frames++ % 4) return; draw();
    // Auto quality: judge about a second of real frame times, then lower the resolution without repainting the level
    if (gap > .4 || document.hidden) { slow = seen = 0; return; }
    slow += gap; if (++seen >= 12 && slow > 1) { const avg = slow / seen; slow = seen = 0; if (save.q === 'auto' && RS > 1 && avg > .021) { autoCap = Math.max(1, RS - (avg > .034 ? .5 : .25)); save.cap = autoCap; store(); fit(true); } }
  }
  document.body.dataset.dev = matchMedia('(pointer: coarse)').matches ? (device = 'touch') : 'kb';
  applyOpts(); fit(); title(); $('load').remove(); requestAnimationFrame(frame);
  // small hook for automated checks
  window.sirajTest = { get W() { return W; }, get state() { return [state, menu]; }, play, loadLevel(i) { state = 'play'; loadLevel(i); show(null); iris.r = 2; iris.v = 0; }, run(n, inp, each) { for (let k = 0; k < n; k++) { step({ ...idle, ...(typeof inp === 'function' ? inp(k) : k ? { ...inp, jumpP: false, dashP: false, downP: false, fireP: false } : inp) }); if (iris.v < 0 && iris.cb) { const cb = iris.cb; iris.cb = null; iris.v = 0; cb(); } if (each) each(k); } hudDirty = true; hudT = -9; hud(); iris.r = 2; iris.v = 0; }, draw };
}
