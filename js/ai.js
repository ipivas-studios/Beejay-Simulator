// Roggo am Steuer: sagt die Ballbahn voraus, sucht den besten Treffpunkt und fährt hin.
import { Vector3 as V } from 'three';
import { stepBall, newBall, noInput, clamp, sd, BR } from './phys.js';
const { abs, hypot, min, max } = Math;
export const LEVELS = {
  muede: { react: .3, err: 2.0, boost: .3, jump: 1.6, speed: .72, aim: 0 },
  normal: { react: .14, err: .9, boost: .8, jump: 2.6, speed: .92, aim: .12 },
  mate: { react: .05, err: .25, boost: 1, jump: 3.6, speed: 1, aim: .3 }
};
export function newAI(level) { return { ...LEVELS[level], t: 0, tgt: new V(), pred: [], g: newBall(), mode: '', ex: 0, stuck: 0, rev: 0, dodge: 0, hit: null, inp: noInput() }; }
const CV = v => v < 5 ? .69 - v * .0584 : v < 10 ? .398 - (v - 5) * .0326 : v < 15 ? .235 - (v - 10) * .0195 : v < 17.5 ? .1375 - (v - 15) * .011 : .11 - (v - 17.5) * .004;
const d = new V(), e = new V(), wu = new V(), wf = new V();

export function think(ai, me, opp, ball, pads, kickoff, dt) {
  const i = ai.inp, dir = me.team ? -1 : 1;
  ai.t -= dt; ai.dodge -= dt;
  if (ai.t <= 0) { ai.t = ai.react; plan(ai, me, opp, ball, pads, kickoff, dir); }
  Object.assign(i, { thr: 1, steer: 0, pitch: 0, yaw: 0, roll: 0, boost: false, slide: false });
  const T = ai.tgt; d.subVectors(T, me.p);
  const lx = -d.dot(me.l), lz = d.dot(me.f), ang = Math.atan2(lx, lz), dist = d.length();
  const vf = me.v.dot(me.f);
  const bd = e.subVectors(ball.p, me.p).length(), closing = -e.dot(wu.subVectors(ball.v, me.v)) / (bd + .01);
  const brx = -e.dot(me.l), brz = e.dot(me.f), bang = Math.atan2(brx, brz);

  if (me.ground) {
    i.jump = false;
    i.steer = clamp(ang * 2.6, -1, 1);
    i.slide = abs(ang) > 1.5 && vf > 7;
    // passt die Kurve bei diesem Tempo? sonst vom Gas
    const need = 2 * Math.sin(min(abs(ang), 1.57)) / max(dist, .8), have = CV(vf) * (i.slide ? 1.7 : 1);
    const slow = need > have * 1.05 && vf > 6; if (slow) i.thr = need > have * 1.6 ? -1 : 0;
    if (ai.mode === 'warten') { i.thr = dist > 6 ? 1 : vf > 3 ? -1 : 0; if (dist < 6) { i.steer = clamp(bang * 2.6, -1, 1); if (abs(bang) > .5) i.thr = .4; } }
    else i.boost = !slow && abs(ang) < .28 && vf < 22.2 && (dist > 7 || kickoff || ai.mode === 'schuss') && me.u.y > .7 && (kickoff || ai.boost > .9 || (me.p.x * 7.3 + performance.now() * .0004) % 1 < ai.boost);
    if (vf > 23 * ai.speed) i.thr = 0;
    // festgefahren: zurücksetzen und gegenlenken
    ai.stuck = me.v.length() < 1.2 && i.thr > 0 && !kickoff ? ai.stuck + dt : max(0, ai.stuck - dt);
    if (ai.stuck > .5) { ai.rev = .9; ai.stuck = 0; }
    if ((ai.rev -= dt) > 0) { i.thr = -1; i.steer = -Math.sign(ang || 1); i.boost = false; }
    // Sprung in den Ball
    const eta = (bd - 1.3) / max(closing, .1);
    if (ai.mode === 'schuss' && ai.dodge <= 0 && abs(bang) < .45 && me.u.y > .9) {
      const by = ball.p.y + ball.v.y * eta;
      if ((by > 1.35 && by < ai.jump && eta < .16 + (by - 1) * .17) || (by <= 1.35 && eta < .16 && closing > 5) || (kickoff && bd < 6.2)) { i.jump = true; ai.dodge = .9; ai.air = by > 1.35 ? by : 0; }
    }
  } else {
    const since = me.jumpT;
    i.thr = 1;
    if (ai.dodge > 0 && me.canFlip) {
      const long = ai.air > 1.8;
      i.jump = long && since < .2;
      if (since > (long ? .24 : .07) && (bd < 2.5 || since > .5)) { i.jump = !me.prevJump; i.pitch = -Math.cos(bang); i.yaw = Math.sin(bang); }
      if (long && since < .3) i.pitch = me.f.y < .25 ? .5 : 0;
    } else if (me.flipT > .65) { // sauber landen
      i.jump = false;
      wu.copy(me.n); if (me.p.y > 4 && me.n.y < .5) wu.set(0, 1, 0);
      wf.copy(me.v).addScaledVector(wu, -me.v.dot(wu)); if (wf.length() < 2) wf.copy(me.f); wf.normalize();
      e.crossVectors(me.u, wu).addScaledVector(wf.cross(me.f), -.6);
      if (me.u.dot(wu) < -.9) e.copy(me.f);
      i.pitch = clamp(-(e.dot(me.l) * 3 - me.w.dot(me.l) * .7), -1, 1);
      i.yaw = clamp(-(e.dot(me.u) * 3 - me.w.dot(me.u) * .7), -1, 1);
      i.roll = clamp(e.dot(me.f) * 2 - me.w.dot(me.f) * .4, -1, 1);
    } else i.jump = false;
  }
  return i;
}

