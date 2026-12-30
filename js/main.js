// Ablauf: Titel -> Hof & Zimmer -> Raketenbolzen -> Isolde ruft -> Kinderdienst -> zurück -> Ende
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createMatch } from './match.js';
import { createFootball } from './fofel.js';
import { createFactory } from './fliess.js';
import { createRoom } from './room.js';
import { createDuty } from './duty.js';
import { noInput } from './phys.js';
import { createDesktop } from './desktop.js';
import * as sfx from './sfx.js';
import { createAcker } from './acker.js';
import { createLok } from './lok.js';
import { createStadt } from './stadt.js';
import { createManager } from './fm.js';
import { createBahn } from './bahn.js';
import { createWow } from './wow.js';
import { createTau } from './tau.js';
import { createHouse, ORT } from './haus.js';
import { SAY, SAYQ, SAYF, SAYN, NOT, MORE, HURRY, LEGO, COME, TADEL, TADELF, TELL, LAST } from './texte.js';
sfx.voices();
const $ = i => document.getElementById(i), { min, max, floor, random } = Math, pick = a => a[random() * a.length | 0];
const touch = matchMedia('(pointer:coarse)').matches, cap = matchMedia('(prefers-reduced-motion:reduce)').matches;
try { await Promise.race([Promise.all([document.fonts.load('900 40px "Saira Condensed"'), document.fonts.load('600 20px Saira')]), new Promise(r => setTimeout(r, 2500))]); } catch { }

let renderer; try { renderer = new T.WebGLRenderer({ canvas: $('gl'), antialias: !touch, powerPreference: 'high-performance' }); } catch { $('load').textContent = 'Dieser Browser zeigt leider keine 3D-Grafik (WebGL ist aus).'; throw new Error('kein WebGL'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const room = createRoom(renderer, touch), CAR = createMatch(renderer, touch), duty = createDuty($('duty'));
let M = CAR, FB = null, opp = 'Roggo'; let FA = null; const foot = () => M.kind === 'foot', fab = () => M.kind === 'fab', neu = () => !!M.neu;
// Die kleineren Spiele
const NEU = {
  acker: { n: 'Acker\u00admeister', opp: 'Roggo', f: createAcker, such: 'Suche einen freien Acker …', keys: [['Ziel', 'Mehr Säcke ernten als Roggo'], ['W A S D', 'fahren, gemäht wird von allein'], ['Tank voll?', 'auf den blauen Kreis am Silo fahren']] },
  stadt: { n: 'Stau\u00adstadt', opp: 'Dr Queue', f: createStadt, such: 'Suche eine Stadt mit Parkplatz …', keys: [['Ziel', 'Mehr Autos durchbringen als Dr Queue'], ['Linke Maustaste', 'Ampel umschalten, blinkende Kreuzungen zuerst'], ['Rechte Maustaste oder 2', 'Kreisel bauen, der regelt sich selbst, auch wenn du weg bist']] },
  lok: { n: 'Lokführer Simulator 2026', opp: 'Dr Queue', f: createLok, such: 'Warten auf Anschlussreisende …', keys: [['Ziel', 'Mehr Fahrgäste einsammeln als Dr Queue'], ['W und S', 'Gas geben und bremsen'], ['Leertaste', 'am Bahnsteig: Türen auf, sonst: hupen, wenn eine Kuh steht'], ['Halten', 'je näher am roten HALT, desto mehr Fahrgäste']] },
  fm: { n: 'Fußball\u00admanager 1998', opp: 'Dr Queue', f: createManager, such: 'Diskette 7 von 12 wird geladen …', keys: [['Ziel', 'Nach 14 Spieltagen mehr Punkte haben als Lauch 04'], ['Maus', 'trainieren, Spieler kaufen, Taktik wählen'], ['Leertaste', 'Anpfiff und Schuss: treffen, wenn der Pfeil im Grünen ist']] },
  bahn: { n: 'Kotzbahn Tycoon', opp: 'Dr Queue', f: createBahn, such: 'Der TÜV schaut kurz weg …', keys: [['Ziel', 'Mehr Besucher begeistern als Dr Queue'], ['W S A D und E', 'nächste Schiene: hoch, runter, links, rechts, geradeaus'], ['Q', 'Looping, braucht viel Tempo'], ['X', 'letztes Stück abreißen'], ['Leertaste', 'Kotze wegwischen'], ['Gut zu wissen', 'Die graue Strecke schließt sich von selbst, der Zug fährt immer']] },
  wow: { n: 'World of Windelcraft', opp: 'Roggo', f: createWow, tj: 'Breiwurf', such: 'Warteschlange, Platz 4.812 …', keys: [['Ziel', 'Mehr Ruhm sammeln als Roggo'], ['W A S D', 'laufen und drehen, der gelbe Pfeil zeigt zum Auftrag'], ['Leertaste oder 1', 'Breiwurf, zielt von allein'], ['2, 3, 4', 'Windelklatsche, Schlaflied, Kaffee'], ['Auftrag fertig?', 'zurück zu Oma Petra im Dorf']] },
  tau: { n: 'Stallmist Valley', opp: 'Roggo', f: createTau, tj: 'Machen', such: 'Das Huhn wird geweckt …', keys: [['Ziel', 'Mehr Taler verdienen als Roggo'], ['W A S D', 'herumlaufen'], ['Leertaste', 'umgraben, säen, gießen, ernten, angeln, was gerade passt'], ['1 bis 3', 'Saatgut wählen, 4 ist der Sprenger'], ['Geld', 'gibt es an der Kiste neben dem Haus']] }
}, NG = {};
let ratio = min(devicePixelRatio, touch ? 1.4 : 1.75), bloomOn = !touch;
const comp = new EffectComposer(renderer), rp = new RenderPass(room.scene, room.camera), bl = new UnrealBloomPass(new T.Vector2(8, 8), .38, .5, .92); comp.addPass(rp); comp.addPass(bl); comp.addPass(new OutputPass());
function size() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); comp.setPixelRatio(ratio); comp.setSize(w, h); room.camera.aspect = w / h; if (!M.duty) M.camera.aspect = w / h; room.camera.updateProjectionMatrix(); duty.size(w * min(devicePixelRatio, 2) | 0, h * min(devicePixelRatio, 2) | 0); }
addEventListener('resize', size); size();
const draw = (s, c) => { if (bloomOn) { rp.scene = s; rp.camera = c; bl.strength = s === CAR.scene ? .32 : s === room.scene ? .42 : .12; comp.render(); } else renderer.render(s, c); };

