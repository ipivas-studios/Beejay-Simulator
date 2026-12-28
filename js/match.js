// Raketenbolzen: Arena, Autos, Ball, Kamera, Spielablauf.
import * as T from 'three';
import * as P from './phys.js';
import { newAI, think, aim } from './ai.js';
import { play } from './sfx.js';
const V = T.Vector3, { sin, cos, PI, abs, min, max, random, hypot } = Math;
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
export const TEAM = [0x1e9bff, 0xff7a1c];

export function createMatch(renderer, low) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(75, 16 / 9, .08, 900);
  scene.fog = new T.Fog(0xd98a6a, 160, 620);
  // ---------- Himmel, Licht ----------
  const sun = new V(-.75, .32, .45).normalize();
  const sky = new T.Mesh(new T.SphereGeometry(700, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: { s: { value: sun } },
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 s;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(vec3(1.,.52,.27),vec3(.55,.28,.42),smoothstep(0.,.28,y));c=mix(c,vec3(.09,.11,.3),smoothstep(.2,.8,y));
      float a=max(dot(v,s),0.);c+=vec3(1.,.55,.2)*pow(a,8.)*.45+vec3(1.,.85,.6)*pow(a,900.)*3.;
      vec2 q=v.xz/(y+.12)*1.4;float k=n(q)*.5+n(q*2.3)*.3+n(q*5.)*.2;k=smoothstep(.5,.85,k)*smoothstep(.02,.2,y);c=mix(c,mix(vec3(1.,.6,.45),vec3(.35,.2,.36),y*1.6),k*.65);
      gl_FragColor=vec4(pow(c,vec3(2.))*1.25,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  })); scene.add(sky);
  const pm = new T.PMREMGenerator(renderer), es = new T.Scene(); es.add(sky.clone()); const gr = new T.Mesh(new T.CircleGeometry(600, 24), new T.MeshBasicMaterial({ color: 0x2c3b1c })); gr.rotation.x = -PI / 2; gr.position.y = -3; es.add(gr);
  scene.environment = pm.fromScene(es, 0, 1, 900).texture; scene.environmentIntensity = 1.15;
  scene.add(new T.HemisphereLight(0xffd9c0, 0x3a4a24, .9));
  const dl = new T.DirectionalLight(0xffd2a0, 2.6); dl.castShadow = true; const sm = dl.shadow; sm.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); Object.assign(sm.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 220 }); sm.bias = -.0006; sm.normalBias = .04; scene.add(dl, dl.target);

  // ---------- Spielfeld ----------
  const grass = cv(1024, 1536, (g, w, h) => {
    const sx = w / 82, sy = h / 120, L = (x, z) => [(x + 41) * sx, (z + 60) * sy];
    for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? '#4a8a35' : '#3f7a2e'; g.fillRect(0, i * h / 24, w, h / 24 + 1); }
    for (let i = 0; i < 26000; i++) { g.fillStyle = random() < .5 ? 'rgba(20,50,10,.16)' : 'rgba(190,230,110,.10)'; g.fillRect(random() * w, random() * h, 1.5, 4); }
    for (const [z, c] of [[-60, '30,155,255'], [60, '255,122,28']]) { const y0 = L(0, z)[1], y1 = L(0, z * .25)[1], q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, `rgba(${c},.55)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, min(y0, y1), w, abs(y1 - y0)); }
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4; const ln = (...p) => { g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...L(...q))); g.stroke(); };
    ln([-41, 0], [41, 0]); g.beginPath(); g.ellipse(w / 2, h / 2, 10 * sx, 10 * sy, 0, 0, 7); g.stroke();
    for (const s of [-1, 1]) { ln([-20, 51.2 * s], [-20, 36 * s], [20, 36 * s], [20, 51.2 * s]); ln([-8.93, 51.2 * s], [8.93, 51.2 * s]); }
  });
  const fl = new T.Mesh(new T.PlaneGeometry(82, 120), new T.MeshStandardMaterial({ map: grass, roughness: .85, envMapIntensity: .4 })); fl.rotation.x = -PI / 2; fl.rotation.z = PI; fl.scale.x = -1; fl.material.side = T.DoubleSide; fl.receiveShadow = true; scene.add(fl);
  buildWalls(scene);
  buildWorld(scene, low);

  // ---------- Ball ----------
  const ballTex = cv(512, 256, (g, w, h) => {
    const f = (1 + Math.sqrt(5)) / 2, D = [], a = 1 / f; const ps = (x, y, z, k) => { const l = hypot(x, y, z); D.push([x / l, y / l, z / l, k]); };
    for (const i of [-1, 1]) for (const j of [-1, 1]) { ps(0, i, j * f, 1); ps(i, j * f, 0, 1); ps(j * f, 0, i, 1); ps(0, i * a, j * f, 0); ps(i * a, j * f, 0, 0); ps(j * f, 0, i * a, 0); for (const k of [-1, 1]) ps(i, j, k, 0); }
    const im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = y / h * PI, p = x / w * 2 * PI, X = -cos(p) * sin(t), Y = cos(t), Z = sin(p) * sin(t); let b1 = -2, b2 = -2, k = 0;
      for (const d of D) { const q = d[0] * X + d[1] * Y + d[2] * Z; if (q > b1) { b2 = b1; b1 = q; k = d[3]; } else if (q > b2) b2 = q; }
      const e = b1 - b2, c = e < .022 ? [30, 34, 44] : k ? [232, 178, 74] : [228, 230, 226], s = e < .05 ? .75 : 1, i = (y * w + x) * 4; im.data[i] = c[0] * s; im.data[i + 1] = c[1] * s; im.data[i + 2] = c[2] * s; im.data[i + 3] = 255;
    } g.putImageData(im, 0, 0);
  });
  const ballM = new T.Mesh(new T.SphereGeometry(P.BR, 40, 28), new T.MeshStandardMaterial({ map: ballTex, roughness: .35, metalness: .25, emissive: 0xffffff, emissiveMap: ballTex, emissiveIntensity: .12 })); ballM.castShadow = true; scene.add(ballM);
  const ring = new T.Mesh(new T.RingGeometry(.82, 1, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthWrite: false })); ring.rotation.x = -PI / 2; scene.add(ring);

  // ---------- Autos ----------
  const cars = [P.newCar(0), P.newCar(1)], cm = [carMesh(0), carMesh(1)]; cm.forEach(m => scene.add(m));

  // ---------- Boost-Felder ----------
  const pads = P.newPads(); const padG = new T.CylinderGeometry(.75, .85, .06, 18), padB = new T.CylinderGeometry(1.7, 1.9, .12, 24), orb = new T.IcosahedronGeometry(.62, 1);
  const pOn = new T.MeshStandardMaterial({ color: 0xffb020, emissive: 0xff9500, emissiveIntensity: 1.6 }), pOff = new T.MeshStandardMaterial({ color: 0x5b5142, roughness: .8 });
  pads.forEach(p => { p.m = new T.Mesh(p.big ? padB : padG, pOn); p.m.position.set(p.x, .04, p.z); scene.add(p.m); if (p.big) { p.o = new T.Mesh(orb, pOn); p.o.position.set(p.x, 1.3, p.z); scene.add(p.o); } });

  // ---------- Partikel ----------
  const NP = low ? 700 : 1600, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 3), ps = new Float32Array(NP), pv = Array.from({ length: NP }, () => ({ v: new V(), l: 0, L: 1, s: 1, g: 0, c: [1, 1, 1] })); let pi = 0;
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('color', new T.BufferAttribute(pc, 3)); pg.setAttribute('sz', new T.BufferAttribute(ps, 1));
  const pmat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { h: { value: 900 } }, vertexShader: 'attribute float sz;attribute vec3 color;varying vec3 c;uniform float h;void main(){c=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(sz*h/-m.z,220.);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-r),1.6),1.);}' });
  const pts = new T.Points(pg, pmat); pts.frustumCulled = false; scene.add(pts);
  const puff = (x, y, z, vx, vy, vz, l, s, c, g = 0) => { const q = pv[pi]; pp[pi * 3] = x; pp[pi * 3 + 1] = y; pp[pi * 3 + 2] = z; q.v.set(vx, vy, vz); q.l = q.L = l; q.s = s; q.c = c; q.g = g; pi = (pi + 1) % NP; };
  const shock = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.MeshBasicMaterial({ transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); scene.add(shock); let shT = 9;
  const burst = (p, col, n, sp) => { const c = new T.Color(col); for (let i = 0; i < n; i++) { const a = random() * 7, e = random() * 1.5, v = sp * (.3 + random()); const str = random() < .4; puff(p.x, p.y, p.z, cos(a) * cos(e) * v, sin(e) * v, sin(a) * cos(e) * v, .8 + random() * 1.4, str ? .5 : 1.3, str ? [1, .8, .35] : [c.r, c.g, c.b], str ? 9 : 2); } };

  // ---------- Zustand ----------
  const ball = P.newBall(); let ai = newAI('normal'), acc = 0, rec = [], rep = null, camD = new V(0, 0, 1), camP = new V(), shake = 0, wt = 0, crowdUp = 0;
  const S = { phase: 'idle', t: 0, clock: 300, score: [0, 0], ot: false, duty: false, ballcam: true, cars, ball, level: 'normal', stats: { hits: [0, 0], demos: [0, 0], fast: 0, dutyGoals: 0 }, on() { }, paused: false, touched: false };
  const emit = (e, d) => S.on(e, d);
  const face = (p) => { camD.set(-p.x, 0, -p.z).normalize(); };
  function kickoff(quick) {
    const k = P.KICK[random() * 5 | 0]; cars.forEach(c => { P.place(c, ...k); c.supT = 0; }); Object.assign(ball, { last: null }); ball.p.set(0, P.BR, 0); ball.v.set(0, 0, 0); ball.w.set(0, 0, 0);
    ai.rev = ai.stuck = 0; ai.dodge = 0; ai.t = 0; S.phase = 'count'; S.t = quick ? 1 : 3.2; S.touched = false; S.kick = 0; S.lastN = 9; rec = []; face(cars[0].p); camP.set(0, -99, 0);
  }
  S.start = (lv) => { S.level = lv; ai = newAI(lv); S.score = [0, 0]; S.clock = 300; S.ot = false; S.duty = false; S.stats = { hits: [0, 0], demos: [0, 0], fast: 0, dutyGoals: 0 }; pads.forEach(p => p.t = 0); kickoff(); };
  S.setDuty = v => { S.duty = v; if (v && (S.phase === 'replay' || S.phase === 'goal')) kickoff(true); if (!v) { cars[0].prevJump = true; camP.set(0, -99, 0); } };
  const idle = P.noInput();

  function goal(tm) {
    S.score[tm]++; if (S.duty && tm) S.stats.dutyGoals++; S.phase = 'goal'; S.t = S.duty ? 1.3 : 2.3; S.scorer = tm; S.goalV = ball.v.length() * 3.6;
    burst(ball.p, TEAM[tm], low ? 160 : 420, 24); shock.position.copy(ball.p); shock.material.color.set(TEAM[tm]); shT = 0; shake = S.duty ? 0 : .6; crowdUp = 3;
    for (const c of cars) { const d = c.p.clone().sub(ball.p), l = d.length(); if (l < 22) { c.v.addScaledVector(d.setY(3).normalize(), (22 - l) * 1.1); c.ground = false; c.w.set(random() * 4, 2, random() * 4); } }
    if (!S.duty) play.boom(); emit('goal', tm);
  }
  function tick(dt, inp) {
    if (S.phase === 'count') { S.t -= dt; const n = Math.ceil(S.t); if (n !== S.lastN && n <= 3) { S.lastN = n; if (!S.duty) play.count(n <= 0); emit('count', n); } if (S.t <= 0) { S.phase = 'play'; } return; }
    if (S.phase !== 'play' && S.phase !== 'goal') return;
    S.kick += dt; if (S.phase === 'play') {
      if (S.touched && !S.ot && S.clock > 0) S.clock = max(0, S.clock - dt); if (S.ot && S.touched) S.clock += dt;
      if (S.kick > 5) S.touched = true;
    }
    const me = cars[0], ro = cars[1], pre = [me.boost, ro.boost];
    const ins = [S.duty ? idle : inp, S.phase === 'goal' ? idle : think(ai, ro, me, ball, pads, !S.touched, dt)];
    cars.forEach((c, n) => {
      if (c.dead > 0) { c.dead -= dt; if (c.dead <= 0) { P.place(c, 20 * (random() < .5 ? -1 : 1), 46); if (!n) face(c.p); } return; }
      P.stepCar(c, ins[n], dt);
      if (c.ev && !S.duty && (n === 0 || c.ev === 'crash')) play[c.ev]();
    });
    if (S.phase === 'play') {
      P.stepBall(ball, dt); P.spin(ball.q, ball.w, dt);
      if (ball.bounce > 2.5 && !S.duty) play.bounce(ball.bounce);
      cars.forEach((c, n) => { const h = P.carBall(c, ball); if (h > 1) { if (n) aim(ball, c, S.duty ? .55 : ai.aim); S.touched = true; S.stats.hits[n]++; S.lastHit = n; S.stats.fast = max(S.stats.fast, n ? 0 : ball.v.length() * 3.6); if (!S.duty) play.hit(h); if (h > 9) { for (let i = 0; i < 14; i++) puff(ball.p.x, ball.p.y, ball.p.z, (random() - .5) * 16, random() * 9, (random() - .5) * 16, .35, .4, [1, .95, .8]); if (!n) shake = max(shake, h * .006); } } });
      if (abs(ball.p.z) > P.Z + P.BR) { goal(ball.p.z > 0 ? 0 : 1); }
      else if (S.clock <= 0 && !S.ot && (ball.p.y < P.BR + .12 || S.duty)) {
        if (S.score[0] === S.score[1]) { S.ot = true; S.clock = 0; emit('overtime'); kickoff(S.duty); } else { S.phase = 'over'; play.end(); emit('over'); }
      }
    }
    const r = P.carCar(me, ro); if (r?.power > 3 && !S.duty) play.crash();
    if (r?.demo) { const v = r.demo; v.dead = 3; burst(v.p, 0xffaa44, 120, 13); if (!S.duty) play.demo(); S.stats.demos[r.by.team]++; emit('demo', r.by.team); }
    P.stepPads(pads, cars, dt, (p, c) => { if (!c.team && !S.duty) p.big ? play.bigpad() : play.pad(); });
  }
  const snap = () => ({ b: [...ball.p], q: ball.q.toArray(), c: cars.map(c => ({ p: [...c.p], q: c.q.toArray(), b: c.boosting, d: c.dead > 0 })) });

  S.update = (dt, inp, rdt = dt) => {
    wt += rdt; shT += rdt; shake *= Math.exp(-rdt * 6); crowdUp = max(0, crowdUp - rdt);
    if (!S.paused) {
      if (S.phase === 'replay') { rep.t += dt * .8; if (rep.t * 60 >= rep.f.length - 1 || inp.jump) { if (inp.jump) cars[0].prevJump = true; after(); } }
      else {
        acc = min(acc + dt, .1);
        while (acc >= P.DT) { acc -= P.DT; tick(P.DT, inp); S.n = (S.n | 0) + 1; if (S.phase === 'play' && !(S.n & 1) && !S.duty) { rec.push(snap()); if (rec.length > 330) rec.shift(); } }
        if (S.phase === 'goal') { S.t -= dt; if (S.t <= 0) { if (S.ot || S.clock <= 0) { S.phase = 'over'; if (!S.duty) play.end(); emit('over'); } else if (S.duty || rec.length < 60) kickoff(S.duty); else { S.phase = 'replay'; rep = { f: rec, t: 0, a: random() * 6 }; emit('replay'); } } }
      }
    }
    visual(dt, rdt);
  };
  function after() { rep = null; emit('replayEnd'); kickoff(); }

  const tmp = new V(), tq = new T.Quaternion(), up = new V(0, 1, 0), look = new V(), nn = new V();
  function visual(dt, rdt) {
    const R = S.phase === 'replay' && rep; let f, f2, k = 0; if (R) { const x = min(rep.t * 60, rep.f.length - 1.01); f = rep.f[x | 0]; f2 = rep.f[(x | 0) + 1] || f; k = x % 1; }
    const lead = S.phase === 'play' && !S.paused ? acc : 0;
    if (R) { ballM.position.fromArray(f.b).lerp(tmp.fromArray(f2.b), k); ballM.quaternion.fromArray(f.q); } else { ballM.position.copy(ball.p).addScaledVector(ball.v, lead); ballM.quaternion.copy(ball.q); }
    ballM.visible = R || S.phase !== 'goal';
    const bh = ballM.position.y; ring.position.set(ballM.position.x, .06, ballM.position.z); ring.scale.setScalar(P.BR * (1 + bh * .09)); ring.material.opacity = ballM.visible ? min(.85, bh * .25) : 0;
    cars.forEach((c, n) => {
      const m = cm[n], b = R ? f.c[n].b : c.boosting; m.visible = R ? !f.c[n].d : c.dead <= 0;
      if (R) { m.position.fromArray(f.c[n].p).lerp(tmp.fromArray(f2.c[n].p), k); m.quaternion.fromArray(f.c[n].q).slerp(tq.fromArray(f2.c[n].q), k); } else { m.position.copy(c.p).addScaledVector(c.v, lead); m.quaternion.copy(c.q); }
      const u = m.userData, sp = R ? 14 : c.v.dot(c.f); u.w.forEach((w, i) => { w.children[0].rotation.x += sp * rdt / .15; if (i < 2) w.rotation.y = T.MathUtils.lerp(w.rotation.y, R ? 0 : -c.steer * .45, .25); });
      u.fl.visible = b; if (b) u.fl.scale.set(1, 1, .8 + random() * .5);
      if (m.visible && !S.paused && rdt > 0) {
        tmp.set(0, .16, -.55).applyQuaternion(m.quaternion).add(m.position); const c3 = n ? [1, .42, .08] : [.15, .6, 1];
        if (b) for (let i = 0; i < 2; i++) puff(tmp.x, tmp.y, tmp.z, (random() - .5) * 1.5, (random() - .3) * 1.5, (random() - .5) * 1.5, .4 + random() * .25, .3, i ? c3.map(v => v * .55) : [.5, .34, .15]);
        if (!R && c.sup) puff(tmp.x + (random() - .5) * .7, tmp.y, tmp.z, 0, 0, 0, .7, .35, c3);
        if (!R && c.slide && c.ground && abs(c.v.dot(c.l)) > 2) puff(tmp.x, .1, tmp.z, (random() - .5) * 2, 1, (random() - .5) * 2, .5, .7, [.3, .25, .15]);
      }
    });
    pads.forEach(p => { p.m.material = p.t > 0 ? pOff : pOn; if (p.o) { p.o.visible = p.t <= 0; p.o.rotation.y = wt * 1.5; p.o.position.y = 1.3 + sin(wt * 2 + p.x) * .15; } });
    for (let i = 0; i < NP; i++) { const q = pv[i]; if (q.l <= 0) { ps[i] = 0; continue; } q.l -= rdt; q.v.y -= q.g * rdt; q.v.multiplyScalar(1 - 1.4 * rdt); pp[i * 3] += q.v.x * rdt; pp[i * 3 + 1] = max(.05, pp[i * 3 + 1] + q.v.y * rdt); pp[i * 3 + 2] += q.v.z * rdt; const a = max(0, q.l / q.L); ps[i] = q.s * (1.4 - a * .6); pc[i * 3] = q.c[0] * a; pc[i * 3 + 1] = q.c[1] * a; pc[i * 3 + 2] = q.c[2] * a; }
    for (const a of ['position', 'color', 'sz']) pg.attributes[a].needsUpdate = true;
    shock.scale.setScalar(1 + shT * 38); shock.material.opacity = max(0, .5 - shT * .8); shock.visible = shT < .7;
    scene.userData.crowd(wt, crowdUp); scene.userData.mills.forEach(m => m.rotation.z = wt * .9);
    // ---- Kamera ----
    let fov = 0;
    if (R) { const a = rep.a + rep.t * .22, b = ballM.position; look.copy(b); tmp.set(b.x + cos(a) * 9, max(1.4, b.y * .6 + 2.2), b.z + sin(a) * 9); keepIn(tmp); camP.y < -50 || rep.t < .05 ? camP.copy(tmp) : camP.lerp(tmp, 1 - Math.exp(-rdt * 3)); camera.position.copy(camP); camera.lookAt(look); fov = -18; }
    else {
      const c = S.duty ? cars[1] : cars[0], cp = (S.duty ? cm[1] : cm[0]).position;
      if (S.ballcam || S.duty) tmp.subVectors(ballM.position, cp); else if (c.ground) tmp.copy(c.f); else tmp.copy(c.v);
      if (S.ballcam && tmp.y > 0) tmp.y *= .9; if (!S.ballcam) tmp.y *= .4;
      if (tmp.lengthSq() < .5) tmp.copy(camD); tmp.normalize(); if (tmp.y < -.35) tmp.y = -.35;
      if (S.phase !== 'goal') camD.lerp(tmp, 1 - Math.exp(-rdt * (S.ballcam ? 11 : 7))).normalize();
      const dist = 2.9 + (S.duty ? 1.5 : 0) + min(1, c.v.length() / 23) * .5; look.copy(cp).addScaledVector(camD, -dist); look.y += 1.15 - max(0, camD.y) * .3; if (look.y < .3) look.y = .3; keepIn(look); camera.position.copy(look);
      look.copy(cp).addScaledVector(camD, 14); look.y += .75; if (shake > .01) look.add(tmp.set(random() - .5, random() - .5, random() - .5).multiplyScalar(shake * 1.6)); camera.up.copy(up); camera.lookAt(look);
      fov = c.boosting || c.sup ? 6 : 0;
    }
    const tf = 2 * Math.atan(Math.tan(55 * PI / 180) / max(1.2, camera.aspect)) * 180 / PI + fov; camera.fov += (tf - camera.fov) * min(1, rdt * 6 + (camera.fov === 75 ? 1 : 0)); camera.updateProjectionMatrix();
    pmat.uniforms.h.value = renderer.domElement.height * .5 / Math.tan(camera.fov * PI / 360) * (S.duty ? .3 : 1);
    dl.target.position.copy(R ? ballM.position : cm[S.duty ? 1 : 0].position).setY(0); dl.position.copy(dl.target.position).addScaledVector(sun, 110);
  }
  function keepIn(p) { for (let i = 0; i < 3; i++) { const s = P.sd(p.x, p.y, p.z); if (s > -.3) p.addScaledVector(P.normal(p, nn), s + .3); } }
  S.scene = scene; S.camera = camera; S.carMesh = carMesh;
  S.demoView = (t) => { const a = t * .12; camera.position.set(cos(a) * 30, 9 + sin(t * .3) * 2, sin(a) * 38); camera.lookAt(0, 3, 0); camera.fov = 62; camera.updateProjectionMatrix(); };
  P.place(cars[0], 2.56, 8); P.place(cars[1], 2.56, 8);
  return S;
}

// ---------- Auto: gedrungener Hof-Flitzer mit Überrollbügel ----------
function carMesh(team) {
  const g = new T.Group(), col = TEAM[team];
  const paint = new T.MeshPhysicalMaterial({ color: col, roughness: .32, metalness: .35, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: 1.3 }), dark = new T.MeshStandardMaterial({ color: 0x181b20, roughness: .6, metalness: .3 }), glass = new T.MeshPhysicalMaterial({ color: 0x0b1622, roughness: .06, metalness: .4, clearcoat: 1 }), chrome = new T.MeshStandardMaterial({ color: 0xd8dde2, roughness: .22, metalness: 1 }), white = new T.MeshStandardMaterial({ color: 0xf4efe2, roughness: .5 });
  const ex = (pts, w, b, m) => { const s = new T.Shape(); pts.forEach(([z, y], i) => s[i ? 'lineTo' : 'moveTo'](z, y)); const e = new T.ExtrudeGeometry(s, { depth: w - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 3 }); e.translate(0, 0, -(w - 2 * b) / 2); e.rotateY(-PI / 2); const o = new T.Mesh(e, m); o.castShadow = true; g.add(o); return o; };
  const bx = (w, h, d, x, y, z, m, rx = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
  ex([[-.42, .05], [.64, .05], [.69, .12], [.66, .19], [.3, .25], [-.4, .27], [-.45, .16]], .58, .03, paint);
  ex([[-.3, .26], [.26, .25], [.06, .39], [-.2, .4]], .46, .03, glass); ex([[-.19, .4], [.05, .395], [.04, .42], [-.18, .425]], .42, .012, paint);
  bx(.14, .012, .5, 0, .243, .38, white, .135); // Zierstreifen
  bx(.5, .05, .05, 0, .09, .71, dark); bx(.62, .03, .12, 0, .43, -.42, paint, -.15); for (const x of [-.22, .22]) bx(.03, .16, .05, x, .35, -.4, dark);
  for (const x of [-.2, .2]) { const l = new T.Mesh(new T.SphereGeometry(.045, 12, 8), new T.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xffe9b0, emissiveIntensity: 1.4 })); l.position.set(x, .17, .68); l.scale.z = .5; g.add(l); bx(.12, .03, .02, x, .2, -.46, new T.MeshStandardMaterial({ color: 0xff2a1a, emissive: 0xff1a0a, emissiveIntensity: 1.2 })); }
  for (const x of [-.1, .1]) { const e = new T.Mesh(new T.CylinderGeometry(.045, .055, .14, 14), chrome); e.rotation.x = PI / 2; e.position.set(x, .13, -.49); g.add(e); }
  if (team) for (let i = 0; i < 6; i++) { const c = new T.Mesh(new T.ConeGeometry(.05 - abs(i - 2) * .006, .13 - abs(i - 2) * .018, 4), new T.MeshStandardMaterial({ color: 0x5fae3a, roughness: .6 })); c.position.set(0, .47, .04 - i * .075); g.add(c); } // Roggo: Dino-Kamm
  else { const a = new T.Mesh(new T.CylinderGeometry(.006, .006, .5, 5), dark); a.position.set(-.2, .6, -.25); g.add(a); const f = new T.Mesh(new T.PlaneGeometry(.2, .12), new T.MeshStandardMaterial({ color: 0xf6d04a, side: T.DoubleSide })); f.position.set(-.2, .79, -.35); f.rotation.y = PI / 2; g.add(f); } // Beejay: Fähnchen
  const w = []; for (const [x, z, r] of [[.31, .43, .13], [-.31, .43, .13], [.32, -.29, .155], [-.32, -.29, .155]]) {
    const h = new T.Group(), s = new T.Group(); h.position.set(x, r - .15, z); h.add(s); const t = new T.Mesh(new T.TorusGeometry(r * .74, r * .3, 10, 22), dark); t.rotation.y = PI / 2; t.scale.z = 1.35; t.castShadow = true; const d = new T.Mesh(new T.CylinderGeometry(r * .56, r * .56, .1, 7), chrome); d.rotation.z = PI / 2; s.add(t, d); g.add(h); w.push(h);
    const fe = new T.Mesh(new T.TorusGeometry(r * 1.12, .025, 8, 16, PI), paint); fe.rotation.y = PI / 2; fe.position.copy(h.position); fe.scale.z = 3; g.add(fe);
  }
  const fl = new T.Mesh(new T.ConeGeometry(.1, .75, 14, 1, true), new T.MeshBasicMaterial({ color: team ? 0xff8a2a : 0x66c6ff, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); fl.geometry.rotateX(-PI / 2); fl.geometry.translate(0, 0, -.38); fl.position.set(0, .13, -.52); g.add(fl);
  g.userData = { w, fl }; return g;
}

// ---------- Wände direkt aus der Distanzfunktion ----------
function buildWalls(scene) {
  const { X, Z, H, C, R, GX, GY, GZ } = P, base = [];
  const seg = (a, b, na, nb, n) => { for (let i = 0; i < n; i++) { const t = i / n; base.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, na[0] + (nb[0] - na[0]) * t, na[1] + (nb[1] - na[1]) * t]); } };
  const zx = C - X, xz = C - Z, m = .4142;
  // ein Viertel, dann gespiegelt
  const quad = [[[GX, Z], [xz - 5, Z], [0, 1], [0, 1], 6], [[xz - 5, Z], [xz, Z], [0, 1], [m, 1], 4], [[xz, Z], [X, zx], [m, 1], [1, m], 10], [[X, zx], [X, zx - 5], [1, m], [1, 0], 4], [[X, zx - 5], [X, 0], [1, 0], [1, 0], 10]];
  for (const q of quad) seg(...q); base.push([X, 0, 1, 0]); const q1 = base.slice(); const q2 = q1.slice(0, -1).reverse().map(p => [p[0], -p[1], p[2], -p[3]]); const half = [...q1, ...q2];
  const loop = [...half, ...half.slice().reverse().map(p => [-p[0], p[1], -p[2], p[3]])];
  const prof = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; prof.push([R - R * sin(a), R - R * cos(a)]); } prof.push([0, GY], [0, H * .55], [0, H - R]); for (let i = 1; i <= 8; i++) { const a = i / 8 * PI / 2; prof.push([R - R * cos(a), H - R + R * sin(a)]); }
  const inset = (b, i) => { let lo = -1, hi = 9; for (let k = 0; k < 24; k++) { const t = (lo + hi) / 2; P.foot(b[0] - b[2] * t, b[1] - b[3] * t) > -i ? lo = t : hi = t; } return [b[0] - b[2] * lo, b[1] - b[3] * lo]; };
  const grid = loop.map(b => prof.map(([i, y]) => { const p = inset(b, i); return [p[0], y, p[1]]; }));
  const mk = (r0, r1) => { const v = [], uv = [], co = []; let u = 0; for (let i = 0; i < grid.length; i++) { const a = grid[i], b = grid[(i + 1) % grid.length], len = hypot(a[9][0] - b[9][0], a[9][2] - b[9][2]); for (let k = r0; k < r1; k++) { const mouth = abs(a[9][2]) > Z - .5 && abs(b[9][2]) > Z - .5 && abs(a[9][0]) <= GX + .01 && abs(b[9][0]) <= GX + .01; if (mouth && k < 9) continue; const q = [a[k], b[k], b[k + 1], a[k], b[k + 1], a[k + 1]], U = [u, u + len, u + len, u, u + len, u], W = [k, k, k + 1, k, k + 1, k + 1]; q.forEach((p, j) => { v.push(...p); uv.push(U[j] / 5, prof[W[j]][1] / 5); const c = new T.Color(p[2] < 0 ? TEAM[0] : TEAM[1]).lerp(new T.Color(0xdfe6ea), 1 - min(1, abs(p[2]) / 46)); co.push(c.r, c.g, c.b); }); } u += len; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(co, 3)); g.computeVertexNormals(); return g; };
  const plank = cv(256, 256, (g, w, h) => { g.fillStyle = '#b9b2a4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(60,45,30,${.1 + random() * .16})`; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(20,14,8,.7)'; g.fillRect(0, i * 64 + 61, w, 3); } for (let i = 0; i < 300; i++) { g.fillStyle = 'rgba(40,25,12,.12)'; g.fillRect(random() * w, random() * h, 60, 1); } });
  plank.wrapS = plank.wrapT = T.RepeatWrapping;
  const lowM = new T.Mesh(mk(0, 8), new T.MeshStandardMaterial({ map: plank, vertexColors: true, roughness: .6, metalness: .1, side: T.DoubleSide, envMapIntensity: .6 })); lowM.receiveShadow = true; scene.add(lowM);
  const net = cv(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; const s = 256 / 6, r = 25; for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const cx = x * s * 1 + (y & 1 ? s / 2 : 0), cy = y * 256 / 7; g.beginPath(); for (let i = 0; i < 7; i++) g.lineTo(cx + cos(i * PI / 3 + PI / 6) * r, cy + sin(i * PI / 3 + PI / 6) * r); g.stroke(); } });
  net.wrapS = net.wrapT = T.RepeatWrapping;
  // nur von innen sichtbar, damit die Kamera nie verdeckt wird
  const gm = new T.MeshBasicMaterial({ map: net, vertexColors: true, transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide }); scene.add(new T.Mesh(mk(8, prof.length - 1), gm));
  // Leuchtband oben auf der Bande
  const band = grid.filter((_, i) => 1); for (const s of [-1, 1]) for (const xs of [-1, 1]) { const pts = band.filter(c => c[9][2] * s >= 0 && c[9][0] * xs > 0).map(c => new V(...c[8])).sort((a, b) => Math.atan2(abs(a.z), abs(a.x)) - Math.atan2(abs(b.z), abs(b.x))); scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 90, .09, 6), new T.MeshStandardMaterial({ color: TEAM[s > 0 ? 1 : 0], emissive: TEAM[s > 0 ? 1 : 0], emissiveIntensity: 2 }))); }
  // Schilder über den Toren, damit niemand ins falsche schießt
  for (const s of [-1, 1]) { const t = cv(1024, 200, (g, w, h) => { g.fillStyle = s > 0 ? '#e0611a' : '#1478d4'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 44); g.fill(); g.lineWidth = 10; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.font = '900 132px "Saira Condensed",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s > 0 ? 'HIER REIN!' : 'DEIN TOR', w / 2, h / 2 + 8); }), b = new T.Mesh(new T.PlaneGeometry(13, 2.54), new T.MeshBasicMaterial({ map: t, transparent: true, fog: false })); b.position.set(0, GY + 2.3, s * (Z - .8)); if (s > 0) b.rotation.y = PI; scene.add(b); }
  // Tore
  const hay = cv(128, 128, (g, w, h) => { g.fillStyle = '#c89b3c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.strokeStyle = random() < .5 ? 'rgba(255,224,130,.6)' : 'rgba(110,70,15,.45)'; g.beginPath(); const x = random() * w, y = random() * h; g.moveTo(x, y); g.lineTo(x + (random() - .5) * 22, y + (random() - .5) * 8); g.stroke(); } }); hay.wrapS = hay.wrapT = T.RepeatWrapping; hay.repeat.set(4, 2);
  for (const s of [-1, 1]) {
    const c = TEAM[s > 0 ? 1 : 0], hm = new T.MeshStandardMaterial({ map: hay, roughness: 1, color: s > 0 ? 0xffd0a8 : 0xb4d2ff, side: T.DoubleSide }), pl = (w, h, x, y, z, ry, rx) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), hm); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; scene.add(p); }, dp = GZ - Z;
    pl(GX * 2, GY, 0, GY / 2, s * GZ, 0, 0); pl(dp, GY, GX, GY / 2, s * (Z + dp / 2), PI / 2, 0); pl(dp, GY, -GX, GY / 2, s * (Z + dp / 2), PI / 2, 0); pl(GX * 2, dp, 0, GY, s * (Z + dp / 2), 0, PI / 2);
    const em = new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.2 }), t = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[-GX, 0], [-GX, GY - .3], [-GX + .3, GY], [GX - .3, GY], [GX, GY - .3], [GX, 0]].map(p => new V(p[0], p[1], s * Z)), false, 'catmullrom', .02), 80, .16, 8), em); scene.add(t);
    for (const x of [-GX, GX]) { const sh = new T.Shape(); sh.moveTo(0, 0); for (let i = 0; i <= 8; i++) sh.lineTo(-prof[i][0], prof[i][1]); sh.lineTo(0, 0); const p = new T.Mesh(new T.ShapeGeometry(sh), new T.MeshStandardMaterial({ color: c, side: T.DoubleSide, roughness: .6 })); p.rotation.y = s > 0 ? -PI / 2 : PI / 2; p.position.set(x, 0, s * Z); scene.add(p); }
    const L = new T.PointLight(c, 60, 24, 1.6); L.position.set(0, 4, s * 55); scene.add(L);
  }
}

