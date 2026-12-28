// Fließband, Regeln ohne Grafik: Raster, Bänder, Maschinen und die zwei Mitspieler.
export const W = 35, H = 21, DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1]; // 0 rechts, 1 unten, 2 links, 3 oben
export const COST = { belt: 1, drill: 10, furn: 20, asm: 60, eng: 150, cross: 3, turbo: 40 }, POINTS = { ore: 1, plate: 4, part: 14, eng: 60 };
const { min, max, random, floor } = Math;
export const BT = 4; // Turbo für ein Band
const VAL = { fe: 'ore', cu: 'ore', FE: 'plate', CU: 'plate', PT: 'part', TW: 'eng' }, OWNER = ['', 'Roggo', 'Dr Queue'];
export const LV = { muede: { t: 3.6, up: .4, q: .3 }, normal: { t: 2.3, up: .6, q: .17 }, mate: { t: 1.3, up: 1, q: .1 } };
const SX = 16, SZ = 9; // Silo 3 x 3
export function createFab(on = () => { }) {
  const F = { cells: new Array(W * H).fill(null), ore: new Array(W * H).fill(0), coins: 80, score: [0, 0, 0], got: {}, made: {}, q: 0, log: [], away: false, free: false, bots: [], lv: LV.normal, built: 0, T: 0, pranks: 0 };
  const id = (x, z) => x < 0 || z < 0 || x >= W || z >= H ? -1 : z * W + x, at = (x, z) => { const i = id(x, z); return i < 0 ? null : F.cells[i]; };
  F.id = id; F.at = at;
  const patch = (x0, z0, x1, z1, k) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (!((x === x0 || x === x1) && (z === z0 || z === z1) && (x + z) % 2)) F.ore[id(x, z)] = k; };
  const mk = (x, z, k, d, own) => { const c = { x, z, k, d, own, lv: 1, t: 0, it: null, fe: 0, cu: 0, pt: 0, q: [], via: [], v: [null, null], out: null, born: F.T, n: 0 }; F.cells[id(x, z)] = c; return c; };
  F.reset = lv => {
    F.cells.fill(null); F.ore.fill(0); F.coins = 80; F.score = [0, 0, 0]; F.got = { fe: 0, cu: 0, FE: 0, CU: 0, PT: 0, TW: 0 }; F.made = { ...F.got }; F.q = 0; F.log = []; F.lt = 0; F.away = F.free = false; F.lv = lv; F.built = 0; F.T = 0; F.pranks = 0;
    patch(1, 2, 7, 6, 1); patch(1, 14, 7, 18, 2); patch(24, 0, 33, 8, 1); patch(24, 12, 33, 20, 2);
    for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) mk(SX + x, SZ + z, 'silo', 0, 0);
    // Starthilfe: Band durchs Eisenfeld bis zur Rakete, ein Bohrer läuft schon
    for (let z = 2; z < 10; z++) mk(5, z, 'belt', 1, 0); for (let x = 5; x < 16; x++) mk(x, 10, 'belt', 0, 0); mk(4, 3, 'drill', 0, 0);
    F.bots = [1, 2].map(o => ({ o, plan: plan(o), i: 0, t: o * .6, x: o === 1 ? 22 : 22, z: o === 1 ? 5 : 15, done: 0 }));
  };
  function plan(o) { // drei Reihen mit Ofen, die in einen Hauptstrang laufen
    const P = [], f = o === 1 ? z => z : z => H - 1 - z, D = o === 1 ? 1 : 3; for (let z = 7; z < 9; z++) P.push([17, f(z), 'belt', D]);
    [7, 4, 1].forEach((r, n) => { if (n) for (let z = r; z < r + 3; z++) P.push([17, f(z), 'belt', D]); for (let x = 18; x < 34; x++) { P.push(x === 21 ? [x, f(r), 'furn', 2] : [x, f(r), 'belt', 2]); if (x > 23) { P.push([x, f(r - 1), 'drill', D]); if (r < 7 || x > 24) P.push([x, f(r + 1), 'drill', D === 1 ? 3 : 1]); } } }); return P;
  }
  // Braucht die Maschine das Teil selbst?
  const wants = (c, k) => c.k === 'furn' ? (k === 'fe' || k === 'cu') && c.q.length < 3 : c.k === 'asm' ? k === 'FE' ? c.fe < 4 : k === 'CU' && c.cu < 4 : c.k === 'eng' ? k === 'FE' ? c.fe < 3 : k === 'PT' && c.pt < 5 : false;
  const MACH = { furn: 1, asm: 1, eng: 1 };
  // Beejays Maschinen lassen alles durch, was sie nicht brauchen. So passen mehrere hintereinander auf ein Band.
  const accepts = (c, k, from) => { if (!c) return false; if (c.k === 'silo') return true; if (c.k === 'cross') return !c.v[from % 2]; if ((c.d + 2) % 4 === from) return false; if (c.k === 'belt') return !c.it; return !!MACH[c.k] && (wants(c, k) || !c.own && c.via.length < 2); };
  F.takes = c => c && (c.k === 'belt' || c.k === 'silo' || c.k === 'cross' || !!MACH[c.k]);
  function give(c, d, it) { // Teil it in Richtung d weiterreichen
    const n = at(c.x + DX[d], c.z + DZ[d]); if (!accepts(n, it.k, d)) return false;
    // Reißverschluss: treffen zwei Bänder aufeinander, kommt jedes abwechselnd dran
    if (n.k === 'belt' && !n.own && n.from === d) for (let q = 0; q < 4; q++) { if (q === d || q === (n.d + 2) % 4) continue; const m = at(n.x - DX[q], n.z - DZ[q]); if (m && !m.own && m.d === q && (m.k === 'belt' ? m.it && m.t >= 1 : MACH[m.k] && (m.out || m.via.length))) return false; }
    if (n.k === 'belt') { n.it = it; n.t = 0; n.from = d; } else if (n.k === 'cross') n.v[d % 2] = { it, d, t: 0 };
    else if (n.k === 'silo') { const p = POINTS[VAL[it.k]]; F.score[it.o] += p; if (!it.o) { F.coins += p; F.got[it.k]++; F.lt += p; on('coin', p); } }
    else if (!wants(n, it.k)) n.via.push(it); else if (n.k === 'furn') n.q.push(it); else it.k === 'FE' ? n.fe++ : it.k === 'CU' ? n.cu++ : n.pt++; return true;
  }
  const work = (c, dt, ready, speed, done) => { if (ready && !c.out) { c.run = 1; c.t += dt * speed * c.lv; if (c.t >= 1) { c.t = 0; c.out = { k: done(), o: c.own }; if (!c.own) F.made[c.out.k]++; } } else c.run = 0; if (c.out && give(c, c.d, c.out)) { c.out = null; c.n++; } else if (c.via.length && give(c, c.d, c.via[0])) c.via.shift(); };
  F.step = dt => {
    F.T += dt; if (F.T - (F.log.at(-1)?.t ?? -9) >= 1) { F.log.push({ t: F.T, p: F.score[0] }); if (F.log.length > 21) F.log.shift(); } const C = F.cells, fwd = (F.odd = !F.odd);
    for (let q = 0; q < C.length; q++) { const c = C[fwd ? q : C.length - 1 - q]; if (!c || c.k === 'silo' || c.k === 'block') continue;
      if (c.k === 'belt') { if (c.it) { c.t += dt * 3.2 * c.lv; if (c.t >= 1) { if (give(c, c.d, c.it)) { c.it = null; c.t = 0; } else c.t = 1; } } }
      else if (c.k === 'drill') { const o = F.ore[id(c.x, c.z)]; if (!o) continue; if (!c.out) { c.t += dt * .62 * c.lv; c.run = 1; if (c.t >= 1) { c.t = 0; c.out = { k: o === 1 ? 'fe' : 'cu', o: c.own }; } } else c.run = 0; if (c.out && give(c, c.d, c.out)) { c.out = null; c.n++; } }
      else if (c.k === 'cross') for (const i of [0, 1]) { const v = c.v[i]; if (v) { v.t += dt * 3.2 * c.lv; if (v.t >= 1) { if (give(c, v.d, v.it)) c.v[i] = null; else v.t = 1; } } }
      else if (c.k === 'furn') work(c, dt, c.q.length, 1.15, () => c.q.shift().k.toUpperCase());
      else if (c.k === 'asm') work(c, dt, c.fe && c.cu, .8, () => { c.fe--; c.cu--; return 'PT'; });
      else if (c.k === 'eng') work(c, dt, c.fe && c.pt > 1, .6, () => { c.fe--; c.pt -= 2; return 'TW'; });
    }
    for (const b of F.bots) bot(b, dt);
    if (F.away && F.pranks < F.maxPrank) { F.pt = (F.pt ?? 3) - dt; if (F.pt < 0) { F.pt = 3.5 + random() * 2; prank(); } }
  };
  function bot(b, dt) {
    const quick = F.away; b.t -= dt; b.quick = quick; let g = 0;
    while (b.t <= 0 && g++ < 6) {
      b.t += quick ? F.lv.q : F.lv.t * (.6 + random() * .8);
      if (b.i < b.plan.length) { const [x, z, k, d] = b.plan[b.i++], c = at(x, z); if (c && c.own === 0) { g--; if (c.k === 'silo') continue; continue; } if (!c) { mk(x, z, k, d, b.o); on('bot', b); } b.x = x; b.z = z; }
      else { const L = F.cells.filter(c => c && c.own === b.o && c.k !== 'silo' && c.lv < 3), k = random() < F.lv.up || quick ? L.sort((a, c) => a.lv - c.lv || (a.k === 'belt' ? 0 : 1) - (c.k === 'belt' ? 0 : 1))[0] : null; if (k) { k.lv++; k.born = F.T; b.x = k.x; b.z = k.z; on('bot', b); } }
    }
  }
  function prank() { const L = F.cells.filter(c => c && c.own === 0 && c.k === 'belt' && F.T - c.born > 5); if (!L.length) return; const c = L[floor(random() * L.length)], w = 1 + floor(random() * 2); const n = mk(c.x, c.z, 'block', c.d, w); n.art = floor(random() * 3); n.old = c; F.pranks++; const b = F.bots[w - 1]; b.x = c.x; b.z = c.z; on('prank', n); }
  // ---------- Beejay baut ----------
  const autoDir = (x, z, d) => { const ok = q => { const n = at(x + DX[q], z + DZ[q]); return F.takes(n) && !(n.k !== 'silo' && (n.d + 2) % 4 === q); }; if (ok(d)) return d; for (let i = 1; i < 4; i++) if (ok((d + i) % 4)) return (d + i) % 4; return d; };
  F.can = (x, z, k) => { const i = id(x, z); if (i < 0) return 'Hier ist der Hof zu Ende'; const c = F.cells[i]; if (c?.k === 'silo') return 'Da steht die Rakete'; if (k === 'turbo') return !c || c.k === 'block' ? 'Turbo braucht eine Maschine oder ein Band' : c.own ? 'Das gehört ' + OWNER[c.own] : c.lv >= 3 ? 'Schneller geht es nicht' : ''; if (c && c.own && c.k !== 'block') return 'Da hat schon ' + OWNER[c.own] + ' gebaut'; if (k === 'drill' && c?.k === 'belt') return 'Bohrer neben das Band, nicht darauf'; if (k === 'drill' && !F.ore[i]) return 'Bohrer nur auf Eisen oder Kupfer'; return ''; };
  F.price = (c, k) => (c && !c.own && c.k !== 'silo' ? -COST[c.k] : 0) + COST[k];
  F.place = (x, z, k, d) => {
    const e = F.can(x, z, k); if (e) return e; const c = at(x, z);
    if (k === 'turbo') { const p = c.k === 'belt' || c.k === 'cross' ? BT : COST.turbo; if (!F.free && F.coins < p) return 'Zu wenig Münzen'; if (!F.free) F.coins -= p; c.lv++; c.born = F.T; on('build', c); return ''; }
    if (c && c.k === k) { if (c.d !== d) { c.d = d; on('build', c); } return ''; }
    const p = F.price(c?.k === 'block' ? null : c, k); if (!F.free && F.coins < p) return 'Zu wenig Münzen'; if (!F.free) F.coins -= p;
    if (c?.k === 'belt' && MACH[k]) d = c.d; else if (k === 'drill') d = autoDir(x, z, d);
    const n = mk(x, z, k, d, 0); if (c?.k === 'block' && k === 'belt') n.d = c.old.d; F.built++; on('build', n); return '';
  };
  F.remove = (x, z) => { const c = at(x, z); if (!c || c.k === 'silo') return false; if (c.own && c.k !== 'block') return false; F.cells[id(x, z)] = null; if (c.k !== 'block') F.coins += COST[c.k]; on('remove', c); return true; };
  F.turn = (x, z) => { const c = at(x, z); if (!c || c.own || c.k === 'silo' || c.k === 'block') return false; c.d = (c.d + 1) % 4; on('build', c); return true; };
  F.rate = () => { const a = F.log[0], b = F.log.at(-1); return a && b.t - a.t > 2 ? Math.round((b.p - a.p) / (b.t - a.t) * 60) : 0; };
  // ---------- Was ist hier los? ----------
  const stuck = c => c.k === 'belt' ? c.it && c.t >= 1 && !F.takes(at(c.x + DX[c.d], c.z + DZ[c.d])) : c.out && !F.takes(at(c.x + DX[c.d], c.z + DZ[c.d]));
  const facing = c => { const n = at(c.x + DX[c.d], c.z + DZ[c.d]); return n && n.k !== 'silo' && n.k !== 'cross' && (n.d + 2) % 4 === c.d; };
  F.warn = c => !c.own && c.k !== 'silo' && c.k !== 'block' && c.k !== 'cross' && !!(stuck(c) || (c.out || c.it) && facing(c));
  const NAME = { belt: 'Band', drill: 'Bohrer', furn: 'Ofen', asm: 'Monteur', eng: 'Raketenwerk', cross: 'Kreuzung' };
  F.info = (x, z) => {
    const c = at(x, z), o = F.ore[id(x, z)]; if (!c) return o ? (o === 1 ? 'Eisenerz' : 'Kupfererz') + ': hier passt ein Bohrer hin' : ''; if (c.k === 'silo') return 'Rakete: hier muss alles hin'; if (c.k === 'block') return 'Hier fehlt dein Band'; if (c.own) return `${NAME[c.k]} von ${OWNER[c.own]}`;
    const b = `${NAME[c.k]}${c.lv > 1 ? ' Turbo ' + (c.lv - 1) : ''}: `; if (F.warn(c)) return b + (facing(c) ? 'zeigt gegen das nächste Teil, mit R drehen' : 'vorne fehlt ein Band');
    if (c.k === 'drill') return b + (c.run ? 'bohrt ' + (o === 1 ? 'Eisen' : 'Kupfer') : 'wartet, das Band ist voll'); if (c.k === 'furn') return b + (c.run ? 'schmilzt Erz zu Platten' : c.out ? 'wartet, das Band ist voll' : 'wartet auf Erz');
    if (c.k === 'asm') return b + (c.run ? 'baut Bauteile' : c.out ? 'wartet, das Band ist voll' : !c.fe && !c.cu ? 'braucht Eisen- und Kupferplatten' : c.fe ? 'braucht noch Kupferplatten' : 'braucht noch Eisenplatten'); if (c.k === 'eng') return b + (c.run ? 'baut ein Triebwerk' : c.out ? 'wartet, das Band ist voll' : `${min(2, c.pt)} von 2 Bauteilen, ${min(1, c.fe)} von 1 Eisenplatte`); return b + 'R dreht, X reißt ab';
  };
  // ---------- Aufträge: Schritt für Schritt zur Rakete ----------
  const mine = k => F.cells.filter(c => c && !c.own && c.k === k), row = k => { const m = mine(k); return m.length ? max(...m.map(c => c.x)) : 0; };
  const spots = (ore, n) => { const r = []; for (let i = 0; i < W * H; i++) { if (F.ore[i] !== ore || F.cells[i] || i % W > 8) continue; const x = i % W, z = floor(i / W); for (let d = 0; d < 4; d++) { const c = at(x + DX[d], z + DZ[d]); if (c && c.k === 'belt' && !c.own) { r.push([x, z]); break; } } } return r.slice(0, n); };
  const line = (from, n = 3) => { const r = []; for (let x = max(6, from + 1); x < 16 && r.length < n; x++) if (at(x, 10)?.k === 'belt' && !at(x, 10).own) r.push([x, 10]); return r; };
  const cuDr = () => mine('drill').filter(c => F.ore[id(c.x, c.z)] === 2).length, feDr = () => mine('drill').filter(c => F.ore[id(c.x, c.z)] === 1).length;
  F.quests = [
    { t: 'Eisen holen', tool: 'drill', d: 'Bohrer (2) auf die leuchtenden Felder neben dem Band', n: 4, v: feDr, s: () => spots(1, 8), r: 25 },
    { t: 'Platten schmelzen', tool: 'furn', d: 'Ofen (3) mitten auf das Band. Platten bringen 4 statt 1', n: 5, v: () => F.made.FE, s: () => mine('furn').length ? [] : line(6), r: 30 },
    { t: 'Kupfer anschließen', tool: 'belt', d: () => at(5, 11)?.k === 'belt' && at(5, 14)?.k === 'belt' ? 'Jetzt Bohrer (2) links und rechts neben das neue Band' : 'Band (1) vom Kupferfeld nach oben bis zum Hauptband ziehen', n: 3, v: cuDr, s: () => { const p = []; for (let z = 17; z > 10; z--) if (!at(5, z)) p.push([5, z]); return p.length ? p : spots(2, 6); }, r: 50 },
    { t: 'Bauteile montieren', tool: 'asm', d: () => mine('furn').length < 2 ? 'Erst ein zweiter Ofen (3) hinter den ersten, damit auch Kupfer schmilzt' : 'Monteur (4) auf das Band hinter die Öfen: Eisen + Kupfer = 14 Punkte', n: 4, v: () => F.made.PT, s: () => mine('asm').length ? [] : line(row('furn')), r: 90 },
    { t: 'Mehr Nachschub', tool: 'drill', d: 'Mehr Bohrer (2) und Öfen (3). Zwei Bohrer füttern einen Ofen', n: 12, v: () => mine('drill').length, s: () => [...spots(1, 6), ...spots(2, 6)], r: 90 },
    { t: 'Triebwerk bauen', tool: 'eng', d: 'Raketenwerk (5) hinter den Monteur: 2 Bauteile + 1 Eisenplatte = 60 Punkte', n: 2, v: () => F.made.TW, s: () => mine('eng').length ? [] : line(row('asm')), r: 150 },
    { t: 'Turbo zünden', tool: 'turbo', d: 'Turbo (7) auf Bänder, Bohrer und Öfen: alles läuft schneller', n: 12, v: () => F.cells.filter(c => c && !c.own && c.lv > 1).length, s: () => [], r: 200 },
    { t: 'Großfabrik', tool: 'belt', d: 'Zweite Linie bauen, zum Beispiel auf die Reihe darunter. Punkte pro Minute:', n: 5000, v: () => F.rate(), s: () => [], r: 400 }
  ];
  F.quest = () => { const q = F.quests[F.q]; return q && { t: q.t, d: typeof q.d === 'function' ? q.d() : q.d, v: min(q.n, q.v()), n: q.n, s: q.s(), tool: q.tool, r: q.r }; };
  F.checkQuest = () => { const q = F.quests[F.q]; if (q && q.v() >= q.n) { F.q++; F.coins += q.r; on('quest', q); return true; } return false; };
  F.reset(LV.normal); return F;
}
