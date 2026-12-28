// Gemeinsames für die kleineren PC-Spiele: Bausteine, Ablauf und Figuren-Schilder
import * as T from 'three';
export const M = (c, r = .8, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, ...o });
export const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
export const kit = scene => {
  const add = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  return { add, box: (w, h, d, c, x, y, z, p, r) => add(new T.BoxGeometry(w, h, d), c.isMaterial ? c : M(c, r), x, y + h / 2, z, p), cyl: (a, b, h, c, x, y, z, p, n = 16) => add(new T.CylinderGeometry(a, b, h, n), c.isMaterial ? c : M(c), x, y + h / 2, z, p), sph: (r, c, x, y, z, p) => add(new T.SphereGeometry(r, 16, 12), c.isMaterial ? c : M(c), x, y, z, p),
    inst: (g, m, n, shadow = true) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = shadow; o.receiveShadow = true; scene.add(o); return o; } };
};
export const licht = (scene, low, r = 40, farbe = 0xffe2b8, h = 0xdfeeff) => { scene.add(new T.HemisphereLight(h, 0x6a5a3a, 1.5)); const s = new T.DirectionalLight(farbe, 2.8); s.position.set(-24, 38, 20); s.castShadow = true; s.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); Object.assign(s.shadow.camera, { left: -r, right: r, top: r, bottom: -r, far: 140 }); s.shadow.bias = -.0008; s.shadow.normalBias = .04; scene.add(s, s.target); return s; };
export const himmel = (scene, a, b) => { const t = cv(8, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h); }); scene.background = t; };
export const schild = (s, c, w = 320, sx = 3.6) => { const t = new T.Sprite(new T.SpriteMaterial({ depthTest: false, map: cv(w, 72, (g, W, H) => { g.fillStyle = c; g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 22); g.fill(); g.fillStyle = '#fff'; g.font = '900 46px "Saira Condensed",Impact,sans-serif'; g.textAlign = 'center'; g.fillText(s, W / 2, 52, W - 24); }) })); t.scale.set(sx, sx * 72 / w, 1); t.renderOrder = 5; return t; };
export const LEVEL = { muede: .5, normal: .66, mate: .9 };
// Uhr, Start, Pause und Ende sind bei allen gleich. Das Spiel liefert reset(), step(dt, inp) und bild(rdt).
export function spiel(kind, scene, camera, len, G) {
  const S = { kind, neu: true, scene, camera, phase: 'idle', t: 0, clock: len, len, score: [0, 0], ot: false, duty: false, paused: false, live: false, on() { }, stats: {}, cars: null, msg: '', mt: 0, lv: 1 };
  S.say = (s, t = 1.8) => { S.msg = s; S.mt = t; };
  S.start = lv => { S.lv = LEVEL[lv] || 1; S.level = lv; S.clock = len; S.score = [0, 0]; S.duty = false; S.stats = { hits: [0, 0], demos: [0, 0], fast: 0, dutyGoals: 0 }; S.msg = ''; G.reset(S); S.phase = 'count'; S.t = 1.2; S.on('count', 1); };
  S.setDuty = v => { if (v === S.duty) return; S.duty = v; if (v) { S.at = S.gr = S.score[1]; } else S.stats.dutyGoals += S.score[1] - (S.at || 0); G.duty?.(v); };
  S.over = () => { if (S.phase !== 'play') return; S.phase = 'over'; S.on('over'); };
  S.update = (dt, inp, rdt = dt) => {
    if (!S.paused) { if (S.phase === 'count') { if ((S.t -= dt) <= 0) S.phase = 'play'; } else if (S.phase === 'play') { G.step(dt, inp || {}, S.live && !S.duty); S.clock = Math.max(0, S.clock - dt); if (S.duty && S.score[1] - S.gr >= (G.gross || 5)) { S.gr = S.score[1]; S.on('grow'); } if (S.clock <= 0) S.over(); } }
    else if (S.phase === 'idle') G.demo?.(Math.min(.04, rdt || 0)); if (S.mt > 0 && (S.mt -= rdt) <= 0) S.msg = ''; G.bild(rdt || 0, S.phase === 'idle');
  };
  S.preview = () => { S.lv = 1; S.phase = 'idle'; S.score = [0, 0]; G.reset(S); }; return S;
}
