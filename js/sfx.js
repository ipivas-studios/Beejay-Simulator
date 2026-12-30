// Geräusche und Musik werden live erzeugt, die Stimmen sind Aufnahmen aus stimmen-1.js und stimmen-2.js.
let ac, out, fx, mus, vox, amb, noise, eng, eng2, engG, bst, bstG, crowdG, tap;
export let muted = false, musicOn = true;
const VOL = 1.15;
// iPhone: ohne dieses stumme Element schweigt Web-Audio, sobald der Stummschalter an ist
function wake() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
  if (tap) { tap.play?.().catch(() => { }); return; }
  const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, t) => [...t].forEach((c, i) => b[o + i] = c.charCodeAt(0)); w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  tap = new Audio('data:audio/wav;base64,' + btoa(String.fromCharCode(...b))); tap.loop = true; tap.setAttribute('playsinline', ''); tap.play().catch(() => { });
}
export function init() {
  if (ac) { if (ac.state !== 'running') { ac.resume().catch(() => { }); wake(); } return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac = new A(); wake(); ac.resume().catch(() => { }); out = ac.createGain(); out.gain.value = muted ? 0 : VOL;
  const cp = ac.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 5; out.connect(cp).connect(ac.destination);
  const bus = v => { const g = ac.createGain(); g.gain.value = v; g.connect(out); return g; }; fx = bus(1); mus = bus(musicOn ? .8 : 0); vox = bus(1.15); amb = bus(2);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  engG = gain(0); const f = filt('lowpass', 520); f.connect(engG); eng = ac.createOscillator(); eng.type = 'sawtooth'; eng.connect(f); eng.start(); eng2 = ac.createOscillator(); eng2.type = 'square'; eng2.connect(f); eng2.start();
  bstG = gain(0); bst = loop(); const bf = filt('bandpass', 900, .6); bst.connect(bf).connect(bstG);
  crowdG = gain(0); const c = loop(); const cf = filt('bandpass', 620, .45); c.playbackRate.value = .6; c.connect(cf).connect(crowdG);
  if (want) { const w = want; want = null; scene(...w); }
}
for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) addEventListener(e, init, true);
export const state = () => ({ ac, out });
const gain = v => { const g = ac.createGain(); g.gain.value = v; g.connect(fx); return g; };
const filt = (t, f, q = 1) => { const b = ac.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; return b; };
const loop = () => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.start(); return s; };
export function mute(v) { muted = v; if (ac) out.gain.setTargetAtTime(v ? 0 : VOL, ac.currentTime, .02); }
export function engine(speed, boost, on, crowd = 0) {
  if (!ac) return; const t = ac.currentTime;
  eng.frequency.setTargetAtTime(48 + speed * 6.4, t, .05); eng2.frequency.setTargetAtTime(24 + speed * 3.2, t, .05); engG.gain.setTargetAtTime(on ? .075 + speed * .002 : 0, t, .06);
  bstG.gain.setTargetAtTime(on && boost ? .3 : 0, t, .04); crowdG.gain.setTargetAtTime(crowd, t, .3);
}
export function tone(f, dur = .15, type = 'sine', v = .2, to = f, when = 0, dst) {
  if (!ac) return; const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(dst || fx); o.start(t); o.stop(t + dur + .02);
}
export function hiss(f, dur = .2, v = .3, q = 1, to = f, when = 0, type = 'bandpass', dst) {
  if (!ac) return; const t = ac.currentTime + when, s = ac.createBufferSource(), b = filt(type, f, q), g = ac.createGain();
  s.buffer = noise; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(b).connect(g).connect(dst || fx); s.start(t, Math.random()); s.stop(t + dur + .02);
}
const chord = (n, d, ty, v, w = 0) => n.forEach((f, i) => tone(f, d, ty, v, f, w + i * .05));
export const play = {
  hit(p) { const k = Math.min(1, p / 25); tone(150 + k * 60, .16, 'sine', .25 + k * .4, 45); hiss(1400, .08, .15 + k * .35, .7, 300); if (k > .6) tone(70, .4, 'sine', .5, 28); },
  bounce(p) { tone(110, .1, 'sine', Math.min(.35, p * .025), 50); },
  jump() { hiss(700, .12, .16, 1, 1800); tone(180, .1, 'triangle', .12, 340); },
  flip() { hiss(500, .25, .22, 1, 2400); }, land() { tone(80, .08, 'sine', .22, 45); hiss(300, .06, .12); }, crash() { hiss(900, .15, .25, .6, 200); },
  pad() { tone(620, .1, 'triangle', .12, 900); }, bigpad() { chord([440, 660, 880, 1320], .3, 'triangle', .12); },
  count(go) { tone(go ? 880 : 440, go ? .5 : .16, 'square', .1); },
  boom() { tone(120, 1.4, 'sine', .8, 22); hiss(2500, 1.5, .5, .4, 90, 0, 'lowpass'); chord([392, 494, 587, 784], .9, 'sawtooth', .05, .15); hiss(600, 2.4, .25, .5, 500, .2); },
  demo() { tone(200, .5, 'sawtooth', .3, 30); hiss(1800, .7, .5, .5, 100); },
  chat(w) { const f = w === 'Beejay' ? 880 : w === 'Dr Queue' ? 620 : 740; tone(f, .06, 'sine', .2); tone(f * 1.33, .09, 'sine', .2, f * 1.33, .07); }, click() { hiss(3000, .02, .2, 2); tone(1200, .03, 'square', .03); },
  alarm() { for (let i = 0; i < 4; i++) { tone(980, .13, 'square', .09, 980, i * .3); tone(740, .13, 'square', .09, 740, i * .3 + .15); } tone(90, .5, 'sine', .6, 40); },
  fire() { for (let i = 0; i < 5; i++) hiss(900 + Math.random() * 1800, .06, .2, .8, 300, i * .09 + Math.random() * .05); tone(3100, .16, 'square', .05, 3100, .1); tone(3100, .16, 'square', .05, 3100, .34); },
  lego() { hiss(3000, .05, .3, 2, 1200); tone(900, .25, 'square', .12, 300); },
  vac() { if (!ac) return; const t = ac.currentTime, s = loop(), f = filt('bandpass', 700, .8), g = ac.createGain(), o = ac.createOscillator(), og = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55, t + .5); g.gain.setValueAtTime(.55, t + 3.2); g.gain.linearRampToValueAtTime(0, t + 4); o.type = 'sawtooth'; o.frequency.setValueAtTime(60, t); o.frequency.linearRampToValueAtTime(215, t + .7); o.frequency.setValueAtTime(215, t + 3.2); o.frequency.linearRampToValueAtTime(50, t + 4); og.gain.value = .16; s.connect(f).connect(g); o.connect(og).connect(g); g.connect(fx); o.start(); s.stop(t + 4.1); o.stop(t + 4.1); },
  beep() { tone(1000, .38, 'sine', .16); },
  key() { hiss(2200 + Math.random() * 1200, .025, .1, 2); }, step() { hiss(240, .07, .22, .8, 120); }, squeak() { tone(700, .18, 'triangle', .05, 1100); },
  knock1() { tone(320, .07, 'square', .16, 120); hiss(2400, .05, .35, 1, 700); },
  knock() { for (const w of [0, .16, .32]) { tone(140, .09, 'sine', .55, 70, w); hiss(400, .05, .2, 1, 200, w); } },
  // Isoldes Rufen: "Bee-jay!" als Melodie
  call(loud = 1) { const v = .08 * loud; tone(420, .22, 'sawtooth', v, 520); tone(660, .45, 'sawtooth', v, 430, .24); },
  cry() { for (const w of [0, .28, .56]) tone(620, .24, 'sawtooth', .09, 380, w); }, goat() { for (let i = 0; i < 7; i++) tone(330 + (i % 2) * 40, .07, 'sawtooth', .1, 300, i * .065); },
  gack() { for (const w of [0, .09, .18]) tone(620, .06, 'sawtooth', .06, 520, w); tone(700, .22, 'sawtooth', .09, 1050, .28); },
  crow() { [[520, .14, 0], [700, .12, .16], [880, .5, .3]].forEach(([f, d, w]) => tone(f, d, 'sawtooth', .13, f * .9, w)); },
  whistle(n = 1) { for (let i = 0; i < n; i++) { const d = i === n - 1 ? .5 : .16; tone(2300, d, 'square', .035, 2350, i * .26); tone(2420, d, 'sine', .07, 2380, i * .26); } },
  win() { chord([523, 659, 784, 1047], .22, 'square', .06); }, fail() { tone(300, .25, 'square', .1, 200); tone(200, .4, 'square', .1, 90, .22); },
  tick(hi) { tone(hi ? 1100 : 800, .04, 'square', .05); }, pop() { tone(300, .08, 'sine', .3, 900); }, splat() { hiss(500, .16, .4, .8, 140); tone(160, .12, 'sine', .3, 60); },
  burp() { for (let i = 0; i < 16; i++) tone(95 - i * 2.4 + Math.random() * 25, .08, 'sawtooth', .28, 60, i * .055); }, stretch() { tone(200, .08, 'sine', .06, 320); }, gulp() { tone(260, .09, 'sine', .22, 130); },
  boot() { chord([262, 392, 523, 659], .8, 'sine', .1); hiss(200, 1.2, .1, 1, 500); }, end() { chord([392, 523, 659, 784, 1047], 1.2, 'triangle', .12); }
};

