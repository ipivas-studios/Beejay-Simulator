// Fofel 27, Spielregeln ohne Grafik: 6 gegen 6 mit Bande. Team 0 greift Richtung +x an.
export const L = 30, W = 19, GW = 2.9, GH = 2.35, DT = 1 / 60;
const { abs, hypot, min, max, random, sign, atan2, cos, sin } = Math, cl = (v, a, b) => v < a ? a : v > b ? b : v;
const HOME = [[-28.6, 0], [-16, -7], [-16, 7], [-4, 0], [8, -8], [9, 7]];
export const NAMES = [['Ziege', 'Opa Heinz', 'Plenum-Petra', 'Isolde', 'Lauchgesicht', 'Beejay'], ['Kevin', 'Grätschen-Günni', 'Wackelpudding', 'Flanken-Frank', 'Pupskanone', 'Dr Queue']];
export const LV = { muede: { sp: .88, tk: .7, err: 1.7, gk: .9, th: .5 }, normal: { sp: .96, tk: 1.3, err: 1, gk: 1.08, th: .3 }, mate: { sp: 1.03, tk: 2.1, err: .5, gk: 1.2, th: .18 } };

export function createSim(on = () => { }) {
  const P = []; for (const t of [0, 1]) HOME.forEach((h, i) => P.push({ t, i, gk: !i, hx: h[0], hz: h[1], x: 0, z: 0, vx: 0, vz: 0, a: 0, st: 0, sl: 0, cd: 0, run: 0, kk: 0, dive: 0, dv: 0, th: 0, name: NAMES[t][i] }));
  const b = { x: 0, y: .2, z: 0, vx: 0, vy: 0, vz: 0 }, S = { P, b, own: null, sel: P[5], recv: null, last: null, lv: [LV.normal, LV.normal], auto: [false, true], idle: false, power: 0, dad: false, shots: [0, 0], safe: 0, hold: 0 };
  const dir = t => t ? -1 : 1, d2 = (p, q) => hypot(p.x - q.x, p.z - q.z), near = (t, x, z, f) => { let r = null, m = 1e9; for (const p of P) if (p.t === t && !p.gk && p.st <= 0 && (!f || f(p))) { const d = hypot(p.x - x, p.z - z); if (d < m) { m = d; r = p; } } return r; };
  S.kickoff = t => { P.forEach(p => { const s = dir(p.t); p.x = min(p.hx * .8, -1.6) * s; if (p.gk) p.x = p.hx * s; p.z = p.hz * s; if (p.t === t && p.i === 5) { p.x = -.5 * s; p.z = 0; } p.vx = p.vz = p.st = p.sl = p.cd = p.dive = 0; p.a = s > 0 ? 0 : Math.PI; }); Object.assign(b, { x: 0, y: .2, z: 0, vx: 0, vy: 0, vz: 0 }); S.own = P[t * 6 + 5]; S.recv = null; S.sel = P[5]; S.power = 0; S.safe = 1; };
  const take = p => { if (S.own !== p) { S.own = p; S.safe = .45; S.hold = 0; p.th = .25; S.power = 0; } S.recv = null; b.vx = b.vy = b.vz = 0; if (!p.t && !p.gk) S.sel = p; };
  const kick = (p, vx, vy, vz) => { S.own = null; p.cd = .4; p.kk = .3; S.last = p; b.vx = vx; b.vy = vy; b.vz = vz; b.y = max(b.y, .25); S.power = 0; on('kick', hypot(vx, vy, vz)); };
  function pass(p, dx, dz, lob) {
    const l = hypot(dx, dz); if (l < .2) { dx = cos(p.a); dz = sin(p.a); } else { dx /= l; dz /= l; }
    let r = null, m = -9; for (const q of P) if (q.t === p.t && q !== p && !q.gk) { const d = d2(p, q); if (d < 2.5 || d > 34) continue; const s = ((q.x - p.x) * dx + (q.z - p.z) * dz) / d * 2 - d / 28; if (s > m) { m = s; r = q; } }
    if (!r || m < -1.2) { kick(p, dx * 14, 0, dz * 14); return; }
    const d = d2(p, r), sp = lob ? 13.5 : cl(9 + d * .75, 11, 23), T = d / sp, x = r.x + r.vx * T * .8, z = cl(r.z + r.vz * T * .8, -W + 1, W - 1), D = hypot(x - p.x, z - p.z) || 1;
    kick(p, (x - p.x) / D * sp, lob ? min(9, 4.9 * D / sp + .3) : 0, (z - p.z) / D * sp); S.recv = r; if (!p.t) S.sel = r;
  }
  function shoot(p, pw, aimZ, err) {
    const s = dir(p.t), gx = L * s, D = hypot(gx - p.x, p.z) || 1, sp = 17 + pw * 13, e = err * (.35 + D / 22) * (.5 + pw * .8), z = aimZ + (random() - .5) * 2 * e, y = .35 + pw * 1.5 + (random() - .4) * e * .8, d = hypot(gx - p.x, z - p.z), T = d / sp;
    S.shots[p.t]++; kick(p, (gx - p.x) / d * sp, max(0, (y - .25) / T + 4.9 * T), (z - p.z) / d * sp); S.recv = null; on('shot', sp);
  }
  S.step = (dt, inp) => {
    S.safe -= dt; const o = S.own, user = !S.auto[0] && !S.idle ? S.sel : null; S.user = user;
    if (user) {
      const pp = inp.pass && !S.pp, sh = inp.shoot, lp = inp.lob && !S.lp; S.pp = inp.pass; S.lp = inp.lob;
      if (o === user) { if (pp) pass(user, inp.x, inp.z, false); else if (lp) pass(user, inp.x, inp.z, true); else if (sh) S.power = min(1, S.power + dt * 1.5); else if (S.power > 0) { const az = cl(abs(inp.z) > .3 ? inp.z * 2.3 : (random() < .5 ? -1 : 1) * 1.3, -2.4, 2.4); shoot(user, S.power, az, S.dad ? .1 : .5); } }
      else { S.power = 0; if (pp && o?.t !== 0) { const q = near(0, b.x + b.vx * .3, b.z + b.vz * .3, q => q !== user); if (q) S.sel = q; } if (sh && !S.sh && user.st <= 0 && user.sl <= 0 && o?.t !== 0) { user.sl = .42; on('slide'); } } S.sh = sh;
    }
    for (const t of [0, 1]) { // wer geht drauf?
      const free = !S.own, tx = b.x + b.vx * .35, tz = b.z + b.vz * .35, lazy = t === 0 && S.idle; S['pr' + t] = lazy ? null : free ? (S.recv?.t === t ? S.recv : near(t, tx, tz, p => p !== user || S.recv)) : S.own.t !== t ? near(t, b.x, b.z, p => p !== user) : null;
    }
    for (const p of P) {
      const s = dir(p.t), lv = S.lv[p.t]; p.cd -= dt; p.kk -= dt; p.st -= dt; let tx = 0, tz = 0, sp = 6.4 * lv.sp, dirc = false; const has = S.own === p, lazy = p.t === 0 && S.idle;
      if (p.sl > 0) { p.sl -= dt; p.vx = cos(p.a) * 10; p.vz = sin(p.a) * 10; if (p.sl <= 0) p.st = .55; }
      else if (p.st > 0) { p.vx *= 1 - 6 * dt; p.vz *= 1 - 6 * dt; }
      else {
        if (p.gk) sp = keeper(p, s, lv, dt, q => { tx = q[0]; tz = q[1]; });
        else if (p === user) { dirc = true; const l = hypot(inp.x, inp.z); tx = l > .15 ? inp.x / max(1, l) : 0; tz = l > .15 ? inp.z / max(1, l) : 0; sp = (inp.sprint ? 8.3 : 6.3) * (S.dad ? 1.18 : 1) * (S.power > 0 ? .75 : 1); if (S.recv === p && l < .15) { dirc = false; [tx, tz] = meet(p); } }
        else if (has) { [tx, tz] = brain(p, s, lv, dt, lazy); sp = 6.9 * lv.sp; if (S.own !== p) continue; }
        else if (lazy) { tx = p.x; tz = p.z; if (S.recv === p) [tx, tz] = meet(p); }
        else if (S['pr' + p.t] === p) { if (S.own) { tx = S.own.x + S.own.vx * .25; tz = S.own.z + S.own.vz * .25; sp = (p.t ? 6.9 : 6.7) * lv.sp; } else { [tx, tz] = meet(p); sp = 7.4 * lv.sp; } }
        else { const at = S.own ? S.own.t === p.t : S.last?.t === p.t; tx = p.hx * s * .72 + b.x * .58 + (at ? 5 : -3) * s; tz = p.hz * s * .85 + b.z * .32; if (at) tz += sin(S.T * .7 + p.i * 2) * 3; tx = cl(tx, -27, 27); tz = cl(tz, -17, 17); if (hypot(tx - p.x, tz - p.z) < 1.2) sp *= .3; }
        let dx = tx, dz = tz; if (!dirc) { dx = tx - p.x; dz = tz - p.z; const l = hypot(dx, dz); if (l > .15) { const k = min(1, l / .8); dx = dx / l * k; dz = dz / l * k; } else dx = dz = 0; }
        if (has) sp *= .93; const k = 1 - Math.exp(-dt * (has ? 8 : 10)); p.vx += (dx * sp - p.vx) * k; p.vz += (dz * sp - p.vz) * k;
        const v = hypot(p.vx, p.vz); if (v > .6) { let q = atan2(p.vz, p.vx) - p.a; q = atan2(sin(q), cos(q)); p.a += q * min(1, dt * 13); } else if (!has) { let q = atan2(b.z - p.z, b.x - p.x) - p.a; q = atan2(sin(q), cos(q)); p.a += q * min(1, dt * 5); }
      }
      p.x = cl(p.x + p.vx * dt, -L + .4, L - .4); p.z = cl(p.z + p.vz * dt, -W + .4, W - .4); p.run += hypot(p.vx, p.vz) * dt;
    }
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) { const p = P[i], q = P[j], dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz); if (d < .75 && d > .01) { const k = (.75 - d) / 2 / d; p.x -= dx * k; p.z -= dz * k; q.x += dx * k; q.z += dz * k; } }
    S.T = (S.T || 0) + dt; ballStep(dt);
    // Zweikämpfe
    const c = S.own; if (c && !c.gk && S.safe <= 0) for (const q of P) if (q.t !== c.t && q.st <= 0 && !q.gk && !(q.t === 0 && S.idle)) { const d = hypot(q.x - b.x, q.z - b.z); if (q.sl > 0 ? d < 1.25 : d < 1.0 && random() < (q === user ? 3 : S.lv[q.t].tk * (q.t ? 1 : .85)) * dt) { c.st = q.sl > 0 ? .8 : .35; q.sl = 0; take(q); on('tackle'); break; } }
  };
  const meet = p => { const v = hypot(b.vx, b.vz), t = min(1.2, hypot(b.x - p.x, b.z - p.z) / (v + 7)); return [cl(b.x + b.vx * t, -L + 1, L - 1), cl(b.z + b.vz * t, -W + 1, W - 1)]; };
  function brain(p, s, lv, dt, lazy) {
    const gx = L * s, D = hypot(gx - p.x, p.z); let nx = null, nd = 1e9; for (const q of P) if (q.t !== p.t && !q.gk && !(q.t === 0 && S.idle)) { const d = d2(p, q); if (d < nd && (q.x - p.x) * s > -1.5) { nd = d; nx = q; } }
    if ((p.th -= dt) <= 0) {
      p.th = lv.th * (.6 + random() * .8);
      if (lazy) { if (random() < .1) pass(p, random() - .5, random() - .5); return [p.x, p.z]; }
      if (D < 17 && abs(p.z) < 13 && random() < (D < 11 ? .6 : .13)) { shoot(p, .25 + random() * .5, (random() < .5 ? -1 : 1) * (1.2 + random()), lv.err); return [p.x, p.z]; }
      if (nd < 2.6 && random() < .6 || random() < .06) { let r = null, m = -9; for (const q of P) if (q.t === p.t && q !== p && !q.gk) { const d = d2(p, q); if (d < 4 || d > 26) continue; let op = 9; for (const e of P) if (e.t !== p.t) op = min(op, d2(q, e)); const sc = op * .5 + (q.x - p.x) * s * .12 - d * .03; if (sc > m) { m = sc; r = q; } } if (r) { pass(p, r.x - p.x, r.z - p.z, random() < .15); return [p.x, p.z]; } }
    }
    let tz = p.z * .55; if (nx && nd < 5) tz = p.z + (p.z > nx.z ? 1 : -1) * 4; return [p.x + 5 * s, cl(tz, -15, 15)];
  }
  function keeper(p, s, lv, dt, set) {
    const gx = -L * s; p.dive = max(0, p.dive - dt);
    if (S.own === p) { S.hold += dt; set([gx + 3 * s, p.z * .5]); if (S.hold > .9) { const r = P.filter(q => q.t === p.t && !q.gk).sort((a, c) => open(c) - open(a))[0]; pass(p, r.x - p.x, r.z - p.z, random() < .5); } return 3; }
    const inc = !S.own && b.vx * -s > 6; if (inc) { const T = (gx + .8 * s - b.x) / b.vx, zt = b.z + b.vz * T; if (T > 0 && T < 1.4 && abs(zt) < 3.8) { const dz = zt - p.z; if (T < .42 && abs(dz) > .5 && p.dive <= 0 && random() < .5 * lv.gk * (lazyG(p) ? .3 : 1)) { p.dive = .5; p.dv = sign(dz); } set([gx + .8 * s, zt]); return (p.dive > 0 ? 10.5 : 4.6) * lv.gk * (lazyG(p) ? .8 : 1); } }
    if (!S.own && hypot(b.x - gx, b.z) < 8 && hypot(b.vx, b.vz) < 9) { set([b.x, b.z]); return 6.5; }
    set([gx + (1 + min(2.2, abs(b.x - gx) * .06)) * s, cl(b.z * .2, -1.9, 1.9)]); return 4.6;
  }
  const lazyG = p => S.idle && !p.t;
  const open = q => { let m = 9; for (const e of P) if (e.t !== q.t) m = min(m, d2(q, e)); return m; };
  function ballStep(dt) {
    const o = S.own; if (o) { const r = .72 + (o.gk ? 0 : abs(sin(o.run * 1.5)) * .3), tx = o.x + cos(o.a) * r, tz = o.z + sin(o.a) * r, k = min(1, dt * 22); b.x += (cl(tx, -L + .25, L - .25) - b.x) * k; b.z += (cl(tz, -W + .25, W - .25) - b.z) * k; b.y += ((o.gk ? 1.0 : .2) - b.y) * k; b.vx = o.vx; b.vz = o.vz; return; }
    b.vy -= 9.8 * dt; const ox = b.x; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .2) { b.y = .2; if (b.vy < -1.5) { on('bounce', -b.vy); b.vy *= -.55; } else b.vy = 0; } const f = b.y < .25 ? 1 - .75 * dt : 1 - .12 * dt; b.vx *= f; b.vz *= f;
    if (abs(b.z) > W - .2) { b.z = sign(b.z) * (W - .2); b.vz *= -.62; on('board'); }
    if (abs(b.x) > L) { const m = abs(b.z) < GW && b.y < GH; if (m) { S.own = null; on('goal', b.x > 0 ? 0 : 1); return; } if (abs(ox) <= L) { on(abs(abs(b.z) - GW) < .3 && b.y < GH + .2 || abs(b.z) < GW && b.y < GH + .4 ? 'post' : 'board'); } b.x = sign(b.x) * (L - .05); b.vx *= -.55; }
    const v = hypot(b.vx, b.vy, b.vz); let best = null, bd = 9; for (const p of P) { if (p.cd > 0 || p.st > 0) continue; const d = hypot(p.x - b.x, p.z - b.z), r = p.gk ? (p.dive > 0 ? 1.35 : .95) : .85; if (d < r && b.y < (p.gk ? 2.4 : 1.5) && d < bd) { bd = d; best = p; } }
    if (best) { const p = best; if (p.gk && v > 21 && random() < .55) { b.vx *= -.3; b.vz = (random() - .5) * 16; b.vy = 3; p.cd = .5; on('save', p.t); S.last = p; } else if (!p.gk && v > 18 && S.recv !== p) { if (random() < .5) { b.vx *= .3; b.vz += (random() - .5) * 8; on('block'); } p.cd = .3; } else { if (p.gk && v > 13) on('save', p.t); take(p); } }
  }
  return S;
}
