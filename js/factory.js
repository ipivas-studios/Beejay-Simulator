// Fließband, Regeln ohne Grafik: Raster, Bänder, Maschinen und die zwei Mitspieler.
export const W = 35, H = 21, DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1]; // 0 rechts, 1 unten, 2 links, 3 oben
export const COST = { belt: 1, drill: 10, furn: 15, asm: 40, turbo: 25 }, POINTS = { ore: 1, plate: 4, part: 14 };
const { min, max, random, floor } = Math;
export const LV = { muede: { t: 3.6, up: .4, q: .3 }, normal: { t: 2.3, up: .6, q: .17 }, mate: { t: 1.3, up: 1, q: .1 } };
const SX = 16, SZ = 9; // Silo 3 x 3
export function createFab(on = () => { }) {
  const F = { cells: new Array(W * H).fill(null), ore: new Array(W * H).fill(0), coins: 60, score: [0, 0, 0], away: false, free: false, bots: [], lv: LV.normal, built: 0, T: 0, pranks: 0 };
  const id = (x, z) => x < 0 || z < 0 || x >= W || z >= H ? -1 : z * W + x, at = (x, z) => { const i = id(x, z); return i < 0 ? null : F.cells[i]; };
  F.id = id; F.at = at;
  const patch = (x0, z0, x1, z1, k) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (!((x === x0 || x === x1) && (z === z0 || z === z1) && (x + z) % 2)) F.ore[id(x, z)] = k; };
  const mk = (x, z, k, d, own) => { const c = { x, z, k, d, own, lv: 1, t: 0, it: null, fe: 0, cu: 0, q: [], out: null, born: F.T, n: 0 }; F.cells[id(x, z)] = c; return c; };
  F.reset = lv => {
    F.cells.fill(null); F.ore.fill(0); F.coins = 60; F.score = [0, 0, 0]; F.away = F.free = false; F.lv = lv; F.built = 0; F.T = 0; F.pranks = 0;
    patch(1, 2, 7, 6, 1); patch(1, 14, 7, 18, 2); patch(24, 0, 33, 8, 1); patch(24, 12, 33, 20, 2);
    for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) mk(SX + x, SZ + z, 'silo', 0, 0);
    // Starthilfe: ein Bohrer mit Band bis zum Silo
    mk(6, 5, 'drill', 1, 0); mk(6, 6, 'belt', 1, 0); for (let z = 7; z < 10; z++) mk(6, z, 'belt', 1, 0); for (let x = 6; x < 16; x++) mk(x, 10, 'belt', 0, 0);
    F.bots = [1, 2].map(o => ({ o, plan: plan(o), i: 0, t: o * .6, x: o === 1 ? 22 : 22, z: o === 1 ? 5 : 15, done: 0 }));
  };
  function plan(o) { // drei Reihen mit Ofen, die in einen Hauptstrang laufen
    const P = [], f = o === 1 ? z => z : z => H - 1 - z, D = o === 1 ? 1 : 3; for (let z = 7; z < 9; z++) P.push([17, f(z), 'belt', D]);
    [7, 4, 1].forEach((r, n) => { if (n) for (let z = r; z < r + 3; z++) P.push([17, f(z), 'belt', D]); for (let x = 18; x < 34; x++) { P.push(x === 21 ? [x, f(r), 'furn', 2] : [x, f(r), 'belt', 2]); if (x > 23) { P.push([x, f(r - 1), 'drill', D]); if (r < 7 || x > 24) P.push([x, f(r + 1), 'drill', D === 1 ? 3 : 1]); } } }); return P;
  }
  const accepts = (c, k, from) => { if (!c) return false; if (c.k === 'silo') return true; if (from !== undefined && c.k !== 'silo' && (c.d + 2) % 4 === from) return false; if (c.k === 'belt') return !c.it; if (c.k === 'furn') return k === 'fe' || k === 'cu' ? c.q.length < 3 : false; if (c.k === 'asm') return k === 'FE' ? c.fe < 4 : k === 'CU' ? c.cu < 4 : false; return false; };
  F.takes = c => c && ['belt', 'furn', 'asm', 'silo'].includes(c.k);
  function give(c, d, it) { // Teil it in Richtung d weiterreichen
    const n = at(c.x + DX[d], c.z + DZ[d]); if (!accepts(n, it.k, d)) return false;
    if (n.k === 'belt') { n.it = it; n.t = 0; n.from = d; } else if (n.k === 'furn') n.q.push(it); else if (n.k === 'asm') it.k === 'FE' ? n.fe++ : n.cu++;
    else { const p = POINTS[it.k === 'PT' ? 'part' : it.k === 'FE' || it.k === 'CU' ? 'plate' : 'ore']; F.score[it.o] += p; if (!it.o) { F.coins += p; on('coin', p); } } return true;
  }
  F.step = dt => {
    F.T += dt; const C = F.cells, fwd = (F.odd = !F.odd);
    for (let q = 0; q < C.length; q++) { const c = C[fwd ? q : C.length - 1 - q]; if (!c || c.k === 'silo' || c.k === 'block') continue;
      if (c.k === 'belt') { if (c.it) { c.t += dt * 3.2 * c.lv; if (c.t >= 1) { if (give(c, c.d, c.it)) { c.it = null; c.t = 0; } else c.t = 1; } } }
      else if (c.k === 'drill') { const o = F.ore[id(c.x, c.z)]; if (!o) continue; if (!c.out) { c.t += dt * .62 * c.lv; c.run = 1; if (c.t >= 1) { c.t = 0; c.out = { k: o === 1 ? 'fe' : 'cu', o: c.own }; } } else c.run = 0; if (c.out && give(c, c.d, c.out)) { c.out = null; c.n++; } }
      else if (c.k === 'furn') { if (c.q.length && !c.out) { c.run = 1; c.t += dt * 1.15 * c.lv; if (c.t >= 1) { c.t = 0; const i = c.q.shift(); c.out = { k: i.k.toUpperCase(), o: c.own }; } } else c.run = 0; if (c.out && give(c, c.d, c.out)) { c.out = null; c.n++; } }
      else if (c.k === 'asm') { if (c.fe && c.cu && !c.out) { c.run = 1; c.t += dt * .8 * c.lv; if (c.t >= 1) { c.t = 0; c.fe--; c.cu--; c.out = { k: 'PT', o: c.own }; } } else c.run = 0; if (c.out && give(c, c.d, c.out)) { c.out = null; c.n++; } }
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
  F.can = (x, z, k) => { const i = id(x, z); if (i < 0) return 'Hier ist der Hof zu Ende'; const c = F.cells[i]; if (c?.k === 'silo') return 'Da steht die Rakete'; if (k === 'turbo') return !c || c.k === 'block' ? 'Turbo braucht eine Maschine oder ein Band' : c.own ? 'Das gehört ' + ['', 'Roggo', 'Dr Queue'][c.own] : c.lv >= 3 ? 'Schneller geht es nicht' : ''; if (c && c.own && c.k !== 'block') return 'Da hat schon ' + ['', 'Roggo', 'Dr Queue'][c.own] + ' gebaut'; if (k === 'drill' && !F.ore[i]) return 'Bohrer nur auf Eisen oder Kupfer'; return ''; };
  F.price = (c, k) => (c && !c.own && c.k !== 'silo' ? -COST[c.k] : 0) + COST[k];
  F.place = (x, z, k, d) => {
    const e = F.can(x, z, k); if (e) return e; const c = at(x, z);
    if (k === 'turbo') { const p = c.k === 'belt' ? 3 : COST.turbo; if (!F.free && F.coins < p) return 'Zu wenig Münzen'; if (!F.free) F.coins -= p; c.lv++; c.born = F.T; on('build', c); return ''; }
    if (c && c.k === k) { if (c.d !== d) { c.d = d; on('build', c); } return ''; }
    const p = F.price(c?.k === 'block' ? null : c, k); if (!F.free && F.coins < p) return 'Zu wenig Münzen'; if (!F.free) F.coins -= p;
    if (c?.k === 'belt' && (k === 'furn' || k === 'asm')) d = c.d; else if (k === 'drill') d = autoDir(x, z, d);
    const n = mk(x, z, k, d, 0); if (c?.k === 'block' && k === 'belt') n.d = c.old.d; F.built++; on('build', n); return '';
  };
  F.remove = (x, z) => { const c = at(x, z); if (!c || c.k === 'silo') return false; if (c.own && c.k !== 'block') return false; F.cells[id(x, z)] = null; if (c.k !== 'block') F.coins += COST[c.k]; on('remove', c); return true; };
  F.reset(LV.normal); return F;
}