// ---------- Eingabe ----------
const K = {}, inp = noInput(), fin = { x: 0, z: 0 }, mouse = { l: false, r: false }, tc = { x: 0, y: 0, jump: false, boost: false, slide: false }; let mode = 'title', T0 = 0, paused = false, level = 'normal', outcome = null, dutyLog = [], fl = 0, dutyPick = null;
const PV = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];
addEventListener('keydown', e => {
  if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return; if (PV.includes(e.code)) e.preventDefault(); if (e.repeat) return; K[e.code] = true;
  if (mode === 'intro' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) toPC();
  else if (mode === 'match') { if (e.code === 'Escape' || e.code === 'KeyP') pause(!paused); if (paused) return; if (e.code === 'KeyF') cam(); if (fab()) { const t = TOOLS['1234567'.indexOf(e.key)]; if (t) setTool(t); if (e.code === 'KeyX') setTool('del'); if (e.code === 'KeyR') M.rotate(); return; } if (neu()) { M.taste?.(e.code); if (!['acker', 'lok'].includes(M.kind)) return; } const n = '1234'.indexOf(e.key); if (n >= 0 && e.key) quick(n); }
  else if (mode === 'outro' && (e.code === 'Space' || e.code === 'Enter')) nextLine(); if (e.code === 'KeyM') mute();
});
addEventListener('keyup', e => K[e.code] = false); addEventListener('blur', () => { for (const k in K) K[k] = false; mouse.l = mouse.r = false; });
$('gl').addEventListener('mousedown', e => { if (e.button === 0) mouse.l = true; if (e.button === 2) mouse.r = true; if (e.button === 1) { e.preventDefault(); cam(); } }); addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; }); addEventListener('contextmenu', e => e.preventDefault());
function read() {
  const ax = (a, b, c, d) => (K[a] || K[b] ? 1 : 0) - (K[c] || K[d] ? 1 : 0); let thr = ax('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown'), st = ax('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft'), pi = -thr, ro = (K.KeyE ? 1 : 0) - (K.KeyQ ? 1 : 0), j = K.Space || mouse.r, b = K.ShiftLeft || K.ShiftRight || mouse.l, s = K.KeyQ || K.KeyE || K.KeyC;
  if (tc.on) { st = tc.x; pi = tc.y; thr = tc.y > .5 ? -1 : 1; } else if (touch && mode === 'match') { thr = tc.boost ? 1 : 0; pi = 0; } j = j || tc.jump; b = b || tc.boost; s = s || tc.slide;
  const p = navigator.getGamepads?.()[0]; if (p?.connected) { const d = v => Math.abs(v) < .15 ? 0 : v, B = i => p.buttons[i]?.pressed; if (d(p.axes[0]) || d(p.axes[1]) || B(7) || B(6)) { st = d(p.axes[0]); pi = d(p.axes[1]); thr = (p.buttons[7]?.value || 0) - (p.buttons[6]?.value || 0); } j = j || B(0); b = b || B(1); if (B(2)) { s = true; ro = st; } if (B(3) && !read.y) cam(); read.y = B(3); if (B(9) && !read.st && mode === 'match') pause(!paused); read.st = B(9); read.a = B(0) || B(2); }
  Object.assign(fin, tc.on || touch ? { x: tc.x, z: tc.y, sprint: tc.slide, pass: tc.jump, shoot: tc.boost, lob: false } : { x: st, z: p?.connected && (Math.abs(p.axes[1]) > .15 || Math.abs(p.axes[0]) > .15) ? p.axes[1] : -ax('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown'), sprint: !!(K.ShiftLeft || K.ShiftRight || p?.buttons[7]?.pressed), pass: !!(K.Space || p?.buttons[0]?.pressed), shoot: !!(K.KeyE || mouse.l || p?.buttons[1]?.pressed), lob: !!(K.KeyQ || mouse.r || p?.buttons[2]?.pressed) });
  Object.assign(inp, { thr, steer: st, pitch: pi, yaw: tc.slide ? 0 : st, roll: tc.slide ? st : ro, jump: !!j, boost: !!b, slide: !!s, stick: tc.on ? tc.y : 0 });
}
const TOOLS = ['belt', 'drill', 'furn', 'asm', 'eng', 'cross', 'turbo'], setTool = t => { M.tool = t; sfx.play.click(); document.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t)); };
const cam = () => { if (foot() || fab() || neu()) return; M.ballcam = !M.ballcam; $('camst').textContent = M.ballcam ? 'Ballkamera an' : 'Ballkamera aus'; };
const mute = () => { sfx.mute(!sfx.muted); $('mute').textContent = sfx.muted ? 'Ton an' : 'Ton aus'; };
if (touch) {
  document.body.classList.add('touch'); const st = $('stick'), kn = st.firstElementChild; let id = null; const mv = e => { const r = st.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } tc.x = x; tc.y = y; kn.style.transform = `translate(${x * 34}px,${y * 34}px)`; };
  st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); tc.on = true; mv(e); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, () => { tc.on = false; tc.x = tc.y = 0; kn.style.transform = ''; });
  for (const [b, k] of [['tj', 'jump'], ['tb', 'boost'], ['ts', 'slide']]) { $(b).addEventListener('pointerdown', e => { tc[k] = true; $(b).setPointerCapture(e.pointerId); e.preventDefault(); }); for (const n of ['pointerup', 'pointercancel']) $(b).addEventListener(n, () => tc[k] = false); }
}