// ---------- Umgebung: Acker, Tribünen aus Strohballen, Höfe, Windräder ----------
function buildWorld(scene, low) {
  const M = (c, r = .9) => new T.MeshStandardMaterial({ color: c, roughness: r }), add = (g, m, x, y, z, ry = 0, s) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = ry; if (s) o.scale.set(...s); scene.add(o); return o; };
  const field = cv(512, 512, (g, w, h) => { const C = ['#7f8f3a', '#a08a3e', '#5f7a30', '#8a6a3a', '#b09a48', '#6c8436']; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = C[(i * 5 + j * 3) % 6]; g.fillRect(i * 128, j * 128, 128, 128); g.strokeStyle = 'rgba(0,0,0,.13)'; for (let k = 0; k < 128; k += 6) { g.beginPath(); if ((i + j) % 2) { g.moveTo(i * 128 + k, j * 128); g.lineTo(i * 128 + k, j * 128 + 128); } else { g.moveTo(i * 128, j * 128 + k); g.lineTo(i * 128 + 128, j * 128 + k); } g.stroke(); } } }); field.wrapS = field.wrapT = T.RepeatWrapping; field.repeat.set(4, 4);
  const gr = add(new T.CircleGeometry(690, 48), new T.MeshStandardMaterial({ map: field, roughness: 1 }), 0, -.4, 0); gr.rotation.x = -PI / 2;
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + .2, r = 380 + (i * 77 % 130); add(new T.SphereGeometry(100, 20, 10), M(i % 2 ? 0x54703a : 0x6a7a3c), cos(a) * r, -58 - (i * 31 % 22), sin(a) * r, 0, [1.5, .8, 1]); }
  // Tribünen
  const bales = [], seats = [], rows = low ? 6 : 9;
  for (const s of [-1, 1]) for (let r = 0; r < rows; r++) { const y = 1.5 + r * 1.5; for (let z = -44; z <= 44; z += 3) bales.push([s * (46 + r * 2.2), y, z, 0]); for (let x = -32; x <= 32; x += 3) if (abs(x) > 11 || r > 4) bales.push([x, y, s * (56 + r * 2.2 + (abs(x) < 12 ? 6 : 0)), PI / 2]); }
  const bi = new T.InstancedMesh(new T.BoxGeometry(2.1, 1.5, 2.85), M(0xc9a24a, 1), bales.length), m4 = new T.Matrix4(), q = new T.Quaternion(), U = new V(0, 1, 0);
  bales.forEach((b, i) => { m4.compose(new V(b[0], b[1] - .75, b[2]), q.setFromAxisAngle(U, b[3]), new V(1, 1 + 0 * i, 1)); bi.setMatrixAt(i, m4); bi.setColorAt(i, new T.Color().setHSL(.115, .5, .42 + random() * .12)); for (const o of [-.95, 0, .95]) if (random() < .8) seats.push(b[3] ? [b[0] + o, b[1], b[2]] : [b[0], b[1], b[2] + o]); }); scene.add(bi);
  const ci = new T.InstancedMesh(new T.CapsuleGeometry(.3, .55, 3, 7), M(0xffffff), seats.length), hi = new T.InstancedMesh(new T.SphereGeometry(.23, 8, 6), M(0xffffff), seats.length), one = new V(1, 1, 1); const CC = [0xe8503a, 0x2f7ed8, 0xf2c53d, 0x4aa85a, 0xf4efe2, 0x8a4fa0, 0xff8a2a, 0x2b2f3a], SK = [0xf1c7a3, 0xd9a47a, 0x8d5a3b, 0xf6d8bd];
  seats.forEach((s, i) => { s[3] = random() * 6; ci.setColorAt(i, new T.Color(CC[random() * 8 | 0])); hi.setColorAt(i, new T.Color(SK[random() * 4 | 0])); }); scene.add(ci, hi); let last = -1;
  scene.userData.crowd = (t, up) => { const k = t * (up > 0 ? 30 : 12) | 0; if (k === last) return; last = k; q.identity(); const amp = up > 0 ? .8 : .1, f = up > 0 ? 11 : 3; for (let i = 0; i < seats.length; i++) { const s = seats[i], y = s[1] + .5 + abs(sin(t * f * .5 + s[3])) * amp; m4.makeTranslation(s[0], y, s[2]); ci.setMatrixAt(i, m4); m4.makeTranslation(s[0], y + .72, s[2]); hi.setMatrixAt(i, m4); } ci.instanceMatrix.needsUpdate = hi.instanceMatrix.needsUpdate = true; }; scene.userData.crowd(0, 0); ci.frustumCulled = hi.frustumCulled = false;
  // Flutlicht
  for (const x of [-1, 1]) for (const z of [-1, 1]) { add(new T.CylinderGeometry(.4, .7, 34, 8), M(0x4a4f58, .5), x * 58, 17, z * 66); const l = add(new T.BoxGeometry(9, 5, .8), new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d0, emissiveIntensity: 2.2 }), x * 58, 35, z * 66); l.lookAt(0, 0, 0); }
  // Höfe
  const roof = new T.CylinderGeometry(.01, 7.8, 5, 4, 1); roof.rotateY(PI / 4);
  for (const [x, z, r, c] of [[-120, 40, .3, 0xa23b2c], [130, -60, -.5, 0xe9dcc3], [105, 90, 1, 0xa23b2c], [-130, -90, .8, 0xe9dcc3], [30, 170, .2, 0xa23b2c], [-50, -170, 0, 0xc98f4a]]) { add(new T.BoxGeometry(22, 10, 13), M(c), x, 5, z, r); add(roof, M(0x5a2f26), x, 13, z, r, [2.2, 1.3, 1.35]); add(new T.CylinderGeometry(3.4, 3.4, 18, 16), M(0xb9c0c4, .4), x + 16, 9, z + 5); add(new T.SphereGeometry(3.4, 16, 8), M(0x9aa2a8, .4), x + 16, 18, z + 5); }
  for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 95 + (i * 53 % 160), b = add(new T.CylinderGeometry(1.7, 1.7, 2.4, 16), M(0xc7a046, 1), cos(a) * r, 1.2, sin(a) * r, a); b.rotation.x = PI / 2; }
  for (let i = 0; i < 70; i++) { const a = i * 1.7, r = 150 + (i * 71 % 210), x = cos(a) * r, z = sin(a) * r, s = 1 + (i % 5) * .25; add(new T.CylinderGeometry(.5, .8, 5, 6), M(0x5b4028), x, 2, z); add(new T.IcosahedronGeometry(4.2 * s, 1), M(i % 3 ? 0x4c6b2c : 0x7a6a28), x, 7 * s, z, a); }
  scene.userData.mills = [[-160, 150], [40, 230], [190, 40], [-210, -60], [90, -210]].map(([x, z]) => { add(new T.CylinderGeometry(.9, 1.9, 60, 10), M(0xf0f0ee, .5), x, 30, z); const h = new T.Group(); h.position.set(x, 60, z); h.lookAt(0, 60, 0); const r = new T.Group(); r.position.z = 2.5; h.add(r); for (let i = 0; i < 3; i++) { const b = new T.Mesh(new T.BoxGeometry(1.4, 26, .3), M(0xf6f6f4, .5)); b.geometry.translate(0, 13, 0); b.rotation.z = i * 2.094; r.add(b); } scene.add(h); return r; });
  // Banner
  const names = ['MISTGABEL FM', 'HOFLADEN: EIER 30 CT', 'DER HOF BOLZT', 'WO IST DER SCHNULLER?', 'KINDERFLOHMARKT SO 10 UHR', 'ZIEGE ENTLAUFEN (WIEDER)'];
  names.forEach((n, i) => { const s = i % 2 ? 1 : -1, z = (Math.floor(i / 2) - 1) * 30, t = cv(1024, 128, (g, w, h) => { g.fillStyle = ['#f4ead0', '#20303c', '#f2c53d'][i % 3]; g.fillRect(0, 0, w, h); g.fillStyle = ['#8a2b1c', '#f2c53d', '#1d1d1d'][i % 3]; g.font = '800 76px "Saira Condensed",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, h / 2 + 5); }); const b = add(new T.PlaneGeometry(26, 3.2), new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .25 }), s * (46 + rows * 2.2), rows * 1.5 + 3.4, z); b.rotation.y = -s * PI / 2; });
}