export const music = on => { musicOn = on; if (ac) mus.gain.setTargetAtTime(on ? .8 * duck : 0, ac.currentTime, .05); };

// ---------- Stimmen: Gebrabbel aus Vokalformanten, jede Figur klingt anders ----------
const WHO = { Isolde: [235, 1.12, 1], Beejay: [118, .95, .95], 'Kind': [370, 1.35, 1.1], Nachbar: [128, .9, 1.25], Roggo: [150, 1, .7], 'Dr Queue': [185, 1.05, .7], Klengbert: [105, .92, .7] }, VOW = { a: [800, 1250], e: [500, 1900], i: [310, 2250], o: [480, 850], u: [330, 750], ä: [650, 1750], ö: [450, 1500], ü: [310, 1700] };
function babble(who, text, vol = 1, maxS = 16) {
  if (!ac || !text || !WHO[who]) return; const [f0, fk, v0] = WHO[who] || WHO.Beejay, loud = /[A-ZÄÖÜ]{4}/.test(text) || who === 'Nachbar', syl = (text.toLowerCase().match(/[^aeiouäöü]*[aeiouäöü]+/g) || []).slice(0, maxS), t0 = ac.currentTime + .03, d = loud ? .125 : .115, q = /\?/.test(text); let t = t0;
  syl.forEach((s, i) => {
    const vw = s.match(/[aeiouäöü]/)[0], [a, b] = VOW[vw], c = s.replace(/[aeiouäöü ]/g, ''), k = i / Math.max(1, syl.length - 1), f = f0 * (loud ? 1.25 : 1) * (1.12 - k * .22 + Math.sin(i * 2.3) * .08 + (q && k > .75 ? .28 : 0));
    if (/[sztfcx]/.test(c)) hiss(5200, .05, .09 * vol * v0, 1.2, 4200, t - ac.currentTime, 'bandpass', vox); else if (/[pkbdg]/.test(c)) hiss(1300, .025, .16 * vol * v0, 1, 500, t - ac.currentTime, 'bandpass', vox);
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * .94, t + d);
    for (const [fr, am, Q] of [[a * fk, 1, 6], [b * fk, .55, 9], [2900 * fk, .16, 8]]) { const p = filt('bandpass', fr, Q), pg = ac.createGain(); pg.gain.value = am; o.connect(p).connect(pg).connect(g); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.85 * vol * v0 * (loud ? 1.25 : 1), t + .018); g.gain.setTargetAtTime(0, t + d * .62, .025); g.connect(vox); o.start(t); o.stop(t + d + .14); t += / /.test(s) ? d * 1.18 : d;
  });
}
// ---------- Echte Aufnahmen ----------
const VO = {}, buf = {}, RANK = { Isolde: 3, Beejay: 3, Kind: 2, Nachbar: 2, 'Erzähler': 2, Roggo: 1, 'Dr Queue': 1, Klengbert: 1 }, PAN = { Isolde: .3, Nachbar: -.6, Kind: .15 }; let live = [], duck = 1;
// Haus und Kinder zuerst, die Sprüche eines Spiels erst, wenn es gewählt wird
const geholt = {}; export const voices = (g = 'haus') => geholt[g] ||= import(`./stimmen/${g}.js`).then(m => { Object.assign(VO, m.default); }).catch(() => { delete geholt[g]; });
const keyOf = (w, t) => w + '|' + t.replace(/( hahaha xd| x[dD]+)+$/, '').replace(/[.]$/, '');
const off = (v, f = .06) => { v.dead = 1; if (v.g) { v.g.gain.setTargetAtTime(0, ac.currentTime, f / 2); try { v.s.stop(ac.currentTime + f * 3); } catch { } } };
export const hush = () => { live.forEach(v => off(v)); live = []; setDuck(); };
const setDuck = () => { duck = live.length ? .42 : 1; if (ac) mus.gain.setTargetAtTime(musicOn ? .8 * duck : 0, ac.currentTime, .12); };
export const talking = () => ac ? live.some(v => v.end > ac.currentTime) : false;
// Spricht einen Satz und gibt zurück, wie lange es noch dauert. Wer wichtiger ist, fällt den anderen ins Wort.
export function say(who, text, vol = 1, plain) {
  if (!ac || !text) return 0; const k = keyOf(who, text), c = VO[k]; if (!c) { if (!plain) babble(who, text, vol); return 0; }
  const now = ac.currentTime, r = RANK[who] || 1; live = live.filter(v => v.end > now && !v.dead); if (r === 1 && live.length) return 0;
  live = live.filter(v => { if (v.who === who || v.r < r) { off(v); return false; } return true; }); const at = Math.max(now, ...live.map(v => v.end)); if (at - now > 3) return 0;
  const v = { who, r, end: at + c[0] }; live.push(v); setDuck(); setTimeout(() => { live = live.filter(x => x !== v); setDuck(); }, (v.end - now) * 1000 + 60);
  const go = b => { if (v.dead) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = vol * 1.25; let n = s.connect(g); if (PAN[who] && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = PAN[who]; n = g.connect(p); } n.connect(vox); s.start(Math.max(ac.currentTime, at)); v.s = s; v.g = g; };
  if (buf[k]) go(buf[k]); else { const b = atob(c[1]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); ac.decodeAudioData(u.buffer, b => go(buf[k] = b), () => { }); }
  return v.end - now;
}
export const laugh = (who, n = 3) => { if (!ac) return; const f = (WHO[who] || WHO.Roggo)[0] * 1.5; for (let i = 0; i < n; i++) { tone(f * (1.15 - i * .06), .08, 'sawtooth', .06, f * .8, i * .11, vox); hiss(1500, .05, .06, 1, 900, i * .11, 'bandpass', vox); } };