// ---------- Roggo redet ----------
let who2 = 'Roggo'; const mate = () => { if (fab()) who2 = random() < .5 ? 'Roggo' : 'Dr Queue'; else who2 = opp; return who2; };
const tag = () => who2 === 'Roggo' ? pick([' xd', ' xd', ' xd', '']) : pick([' xd', ' xddddd', ' xDDDD', ' xd xd', ' xddddddddd', ' hahaha xd']);
// Dr Queue schreibt ab und zu völlig zusammenhanglos dazwischen, nur im Match-Chat, nie beim Kinderdienst
const RND = ['s*x xd', 's*x xd', 's*x', 's*x xddddd'];
const used = {}; const line = k => { const B = neu() ? (mate(), SAYN[M.kind][k] || SAYN[M.kind].idle) : (fab() ? SAYF[mate() === 'Roggo' ? 'R' : 'Q'] : mate() === 'Roggo' ? SAY : SAYQ)[k] || SAY[k]; let a = B.filter(x => !used[x]); if (!a.length) { B.forEach(x => delete used[x]); a = B; } const s = pick(a); used[s] = 1; return s.replace(/[.]$/, '') + tag(); };
let pend = [], dChat = '', dChatT = 0; const chat = (who, s) => { sfx.play.chat(who); if (s.includes('*')) sfx.play.beep(); else sfx.say(who, s, .85, 1); if (/x[dD]/.test(s) && who !== 'Beejay') setTimeout(() => sfx.laugh(who, /ddd|DDD/.test(s) ? 6 : 3), 260); if (mode === 'duty' || mode === 'lauf') { if (who !== 'Beejay') { dChat = s; dChatT = 4; $('rc').textContent = who + ': ' + s; } return; } const d = document.createElement('div'); const b = document.createElement('b'); b.textContent = who + ': '; b.className = who === 'Dr Queue' ? 'p' : who !== 'Beejay' ? 'o' : 'b'; d.append(b, s); $('chat').append(d); while ($('chat').children.length > 4) $('chat').firstChild.remove(); setTimeout(() => d.classList.add('old'), 7000); };
const roggo = (k, wait = .9) => pend.push([wait, k]);
const QC = ['Schöner Schuss!', 'Was für eine Parade!', 'Mein Baby spielt besser!', 'Muss gleich Windeln wechseln']; const quick = n => { chat('Beejay', QC[n]); if (random() < .8) roggo('quick', 1.3); };