function plan(ai, me, opp, ball, pads, kickoff, dir) {
  if (kickoff) { ai.mode = 'schuss'; ai.tgt.set(ball.p.x + (me.p.x > 0 ? .25 : -.25), .2, ball.p.z - dir * .3); return; }
  if (abs(me.p.z) > 51.5 && abs(ball.p.z) < 51) { ai.mode = 'raus'; ai.tgt.set(clamp(me.p.x, -5, 5) * .6, .2, Math.sign(me.p.z) * 44); return; }
  const g = ai.g; g.p.copy(ball.p); g.v.copy(ball.v); g.w.copy(ball.w);
  if (Math.random() < .25) ai.ex = (Math.random() - .5) * 2 * ai.err;
  const spd = me.v.length(), own = -dir * 51.2;
  let hit = null, t = 0;
  for (let k = 0; k < 130; k++) {
    for (let j = 0; j < 2; j++) stepBall(g, 1 / 60); t += 1 / 30;
    if (g.p.z * dir < -52) { if (!hit) hit = { p: g.p.clone().setZ(own + dir), t }; break; }
    if (g.p.y > ai.jump) continue;
    d.subVectors(g.p, me.p); const di = max(0, d.length() - 1.2);
    const a = abs(Math.atan2(-d.dot(me.l), d.dot(me.f)));
    const vmax = (me.boost > 10 ? 21 : 14) * ai.speed, acc = me.boost > 10 ? 12 : 6, tt = max(0, t - a * .42);
    const reach = tt < (vmax - spd) / acc ? spd * tt + acc * tt * tt / 2 : vmax * tt - (vmax - spd) ** 2 / acc / 2;
    if (di <= reach) { hit = { p: g.p.clone(), t }; break; }
  }
  if (!hit) hit = { p: g.p.clone(), t };
  const p = hit.p, T = ai.tgt, past = (me.p.z - p.z) * dir;
  const oppNear = opp.p.distanceTo(ball.p) < me.p.distanceTo(ball.p) - 6, danger = p.z * dir < -15;
  if (past > 1.2) { // hinter den Ball zurück, außen herum
    ai.mode = 'zurueck';
    const side = Math.sign(me.p.x - p.x) || 1;
    T.set(clamp(p.x + side * (past > 8 ? 5 : 3.2), -36, 36), .2, clamp(p.z - dir * 9, -49, 49));
    if (danger && past > 6) T.set(clamp(p.x * .4 + side * 3, -7, 7), .2, own + dir * 3);
    return;
  }
  if (me.boost < 25 && !danger && hit.t > 1.6 && ai.boost > .5) {
    let b = null, bs = 1e9;
    for (const q of pads) if (q.t <= 0) { const s = hypot(q.x - me.p.x, q.z - me.p.z) * (q.big ? .6 : 1.6) + ((q.z - me.p.z) * dir > 12 ? 15 : 0); if (s < bs) { bs = s; b = q; } }
    if (b && bs < 24) { ai.mode = 'boost'; T.set(b.x, .2, b.z); return; }
  }
  if (oppNear && p.z * dir < 10 && hit.t > 1.6 && ai.jump > 2) { ai.mode = 'warten'; T.set(clamp(p.x * .35, -7, 7), .2, clamp(p.z - dir * 20, -46, 46)); return; }
  ai.mode = 'schuss';
  // Richtung Tor des Gegners zielen
  d.set(ai.ex * 2.5 - p.x, 0, dir * 52 - p.z).normalize();
  if (danger) { d.set(Math.sign(p.x || 1) * .8, 0, dir).normalize(); }
  const far = p.distanceTo(me.p);
  e.subVectors(p, me.p).setY(0).normalize();
  const mis = 1 - e.dot(d);                       // 0 = Schusslinie passt schon
  const off = far > 4 ? clamp(far * (.12 + mis * .6), .8, 13) : .7;
  T.copy(p).addScaledVector(d, -off); T.x += ai.ex * .35; T.y = .2;
  T.x = clamp(T.x, -39.5, 39.5); T.z = clamp(T.z, -50, 50);
}

// Zielwasser: dreht den Schuss ein Stück Richtung Tor (k = 0..1)
export function aim(ball, me, k) {
  const dir = me.team ? -1 : 1, s = ball.v.length(); if (k <= 0 || s < 6) return;
  d.set(clamp(ball.p.x, -5, 5) - ball.p.x, 0, dir * 52 - ball.p.z); const D = d.length(); if (D < 3) return;
  d.normalize(); if (ball.v.z * dir < -8 && k < .5) return;
  d.y = clamp(ball.v.y / s, -.1, min(.35, 5 / D + .08)); d.normalize();
  ball.v.multiplyScalar(1 / s).lerp(d, k).normalize().multiplyScalar(s * (k > .5 ? 1.1 : 1));
}
