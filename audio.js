'use strict';
/* Siraj — sound: a small synth, generative music per world, and effects. No samples. */
const Snd = {
  ac: null, vol: { music: .6, sfx: .8 }, theme: null, step: 0, next: 0,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume().catch(() => { }); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const a = this.ac = new AC(), comp = a.createDynamicsCompressor(); comp.connect(a.destination);
    this.mus = a.createGain(); this.fx = a.createGain(); this.mus.connect(comp); this.fx.connect(comp);
    const len = a.sampleRate * 2.2, ir = a.createBuffer(2, len, a.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    const rv = this.rv = a.createConvolver(); rv.buffer = ir; const g = a.createGain(); g.gain.value = .3; rv.connect(g); g.connect(comp);
    const nb = this.noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.setVol(); setInterval(() => this.tick(), 60);
  },
  setVol() { if (!this.ac) return; this.mus.gain.value = this.vol.music * .5; this.fx.gain.value = this.vol.sfx * .7; },
  tone(f, t, d, o = {}) {
    const a = this.ac; if (!a) return; const os = a.createOscillator(), g = a.createGain(), out = o.out || this.fx; os.type = o.type || 'triangle'; os.frequency.setValueAtTime(f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + d); if (o.det) os.detune.value = o.det;
    const v = o.v || .2; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .006)); g.gain.exponentialRampToValueAtTime(.0001, t + d); let n = os;
    if (o.lp) { const l = a.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(o.lp, t); l.frequency.exponentialRampToValueAtTime(Math.max(120, o.lp * .25), t + d); os.connect(l); n = l; }
    n.connect(g); g.connect(out); if (o.rv) g.connect(this.rv); os.start(t); os.stop(t + d + .05);
  },
  noise(t, d, f, v, o = {}) { const a = this.ac; if (!a) return; const s = a.createBufferSource(), l = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.noiseBuf; s.loop = true; l.type = o.type || 'bandpass'; l.frequency.setValueAtTime(f, t); if (o.to) l.frequency.exponentialRampToValueAtTime(o.to, t + d); l.Q.value = o.q || 1; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(l); l.connect(g); g.connect(o.out || this.fx); s.start(t, Math.random() * .5); s.stop(t + d + .02); },
  combo: 0, comboT: 0,
  play(k) {
    if (!this.ac || this.ac.state !== 'running') return; const t = this.ac.currentTime, T = (f, d, o, at = 0) => this.tone(f, t + at, d, o), N = (d, f, v, o, at = 0) => this.noise(t + at, d, f, v, o);
    switch (k) {
      case 'jump': case 'wjump': T(240, .2, { to: 520, v: .16, type: 'sine' }); N(.1, 1800, .04); break;
      case 'jump2': T(360, .22, { to: 820, v: .15, type: 'sine', rv: 1 }); T(720, .18, { to: 1300, v: .05 }); break;
      case 'dash': N(.26, 700, .3, { to: 3200, q: .8 }); T(180, .2, { to: 90, v: .12, type: 'sawtooth', lp: 900 }); break;
      case 'land': N(.08, 260, .16, { type: 'lowpass' }); break;
      case 'pound': T(300, .2, { to: 160, v: .1, type: 'sine' }); break;
      case 'poundLand': T(110, .34, { to: 38, v: .5, type: 'sine' }); N(.3, 420, .4, { type: 'lowpass' }); break;
      case 'spring': T(180, .36, { to: 900, v: .22, type: 'sine', rv: 1 }); break;
      case 'spark': { this.combo = t - this.comboT < .55 ? Math.min(this.combo + 1, 14) : 0; this.comboT = t; const s = [0, 2, 4, 7, 9], n = 660 * 2 ** ((s[this.combo % 5] + 12 * (this.combo / 5 | 0)) / 12); T(n, .22, { v: .1, type: 'sine', rv: 1 }); T(n * 2, .12, { v: .035 }); break; }
      case 'shard': [0, 4, 7, 11, 14, 19].forEach((n, i) => T(520 * 2 ** (n / 12), .7, { v: .11, type: 'sine', rv: 1 }, i * .07)); break;
      case 'power': [0, 5, 9, 12].forEach((n, i) => T(330 * 2 ** (n / 12), .3, { v: .12, rv: 1 }, i * .06)); break;
      case 'stomp': T(420, .16, { to: 120, v: .26, type: 'square', lp: 1400 }); N(.14, 900, .22); break;
      case 'break': N(.24, 1500, .3, { to: 500 }); N(.12, 3800, .12, {}, .04); break;
      case 'fire': T(700, .2, { to: 240, v: .12, type: 'sawtooth', lp: 2600 }); N(.18, 2400, .1); break;
      case 'orb': T(300, .3, { to: 520, v: .09, type: 'sine', rv: 1 }); break;
      case 'hurt': T(330, .36, { to: 90, v: .3, type: 'sawtooth', lp: 1500 }); N(.2, 600, .24); break;
      case 'cp': [0, 7, 12].forEach((n, i) => T(392 * 2 ** (n / 12), .9, { v: .12, type: 'sine', rv: 1 }, i * .11)); N(.4, 1200, .07); break;
      case 'warn': T(140, .35, { v: .16, type: 'sawtooth', lp: 700 }); break;
      case 'boss': T(70, 1.3, { to: 42, v: .5, type: 'sawtooth', lp: 420, rv: 1 }); N(1, 240, .3, { type: 'lowpass' }); break;
      case 'win': [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => { T(294 * 2 ** (n / 12), 1.1, { v: .12, rv: 1 }, i * .1); T(147 * 2 ** (n / 12), 1.1, { v: .07, type: 'sine' }, i * .1); }); break;
      case 'ui': T(620, .07, { v: .06, type: 'sine' }); break;
      case 'ok': T(520, .1, { v: .08, type: 'sine' }); T(780, .16, { v: .08, type: 'sine', rv: 1 }, .06); break;
    }
  },
  // scale in semitones, tempo, root, density, seed
  songs: { desert: [[0, 1, 4, 5, 7, 8, 10], 104, 146.8, .62, 3], forest: [[0, 2, 3, 7, 9], 92, 174.6, .5, 8], cave: [[0, 2, 3, 5, 7, 8, 11], 78, 130.8, .38, 12], sky: [[0, 2, 4, 7, 9], 118, 196, .66, 21], ice: [[0, 2, 3, 5, 7, 10], 98, 164.8, .5, 30], forge: [[0, 1, 4, 5, 7, 8, 11], 126, 110, .6, 44], boss: [[0, 1, 3, 6, 7, 8, 11], 146, 98, .74, 57] },
  music(k) { if (this.theme !== k) { this.theme = k; this.step = 0; this.next = 0; this.compose(k); } },
  compose(k) {
    const s = this.songs[k]; if (!s) { this.mel = null; return; } const R = (a, b) => hash(a, b, s[4]);
    const motif = m => { let n = 4 + R(m, 1) * 3 | 0; const o = []; for (let i = 0; i < 16; i++) { const on = i % 4 === 0 ? R(m, i + 9) < .82 : i % 2 === 0 ? R(m, i + 9) < s[3] : R(m, i + 9) < s[3] * .35; if (on) { n = clamp(n + Math.round((R(m, i + 40) - .5) * 5), 0, 11); o.push(n); } else o.push(null); } return o; };
    const A = motif(1), B = motif(2), C = motif(3), D = motif(4); this.mel = [A, B, A, C, D, B, D, C]; this.ch = [0, 0, 3, 4, 5 % s[0].length, 3, 1, 0].map((c, i) => R(i, 70) < .3 ? 0 : c);
  },
  tick() {
    const a = this.ac; if (!a || a.state !== 'running' || !this.mel) return; const [sc, bpm, root, , seed] = this.songs[this.theme], st = 60 / bpm / 4, F = (d, o = 0) => root * 2 ** ((sc[((d % sc.length) + sc.length) % sc.length] + 12 * Math.floor(d / sc.length)) / 12 + o), M = this.mus; if (this.next < a.currentTime) this.next = a.currentTime + .08;
    while (this.next < a.currentTime + .22) {
      const t = this.next + (this.step % 2 ? st * .1 : 0), i = this.step % 16, bar = (this.step / 16 | 0) % 8, rep = this.step / 128 | 0, m = this.mel[bar][i], c = this.ch[bar];
      if (m !== null && !(rep % 3 === 2 && bar < 4)) { this.tone(F(m, 1), t, .42, { v: .11, type: 'triangle', lp: 3200, out: M, rv: 1 }); this.tone(F(m, 1) * 1.003, t, .2, { v: .05, type: 'sawtooth', lp: 2400, out: M }); }
      if (i === 0) for (const q of [0, 2, 4]) for (const d of [-7, 7]) this.tone(F(c + q), t, st * 17, { v: .035, a: .4, type: 'sawtooth', lp: 900, det: d, out: M, rv: 1 });
      if ([0, 6, 10].includes(i)) this.tone(F(c, -1), t, .34, { v: .2, type: 'triangle', lp: 700, out: M });
      if (rep > 0 && i % 4 === 2) this.tone(F(c + [0, 2, 4, 6][i / 4 | 0], 2), t, .3, { v: .025, type: 'sine', out: M, rv: 1 });
      const fast = bpm > 100; if (i === 0 || i === (seed % 2 ? 6 : 8)) this.tone(130, t, .22, { to: 46, v: .3, type: 'sine', out: M }); if (i === 4 || i === 12) this.noise(t, .09, 1900, .1, { out: M }); if (fast && i % 2 === 0) this.noise(t, .03, 7000, .03, { type: 'highpass', out: M }); if (i === 14 || i === 11) this.noise(t, .04, 3200, .05, { out: M });
      this.step++; this.next += st;
    }
  }
};