// ---------- Anzeige ----------
let subT = 0; const tell = (s, who) => { subT = 0; const d = sub(s, who); subT = Math.max(2, d || 0) + .3; return d; }, story = k => tell(pick(TELL[k])); const show = (id, v) => $(id).classList.toggle('on', !!v), sub = (s, who, quiet) => { const e = $('sub'); if (e.dataset.s === s) return 0; e.dataset.s = s; e.textContent = ''; if (who) { const b = document.createElement('b'); b.textContent = who; e.append(b); } e.append(s); e.classList.toggle('on', !!s); return s && !quiet ? sfx.say(who || 'Erzähler', s) : 0; };
const clock = () => { if (foot()) return M.ot ? '90+' + (1 + floor(M.clock / 10)) + '.' : floor((300 - M.clock) * .3) + '.'; const c = M.ot ? M.clock : Math.ceil(M.clock); return (M.ot ? '+' : '') + floor(c / 60) + ':' + String(floor(c % 60)).padStart(2, '0'); };
let bigT = 0; const big = (s, d = 1.4, c = '') => { const e = $('big'); e.textContent = s; e.className = 'on ' + c; bigT = d; };
function hud() { $('sb').textContent = M.score[0]; $('so').textContent = M.score[1]; $('clk').textContent = clock(); if (fab()) { $('coins').textContent = dad > 0 ? 'gratis' : M.F.coins; $('hint').textContent = M.msg || M.hint || M.info || (dad > 0 ? `Papa-Kraft: alles umsonst, noch ${Math.ceil(dad)} s` : ''); const q = M.quest; $('quest').classList.toggle('on', !!q); if (q) { $('qt').textContent = q.t; $('qd').textContent = q.d; $('qv').textContent = `${q.v} / ${q.n}`; $('qp').style.width = q.v / q.n * 100 + '%'; $('qr').textContent = `Belohnung: ${q.r} Münzen`; } $('rate').textContent = `Deine Fabrik: ${M.rate || 0} Punkte pro Minute`; $('hint').classList.toggle('bad', !!M.msg || M.blocks > 0); $('demo').textContent = ''; $('three').textContent = `Roggo ${M.F.score[1]}, Dr Queue ${M.F.score[2]}`; return; } if (neu()) { const i = M.info(); $('three').textContent = i.mitte; $('three').style.display = i.mitte ? 'block' : 'none'; $('three').classList.toggle('rot', !!i.rot); $('hint').textContent = i.hint; $('hint').classList.toggle('bad', /voll!|Stau!|KUH|schnell|verpasst|Kotze|geklaut|Wenig Leben|ERWACHT/.test(i.hint)); $('demo').textContent = dad > 0 && !i.hint ? `Papa-Kraft, noch ${Math.ceil(dad)} s` : ''; if (M.tools) { const t = M.tools(), k = JSON.stringify(t); if ($('ntools').dataset.k !== k) { $('ntools').dataset.k = k; $('ntools').replaceChildren(...t.map(([id, a, b, an]) => { const q = document.createElement('button'), z = document.createElement('small'); q.textContent = a; z.textContent = b; q.append(z); q.setAttribute('aria-pressed', !!an); q.onpointerdown = e => { e.preventDefault(); M.tool(id); }; return q; })); } } return; } $('three').style.display = ''; if (foot()) { const w = Math.round(M.pow() * 100); $('bn').textContent = w || ''; $('bc').style.opacity = w ? 1 : 0; $('bc').style.strokeDashoffset = 100 - w * .75; $('kmh').textContent = M.who(); $('camst').textContent = 'Schusskraft'; $('demo').textContent = dad > 0 ? `Papa-Kraft: Turbo-Beine, noch ${Math.ceil(dad)} s` : ''; return; } $('bc').style.opacity = 1; const b = Math.round(M.cars[0].boost); $('bn').textContent = b; $('bc').style.strokeDashoffset = 100 - b * .75; $('kmh').textContent = Math.round(M.cars[0].v.length() * 3.6) + ' km/h'; $('demo').textContent = M.cars[0].dead > 0 ? 'Verschrottet, neues Auto kommt' : dad > 0 ? `Papa-Kraft: endlos Boost, noch ${Math.ceil(dad)} s` : ''; }

