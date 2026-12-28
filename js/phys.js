// Fahr- und Ballphysik. Einheiten: Meter, Sekunden. +y oben, Spielfeld entlang z.
import { Vector3 as V, Quaternion as Q } from 'three';

export const X = 40.96, Z = 51.2, H = 20.44, C = 80.64, R = 3.5;
export const GX = 8.93, GY = 6.43, GZ = 60, BR = 0.9125, G = 6.5, DT = 1 / 120;
const { abs, max, min, hypot, exp, sign } = Math;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------- Arena als Distanzfunktion (negativ = innen) ----------
const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k / 4; };
export const foot = (x, z) => {
  x = abs(x); z = abs(z);
  return smax(max(x - X, z - Z), (x + z - C) * Math.SQRT1_2, 6);
};
export function sd(x, y, z) {
  const a = foot(x, z) + R, b = abs(y - H / 2) - H / 2 + R;
  const ar = min(max(a, b), 0) + hypot(max(a, 0), max(b, 0)) - R;
  const az = abs(z);
  if (az < 44) return ar;
  return min(ar, max(abs(x) - GX, y - GY, -y, az - GZ, 44 - az));
}
export function normal(p, o) { // zeigt ins Feld
  const e = 0.02;
  o.set(sd(p.x - e, p.y, p.z) - sd(p.x + e, p.y, p.z),
    sd(p.x, p.y - e, p.z) - sd(p.x, p.y + e, p.z),
    sd(p.x, p.y, p.z - e) - sd(p.x, p.y, p.z + e));
  return o.lengthSq() < 1e-12 ? o.set(0, 1, 0) : o.normalize();
}

// ---------- Ball ----------
export const newBall = () => ({ p: new V(0, BR, 0), v: new V(), w: new V(), q: new Q(), hit: 0, last: null });
const n = new V(), t1 = new V(), t2 = new V(), t3 = new V(), dq = new Q();
export function stepBall(b, dt) {
  b.v.y -= G * dt;
  b.v.multiplyScalar(1 - 0.0305 * dt);
  const sp = b.v.length(); if (sp > 60) b.v.multiplyScalar(60 / sp);
  b.p.addScaledVector(b.v, dt);
  const s = sd(b.p.x, b.p.y, b.p.z);
  b.bounce = 0;
  if (s > -BR) {
    normal(b.p, n);
    b.p.addScaledVector(n, s + BR);
    const vn = b.v.dot(n);
    if (vn < 0) {
      t1.copy(b.v).addScaledVector(n, -vn);                    // Tangentialgeschwindigkeit
      t2.crossVectors(n, b.w).multiplyScalar(BR);              // w x (-r n)
      t1.add(t2);
      const sl = t1.length();
      t1.multiplyScalar(-min(1, 2 * abs(vn) / (sl + 1e-6)) * 0.285);
      b.v.addScaledVector(n, -(vn < -0.4 ? 1.6 : 1) * vn).add(t1);
      b.w.add(t3.crossVectors(t1, n).multiplyScalar(2.74));
      b.bounce = -vn;
    }
  }
  const wl = b.w.length(); if (wl > 6) b.w.multiplyScalar(6 / wl);
}
export function spin(q, w, dt) {
  const a = w.length() * dt; if (a < 1e-7) return;
  dq.setFromAxisAngle(t3.copy(w).normalize(), a);
  q.premultiply(dq).normalize();
}

// ---------- Auto: vorn = +z, oben = +y, links = +x ----------
export const newCar = (team) => ({
  team, p: new V(), v: new V(), w: new V(), q: new Q(), f: new V(0, 0, 1), u: new V(0, 1, 0), l: new V(1, 0, 0),
  boost: 33, ground: true, jumpT: 9, held: false, canFlip: true, flipT: 9, flipA: new V(), prevJump: false,
  dead: 0, sup: false, supT: 0, boosting: false, slide: false, contact: 0, hitCd: 0, airT: 0, ev: null, n: new V(0, 1, 0), steer: 0
});
export const noInput = () => ({ thr: 0, steer: 0, pitch: 0, yaw: 0, roll: 0, jump: false, boost: false, slide: false });
export function axes(c) { c.f.set(0, 0, 1).applyQuaternion(c.q); c.u.set(0, 1, 0).applyQuaternion(c.q); c.l.set(1, 0, 0).applyQuaternion(c.q); }