// ---------- Musik: kleine Schrittfolge mit Vorausplanung ----------
const N = n => 440 * 2 ** ((n - 69) / 12);
const SONG = {
  room: { bpm: 74, b: [45, 0, 0, 45, 0, 0, 52, 0, 41, 0, 0, 41, 0, 0, 48, 0], c: [[57, 60, 64, 67], [53, 57, 60, 64]], l: [0, 0, 76, 0, 74, 0, 0, 72, 0, 0, 69, 0, 0, 0, 67, 0], k: 'x.....x...x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', lt: 'sine', v: 1 },
  menu: { bpm: 124, b: [33, 33, 45, 33, 33, 45, 33, 36, 29, 29, 41, 29, 31, 31, 43, 35], c: [[57, 60, 64], [53, 57, 60]], l: [69, 0, 72, 76, 0, 74, 72, 0, 69, 0, 67, 69, 0, 64, 0, 0], k: 'x...x...x...x...', s: '....x.......x..x', h: '..x...x...x...x.', lt: 'sawtooth', v: 1 },
  car: { bpm: 138, b: [40, 40, 0, 40, 43, 0, 40, 0, 36, 36, 0, 36, 38, 0, 38, 47], c: [[64, 67, 71], [60, 64, 67]], l: [76, 0, 0, 79, 0, 78, 0, 74, 0, 0, 71, 0, 74, 0, 76, 0], k: 'x...x...x...x...', s: '....x.......x...', h: 'x.xxx.xxx.xxx.xx', lt: 'square', v: .62 },
  foot: { bpm: 112, b: [43, 0, 0, 50, 0, 0, 43, 0, 48, 0, 0, 43, 0, 0, 50, 0], c: [[67, 71, 74], [67, 72, 76]], l: [79, 0, 79, 76, 0, 74, 0, 71, 0, 72, 0, 74, 0, 0, 0, 0], k: 'x..x..x.x..x..x.', s: '..x..x....x..x..', h: 'xxxxxxxxxxxxxxxx', lt: 'triangle', v: .7 },
  acker: { bpm: 104, b: [43, 0, 0, 0, 38, 0, 0, 0, 43, 0, 0, 0, 38, 0, 40, 0], c: [[67, 71, 74], [60, 64, 67]], l: [79, 0, 83, 81, 79, 0, 76, 0, 79, 0, 74, 0, 71, 0, 74, 0], k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', lt: 'triangle', v: .7 },
  lok: { bpm: 126, b: [40, 40, 0, 40, 40, 0, 40, 40, 45, 45, 0, 45, 43, 0, 43, 43], c: [[64, 67, 71], [60, 64, 69]], l: [76, 0, 0, 79, 0, 0, 83, 0, 81, 0, 79, 0, 76, 0, 0, 0], k: 'x..xx..xx..xx..x', s: '....x.......x...', h: 'x.xxx.xxx.xxx.xx', lt: 'triangle', v: .6 },
  stadt: { bpm: 112, b: [41, 0, 48, 0, 45, 0, 48, 0, 43, 0, 50, 0, 46, 0, 50, 0], c: [[65, 69, 72], [67, 70, 74]], l: [77, 0, 0, 81, 0, 79, 0, 0, 82, 0, 81, 0, 77, 0, 0, 0], k: 'x...x...x...x...', s: '..x...x...x...x.', h: 'x.x.x.x.x.x.x.x.', lt: 'triangle', v: .6 },
  fm: { bpm: 138, b: [36, 0, 36, 48, 36, 0, 36, 48, 41, 0, 41, 53, 43, 0, 43, 55], c: [[60, 64, 67], [65, 69, 72]], l: [72, 76, 79, 84, 79, 76, 72, 0, 77, 81, 84, 81, 79, 83, 86, 0], k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', lt: 'square', v: .45 },
  bahn: { bpm: 132, b: [48, 0, 55, 0, 48, 0, 55, 0, 53, 0, 60, 0, 43, 0, 55, 0], c: [[64, 67, 72], [65, 69, 71]], l: [84, 0, 83, 84, 0, 79, 0, 76, 81, 0, 79, 77, 0, 74, 71, 0], k: 'x...x...x...x...', s: '..x...x...x...x.', h: '................', lt: 'square', v: .5 },
  wow: { bpm: 88, b: [38, 0, 0, 0, 45, 0, 0, 0, 36, 0, 0, 0, 43, 0, 45, 0], c: [[62, 65, 69], [60, 64, 67]], l: [74, 0, 0, 77, 76, 0, 74, 0, 72, 0, 0, 74, 69, 0, 0, 0], k: 'x.....x.x.......', s: '........x.....x.', h: '....x.......x...', lt: 'triangle', v: .8 },
  tau: { bpm: 92, b: [41, 0, 0, 48, 0, 0, 45, 0, 46, 0, 0, 41, 0, 0, 48, 0], c: [[65, 69, 72], [58, 62, 65]], l: [81, 0, 84, 0, 0, 79, 77, 0, 74, 0, 77, 0, 0, 72, 0, 0], k: 'x.......x.......', s: '................', h: 'x...x...x...x...', lt: 'sine', v: .8 },
  gta: { bpm: 94, b: [38, 0, 0, 38, 0, 0, 41, 0, 36, 0, 0, 36, 0, 34, 0, 0], c: [[62, 65, 69, 72], [60, 64, 67, 70]], l: [0, 0, 81, 0, 79, 0, 77, 0, 0, 0, 74, 0, 0, 72, 0, 0], k: 'x..x....x.x.....', s: '....x.......x...', h: 'x.xxx.xxx.xxx.xx', lt: 'sawtooth', v: .8 },
  cs: { bpm: 100, b: [33, 0, 0, 0, 0, 0, 33, 0, 33, 0, 0, 0, 0, 0, 36, 0], c: [[57, 60, 64], [57, 60, 63]], l: [0, 0, 0, 0, 69, 0, 0, 0, 0, 0, 0, 0, 68, 0, 0, 0], k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', lt: 'sine', v: .55 },
  din: { bpm: 80, b: [38, 0, 0, 45, 0, 0, 38, 0, 34, 0, 0, 41, 0, 0, 36, 0], c: [[62, 65, 69], [58, 62, 65]], l: [81, 0, 0, 77, 0, 79, 0, 0, 74, 0, 77, 0, 76, 0, 72, 0], k: 'x.......x..x....', s: '........x.......', h: '..x...x...x...x.', lt: 'triangle', v: .8 },
  fab: { bpm: 96, b: [38, 0, 38, 0, 0, 38, 0, 41, 36, 0, 36, 0, 0, 36, 0, 33], c: [[62, 65, 69], [60, 64, 67]], l: [74, 0, 0, 77, 0, 0, 81, 0, 79, 0, 0, 76, 0, 0, 72, 0], k: 'x.....x.x.......', s: '....x.......x...', h: 'x..x..x.x..x..x.', lt: 'triangle', v: .85, clank: 1 },
  duty: { bpm: 152, b: [48, 0, 55, 0, 52, 0, 55, 0, 47, 0, 53, 0, 43, 0, 55, 0], c: [[60, 64, 67], [59, 62, 65]], l: [72, 0, 76, 74, 72, 0, 67, 69, 71, 0, 74, 72, 71, 67, 69, 71], k: 'x...x...x...x...', s: '..x...x...x...x.', h: 'x.x.x.x.x.x.x.x.', lt: 'square', v: .95 },
  end: { bpm: 84, b: [41, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0, 36, 0, 0, 0], c: [[65, 69, 72], [64, 67, 72]], l: [77, 0, 0, 76, 0, 0, 72, 0, 74, 0, 0, 71, 0, 0, 72, 0], k: 'x.......x.......', s: '........x.......', h: '..x...x...x...x.', lt: 'sine', v: .9 }
};
let song = null, step = 0, next = 0, tempo = 1, want = null, place = '', evT = 0;
const drum = { k: (w, v) => tone(130, .16, 'sine', .55 * v, 38, w, mus), s: (w, v) => { hiss(1900, .13, .2 * v, .6, 900, w, 'bandpass', mus); tone(190, .08, 'triangle', .14 * v, 120, w, mus); }, h: (w, v) => hiss(8200, .035, .055 * v, 1, 7600, w, 'highpass', mus) };
function sched() {
  if (!ac || ac.state !== 'running' || document.hidden) return; const now = ac.currentTime;
  if (song) { const S = SONG[song], d = 15 / S.bpm / tempo; if (next < now - .2) next = now + .05; while (next < now + .35) {
    const i = step % 16, bar = step >> 4, w = Math.max(0, next - now), v = S.v; if (S.b[i]) { tone(N(S.b[i]), d * 1.7, 'triangle', .3 * v, N(S.b[i]), w, mus); tone(N(S.b[i]), d * 1.2, 'sawtooth', .045 * v, N(S.b[i]), w, mus); }
    if (i % 8 === (song === 'foot' || song === 'duty' ? 4 : 0)) for (const n of S.c[i >> 3]) tone(N(n), d * (song === 'duty' ? 1.4 : 5), 'triangle', .05 * v, N(n), w, mus);
    if (S.l[i] && (bar & 3) !== 3 || S.l[i] && i % 4 === 0) { const n = S.l[i] + (bar % 8 > 3 && i > 7 ? 3 * (song === 'menu' ? 1 : 0) : 0); tone(N(n), d * 1.8, S.lt, (S.lt === 'square' || S.lt === 'sawtooth' ? .045 : .11) * v, N(n), w, mus); if (song === 'room') tone(N(n), d * 2, S.lt, .035, N(n), w + d * 3, mus); }
    if (S.k[i] === 'x') drum.k(w, v); if (S.s[i] === 'x') drum.s(w, v); if (S.h[i] === 'x') drum.h(w, v); if (S.clank && (i === 3 || i === 11)) { tone(1480, .09, 'square', .025, 1390, w, mus); tone(2210, .12, 'triangle', .04, 2190, w, mus); } step++; next += d; } }
  // Umgebung: zufällige Einzelgeräusche
  if (now > evT) { evT = now + (EV[place]?.() || .5); }
}
const R = Math.random, EV = {
  yard() { const r = R(); if (r < .45) { for (let i = 0; i < 5; i++) tone(4300, .028, 'sine', .035, 4400, i * .055, amb); return .35 + R() * .3; } if (r < .8) { hiss(2600 + R() * 2500, .025, .22, 1.5, 900, 0, 'bandpass', amb); return .06 + R() * .25; } if (r < .92) { for (const w of [0, .1, .2]) tone(560, .06, 'sawtooth', .035, 470, w, amb); return .6; } if (r < .96) { for (let i = 0; i < 6; i++) tone(320 + (i % 2) * 40, .07, 'sawtooth', .04, 300, i * .065, amb); return 1; } babble(R() < .5 ? 'Roggo' : 'Isolde', 'ja aber die Bohrmaschine', .1); return 1.6; },
  room() { if (R() < .3) hiss(500, .05, .05, 2, 260, 0, 'bandpass', amb); if (R() < .12) for (const w of [0, .1, .2]) tone(560, .06, 'sawtooth', .02, 470, w, amb); return .8 + R() * 1.4; },
  car() { if (R() < .3) for (let i = 0; i < 4; i++) hiss(1500, .05, .1, .8, 1200, i * .28 + (i === 3 ? -.14 : 0), 'bandpass', amb); return 1.6 + R() * 1.6; },
  foot() { const r = R(); if (r < .5) for (const w of [0, .3, .6, .75, .9]) hiss(1500, .06, .15, .8, 1200, w, 'bandpass', amb); else if (r < .8) [[392, 0], [392, .3], [523, .6], [440, 1], [392, 1.3]].forEach(([f, w]) => { for (const k of [1, 1.01, .5]) tone(f * k, .27, 'sawtooth', .018, f * k * .98, w, amb); }); else { tone(233, .8, 'sawtooth', .04, 228, 0, amb); tone(235, .8, 'square', .02, 230, 0, amb); } return 2 + R() * 1.6; },
  fab() { const r = R(); if (r < .4) { hiss(3200, .3, .06, .7, 1200, 0, 'bandpass', amb); } else if (r < .75) { tone(1100 + R() * 500, .1, 'triangle', .05, 900, 0, amb); tone(170, .08, 'square', .04, 90, 0, amb); } else for (let i = 0; i < 3; i++) hiss(700, .07, .1, 1, 400, i * .14, 'bandpass', amb); return .3 + R() * .5; }
};
let bed = null;
export function scene(s, p, t = 1) { // s = Musik, p = Ort
  if (!ac) { want = [s, p, t]; return; } tempo = t; if (s !== song) { song = s; step = 0; next = ac.currentTime + .12; }
  if (p === place) return; place = p; if (bed) { const b = bed; b.g.gain.setTargetAtTime(0, ac.currentTime, .25); setTimeout(() => { b.n.forEach(x => x.stop()); }, 1500); bed = null; }
  const B = { yard: [380, .5, .05, 0], room: [180, .7, .035, 60], car: [500, .4, .05, 0], foot: [650, .4, .1, 0], fab: [240, .6, .09, 50] }[p]; if (!B) return;
  const g = ac.createGain(), n = loop(), f = filt('bandpass', B[0], B[1]); g.gain.value = 0; g.gain.setTargetAtTime(1, ac.currentTime, .4); const ng = ac.createGain(); ng.gain.value = B[2] * 2; n.connect(f).connect(ng).connect(g); g.connect(amb); const L = [n]; if (B[3]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = B[3]; og.gain.value = p === 'fab' ? .028 : .012; const lf = filt('lowpass', 210); o.connect(lf).connect(og).connect(g); o.start(); L.push(o); } bed = { g, n: L };
}
setInterval(sched, 60);