// ---------- Ablauf ----------
// Musik und Umgebung passend zur Szene
const sound = m => { const k = M.kind || 'car'; sfx.scene({ title: 'end', intro: 'end', pc: 'room', menu: k === 'car' ? 'menu' : k, search: k === 'car' ? 'menu' : k, match: k, duty: 'duty', lauf: 'duty', outro: 'end', over: null }[m] || null, { title: 'yard', intro: 'yard', pc: 'room', lauf: 'room', outro: 'room', match: k, over: k, search: k === 'car' ? '' : k }[m] || '', m === 'duty' ? duty.lv || 1 : m === 'lauf' ? 1.08 : 1); };
const go = m => { mode = m; sound(m); T0 = 0; document.body.dataset.m = m; room.begin(); };
function toIntro() { sfx.init(); sfx.play.click(); show('title', 0); show('skip', 1); go('intro'); }
function toMenu() { tell(TELL[M.kind || 'car'][0]); show('skip', 0); show('pc', 0); show('menu', 1); document.body.dataset.g = M.kind || 'car'; document.body.classList.toggle('neu', neu()); if (neu()) $('keys4').replaceChildren(...[...NEU[M.kind].keys, ['Wenn es brennt', 'hinrennen mit W A S D, E drücken, retten, zurück an den PC'], ['Esc', 'Pause']].flatMap(([a, b]) => { const x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; return [x, y]; })); $('mh').textContent = neu() ? NEU[M.kind].n : fab() ? 'Focototo' : foot() ? 'Fofel 27' : 'Raketen\u00adbolzen'; $('lw').textContent = fab() ? 'Die zwei sind heute' : opp + ' ist heute'; $('fo').textContent = fab() ? 'Roggo, Dr Queue' : opp; $('gg').textContent = fab() ? 'mit' : 'gegen'; $('find').textContent = neu() ? 'Spiel starten' : fab() ? 'Server beitreten' : '1 gegen 1 suchen'; $('tj').textContent = NEU[M.kind]?.tj ? NEU[M.kind].tj : M.kind === 'lok' ? 'Türen, Hupe' : foot() ? 'Pass' : 'Sprung'; $('tb').textContent = foot() ? 'Schuss' : 'Boost'; $('ts').textContent = foot() ? 'Sprint' : 'Drift'; show('found', 0); show('lobby', 1); go('menu'); }
function toPC() { sfx.hush(); sub(''); show('skip', 0); show('menu', 0); show('title', 0); show('pc', 1); desk.show(); go('pc'); }
const desk = createDesktop($('pc'), g => choose(g)); function choose(g) { sfx.init(); desk.hide(); if (NEU[g]) { if (!NG[g]) { NG[g] = NEU[g].f(renderer, touch, $('gl')); NG[g].on = M.on; } M = NG[g]; opp = NEU[g].opp; M.preview(); } else if (g === 'foot') { if (!FB) { FB = createFootball(renderer, touch); FB.on = M.on; } M = FB; opp = 'Dr Queue'; } else if (g === 'fab') { if (!FA) { FA = createFactory(renderer, touch, $('gl')); FA.on = M.on; } M = FA; opp = 'Roggo'; M.preview(); } else { M = CAR; opp = 'Roggo'; $('camst').textContent = M.ballcam ? 'Ballkamera an' : 'Ballkamera aus'; } size(); toMenu(); }
function search() { sfx.init(); sfx.play.click(); show('lobby', 0); show('found', 1); $('fs').textContent = neu() ? NEU[M.kind].such : fab() ? 'Verbinde mit Spaghetti-Server …' : 'Suche Gegner im Umkreis von 400 km …'; $('fc').classList.remove('on'); go('search'); }
function kick() { dad = 0; show('menu', 0); show('hud', 1); dutyLog = []; outcome = null; N = null; ruhe = 14; notN = legoN = lateN = 0; notWeg = 0; later = []; if (fab()) setTool('belt'); idleT = 25; $('chat').textContent = ''; pend = []; go('match'); M.start(level); size(); sub(''); after(1.6, () => story('start')); roggo('start', 5.5); }
function pause(v) { paused = v; if (v) { sfx.hush(); sfx.scene(null, ''); } else sound(mode); M.paused = v; show('pause', v); if (v) sfx.engine(0, 0, 0, 0); }
M.on = (e, d) => {
  if (e === 'grow') { fl = 1.2; for (let i = 0; i < 5; i++) sfx.hiss(900 + i * 200, .04, .12, 1, 500, i * .06); if (random() < .55) roggo('dutyGoal', .3); } if (e === 'quest') { big('+' + d.r + ' MÜNZEN', 1.2, 'b'); if (!sfx.talking()) story('quest'); } if (e === 'prank') roggo('prank', .4); if (neu() && ['rempel', 'kuh', 'kreis', 'fmtor', 'loop', 'kotz', 'ding', 'boss', 'tot', 'verkauf'].includes(e) && !M.duty && random() < (e === 'rempel' ? .12 : .4)) roggo('idle', .8); if (e === 'count' && (fab() || neu())) { if (mode === 'match') big(neu() ? 'LOS!' : 'BAUEN!', .9, 'n'); return; }
  if (e === 'save' && d === 1 && random() < .35) roggo('save', .6); if (e === 'post' && random() < .6) roggo('post', .5); if (e === 'count' && foot()) { if (mode === 'match') big('ANPFIFF', .9, 'n'); } else if (e === 'count' && mode === 'match') { big(d > 0 ? d : 'LOS!', d > 0 ? .9 : .7, 'n'); if (d === 3 && random() < .2) roggo('kick', .5); }
  if (e === 'goal') { if (M.duty) { fl = 1.6; roggo('dutyGoal', .5); if (mode === 'duty') sfx.play.crash(); } else { const own = d && !foot() && M.lastHit === 0; big(own ? 'EIGENTOR!' : d ? 'TOR FÜR ' + opp.toUpperCase() : 'TOOOR!', 2.2, d ? 'o' : 'b'); $('spd').textContent = own ? 'Das blaue Tor ist deins. Triff das orange!' : (foot() ? M.by + ', ' : '') + Math.round(M.goalV) + ' km/h'; show('spd', 1); if (random() < (own ? 1 : d ? .15 : .4)) after(.7, () => story(own ? 'own' : d ? 'miss' : 'goal')); roggo(d ? 'goalR' : 'goalB', 1.2); } }
  if (e === 'replay') { big('', 0); show('spd', 0); show('rep', 1); } if (e === 'replayEnd') show('rep', 0); if (e === 'overtime') { if (mode === 'match') big('VERLÄNGERUNG', 2); roggo('ot'); } if (e === 'demo') roggo(d ? 'demoR' : 'demoB', .7); if (e === 'over' && mode === 'match') finish();
};
// ---------- Notfälle: Beejay muss vom PC weg, ob er will oder nicht ----------
let HAUS = null, N = null, ruhe = 14, notN = 0, legoN = 0, lateN = 0, notWeg = 0, notPool = [], ePrev = false, later = []; const after = (t, f) => later.push([t, f, mode]);
const nextNot = () => { if (!notPool.length) { notPool = NOT.slice().sort(() => random() - .5); if (!notN) { const i = notPool.findIndex(n => n.id === 'feuer'); notPool.push(...notPool.splice(i, 1)); } } let n = notPool.pop(); if (N && n.ort === N.e.ort && notPool.length) { notPool.unshift(n); n = notPool.pop(); } return n; };
const cries = { puppe: 1, tuer: 1, gummi: 1, hunger: 1, schrei: 1, mund: 1, windel: 1, streit: 1, aua: 1 };
function alarm(e) { // e ist ein Eintrag aus NOT
  notN++; N = { e, ph: 'hin', t: 0, lim: 13, cry: .2, come: 0, late: 0, hurry: 0 }; $('rt').textContent = e.t; $('rs').textContent = 'Renn hin!'; $('rc').textContent = ''; document.body.classList.add('not'); show('run', 1); sfx.play.alarm(); sub(''); after(.25, () => tell(e.s, 'Isolde'));
}
function rausreissen() {
  show('hud', 0); show('spd', 0); show('rep', 0); big('', 0); pend = []; later = []; sfx.engine(0, 0, 0, 0); M.live = false; M.setDuty(true); if (!HAUS) { HAUS = createHouse(touch); HAUS.on = () => { legoN++; sfx.play.lego(); tell(pick(LEGO), 'Beejay'); }; }
  go('lauf'); const e = nextNot(); alarm(e); HAUS.go(e.ort, true, e); big('ALARM!', 1.1, 'o');
}
function lauf(dt) {
  read(); M.update(dt, foot() ? null : zero); const ix = touch ? tc.x : inp.steer, iz = touch ? tc.y : -inp.thr; N.t += dt; notWeg += dt; HAUS.update(dt, ix, iz, innerWidth / innerHeight); draw(HAUS.scene, HAUS.camera);
  if (!touch) { const w = innerWidth * .2, h = w * 9 / 16, x = innerWidth - w - 18, y = 62; M.camera.aspect = 16 / 9; M.camera.updateProjectionMatrix(); renderer.setScissorTest(true); renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(M.scene, M.camera); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); }
  $('rp').textContent = fab() ? `Du ${M.score[0]}, die anderen ${M.score[1]}` : `Beejay ${M.score[0]} : ${M.score[1]} ${opp}`; $('rp').classList.toggle('hit', fl > 0); $('re').classList.toggle('on', HAUS.near); $('re').textContent = (touch ? '' : 'E  ') + (N.ph === 'hin' ? 'Kümmern' : 'Hinsetzen');
  if (N.ph === 'hin') { const k = Math.max(0, 1 - N.t / N.lim); $('rb').style.width = k * 100 + '%'; if ((N.cry -= dt) < 0) { N.cry = .9 + k * .9; cries[N.e.id] ? sfx.play.cry() : N.e.id === 'huhn' ? sfx.play.gack() : N.e.id === 'feuer' ? sfx.play.fire() : N.e.id === 'wasser' ? sfx.play.splat() : 0; sfx.play.tick(k < .4); }
    if (!N.come && N.t > 1.2 && !sfx.talking()) { N.come = 1; tell(pick(COME), 'Beejay'); } if (!N.kid && N.e.k && HAUS.dist < 4.5 && N.come && !sfx.talking()) { N.kid = 1; tell(N.e.k, 'Kind'); } if (N.t > 6 && !N.hurry && !sfx.talking()) { N.hurry = 1; tell(pick(HURRY), 'Isolde'); } if (k <= 0 && !N.late) { N.late = 1; lateN++; $('rs').textContent = 'Zu spät: jetzt sind es zwei Aufgaben!'; story('late'); } }
  const e = !!(K.KeyE || K.Space || K.Enter || tc.jump || read.a); if (e && !ePrev && HAUS.near) { if (N.ph === 'hin') { dutyPick = 1 + N.late; duty.lv = Math.min(1.35, 1 + notN * .035); show('run', 0); sub(''); sfx.hush(); toDuty(); } else hinsetzen(); } ePrev = e;
}
function zurueck(r) { // Aufgabe erledigt, ab zum PC
  go('lauf'); N.ph = 'rueck'; N.t = 0; HAUS.go('pc', false, null); $('rt').textContent = 'ZURÜCK ZUM PC!'; $('rs').textContent = `Erledigt in ${r.time.toFixed(1).replace('.', ',')} Sekunden`; $('rb').style.width = 0; document.body.classList.remove('not'); show('run', 1);
  const mehr = N.more || 0, more = random() < (mehr ? mehr > 1 ? 0 : .35 : notN < 2 ? .35 : .6); after(.15, () => tell(pick(r.fails || N.late ? TADELF : TADEL), 'Kind')); if (more) after(2.1, () => { if (HAUS.ziel !== 'pc') return; const l = nextNot(); alarm(l); N.more = mehr + 1; HAUS.go(l.ort, false, l); tell(pick(MORE), 'Isolde'); later = []; after(1, () => tell(l.s, 'Isolde')); big(mehr ? 'NOCH EINS!' : 'UND NOCH WAS!', 1.2, 'o'); });
}
function hinsetzen() {
  const l = dutyLog.at(-1); show('run', 0); document.body.classList.remove('not'); sub(''); N = null; later = []; size(); M.camera.aspect = innerWidth / innerHeight; M.setDuty(false); show('hud', 1); sfx.play.squeak(); if (M.phase === 'over') { finish(); return; }
  go('match'); ruhe = (17 + random() * 6) * (fab() ? 1.35 : 1); roggo('back', .5); if (random() < .5) after(4, () => { if (!sfx.talking()) story('back'); }); dad = l?.fails ? 4 : 7; big('PAPA-KRAFT!', 1.2, 'b');
}
function finish() { const w = M.score[0] > M.score[1]; outcome = w; N = null; show('run', 0); later = []; document.body.classList.remove('not'); after(.6, () => story(w ? 'win' : 'lose')); big(fab() ? (w ? 'FABRIKCHEF!' : 'PRAKTIKANT') : w ? 'GEWONNEN!' : 'VERLOREN', 3, w ? 'b' : 'o'); roggo(w ? 'lose' : 'win', 1); go('over'); }
const last = () => fab() ? outcome ? LAST.fabWin : LAST.fabLose : outcome ? [...(opp === 'Dr Queue' ? LAST.winQ : LAST.winR), ...LAST.win] : LAST.lose;
const S_ = n => M.F.score[n];
let lines = [], li = 0, lt = 0, ld = 0; function toOutro() { show('hud', 0); big('', 0); lines = last(); li = 0; lt = 0; sfx.hush(); later = []; go('outro'); ld = sub(lines[0][2], lines[0][1]); }
function nextLine() { if (li < lines.length - 1) { li++; lt = 0; sfx.hush(); ld = sub(lines[li][2], lines[li][1]); sfx.play.click(); } else if (!$('end').classList.contains('on')) { sub(''); const S = M.stats, sec = notWeg; $('et').textContent = fab() ? (outcome ? 'Beejay ist Fabrikchef' : (S_(1) >= S_(2) ? 'Roggo' : 'Dr Queue') + ' ist Fabrikchef') : outcome ? 'Sieg für den Hof' : opp + ' gewinnt'; $('es').textContent = fab() ? `Beejay ${S_(0)}, Roggo ${S_(1)}, Dr Queue ${S_(2)}` : `Beejay ${M.score[0]} : ${M.score[1]} ${opp}`; const rows = [['Weg vom PC', sec.toFixed(1).replace('.', ',') + ' s'], ['Aufgaben geschafft', dutyLog.reduce((a, d) => a + d.done, 0)], ['Aufgaben verhauen', dutyLog.reduce((a, d) => a + d.fails, 0)], ...(neu() ? M.rows() : fab() ? [['Punkte der beiden in der Zeit', S.dutyGoals], ['Dein Anteil an der Rakete', Math.round(S_(0) / Math.max(1, S_(0) + S_(1) + S_(2)) * 100) + ' %']] : [[`Tore von ${opp} in der Zeit`, S.dutyGoals], ['Dein härtester Schuss', Math.round(S.fast) + ' km/h']]), neu() ? ['Papa-Kraft genutzt', dutyLog.length + ' mal'] : fab() ? ['Selbst gebaut', M.F.built] : foot() ? ['Deine Torschüsse', M.sim.shots[0]] : ['Roggo verschrottet', S.demos[0]], ['Vom PC gerissen', notN + ' mal'], ['Zu spät gekommen', lateN], ['Auf Lego getreten', legoN]]; $('er').replaceChildren(...rows.map(([a, b]) => { const d = document.createElement('div'), x = document.createElement('span'), y = document.createElement('b'); x.textContent = a; y.textContent = b; d.append(x, y); return d; })); show('end', 1); } }