const lerpT = (x, tb) => { for (let i = 1; i < tb.length; i++) if (x <= tb[i][0]) { const a = tb[i - 1], b = tb[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return tb[tb.length - 1][1]; };
const CURV = [[0, .69], [5, .398], [10, .235], [15, .1375], [17.5, .11], [23, .088]];
const HX = .42, HY = .18, HZ = .59, OY = .2075, OZ = .1388, RIDE = .17, I = .18;
const e1 = new V(), c1 = new V(), r1 = new V(), cn = new V();

export function stepCar(c, i, dt) {
  axes(c); c.ev = null; c.hitCd -= dt; c.steer = i.steer;
  const press = i.jump && !c.prevJump; c.prevJump = i.jump;
  c.jumpT += dt; c.flipT += dt;
  const dist = -sd(c.p.x, c.p.y, c.p.z); normal(c.p, c.n); const N = c.n;
  const was = c.ground;
  c.ground = dist < RIDE + .12 && c.u.dot(N) > .5 && c.jumpT > .12;
  if (c.ground && !was) { c.ev = 'land'; c.flipT = 9; }
  c.v.y -= G * dt;
  let thr = i.thr;
  c.boosting = i.boost && c.boost > 0;
  if (c.boosting) { c.boost = max(0, c.boost - 33.3 * dt); thr = 1; }

  if (c.ground) {
    c.canFlip = true; c.airT = 0; c.held = false; c.slide = i.slide;
    let vn = c.v.dot(N); const vf0 = c.v.dot(c.f);
    c.v.addScaledVector(N, -(.5 + (thr || abs(vf0) > .25 ? 1 : 0)) * G * dt);
    if (dist < .11) { // in Rundungen: Tempo behalten, Richtung mitnehmen
      c.p.addScaledVector(N, .11 - dist);
      vn = c.v.dot(N);
      if (vn < 0) { const s0 = c.v.length(); c.v.addScaledVector(N, -vn); const s1 = c.v.length(); if (-vn < .5 * s0 && s1 > 1) c.v.multiplyScalar(s0 / s1); }
    }
    vn = c.v.dot(N);
    c.v.addScaledVector(N, max(0, (RIDE - dist) * 600 - vn * 35) * dt);
    // Lenken
    const vf = c.v.dot(c.f), sp = abs(vf);
    const yaw = -i.steer * lerpT(sp, CURV) * vf * (i.slide ? 1.75 : 1);
    e1.crossVectors(c.u, N).multiplyScalar(40); if (e1.length() > 10) e1.setLength(10);
    const wn = c.w.dot(N);
    e1.addScaledVector(N, wn + (yaw - wn) * (1 - exp(-dt * (i.slide ? 7 : 14))));
    c.w.lerp(e1, 1 - exp(-dt * 45));
    // Seitenhaftung
    const vl = c.v.dot(c.l); c.v.addScaledVector(c.l, -vl * (1 - exp(-dt * (i.slide ? 1.5 : 13))));
    // Antrieb
    let a = 0;
    if (thr) {
      if (vf * thr < -.1) a = 35 * sign(thr);
      else if (sp < 14.1) a = thr * lerpT(sp, [[0, 16], [14, 1.6], [14.1, 0]]);
    } else a = -sign(vf) * min(5.25, sp / dt);
    if (c.boosting) a += 9.917;
    else if (sp > 14.1 && thr) a -= 0;
    c.v.addScaledVector(c.f, a * dt);
    if (press) { c.v.addScaledVector(c.u, 2.92); c.jumpT = 0; c.held = true; c.ground = false; c.ev = 'jump'; }
  } else {
    c.slide = false; c.airT += dt;
    if (c.held && i.jump && c.jumpT < .2) c.v.addScaledVector(c.u, 14.58 * dt); else if (c.jumpT > .025) c.held = false;
    if (press && c.canFlip && c.jumpT > .02 && !(c.jumpT < 9 && c.jumpT > 1.45 && c.jumped)) {
      c.canFlip = false; c.held = false;
      let fw = -i.pitch, sd2 = clamp(i.yaw + i.roll, -1, 1); const m = hypot(fw, sd2);
      if (m > .4) {
        fw /= m; sd2 /= m; c.flipT = 0; c.ev = 'flip';
        c.flipF = fw; c.flipS = sd2;
        t1.set(c.f.x, 0, c.f.z).normalize(); t2.set(-t1.z, 0, t1.x); // rechts
        const vf = c.v.dot(t1), back = fw * vf < 0 && abs(vf) > 5;
        c.v.addScaledVector(t1, fw * 5 * (back ? 16 / 15 * (1 + 1.5 * abs(vf) / 23) : 1));
        c.v.addScaledVector(t2, sd2 * 5 * (1 + .9 * abs(vf) / 23));
      } else { c.v.addScaledVector(c.u, 2.92); c.ev = 'jump'; }
    }
    if (c.flipT < .65) {
      const cancel = c.flipF * i.pitch > 0 ? 1 - abs(i.pitch) : 1;
      e1.set(0, 0, 0).addScaledVector(c.l, c.flipF * 24 * cancel).addScaledVector(c.f, c.flipS * 26);
      c.w.addScaledVector(e1, dt);
      if (cancel < .5) c.w.addScaledVector(c.l, -c.w.dot(c.l) * dt * 9);
      if (c.flipT > .15 && (c.v.y < 0 || c.flipT < .21)) c.v.y *= .68;
    } else {
      const wl = c.w.dot(c.l), wu = c.w.dot(c.u), wf = c.w.dot(c.f);
      c.w.addScaledVector(c.l, (-i.pitch * 12.46 - wl * 2.88 * (1 - abs(i.pitch))) * dt);
      c.w.addScaledVector(c.u, (-i.yaw * 9.1 - wu * 1.92 * (1 - abs(i.yaw))) * dt);
      c.w.addScaledVector(c.f, (i.roll * 38.3 - wf * 4.79) * dt);
    }
    c.v.addScaledVector(c.f, (c.boosting ? 10.58 : thr * .667) * dt);
  }
  const wl = c.w.length(); if (wl > 5.5 && !c.ground) c.w.multiplyScalar(5.5 / wl);
  const sp = c.v.length(); if (sp > 23) c.v.multiplyScalar(23 / sp);
  c.supT = sp > 22 ? 1 : c.supT - dt; c.sup = sp > 22 || (c.sup && sp > 21 && c.supT > 0);
  c.p.addScaledVector(c.v, dt); spin(c.q, c.w, dt); axes(c);

  // Karosserie gegen Arena
  let touched = false;
  for (let k = 0; k < 8; k++) {
    r1.set(0, 0, 0).addScaledVector(c.l, k & 1 ? HX : -HX).addScaledVector(c.u, OY + (k & 2 ? HY : -HY)).addScaledVector(c.f, OZ + (k & 4 ? HZ : -HZ));
    c1.copy(c.p).add(r1); const s = sd(c1.x, c1.y, c1.z); if (s <= 0) continue;
    normal(c1, cn); if (c.ground && cn.dot(c.u) > .6) continue;
    touched = true;
    c.p.addScaledVector(cn, min(s, .3) * .6);
    t1.crossVectors(c.w, r1).add(c.v); const vn = t1.dot(cn);
    if (vn < 0) {
      t2.crossVectors(r1, cn); const j = -1.15 * vn / (1 + t2.lengthSq() / I);
      t1.addScaledVector(cn, -vn); const tl = t1.length();
      t3.copy(cn).multiplyScalar(j); if (tl > .01) t3.addScaledVector(t1, -min(.12 * j, tl * .2) / tl);
      c.v.add(t3); c.w.add(t2.crossVectors(r1, t3).multiplyScalar(1 / I));
      if (-vn > 4) c.ev = c.ev || 'crash';
    }
  }
  c.contact = touched && !c.ground ? c.contact + dt : max(0, c.contact - dt * 2);
  if (c.contact > .12) { // von selbst wieder auf die Räder
    e1.crossVectors(c.u, c.n); if (c.u.dot(c.n) < -.6) e1.copy(c.f);
    c.w.addScaledVector(e1.normalize(), 32 * dt);
    if (c.contact > .5) { c.v.addScaledVector(c.n, 2.2); c.contact = .13; }
  }
}

// ---------- Auto trifft Ball ----------
const loc = new V(), cl = new V(), rel = new V(), hn = new V();
export function carBall(c, b) {
  if (c.dead > 0) return 0;
  rel.copy(b.p).sub(c.p); if (rel.lengthSq() > 4.5) return 0;
  loc.set(rel.dot(c.l), rel.dot(c.u) - OY, rel.dot(c.f) - OZ);
  cl.set(clamp(loc.x, -HX, HX), clamp(loc.y, -HY, HY), clamp(loc.z, -HZ, HZ));
  loc.sub(cl); const d = loc.length(); if (d >= BR) return 0;
  if (d < 1e-4) hn.copy(rel).normalize();
  else { loc.multiplyScalar(1 / d); hn.set(0, 0, 0).addScaledVector(c.l, loc.x).addScaledVector(c.u, loc.y).addScaledVector(c.f, loc.z); }
  b.p.addScaledVector(hn, BR - d);
  r1.set(0, 0, 0).addScaledVector(c.l, cl.x).addScaledVector(c.u, cl.y + OY).addScaledVector(c.f, cl.z + OZ);
  t1.crossVectors(c.w, r1).add(c.v).sub(b.v); // Auto relativ zum Ball
  const vn = t1.dot(hn); let power = 0;
  if (vn > 0) {
    const j = vn / (1 / 30 + 1 / 180);
    t2.copy(t1).addScaledVector(hn, -vn).multiplyScalar(.12);
    b.v.addScaledVector(hn, j / 30).add(t2); c.v.addScaledVector(hn, -j / 180);
    b.w.add(t3.crossVectors(t2, hn).multiplyScalar(2));
    power = vn;
  }
  if (c.hitCd <= 0) { // Extra-Wumms wie beim Vorbild
    c.hitCd = .06; t2.copy(c.v).sub(b.v);
    const rs = min(t1.length(), 46);
    hn.copy(rel); hn.y *= .35; hn.addScaledVector(c.f, -.35 * hn.dot(c.f)).normalize();
    if (t1.dot(hn) > 0) b.v.addScaledVector(hn, rs * lerpT(rs, [[0, .65], [5, .65], [23, .55], [46, .3]]));
    b.last = c;
  }
  return power;
}

// ---------- Auto gegen Auto ----------
export function carCar(a, b) {
  if (a.dead > 0 || b.dead > 0) return null;
  let hit = null;
  for (const i of [-.3, .1, .5]) for (const k of [-.3, .1, .5]) {
    t1.copy(a.p).addScaledVector(a.f, i).addScaledVector(a.u, .2); t2.copy(b.p).addScaledVector(b.f, k).addScaledVector(b.u, .2);
    t1.subVectors(t2, t1); const d = t1.length(); if (d > .78 || d < 1e-4) continue;
    t1.multiplyScalar(1 / d);
    a.p.addScaledVector(t1, -(.78 - d) / 2); b.p.addScaledVector(t1, (.78 - d) / 2);
    const vr = t2.subVectors(a.v, b.v).dot(t1); if (vr <= 0) continue;
    for (const [m, o, s] of [[a, b, 1], [b, a, -1]]) if (m.sup && m.v.dot(t1) * s > 15 && m.f.dot(t1) * s > .7) return { demo: o, by: m };
    a.v.addScaledVector(t1, -vr * .65); b.v.addScaledVector(t1, vr * .65); b.v.y += min(1.5, vr * .08);
    hit = { power: vr };
  }
  return hit;
}

// ---------- Boost-Felder ----------
export const newPads = () => {
  const o = [], add = (x, z, big) => { for (const a of x ? [x, -x] : [0]) for (const b of z ? [z, -z] : [0]) o.push({ x: a, z: b, big, t: 0 }); };
  add(35.84, 0, true); add(30.72, 40.96, true);
  [[0, 42.4], [17.92, 41.84], [9.4, 33.08], [0, 28.16], [35.84, 24.84], [17.88, 23], [20.48, 10.36], [0, 10.24], [10.24, 0]].forEach(([x, z]) => add(x, z, false));
  return o;
};
export function stepPads(pads, cars, dt, cb) {
  for (const p of pads) {
    if (p.t > 0) { p.t -= dt; continue; }
    for (const c of cars) if (c.dead <= 0 && c.boost < 100 && c.p.y < 1.6 && hypot(c.p.x - p.x, c.p.z - p.z) < (p.big ? 2.08 : 1.44)) {
      c.boost = p.big ? 100 : min(100, c.boost + 12); p.t = p.big ? 10 : 4; cb && cb(p, c); break;
    }
  }
}
export const KICK = [[20.48, 25.6], [-20.48, 25.6], [2.56, 38.4], [-2.56, 38.4], [0, 46.08]];
export function place(c, x, z) { // Team 0 greift Richtung +z an
  const s = c.team ? 1 : -1; Object.assign(c, { boost: 33, ground: true, jumpT: 9, flipT: 9, canFlip: true, dead: 0, sup: false, contact: 0, prevJump: true });
  c.p.set(x * -s, RIDE, z * s); c.v.set(0, 0, 0); c.w.set(0, 0, 0);
  c.q.setFromAxisAngle(t1.set(0, 1, 0), Math.atan2(-c.p.x, -c.p.z)); axes(c);
}