$('play').onclick = toIntro; $('mb').onclick = toPC; $('other').onclick = () => { show('end', 0); toPC(); }; $('skip').onclick = toPC; $('find').onclick = search; $('re').onclick = () => { if (mode === 'lauf') { K.KeyE = true; setTimeout(() => K.KeyE = false, 120); $('re').blur(); } }; $('resume').onclick = () => pause(false); $('quit').onclick = () => { pause(false); show('hud', 0); show('rep', 0); show('spd', 0); N = null; later = []; big('', 0); M.setDuty(false); toPC(); }; $('mute').onclick = mute; $('mus').onclick = () => { sfx.music(!sfx.musicOn); $('mus').textContent = sfx.musicOn ? 'Musik aus' : 'Musik an'; }; $('pcam').onclick = cam; $('tp').onclick = () => pause(true); $('tc').onclick = cam; $('again').onclick = () => { show('end', 0); show('menu', 1); search(); }; $('home').onclick = () => { show('end', 0); show('title', 1); go('title'); }; $('sub').onclick = () => mode === 'outro' && nextLine();
for (const b of document.querySelectorAll('[data-t]')) b.onclick = () => { setTool(b.dataset.t); b.blur(); }; $('rot').onclick = () => { M.rotate?.(); $('rot').blur(); };
for (const b of document.querySelectorAll('[data-l]')) b.onclick = () => { level = b.dataset.l; sfx.play.click(); document.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-pressed', x === b)); };

let lead = null, idleT = 25; let practice = false, dad = 0; function toDuty(pr) { practice = !!pr; if (pr) { M = CAR; opp = 'Roggo';  M.start('normal'); M.setDuty(true); dutyPick = 12; duty.lv = 1; } show('dutyw', 1); go('duty'); fl = 0; dChatT = 0; const g = N ? N.e.g : null; duty.start(dutyPick, duty.lv || 1, g ? (dutyPick > 1 ? [pick(g), pick(NOT).g[0]] : [pick(g)]) : null); if (!pr) roggo('duty', 2); }
function endDuty(r) { duty.stop(); show('dutyw', 0); dutyLog.push(r); notWeg += r.time; if (practice) { M.setDuty(false); size(); outcome = false; $('et').textContent = 'Alle Aufgaben durch'; $('es').textContent = r.time.toFixed(1).replace('.', ',') + ' Sekunden'; const g = M.stats.dutyGoals; $('er').replaceChildren(...[['Verhauen', r.fails], [`Tore von ${opp} in der Zeit`, g]].map(([a, b]) => { const d = document.createElement('div'), y = document.createElement('b'); y.textContent = b; d.append(a, y); return d; })); dutyLog = []; show('end', 1); go('title'); return; } zurueck(r); }

const zero = noInput();
function frame(dt) {
  T0 += dt; for (const p of pend) p[0] -= dt; while (pend.length && pend.some(p => p[0] <= 0)) { const i = pend.findIndex(p => p[0] <= 0), k = pend.splice(i, 1)[0][1]; if (['match', 'over', 'duty', 'lauf'].includes(mode)) { const s = line(k); chat(who2, who2 === 'Dr Queue' && mode === 'match' && random() < .18 ? pick(RND) : s); }; }
  if (!paused) for (const l of later.slice()) if ((l[0] -= dt) <= 0) { later = later.filter(x => x !== l); if (l[2] === mode) l[1](); }
  if (subT > 0 && !paused && (subT -= dt) <= 0) sub('');
  if (bigT > 0 && (bigT -= dt) <= 0) { $('big').className = ''; show('spd', 0); } fl -= dt; dChatT -= dt; const ms = M.stepN = (M.stepN || 0) + dt;
  if (mode === 'title') { room.title(ms); draw(room.scene, room.camera); }
  else if (mode === 'intro') { if (T0 > 11.2) sfx.scene('room', 'room'); if (room.intro(T0, sub)) toPC(); else draw(room.scene, room.camera); }
  else if (mode === 'pc') desk.tick(dt);
  else if (mode === 'menu' || mode === 'search') { M.paused = true; M.update(0, foot() ? null : zero, dt); M.demoView(ms); M.paused = false; draw(M.scene, M.camera); if (mode === 'search') { if (T0 > 1.8 && !$('fc').classList.contains('on')) { $('fs').textContent = neu() ? opp + ' ist auch noch wach' : fab() ? 'Alle drei sind da' : 'Gegner gefunden'; $('fc').classList.add('on'); sfx.play.bigpad(); } if (T0 > 4.2) kick(); } }
  else if (mode === 'match' || mode === 'over') {
    read(); if (fab() && !paused) M.walk(touch ? tc.x : inp.steer, touch ? tc.y : -inp.thr, dt); if (dad > 0 && !paused && mode === 'match') { if (M.phase === 'play') dad -= dt; if (M.cars) M.cars[0].boost = 100; } M.dad = dad > 0; M.live = mode === 'match' && !paused; if (foot() && !paused && mode === 'match' && (idleT -= dt) < 0) { idleT = 22 + random() * 22; chat('Dr Queue', pick(RND)); } if ((fab() || neu()) && !paused && (idleT -= dt) < 0) { idleT = 18 + random() * 14; roggo('idle', .1); } M.update(paused ? 0 : dt, mode === 'over' ? (foot() ? null : zero) : foot() ? fin : inp, dt); if (mode !== 'match' && mode !== 'over') return; hud(); draw(M.scene, M.camera); const c = M.cars?.[0]; if (!paused && neu()) sfx.engine(...M.motor()); else if (!paused && (foot() || fab())) sfx.engine(0, 0, 0, fab() ? 0 : .16 + (M.loud?.() || 0) * .3); else if (!paused) sfx.engine(c.v.length(), c.boosting, M.phase === 'play' || M.phase === 'count', M.phase === 'goal' ? .4 : .11);
    if (mode === 'match' && !paused) {
      if (M.phase === 'play' && !M.ot && (ruhe -= dt) < 0) { rausreissen(); return; }
    }
    if (mode === 'over' && T0 > 3.2) { sfx.engine(0, 0, 0, 0); toOutro(); }
  }
  else if (mode === 'lauf') lauf(dt);
  else if (mode === 'duty') {
    if (practice && M.phase === 'over') M.start('normal'); M.update(dt, foot() ? null : zero); const r = duty.pip(), k = innerWidth / $('duty').width, x = r.x * k, w = r.w * k, h = r.h * k, y = innerHeight - r.y * k - h; M.camera.aspect = w / h; M.camera.updateProjectionMatrix(); renderer.setScissorTest(true); renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(M.scene, M.camera); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
    const e = duty.update(dt, { a: M.score[0], b: M.score[1], clock: clock(), opp: opp.toUpperCase(), fab: fab() || neu(), flash: fl, chat: dChatT > 0 ? dChat : '' }); if (e) endDuty(e);
  }
  else if (mode === 'outro') { lt += dt; const w = lt < (ld || 2.4) && lines[li] ? lines[li][0] : ''; room.outro(T0, w); draw(room.scene, room.camera); if (lt > Math.max(3.4, ld + .6)) nextLine(); }
}
// Leistung im Blick behalten
let lastT = 0, slow = 0, cnt = 0; function loop(t) { requestAnimationFrame(loop); if (window.__stop || document.hidden) { lastT = t; return; } const raw = (t - lastT) / 1000; lastT = t; const dt = min(.05, raw || .016); if (raw < .3) { cnt++; slow += raw; if (cnt >= 90) { const f = cnt / slow; if (f < 42 && ratio > .8) { ratio = max(.75, ratio * .82); if (ratio < 1.1) bloomOn = false; size(); } cnt = slow = 0; } } frame(dt); }
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'match') pause(true); if (document.hidden) sfx.engine(0, 0, 0, 0); });
window.__g = { get M() { return M; }, choose, toPC, fin, room, duty, frame, go, toMenu, kick, toDuty, rausreissen, hinsetzen, toOutro, get N() { return N; }, get HAUS() { return HAUS; }, set ruhe(v) { ruhe = v; }, get mode() { return mode; }, draw, renderer, K };
// Hintergrundbild für den PC: einmal der eigene Hof bei Nacht
{ const r0 = ratio; ratio = 1; size(); renderer.setSize(1600, 900, false); room.yard(3); const c = room.camera; c.aspect = 16 / 9; c.position.set(-54, 3, 12.5); c.lookAt(-60, 2.4, -9); c.fov = 42; c.updateProjectionMatrix(); renderer.render(room.scene, c); const w = document.createElement('canvas'); w.width = 1600; w.height = 900; w.getContext('2d').drawImage(renderer.domElement, 0, 0, 1600, 900); desk.wall(w); room.wall = w; room.apps = desk.apps.map(([k, n]) => { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(desk.icons[k].replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"')); return [i, n]; }); ratio = r0; size(); }
$('load').remove(); show('title', 1); document.body.dataset.m = 'title'; if (location.hash === '#test') window.__stop = true; requestAnimationFrame(loop);
