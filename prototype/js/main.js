// The night: haul, plug, pray, creep, get blamed.
import * as THREE from 'three';
import { NAMES } from './names.js';
import { buildWorld, gear, strip, Cable, glow } from './world.js';
import { Roadie } from './people.js';
import { makeBand, putOnStage } from './cast.js';
import { rollCast, fill } from './roster.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { LYRICS, OTHERS } from './song.js';
import { KINDS, GEAR, STRIPS, CAP, REVIEWS, BLAME, CREDIT, HECKLE, runningOrder } from './rules.js';
import { PLAYERS, FIX, FOUND, COST, HINT, WRONG, nextFault, rest, scapegoat } from './ears.js';

const $ = id => document.getElementById(id), clamp = THREE.MathUtils.clamp, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, STEMK = KINDS.filter(k => k !== 'wind'), one = a => a[Math.floor(Math.random() * a.length)];
await Promise.race([Promise.all(['New Rocker', 'Permanent Marker'].map(f => document.fonts.load(`40px "${f}"`))).catch(() => {}), new Promise(r => setTimeout(r, 1800))]);
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true }); } catch (e) { $('load').textContent = 'This browser could not start 3D graphics, so the gig is off.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.1, 80), W = buildWorld(scene), roadie = new Roadie(scene); let cast = rollCast(); const line = t => fill(t, cast), band = makeBand(scene, cast), input = new Input(), sound = new Sound();

sound.pan = Object.fromEntries(PLAYERS.map(k => [k, k === 'vocals' ? 0 : clamp(GEAR[k].home[0] / 6.5, -0.7, 0.7)]));
const strips = STRIPS.map(([x, z]) => { const mesh = strip(); mesh.position.set(x, 0, z); scene.add(mesh); return { x, z, mesh, load: 0, tripped: false, retrip: 0 }; }), items = {};
KINDS.forEach((k, i) => { const d = GEAR[k], mesh = gear(k); scene.add(mesh); W.mark(d.home[0], d.home[1], 0.95, d.short); items[k] = { kind: k, d, mesh, cable: new Cable(scene, [0x15141a, 0x1c1a26, 0x101014, 0x3a1a1a, 0x141d2a, 0x2a1d33, 0x7a1f1f][i]), has: true }; });

const S = { mode: 'title', t: 0, song: 0 };
let desk = false; // the desk on screen, which says what is broken. Off: use your ears
const THE = { vocals: 'the mic', guitar: 'the guitar', bass: 'the bass', drums: 'the drums', keys: 'the keys', other: 'OTHER' };
const puffs = [], puffG = new THREE.SphereGeometry(0.13, 8, 6);
function puff(x, y, z, c = 0xb8b4be) { const m = new THREE.Mesh(puffG, new THREE.MeshLambertMaterial({ color: c, transparent: true, opacity: 0.6, depthWrite: false })); m.position.set(x, y, z); m.life = 1; m.vx = (Math.random() - 0.5) * 0.5; scene.add(m); puffs.push(m); }
const sparks = Array.from({ length: 10 }, () => { const s = glow(0xffd27a, 0.16, 0); scene.add(s); s.life = 0; s.v = new THREE.Vector3(); return s; });
function spark(x, y, z) { sound.spark(); for (const s of sparks.filter(q => q.life <= 0).slice(0, 4)) { s.position.set(x, y, z); s.v.set((Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, Math.random() * 2); s.life = 0.45; } }
// Tomatoes. The front row brought their own.
const toms = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd8321e, roughness: 0.4 })); m.castShadow = true; m.visible = false; m.k = 2; m.a = new THREE.Vector3(); m.b = new THREE.Vector3(); scene.add(m); return m; });
function lob() { const m = toms.find(q => q.k > 1.6); if (!m) return; const r = band.vocals; m.a.set((Math.random() - 0.5) * 8, 0.5, 4.4); m.b.set(r.x + (Math.random() - 0.5) * 0.5, 1 + Math.random() * 0.6, r.z + 0.25); m.k = 0; m.visible = true; }

let otherPick = 'random'; const otherNow = () => sound.hint || (otherPick === 'random' ? S.other : otherPick);
function rollOther() { S.other = one(OTHERS.filter(k => k !== S.other)); sound.setOther(otherNow()); } rollOther();

// Another night, another band.
function meet(next) { cast = next; putOnStage(scene, band, cast); W.paint(cast.band); S.goat = null; S.roll = false; S.snap = true; $('egoName').textContent = cast.vocals.short; tonight(); }
function tonight() { $('tonightName').textContent = cast.band.name; $('tonightWho').replaceChildren(...PLAYERS.filter(k => items[k].has).map(k => { const e = document.createElement('i'); e.textContent = k === 'other' ? 'OTHER' : `${cast[k].name}, ${GEAR[k].short.toLowerCase()}`; return e; })); }

function reset(ready) {
  watching(false); Object.assign(S, { ego: 60, seen: 0, clock: 120, song: 0, carry: null, hold: 0, holdKey: '', order: [], look: 0, lookT: 9, warnLook: 0, shake: 0, walkOn: 0, thrown: 0, throwT: 0, saves: 0, fixes: 0, rung: false, dead: {}, ending: 0, blackout: false, power: 0, storm: false, stepT: 0, egoHit: {}, tripped: 0, deadT: 0, dead1: 0, past: [], due: 7, badT: 0, hinted: false, goat: null, goatT: 0, wrong: 0, wrongAll: 0, found: 0, first: 0, walk0: 6.2, line: [], credit: 0, lineT: 0, lobT: 0, splat: 0, boos: 0, toms: 0 });
  sound.stop(); const pool = STEMK.filter(k => sound.has(k)).sort(() => Math.random() - 0.5), bad = new Set(pool.slice(0, ready ? 0 : 3));
  strips.forEach(s => { s.tripped = false; s.retrip = 0; }); toms.forEach(m => { m.visible = false; m.k = 2; });
  for (const k of KINDS) { const it = items[k], d = it.d; Object.assign(it, { x: d.dock[0], z: d.dock[1], placed: false, strip: null, plug: 'none', px: 0, pz: 0, checked: k === 'wind', fault: bad.has(k) ? { name: d.fault[0], fix: d.fault[1], hidden: true, warn: 0, mine: true } : null, y: 0, tilt: 0 }); it.has = k === 'wind' || sound.has(k); it.mesh.visible = it.has; it.cable.hide(); if (!it.has) { it.checked = true; it.fault = null; } S.dead[k] = 0;
    if (ready && it.has) { it.placed = true; [it.x, it.z] = d.home; it.strip = it.d.home[0] < 1 || k === 'wind' ? 0 : 1; /* the near side */ it.plug = 'in'; it.checked = !bad.has(k); } }
  roadie.x = ready ? -7.2 : -6.8; roadie.z = 0.6; roadie.yaw = Math.PI / 2; STEMK.forEach((k, i) => { const p = band[k]; p.x = (k === 'keys' || k === 'bass' ? -8.4 : 8.4) + i * 0.3; p.z = -3.2 + i * 0.55; });
  loads(); $('timeline').hidden = true; caption(''); toastClear();
}
const loads = () => strips.forEach((s, i) => { s.load = KINDS.reduce((a, k) => a + (items[k].strip === i ? items[k].d.load : 0), 0); });
const powered = it => it.has && it.placed && it.strip !== null && !strips[it.strip].tripped;
// What is wrong with it, by sound: null, 'cut', 'crackle' or 'dull'. Only a cut one stops working.
const sick = it => !powered(it) ? 'cut' : it.fault && !it.fault.hidden && it.fault.warn <= 0 ? it.fault.sound || 'cut' : null;
const works = it => sick(it) !== 'cut';

// ---------- Words on screen ----------
let capT = 0; function caption(t, secs = 4, lyric = false) { const e = $('caption'); if (e.textContent !== t) e.textContent = t; e.classList.toggle('on', !!t); e.classList.toggle('lyric', lyric); capT = secs; }
const say = (t, secs = 3.2) => caption(`${cast.vocals.short}: “${line(t)}”`, secs);
const KEYN = { pad: { use: 'A', crouch: 'B' }, keys: { use: 'E', crouch: 'Shift' }, touch: { use: 'Use', crouch: 'Hide' } };
const key = a => KEYN[input.device][a];
function toast(text, cls, at, y = 2.1) { for (const o of [...$('floats').children]) if (o.textContent === text) o.remove(); const e = document.createElement('div'); e.className = 'toast ' + (cls === true ? 'bad' : cls || ''); e.textContent = text; const p = screen(at ? new THREE.Vector3(at[0], y, at[1]) : new THREE.Vector3(roadie.x, 2.25, roadie.z)); $('floats').append(e); const hw = e.offsetWidth / 2 + 6; e.style.left = clamp(p.x, hw, Math.max(hw, innerWidth - hw)) + 'px'; e.style.top = clamp(p.y, 90, innerHeight - 160) + 'px'; setTimeout(() => e.remove(), 1700); }
const toastClear = () => $('floats').replaceChildren(); const sv = new THREE.Vector3(); function screen(v) { sv.copy(v).project(cam); return { x: (sv.x + 1) / 2 * innerWidth, y: (1 - sv.y) / 2 * innerHeight }; }
const ego = n => { S.ego = clamp(S.ego + n, 0, 100); };

// ---------- What the big button does right now ----------
const near = (x, z, r = 1.35) => Math.hypot(roadie.x - x, roadie.z - z) < r;
function option() {
  if (S.throwT > 0) return null; const c = S.carry;
  if (c?.kind === 'item') { const it = c.it, d = it.d; if (near(d.home[0], d.home[1], 1.05)) return { id: 'place', text: `Set down the ${d.name}`, go: () => { it.placed = true; [it.x, it.z] = d.home; S.carry = null; sound.drop(); input.bump(0.7, 0.3, 160); } }; return { id: 'drop', text: 'Put it down here', quiet: true, go: () => { it.x = roadie.x + Math.sin(roadie.yaw) * 0.55; it.z = roadie.z + Math.cos(roadie.yaw) * 0.55; S.carry = null; sound.drop(); input.bump(0.5, 0.2, 120); } }; }
  if (c?.kind === 'plug') { const it = c.it; const s = strips.findIndex(q => near(q.x, q.z, 1.3)); if (s >= 0) { const l = strips[s].load + it.d.load; return { id: 'plug', text: `Plug in: ${it.d.short} (${l}/${CAP}${l > CAP ? ', too much' : ''})`, warn: l > CAP, go: () => { it.strip = s; it.plug = 'in'; S.carry = null; loads(); sound.thunk(); input.bump(1, 0.5, 130); spark(strips[s].x, 0.25, strips[s].z); if (strips[s].load > CAP) toast('That strip is overloaded', true); else if (S.mode === 'show' && works(it)) fixed(it); } }; } return { id: 'unhand', text: 'Drop the plug', quiet: true, go: () => { it.plug = 'floor'; it.px = roadie.x; it.pz = roadie.z; S.carry = null; } }; }
  let best = null, bd = 9; const offer = (d, o) => { if (d < bd) { bd = d; best = o; } };
  strips.forEach((s, i) => { const d = Math.hypot(roadie.x - s.x, roadie.z - s.z); if (d > 1.25) return; if (s.tripped) offer(d - 0.6, { id: 'reset' + i, text: 'Reset the breaker', hold: 1.0, go: () => { s.tripped = false; sound.thunk(); input.bump(0.9, 0.4, 160); if (s.load > CAP) { s.retrip = 11; toast('It will trip again. Unplug something', true); } else fixed(null); } }); else { const on = KINDS.filter(k => items[k].strip === i); if (on.length && (s.load > CAP || S.mode === 'setup')) { const k = on.sort((a, b) => (items[b].d.w === 0) - (items[a].d.w === 0) || items[a].d.load - items[b].d.load)[0]; offer(d + 0.3, { id: 'pull' + i, text: `Unplug: ${items[k].d.short} (${s.load}/${CAP})`, quiet: s.load <= CAP, hold: s.load > CAP ? 0 : 0.5, go: () => { const it = items[k]; it.strip = null; it.plug = 'hand'; S.carry = { kind: 'plug', it }; loads(); sound.pop(); s.retrip = 0; } }); } } });
  for (const k of KINDS) { const it = items[k]; if (!it.has) continue; const d = Math.hypot(roadie.x - it.x, roadie.z - it.z), dp = it.plug === 'floor' ? Math.hypot(roadie.x - it.px, roadie.z - it.pz) : 9;
    if (!it.placed) { if (d < 1.4) offer(d, { id: 'lift' + k, text: `Carry the ${it.d.name}`, go: () => { S.carry = { kind: 'item', it }; sound.lift(); } }); continue; }
    if (it.strip === null) { if (Math.min(d - 0.15, dp) < 1.4) offer(Math.min(d, dp) - 0.3, { id: 'cable' + k, text: `Take the ${it.d.short.toLowerCase()} plug`, go: () => { it.plug = 'hand'; S.carry = { kind: 'plug', it }; sound.grab(); } }); continue; }
    if (d > 1.45) continue; const f = it.fault; if (S.mode === 'show') { if (k !== 'wind') offer(d, { id: 'fix' + k, text: desk && sick(it) ? f?.fix || FIX.cut : `Check ${THE[k]}`, hold: 0.9, go: () => look(it) }); continue; } if (f && !f.hidden) offer(d - 0.4, { id: 'fix' + k, text: f.fix, hold: f.kick ? 0.55 : S.mode === 'setup' ? 0.9 : 1.35, go: () => { it.fault = null; it.checked = true; f.kick ? sound.bang() : sound.thunk(); input.bump(0.9, 0.6, 180); if (S.mode !== 'show') { sound.good(); toast('Sorted'); } else if (f.warn > 0) { S.saves++; ego(3); toast('Nobody noticed'); sound.good(); } else fixed(it); } });
    else if (!it.checked && S.mode === 'setup' && powered(it)) offer(d, { id: 'check' + k, text: `Soundcheck: ${it.d.short}`, hold: 0.8, go: () => { it.checked = true; k === 'vocals' ? sound.oneTwo() : sound.clip(k); if (f) { f.hidden = false; toast(f.name, true); input.bump(0.3, 0.8, 300); setTimeout(() => sound.pop(), 500); } else toast('Sounds fine'); } }); }
  if (S.mode === 'setup' && near(-7.1, 2.2, 1.1)) offer(0.6, { id: 'bell', text: 'Tell them we’re ready', hold: 0.8, go: () => { S.clock = Math.min(S.clock, 0.01); S.rung = true; } });
  return best;
}
// You guessed it was this one. Was it?
function look(it) {
  const s = sick(it), f = it.fault; if (!s) { S.wrong++; S.wrongAll++; ego(-3); sound.grab(); input.bump(0.1, 0.3, 90); toast(`Nothing wrong with ${THE[it.kind]}`); return; }
  S.found++; if (!S.wrong) S.first++; S.wrong = 0; it.fault = null; input.bump(0.9, 0.6, 180);
  if (s === 'cut' && !f.mine) { it.strip = null; it.plug = 'floor'; it.px = clamp(it.x + (it.x > 0 ? 0.9 : -0.9), -5.6, 5.6); it.pz = clamp(it.z + 0.5, -3, 2.3); loads(); sound.pop(); toast(FOUND.cut, true); return; }
  it.checked = true; s === 'dull' ? sound.bang() : sound.thunk(); fixed(it, f.mine ? f.name : FOUND[s]);
}
// You fix it. He bows.
function fixed(it, was) { S.fixes++; ego(5); S.due = S.song + rest(S.past.length); toast(it ? `${was ? was + '. ' : ''}${it.d.short} back` : 'Power back'); sound.good(); if (S.mode === 'show' && !S.storm) { S.credit = 2.6; S.bows = (S.bows || 0) + 1; say(CREDIT[S.bows % CREDIT.length], 2.8); } }
function blame(k) { if (S.lineT > 0 || S.storm) return; S.lineT = 7; if (k === 'power') return say(one(BLAME.power), 3); S.goat = scapegoat(items, k); S.goatT = S.goat ? 2.6 : 0; say(one(S.goat ? WRONG[S.goat] : BLAME[k]), 3); }
function breakOne() {
  const t = S.song, playing = (k, s) => sound.active(k, s), own = PLAYERS.find(k => items[k].fault?.hidden && items[k].strip !== null && playing(k, t) && playing(k, t + 3));
  const n = own ? { kind: own, sound: 'cut' } : nextFault({ items, playing, t, past: S.past }); if (!n) { S.due = t + 1; return; }
  const it = items[n.kind]; if (own) { it.fault.hidden = false; it.fault.warn = 0; it.fault.sound = 'cut'; } else it.fault = { sound: n.sound, name: FOUND[n.sound], fix: FIX[n.sound], hidden: false, warn: 0 };
  S.past.push({ ...n, t }); S.badT = 0; S.hinted = false; S.wrong = 0; S.next = n.kind; S.lineT = Math.min(S.lineT, 2.4);
  if (n.sound === 'cut') sound.pop(); input.bump(0.6, 0.4, 220); if (desk) { spark(it.x, it.mesh.top || 1, it.z + 0.3); toast(it.fault.name, true, [it.x, it.z]); }
}

// ---------- Setup, then doors, then trouble ----------
function begin(kind) { sound.start(); if (!sound.song) { S.pending = kind; $('start').textContent = 'The band is still tuning…'; return; } S.pending = null; if (S.roll) meet(rollCast(cast)); if (kind !== 'show') sound.oneTwo(true); sound.setOther(otherNow()); reset(kind === 'show'); $('title').hidden = $('review').hidden = true; input.clear(); document.activeElement?.blur?.(); S.mode = 'setup'; S.snap = true; if (kind === 'show') { S.clock = 0.01; S.skipCap = true; } else { S.skipCap = false; caption('Doors open soon. Everything in the dock goes on its tape mark.', 6); } document.body.dataset.mode = 'play'; timeline(); }
function doors() {
  S.mode = 'doors'; S.line = ['drums', 'bass', 'guitar', 'keys', 'other', 'vocals'].filter(k => items[k].has && powered(items[k])); S.lineN = -1; S.walkOn = S.walk0 = S.line.length * 1.25 + 3.6; if (S.carry?.kind === 'plug') { S.carry.it.plug = 'floor'; S.carry.it.px = roadie.x; S.carry.it.pz = roadie.z; S.carry = null; } else if (S.carry) { option()?.go(); S.carry = null; }
  const miss = STEMK.filter(k => items[k].has && !powered(items[k])).length, un = STEMK.filter(k => items[k].has && !items[k].checked).length; if (!S.skipCap) caption(miss ? `Doors! ${miss === 1 ? 'One thing is' : miss + ' things are'} not plugged in. Smile and leave the stage.` : un ? `Doors! ${un === 1 ? 'One thing was' : un + ' things were'} never soundchecked. Probably fine.` : 'Doors! Everything works. That has never happened before.', 5.5);
  sound.bell(); S.order = runningOrder(items, sound.song, strips).filter(e => e.type === 'overload'); S.sticks = 4;
}
function startShow() { S.mode = 'show'; S.song = 0; $('timeline').hidden = false; for (const k of STEMK) sound.alive[k] = works(items[k]); sound.play(0); S.lookT = 11; S.due = 6.5; const w = STEMK.find(k => items[k].has && !works(items[k])); if (w) { S.next = w; S.lineT = 1.5; } caption(`${cast.band.name}! ${desk ? 'Stay in the dark.' : 'Stay in the dark and listen.'}`, 4); }
function trouble(e) {
  if (e.type === 'overload') { const s = strips[e.strip]; if (s.load > CAP && !s.tripped) trip(s); } }
function trip(s) { s.tripped = true; S.tripped++; sound.trip(); input.bump(1, 1, 600); S.shake = 1; spark(s.x, 0.3, s.z); puff(s.x, 0.4, s.z); toast('The strip has tripped', true, [s.x, s.z]); S.next = 'power'; S.lineT = Math.min(S.lineT, 1.2); }
function removed() { S.thrown++; S.throwT = 3.2; S.seen = 0; ego(-5); sound.bad(); input.bump(1, 1, 700); say('Who is that? Get that fan off my stage!', 4); S.lineT = 6; if (S.carry?.kind === 'plug') { S.carry.it.plug = 'floor'; S.carry.it.px = clamp(roadie.x, -5.6, 5.6); S.carry.it.pz = roadie.z; } else if (S.carry) { S.carry.it.x = roadie.x; S.carry.it.z = roadie.z; } S.carry = null; }

// ---------- One step ----------
function step(dt) {
  S.t += dt; const m = S.mode, playing = m === 'setup' || m === 'doors' || m === 'show'; if (capT > 0 && (capT -= dt) <= 0) $('caption').classList.remove('on');
  const song = sound.song, at = m === 'show' ? sound.time() : null; if (m === 'show') { const p = S.song; S.song = at === null || S.manual ? S.song + dt : Math.max(p, at); }
  const beat = song ? ((m === 'show' ? S.song : S.t) - song.phase) * song.bpm / 60 : S.t * 2, ph = beat - Math.floor(beat), pulse = Math.exp(-ph * 4); let sec = 'Verse', moment = null;
  if (m === 'show') { for (const s of song.sections) if (S.song >= s.t) sec = s.name; moment = song.moments.find(q => q.t > S.song - 0.05); }
  const big = /Chorus|Big/.test(sec); S.sec = sec; S.blackout = m === 'show' && !!moment && moment.t - S.song < 1.75 && moment.t - S.song > 0.04;

  // The roadie.
  if (S.watch) watchStep(dt);
  const st = { speed: 0, crouch: false, carry: false, reach: false, cased: false, plug: false, scared: S.seen > 55 };
  if (playing && !S.watch && S.throwT <= 0) {
    const c = S.carry, mag = Math.min(1, Math.hypot(input.x, input.y)); st.crouch = !!input.down.crouch && c?.kind !== 'item'; const o = option(); S.opt = o; let holding = false;
    if (o) { if (o.id !== S.holdKey) { S.holdKey = o.id; S.hold = 0; } if (o.hold) { if (input.down.use && !S.usedHold) { S.hold += dt; holding = true; if (Math.random() < dt * 9) sound.hiss(0.03, 1800 + Math.random() * 1500, 0.12); if (S.hold >= o.hold) { S.hold = 0; S.usedHold = true; o.go(); } } else S.hold = Math.max(0, S.hold - dt * 2); } else if (input.take('use')) { o.go(); S.usedHold = true; } } else { S.hold = 0; S.holdKey = ''; } if (!input.down.use) S.usedHold = false; input.take('use');
    const max = holding ? 0 : st.crouch ? 1.75 : c?.kind === 'item' ? 5.2 * (0.35 + c.it.d.slow * 0.6) : 5.2, vx = input.x * max, vz = -input.y * max; roadie.speed += (mag * max - roadie.speed) * Math.min(1, dt * 12); st.speed = roadie.speed; roadie.x += vx * dt; roadie.z += vz * dt; if (mag > 0.1 && max) { const w = Math.atan2(vx, vz); roadie.yaw += Math.atan2(Math.sin(w - roadie.yaw), Math.cos(w - roadie.yaw)) * Math.min(1, dt * 13); } else if (holding) { const q = /^(fix|check)/.test(o.id) ? items[o.id.replace(/fix|check/, '')] : null; if (q) roadie.yaw = Math.atan2(q.x - roadie.x, q.z - roadie.z); }
    roadie.x = clamp(roadie.x, -10.3, 10.3); roadie.z = clamp(roadie.z, -4.2, 2.65); for (const k of KINDS) { const it = items[k]; if (it.placed) push(it.x, it.z, k === 'vocals' ? 0.3 : 0.62); } if (Math.abs(roadie.x) < 2 && roadie.z < -2.45) { if (roadie.z > -2.85) roadie.z = -2.45; else roadie.x = 2 * Math.sign(roadie.x || 1); } push(-7.1, 2.2, 0.5); if (m !== 'setup') for (const k of STEMK) if (items[k].has) push(band[k].x, band[k].z, 0.42);
    S.moveT = mag > 0.12 ? 0 : (S.moveT || 0) + dt; st.reach = holding; st.carry = c?.kind === 'item'; st.plug = c?.kind === 'plug'; st.cased = st.crouch && !holding && S.moveT > 0.28; if (st.speed > 0.6 && (S.stepT -= dt * st.speed) <= 0) { S.stepT = 1.5; sound.step(st.crouch); } if (st.cased && !S.wasCased) sound.drop(); S.wasCased = st.cased;
    if (c?.kind === 'item') { c.it.x = roadie.x + Math.sin(roadie.yaw) * 0.62; c.it.z = roadie.z + Math.cos(roadie.yaw) * 0.62; c.it.y += (0.42 - c.it.y) * Math.min(1, dt * 12); }
  } else if (S.throwT > 0) { S.throwT -= dt; S.opt = null; if (S.throwT > 1.6) { roadie.x += ((roadie.x < 0 ? -9.4 : 9.4) - roadie.x) * Math.min(1, dt * 3); roadie.yaw += dt * 14; } st.scared = true; } else S.opt = null;
  roadie.update(dt, S.t, st);

  if (m === 'setup' && (S.clock -= dt) <= 0) doors(); if (m === 'doors') { const b = 60 / Math.max(60, Math.min(180, song.bpm)); const n = Math.floor((S.walk0 - S.walkOn - 0.9) / 1.25); if (n > S.lineN && n < S.line.length) { S.lineN = n; const k = S.line[n]; k === 'vocals' ? sound.oneTwo() : sound.clip(k, 1); caption(k === 'vocals' ? 'Check. One, two.' : k === 'other' ? 'OTHER' : `${cast[k].name}, ${GEAR[k].short.toLowerCase()}`, 1.2, true); } if (S.sticks && S.walkOn - dt < S.sticks * b) { S.sticks--; if (items.drums.has) sound.sticks(0); } if ((S.walkOn -= dt) <= 0) startShow(); }
  if (m === 'setup' && S.clock < 10 && Math.ceil(S.clock) !== S.tick) { S.tick = Math.ceil(S.clock); sound.tone(880, 0.06, 'square', 0.05); input.bump(0, 0.4, 60); }

  // Gear.
  let fizz = 0, deadNow = 0, ill = null; for (const k of KINDS) { const it = items[k], f = it.fault, me = it.mesh; if (!it.has) { it.cable.hide(); continue; } if (S.carry?.it !== it || S.carry.kind !== 'item') it.y += (0 - it.y) * Math.min(1, dt * 14); if (f && !f.hidden && f.warn > 0 && m === 'show') { f.warn -= dt; fizz = 1; if (Math.random() < dt * 7) spark(it.x + (Math.random() - 0.5) * 0.6, me.top * 0.7, it.z + 0.35); } if (f?.smoke && Math.random() < dt * 9) puff(it.x + (Math.random() - 0.5) * 0.5, me.top, it.z);
    const how = sick(it), quiet = !desk && !S.watch && m === 'show', ok = quiet && it.strip !== null && !strips[it.strip].tripped ? true : works(it), warn = !quiet && f && !f.hidden && (f.warn > 0 || (how && how !== 'cut')), c = !it.placed || it.strip === null ? 0x333333 : warn ? (S.t * 8 % 2 < 1 ? 0xffb020 : 0x553300) : ok ? (it.checked || m !== 'setup' ? 0x3dff7a : 0xffb020) : 0xff2a2a; me.light.material.color.setHex(c); me.halo.material.color.setHex(c); me.halo.material.opacity = c === 0x333333 ? 0 : 0.7; me.position.set(it.x, it.y, it.z); me.rotation.y = it.placed ? (k === 'guitar' ? -0.2 : k === 'bass' ? 0.2 : 0) : S.carry?.it === it ? roadie.yaw : 0.4;
    if (k === 'vocals') { it.tilt += ((f?.droop ? 0.35 + (4 - Math.max(0, f.warn)) * 0.17 : 0) - it.tilt) * Math.min(1, dt * 4); me.stand.rotation.x = it.tilt; } if (k === 'other') { const op = it.placed && band.other.there ? -1.9 : 0; me.lid.rotation.x += (op - me.lid.rotation.x) * Math.min(1, dt * 5); } if (k === 'wind') { S.wind = (S.wind || 0) + ((m === 'title' ? 0.7 : ok ? 1 : 0) - (S.wind || 0)) * Math.min(1, dt * 1.6); me.blades.rotation.z += dt * S.wind * 26; }
    if (it.placed) { const a = va.set(it.x, k === 'vocals' ? 0.06 : 0.16, it.z - (k === 'vocals' || k === 'wind' ? 0.1 : 0.3)); if (it.strip !== null) { const s = strips[it.strip]; it.cable.set(a, vb.set(s.x - 0.4 + KINDS.indexOf(k) * 0.13, 0.24, s.z)); } else if (it.plug === 'hand') it.cable.set(a, vb.set(roadie.x + Math.sin(roadie.yaw) * 0.4, 0.85, roadie.z + Math.cos(roadie.yaw) * 0.4), true); else if (it.plug === 'floor') it.cable.set(a, vb.set(it.px, 0.07, it.pz)); else it.cable.set(a, vb.set(it.x + 0.6, 0.07, it.z + 0.1)); } else it.cable.hide();
    if (k !== 'wind') { sound.health(k, how); if (m === 'show' && how) ill = k; if (m === 'show' && how && sound.active(k, S.song)) { S.dead[k] += dt * COST[how]; deadNow += COST[how] * it.d.w * (sec === 'Solo' && k === 'guitar' ? 1.7 : 1); } } }
  for (const s of strips) { const c = s.tripped ? 0xff2020 : s.load > CAP ? (S.t * 6 % 2 < 1 ? 0xff7a2a : 0xff2a2a) : 0xff7a2a; s.mesh.lamp.material.color.setHex(s.tripped ? 0x330000 : c); s.mesh.halo.material.opacity = s.tripped ? 0 : 0.6; if (m === 'show' && s.load > CAP && !s.tripped && s.retrip > 0 && (s.retrip -= dt) <= 0) trip(s); if (m === 'show' && s.tripped) S.power += dt; }

  if (S.watch) { deadNow = 0; ill = null; S.ego = 85; }

  // The show.
  let expo = 0; const onStage = Math.abs(roadie.x) < 6.1, spots = lights(dt, sec, big, pulse, m, beat); let boo = 0;
  if (m === 'show') {
    while (S.order[0] && S.order[0].t <= S.song) trouble(S.order.shift()); if (!ill && !S.watch && !S.storm && !S.ending && S.song >= S.due && S.song < song.len - 10) breakOne(); S.badT = ill ? S.badT + dt : 0;
    if (ill && !desk && !S.hinted && S.badT > 9 && capHint()) { S.hinted = true; caption(`Sound desk: “${line(HINT[sick(items[ill])]?.[ill] || HINT.cut[ill])}”`, 4.5); }
    S.deadT = deadNow ? S.deadT + dt : Math.max(0, S.deadT - dt * 3); S.dead1 = deadNow; S.credit = deadNow ? 0 : Math.max(0, S.credit - dt);
    if (deadNow) ego(-Math.min(3.6, 2.7 * deadNow * (big ? 1.25 : 1)) * (S.song < 12 ? 0.5 : 1) * clamp(S.deadT / 5, 0.1, 1) * dt); else ego((S.ego < 70 ? 1.3 : 0.45) * dt);
    boo = S.storm ? 1 : S.deadT > 6 ? clamp(0.2 + deadNow * 0.45, 0, 1) : 0; if (boo && !S.ending0 && (S.boos -= dt) <= 0) { S.boos = 1.5 - boo * 0.7; sound.boo(); toast(one(HECKLE), 'boo', [(Math.random() - 0.5) * 11, 4.6], 0.6); } if ((S.storm || (boo && S.ego < 45)) && (S.lobT -= dt) <= 0) { S.lobT = 0.75; lob(); }
    if (S.lineT > 0) S.lineT -= dt; if (S.next && S.lineT <= 0) { const k = S.next; S.next = null; if (k === 'power' ? strips.some(s => s.tripped) : sick(items[k])) blame(k); } S.goatT = Math.max(0, S.goatT - dt);
    if (!works(items.wind) && big && !S.egoHit[Math.floor(S.song / 18)]) { S.egoHit[Math.floor(S.song / 18)] = 1; ego(-5); if (capT <= 0 || $('caption').classList.contains('lyric')) say('Where is my wind?'); }
    // He turns round when he needs somebody to blame, which is more often when something is broken.
    S.lookT -= dt * (deadNow ? 1.5 : 1); if (S.look <= 0 && S.lookT <= 0.9 && !S.warnLook) { S.warnLook = 1; toast(`${cast.vocals.short} is turning round`, true, [band.vocals.x, band.vocals.z]); input.bump(0, 0.6, 200); } if (S.lookT <= 0 && S.look <= 0) { S.look = 2.1; S.lookT = 13 + Math.random() * 6; S.warnLook = 0; } S.look = Math.max(0, S.look - dt);
    const hid = st.cased || S.throwT > 0, back = roadie.z < -3.35 || KINDS.some(k => (k === 'guitar' || k === 'bass') && items[k].placed && Math.abs(items[k].x - roadie.x) < 0.75 && roadie.z < items[k].z - 0.2);
    S.inPool = false; if (onStage && !hid && !S.blackout) { S.inPool = spots.some(p => Math.hypot(p.x - roadie.x, p.z - roadie.z) < p.r); expo = (S.inPool ? 36 : back ? 0 : 5) * (st.crouch ? 0.42 : 1); if (S.look > 0 && !back) expo += 32 * (st.crouch ? 0.7 : 1); }
    S.seen = clamp(S.seen + (expo ? expo : onStage ? (hid ? -16 : -8) : -24) * dt, 0, 100); if (S.seen >= 100) removed();
    if (!song.custom) { const lyr = capT <= 0 || $('caption').classList.contains('lyric'), l = LYRICS.find(q => S.song >= q.t - 0.1 && S.song < q.end); if (l && lyr) caption(works(items.vocals) ? l.text : '…', 0.3, true); }
    if (S.ego <= 0 && !S.storm) { S.storm = true; S.ending = 5; sound.fadeOut(1.2); caption(line('{R} has left the building. {He} {is} outside. It is raining.'), 6); input.bump(1, 1, 800); } if (!S.storm && S.song > song.len - 0.3 && !S.ending) { S.ending = 4.2; S.credit = 5; sound.fadeOut(0.6); say('I’d like to thank everybody. Me.', 5); } if (S.ending && (S.ending -= dt) <= 0) { if (S.watch) return toTitle(); finish(); }
  }
  const cheer = m === 'show' ? (S.storm ? 0 : S.ego / 100 * (S.ending ? 1 : 0.3 + (big ? 0.15 : 0) + (S.credit > 0 ? 0.35 : 0)) * (1 - boo * 0.7)) : m === 'doors' ? 0.4 : 0; if (m !== 'title' && S.mode !== 'review') sound.room(cheer, boo * 0.8, fizz, S.carry?.kind === 'plug' && S.carry.it.kind === 'guitar' ? 1 : 0); sound.wings(m === 'show' && !onStage && !S.watch); if (m === 'show') sound.near(roadie.x, roadie.z, onStage, items);
  for (const q of toms) if (q.k < 1.6) { q.k += dt * 1.25; if (q.k < 1) { q.position.lerpVectors(q.a, q.b, q.k); q.position.y += Math.sin(q.k * Math.PI) * 2.1; q.scale.setScalar(1); q.hit = false; } else { if (!q.hit) { q.hit = true; S.toms++; S.splat = 0.7; sound.splat(); for (let i = 0; i < 3; i++) puff(q.b.x, q.b.y, q.b.z + 0.1, 0xd8321e); } q.scale.set(1.8, 1.8 - (q.k - 1), 0.4); q.position.y = q.b.y - (q.k - 1) * 1.1; } if (q.k >= 1.6) q.visible = false; } S.splat = Math.max(0, (S.splat || 0) - dt);

  // Nerves: the pad's heart speeds up as the big moment comes and something is still broken.
  if (playing && !S.watch) { const left = moment ? moment.t - S.song : 9, fear = m === 'show' ? clamp(S.seen / 90 + (deadNow ? 0.45 : 0) + (left < 8 && (deadNow || fizz) ? 0.4 : 0), 0, 1) : m === 'setup' && S.clock < 12 ? 0.35 : 0, q = S.t * (6 + fear * 7), hb = Math.max(0, Math.sin(q)) ** 8 + Math.max(0, Math.sin(q - 0.8)) ** 8 * 0.6; input.rumble(fear * 0.65 * hb + (S.look > 0 && onStage ? 0.25 : 0), (S.inPool ? 0.45 : 0) + fizz * 0.25 + (S.hold > 0 ? 0.2 : 0)); }
  bandStep(dt, beat, pulse, sec, big); crowdStep(beat, m, boo); W.kit.cymbals.forEach((c, i) => { c.rotation.z = m === 'show' && works(items.drums) ? Math.sin(S.t * 19 + i) * 0.09 * pulse : 0; });
  for (const p of puffs) { p.life -= dt * 0.7; p.position.y += dt * 0.9; p.position.x += p.vx * dt; p.scale.setScalar(2.6 - p.life * 1.6); p.material.opacity = Math.max(0, p.life * 0.5); } for (let i = puffs.length; i--;) if (puffs[i].life <= 0) { scene.remove(puffs[i]); puffs[i].material.dispose(); puffs.splice(i, 1); } for (const s of sparks) { s.life -= dt; s.v.y -= 9 * dt; s.position.addScaledVector(s.v, dt); s.material.opacity = Math.max(0, s.life * 2.2); } S.shake = Math.max(0, S.shake - dt * 2);
}
const va = new THREE.Vector3(), vb = new THREE.Vector3();
const capHint = () => capT <= 0 || $('caption').classList.contains('lyric');
function push(x, z, r) { const dx = roadie.x - x, dz = roadie.z - z, d = Math.hypot(dx, dz) || 0.01; if (d < r) { roadie.x = x + dx / d * r; roadie.z = z + dz / d * r; } }

// ---------- Just watching ----------
// The band plays, nothing breaks by itself, and you may pull anybody's plug. No score.
function watching(on) { S.watch = on; document.body.toggleAttribute('data-watch', on); }
function watch() {
  sound.start(); if (!sound.song) { S.pending = 'watch'; $('watch').textContent = 'The band is still tuning…'; return; } S.pending = null; sound.setOther(otherNow()); reset(true); $('title').hidden = $('review').hidden = true; input.clear(); document.activeElement?.blur?.(); document.body.dataset.mode = 'play'; timeline(); watching(true); // no new band here: you chose this one on the title screen
  for (const k of KINDS) { items[k].fault = null; items[k].checked = true; } for (const k of STEMK) { band[k].x = band[k].hx; band[k].z = band[k].hz; } loads(); S.order = []; startShow(); S.due = S.lookT = 1e9; S.next = null; S.snap = true; S.pick = null; S.pickT = 0; roadie.x = -30;
  caption(input.device === 'touch' ? 'Tap a player to pull their plug. Tap again to put it back.' : input.device === 'pad' ? 'Pick a player with the stick. A pulls their plug.' : 'Click a player to pull their plug. Click again to put it back.', 6);
}
const whoIs = k => k === 'other' ? 'OTHER' : `${cast[k].short} (${GEAR[k].short.toLowerCase()})`;
const onNow = () => PLAYERS.filter(k => items[k].has).sort((a, b) => band[a].x - band[b].x);
function pull(k) {
  const it = items[k], out = !it.fault; it.fault = out ? { sound: 'cut', name: FOUND.cut, fix: FIX.cut, hidden: false, warn: 0 } : null; S.pick = k; S.pickT = 2.5; const p = band[k];
  if (out) { sound.pop(); spark(it.x, it.mesh.top || 1, it.z + 0.3); } else sound.thunk(); input.bump(0.7, 0.4, 140); toast(`${whoIs(k)} is ${out ? 'out' : 'back'}`, out, [p.x, p.z]);
}
function watchStep(dt) {
  S.pickT = Math.max(0, S.pickT - dt); const s = input.x > 0.5 ? 1 : input.x < -0.5 ? -1 : 0, all = onNow();
  if (s && s !== S.pickS) { const i = all.indexOf(S.pick); S.pick = all[i < 0 ? (s > 0 ? 0 : all.length - 1) : (i + s + all.length) % all.length]; S.pickT = 4; } S.pickS = s; if (input.take('use') && S.pick) pull(S.pick);
}
function playerAt(x, y) { let best = null, bd = Math.max(56, innerHeight * 0.13); for (const k of onNow()) { const p = band[k], q = screen(tmp.set(p.x, p.pos.y + 1.1, p.z)), d = Math.hypot(q.x - x, (q.y - y) * 0.6); if (d < bd) { bd = d; best = k; } } return best; }
$('view').addEventListener('pointerdown', e => { if (!S.watch || S.paused) return; const k = playerAt(e.clientX, e.clientY); if (k) pull(k); });
$('view').addEventListener('pointermove', e => { if (!S.watch || e.pointerType !== 'mouse') return; const k = playerAt(e.clientX, e.clientY); $('view').style.cursor = k ? 'pointer' : ''; if (k) { S.pick = k; S.pickT = 1.2; } });
function pickHud() { const pr = $('prompt'), k = S.pickT > 0 && input.device !== 'touch' && S.pick; pr.hidden = !k; $('tip').hidden = true; if (!k) return; pr.classList.remove('warn'); pr.classList.add('quiet'); put(pr.children[0], key('use')); put(pr.children[1], `${items[k].fault ? 'Plug in' : 'Unplug'}: ${whoIs(k)}`); pr.style.setProperty('--p', 0); const p = band[k], q = screen(tmp.set(p.x, p.pos.y + 2.1, p.z)); pr.style.left = clamp(q.x, 130, innerWidth - 130) + 'px'; pr.style.top = clamp(q.y, 70, innerHeight - 90) + 'px'; }

// ---------- Lights ----------
const LOOK = { Verse: [0xff2f6e, 0x3a4dff, 0.55], Build: [0xffffff, 0xff2f6e, 0.75], Chorus: [0xffa01e, 0xff2f6e, 1], Solo: [0x2a7bff, 0x20d6d0, 0.8], Break: [0xff3322, 0xff3322, 0.7], Intro: [0x7a3cff, 0xff2f6e, 0.7], End: [0xffa01e, 0xffffff, 1], 'Big bit': [0xffa01e, 0xff2f6e, 1], 'Quiet bit': [0x3a4dff, 0xff2f6e, 0.55], Start: [0x7a3cff, 0x3a4dff, 0.6] };
const WHITE = new THREE.Color(0xffffff), tmp = new THREE.Vector3(); let show = 0;
// Just watching: every player has a lamp of their own, and it is as bright as they are loud.
const TINT = { vocals: 0xffe2a8, drums: 0xff5a2a, bass: 0x3a5cff, guitar: 0xff2f6e, keys: 0x20d6d0, other: 0x9a4cff }, glowing = {}; 
function stemLights(P) {
  const here = PLAYERS.filter(k => items[k].has).sort((a, b) => band[a].hx - band[b].hx);
  for (const k of here) { const v = works(items[k]) ? sound.meter(k) : 0; glowing[k] = Math.max(v, (glowing[k] || 0) * 0.86); }
  W.pars.forEach((b, i) => { const k = here[i]; if (!k) return b.aim(b.from.x, 0, -1.3, 0); const p = band[k]; b.aim(p.x, 0, p.z, Math.min(1, P * 2) * (0.04 + glowing[k] * 1.1), TINT[k]); });
}
function lights(dt, sec, big, pulse, m, beat) {
  const live = m === 'show' || m === 'title' || m === 'review', [c1, c2, p0] = LOOK[sec] || LOOK.Verse, t = m === 'show' ? S.song : S.t; const goal = live ? 1 : m === 'doors' ? 0.25 : 0; show += (goal - show) * Math.min(1, dt * (m === 'doors' ? 1 : 4)); const dark = S.blackout ? 0.02 : 1, P = show * dark * p0;
  W.dock.visible = !live || m === 'show'; W.hemi.intensity = 1.5 - show * 1.12; W.work.intensity = (1 - show) * (m === 'doors' ? 1.2 : 2.8); W.wing.forEach(l => { l.intensity = 5 + show * 12; }); W.drop.material.color.setHex(live ? c2 : 0x555555).multiplyScalar(live ? (0.5 + pulse * 0.5) * dark + 0.03 : 1);
  const sp = big ? 1.5 : sec === 'Break' ? 0.4 : 0.8, targets = [[-2.9 + Math.sin(t * 0.62 * sp) * 2.7, -0.9 + Math.cos(t * 0.47 * sp) * 1.6], [Math.sin(t * 0.5 * sp + 2) * 3.8, 0.9 + Math.cos(t * 0.71 * sp) * 0.9], [2.9 + Math.sin(t * 0.55 * sp + 4) * 2.7, -0.9 + Math.sin(t * 0.43 * sp + 1) * 1.6]];
  W.movers.forEach((q, i) => { const k = Math.min(1, dt * 5); q.x += (targets[i][0] - q.x) * k; q.z += (targets[i][1] - q.z) * k; const col = i === 1 ? c2 : c1; q.b.aim(q.x, 0, q.z, P * 0.95, col); q.l.target.position.set(q.x, 0, q.z); q.l.color.setHex(col).lerp(WHITE, 0.45); q.l.intensity = 260 * P; });
  const star = sec === 'Solo' && items.guitar.has ? band.guitar : items.vocals.has ? band.vocals : band[STEMK.find(k => items[k].has)]; W.follow.target.position.lerp(tmp.set(star.x, 1, star.z), Math.min(1, dt * 4)); W.follow.intensity = 300 * show * (S.blackout ? 0 : 1); W.wash.forEach((l, i) => { l.color.setHex(i ? c1 : c2); l.intensity = 150 * P * (0.65 + pulse * 0.5); });
  W.pars.forEach((b, i) => { const on = big ? 0.55 + pulse * 0.6 : sec === 'Build' ? (Math.floor(beat) % 2 === i % 2 ? pulse : 0.05) : 0.32 + pulse * 0.2; b.aim(b.from.x * (big ? 1.15 + Math.sin(beat * 0.39 + i) * 0.25 : 1), 0, -1.3 + (big ? Math.sin(beat * 0.39) * 0.7 : 0), P * on * 0.55, i % 2 ? c1 : c2); }); W.haze.forEach((h, i) => { h.position.x = -8 + ((i * 2.4 + S.t * 0.12) % 17); h.material.color.setHex(i % 2 ? c1 : c2); h.material.opacity = 0.05 * P * (0.7 + pulse * 0.4) + 0.004; });
  if (S.watch) stemLights(P);
  return [...W.movers.map(q => ({ x: q.x, z: q.z, r: q.r })), { x: W.follow.target.position.x, z: W.follow.target.position.z, r: 1.45 }];
}

// ---------- The talent ----------
function bandStep(dt, beat, pulse, sec, big) {
  const m = S.mode, t = S.t, posed = m === 'title' || m === 'review', on = m === 'show' || posed; band.wave(t, S.wind || 0);
  for (const k of STEMK) { const p = band[k], it = items[k], ok = posed || works(it) || (!desk && !S.watch && m === 'show' && k !== 'vocals'), gone = m === 'setup'; p.root.visible = it.has && !gone; if (!it.has || gone) continue; const off = k === 'vocals' && S.storm, hx = off ? 9.6 : p.hx + (k === 'vocals' && on ? Math.sin(t * 0.33) * 0.35 : 0), hz = off ? 0.4 : p.hz; let moving = false;
    if (!gone) { const dx = hx - p.x, dz = hz - p.z, d = Math.hypot(dx, dz); if (d > 0.09) { const s = Math.min(d / dt, k === 'vocals' && m === 'show' && !off ? 1 : 2.7) * dt; p.x += dx / d * s; p.z += dz / d * s; if (d > 0.4) { moving = true; p.yaw = Math.atan2(dx, dz); p.walk(dt, 2.6); } } }
    if (posed) { p.x = p.hx; p.z = p.hz; moving = false; } p.there = !gone && !moving && !off; p.pos.set(p.x, k === 'drums' ? (p.z < -2.9 && Math.abs(p.x) < 1.7 ? 0.4 : 0) : 0, p.z);
    const bob = Math.abs(Math.sin(beat * Math.PI)) * 0.05, A = p.arms; if (!moving) { p.stand(beat * Math.PI, 0); p.hip = (k === 'drums' ? 0.66 : 0.87) - (on && ok && k !== 'other' ? bob : 0); p.yaw += ((k === 'guitar' ? -0.25 : k === 'bass' ? 0.2 : k === 'keys' ? 0.1 : k === 'other' ? -0.15 : 0) - p.yaw) * Math.min(1, dt * 7); if (k === 'drums') p.legs.forEach(l => l.to.set(l.s * 0.3, 0, 0.42)); }
    const lvl = m === 'show' && sound.song ? sound.active(k, S.song) : posed; p.head.rotation.set(on && ok && !moving ? Math.sin(beat * Math.PI * 2) * 0.13 : 0, 0, 0); p.lean = 0; p.mouth.scale.set(1, 1, 1);
    if (k === 'other') { const w = otherNow(); for (const a in p.axes) p.axes[a].visible = a === w && (posed || p.there); if (p.there) { p.head.rotation.set(0.06, 0, 0); other(p, A, w, t, beat, on && lvl, ok); p.pose(dt); continue; } }
    if (gone || moving) A.forEach((a, i) => a.to.set(a.s * 0.32, 0.72, Math.sin(p.phase + i * 3.14) * 0.15));
    else if (k === 'vocals') star(p, A, t, beat, big, lvl, ok);
    else if (on && !ok) { A.forEach(a => a.to.set(a.s * 0.5, 0.98 + Math.sin(t * 5) * 0.05, 0.25)); p.head.rotation.set(0.1, Math.sin(t * 2.4) * 0.7, 0.12); if (k === 'drums' && lvl) A.forEach((a, i) => a.to.set(a.s * 0.3, 1 + Math.max(0, Math.sin(beat * 6.28 + i * 3.14)) * 0.3, 0.4)); }
    else if (k === 'guitar' || k === 'bass') { const l = big || sec === 'Solo' ? 1 : 0.6; A[0].to.set(-0.26, 0.99 + Math.sin(beat * 12.57) * 0.06 * l * (lvl ? 1 : 0), 0.36); A[1].to.set(k === 'bass' ? 0.5 : 0.43, 1.14 + Math.sin(beat * 1.57) * 0.03, 0.36); p.lean = sec === 'Solo' && k === 'guitar' ? -0.32 : 0.06; if (k === 'bass') p.head.rotation.set(0, 0, 0); }
    else if (k === 'keys') A.forEach((a, i) => a.to.set(a.s * 0.24 + Math.sin(beat * 1.57) * 0.12, (1.08 + (lvl ? Math.max(0, Math.sin(beat * 6.28 + i * 3)) * 0.09 : 0)) / p.root.scale.x, 0.6)); else A.forEach((a, i) => a.to.set(i ? -0.12 : -0.05 + a.s * 0.28, 1.02 + Math.max(0, Math.sin(beat * (i ? 12.57 : 6.28) + i)) * (big ? 0.4 : 0.26), 0.36));
    p.pose(dt); }
}
// The star: sings, poses and has no idea what a cable is.
function star(p, A, t, beat, big, lvl, ok) {
  const m = S.mode, sing = m === 'title' || (lvl && ok && !S.storm);
  if (S.splat > 0) { A.forEach(a => a.to.set(a.s * 0.22, 1.5, 0.3)); p.lean = -0.35; p.head.rotation.set(-0.3, Math.sin(t * 30) * 0.3, 0); p.mouth.scale.y = 5; return; }
  if (S.look > 0) { p.yaw = Math.PI * 0.95 * (roadie.x < p.x ? -1 : 1); A[0].to.set(-0.34, 0.92, -0.04); A[1].to.set(0.3, 1.2, 0.5); return; }
  if (S.credit > 0) { const q = Math.min(1, S.credit); A.forEach(a => a.to.set(a.s * 0.52, 1.72 + Math.sin(t * 9) * 0.05, 0.05)); p.lean = -0.22 * q; p.head.rotation.x = -0.35; p.mouth.scale.set(2, 2.5, 1); return; }
  if (m === 'show' && !ok) { // flummoxed, in four acts
    const act = Math.floor(t / 1.35) % 4, u = (t / 1.35) % 1; if (act === 0) { const tap = Math.max(0, Math.sin(t * 15)); A[0].to.set(-0.05, 1.42 + tap * 0.1, 0.5); A[1].to.set(0.12, 1.2, 0.5); p.head.rotation.x = 0.3; if (tap > 0.96 && !S.tapd) { S.tapd = true; sound.tap(); } if (tap < 0.5) S.tapd = false; } else if (act === 1) { p.hip = 0.6; p.lean = 0.5; A[0].to.set(-0.1, 1.1, 0.55); A[1].to.set(0.14, 1.05, 0.55); p.head.rotation.set(-0.1, Math.sin(t * 3) * 0.4, 0.35); } else if (act === 2) { A.forEach(a => a.to.set(a.s * 0.55, 1.02 + Math.sin(u * 3.14) * 0.22, 0.2)); p.head.rotation.set(0, Math.sin(t * 6) * 0.35, 0.2); } else { A[0].to.set(-0.3, 0.9, 0.05); A[1].to.set(0.62, 1.35, 0.12); p.head.rotation.y = 1.0; p.mouth.scale.y = 1 + Math.abs(Math.sin(t * 13)) * 5; } return;
  }
  if (S.goatT > 0 && ok && S.goat) { const g = band[S.goat], w = Math.atan2(g.x - p.x, g.z - p.z); p.yaw += Math.atan2(Math.sin(w - p.yaw), Math.cos(w - p.yaw)) * 0.3; A[0].to.set(-0.3, 0.95, 0); A[1].to.set(0.08, 1.4, 0.7); p.lean = 0.14; p.mouth.scale.set(1.4, 1.5 + Math.abs(Math.sin(t * 15)) * 4, 1); return; }
  p.mouth.scale.set(1.1, sing ? 1.5 + Math.abs(Math.sin(t * 13)) * 3.6 : 1, 1);
  if (m === 'show' && S.dead1 && !sing) { const k = S.goat; if (k) p.head.rotation.y = Math.atan2(band[k].x - p.x, 1.4); A.forEach(a => a.to.set(a.s * 0.3, 0.94, 0.02)); return; }
  if (big || m !== 'show') { A[0].to.set(-0.08, 1.33, 0.36); A[1].to.set(0.52, 1.62 + Math.sin(beat * 3.14) * 0.09, 0.12); p.lean = -0.12; } else { A[0].to.set(-0.09, 1.3, 0.38); A[1].to.set(0.3, 1.12 + Math.sin(t * 1.7) * 0.12, 0.36); } if (items.vocals.fault?.droop) { p.hip = 0.62; p.lean = 0.35; }
}
function other(p, A, w, t, beat, play, ok) { // never smiles, never blinks, never explains
  const s = play ? Math.sin(beat * 1.5708) : 0, x = p.axes[w];
  if (!ok && S.mode === 'show') { A.forEach(a => a.to.set(a.s * 0.26, 0.8, 0.12)); p.head.rotation.x = 0.16; }
  if (w === 'accordion') { const o = 0.2 + (ok ? 0.05 + s * 0.05 : 0.03); x.a.position.x = -o; x.b.position.x = o; x.bel.scale.x = o / 0.19; A[0].to.set(-o - 0.12, 1.07, 0.36); A[1].to.set(o + 0.12, 1.07, 0.36); }
  else if (w === 'harmonica') { x.visible = ok; if (ok) A.forEach(a => a.to.set(a.s * 0.09, 1.63 + s * 0.02, 0.27)); }
  else if (w === 'theremin') { if (ok) { A[0].to.set(-0.34, 1.16 + s * 0.06, 0.42); A[1].to.set(0.36 + Math.sin(t * 7) * 0.025 * !!play, 1.32 + s * 0.12, 0.36); } }
  else { A[0].to.set(-0.18, 1.0 + (play ? Math.max(0, Math.sin(beat * 12.57)) * 0.05 : 0), 0.36); A[1].to.set(0.46, 1.16, 0.34); }
}
const mat = new THREE.Matrix4(); function crowdStep(beat, m, boo) { const n = m === 'setup' ? 0 : m === 'doors' ? 1 - S.walkOn / S.walk0 : 1, e = m === 'show' ? S.ego / 100 * (1 - boo * 0.8) : 0.7; W.crowd.forEach((c, i) => { const here = c.p < n * 1.02, j = Math.abs(Math.sin((beat + c.p * 0.16) * Math.PI)) * 0.2 * e, y = here ? -0.62 + c.h + j : -9; W.body.setMatrixAt(i, mat.makeTranslation(c.x, y, c.z)); W.headI.setMatrixAt(i, mat.makeTranslation(c.x + (boo ? Math.sin(S.t * 9 + i) * 0.05 * boo : 0), y + 0.72, c.z)); const u = c.up < (boo ? boo * 0.5 : (e - 0.45) * 0.8); W.armI.setMatrixAt(i, mat.makeTranslation(c.x + 0.24, u ? y + 0.85 + (boo ? Math.sin(S.t * 14 + i * 2) * 0.12 : 0) : y - 0.05, c.z)); }); W.body.instanceMatrix.needsUpdate = W.headI.instanceMatrix.needsUpdate = W.armI.instanceMatrix.needsUpdate = true; W.body.visible = W.headI.visible = W.armI.visible = m !== 'setup'; }

// ---------- Camera and HUD ----------
const cp = new THREE.Vector3(0, 5.6, 14.8), cl = new THREE.Vector3(0, 1.7, -1), lk = new THREE.Vector3(); function draw(dt) {
  const a = innerWidth / innerHeight; let p; if (S.watch) { const o = calm ? 0 : S.song * 0.11, wide = a > 1.05; cam.fov = wide ? 40 : 58; p = tmp.set(Math.sin(o) * 3.4, 2.5 + Math.sin(o * 0.7) * 0.7, wide ? 9.4 : 12.5); lk.set(Math.sin(o) * 0.9, 1.55, -1.2); }
  else if (S.mode === 'title' || S.mode === 'review') { const o = calm ? 0 : Math.sin(S.t * 0.14); if (a > 1.05) { p = tmp.set(-3.2 + o * 0.5, 1.7, 7.4); lk.set(-3.1, 2.25, -2); cam.fov = 47; } else { p = tmp.set(o * 0.4, 1.9, 8.4); lk.set(0, 3.6, -2); cam.fov = 62; } }
  else { cam.fov = clamp(2 * Math.atan(0.56 / a) * 57.3, 27, 47); const half = Math.tan(cam.fov / 114.6) * a * 15.2, x = clamp(roadie.x, -Math.max(0, 10.9 - half), Math.max(0, 10.9 - half)); p = tmp.set(x * 0.94, 5.9, 14.6); lk.set(x, a > 1.05 ? 1.0 : 0.7, -0.9); }
  const k = S.snap ? 1 : 1 - Math.exp(-dt * 4.5); S.snap = false; cp.lerp(p, k); cl.lerp(lk, k); cam.position.copy(cp); if (S.shake && !calm) cam.position.add(tmp.set(Math.sin(S.t * 83), Math.sin(S.t * 71), 0).multiplyScalar(S.shake * 0.09)); cam.aspect = a; cam.updateProjectionMatrix(); cam.lookAt(cl); renderer.render(scene, cam);
}
const chan = {}; $('desk').replaceChildren(...KINDS.map(k => { const e = document.createElement('div'); e.className = 'ch'; e.innerHTML = '<i></i><b></b><small></small>'; e.children[1].textContent = GEAR[k].short; chan[k] = e; return e; })); const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
function hud() {
  const m = S.mode; if (m === 'title' || m === 'review') return; const c = Math.max(0, S.clock); $('clock').hidden = m !== 'setup'; const cs = Math.ceil(c); put($('clock').firstElementChild, `${Math.floor(cs / 60)}:${String(cs % 60).padStart(2, '0')}`); $('clock').classList.toggle('late', c < 15); $('bars').hidden = m === 'setup';
  $('egoBar').style.width = S.ego + '%'; $('egoBar').classList.toggle('low', S.ego < 30); $('seenBar').style.width = S.seen + '%'; $('seenRow').classList.toggle('hot', S.seen > 60 || (S.look > 0 && Math.abs(roadie.x) < 6.1));
  const bare = (!desk || S.watch) && m !== 'setup'; if ($('desk').hidden !== bare) { $('desk').hidden = bare; $('hud').classList.toggle('bare', bare); }
  for (const k in chan) { const it = items[k], f = it.fault, warn = f && !f.hidden && (f.warn > 0 || (sick(it) && works(it))); chan[k].hidden = !it.has; if (!it.has) continue; const [cls, txt] = !it.placed ? [m === 'setup' ? 'off' : 'dead', m === 'setup' ? 'in dock' : 'missing'] : it.strip === null ? [m === 'setup' ? 'off' : 'dead', 'unplugged'] : strips[it.strip].tripped ? ['dead', 'no power'] : warn ? ['warn', f.name] : f && !f.hidden ? ['dead', f.name] : !it.checked && m === 'setup' ? ['warn', 'unchecked'] : ['ok', k === 'wind' ? 'blowing' : 'working']; if (chan[k].dataset.s !== cls) chan[k].dataset.s = cls; put(chan[k].lastElementChild, txt); }
  if (S.watch) { pickHud(); $('head').style.left = clamp(S.song / sound.song.len, 0, 1) * 100 + '%'; return; }
  const o = S.opt, pr = $('prompt'); pr.hidden = !o || S.throwT > 0; if (o) { pr.classList.toggle('quiet', !!o.quiet); pr.classList.toggle('warn', !!o.warn); put(pr.children[0], (o.hold ? 'Hold ' : '') + key('use')); put(pr.children[1], o.text); pr.style.setProperty('--p', o.hold ? S.hold / o.hold : 0); const q = screen(tmp.set(roadie.x, 2.35, roadie.z)); pr.style.left = clamp(q.x, 130, innerWidth - 130) + 'px'; pr.style.top = clamp(q.y, 120, innerHeight - 190) + 'px'; }
  let tip = ''; if (m === 'show') { const on = Math.abs(roadie.x) < 6.1; tip = S.look > 0 && on ? `Freeze! Hold ${key('crouch')} and stand still to be a flight case` : S.blackout ? 'Lights are down. Go!' : S.inPool ? 'You are in the light' : S.song < 7 && !on ? `Hold ${key('crouch')} and stand still, and you are a flight case` : S.past.length < 4 && S.carry?.kind === 'plug' ? 'Run it to the power strip at the side of the stage' : !desk && S.past.length === 1 && S.badT > 0 ? `Something broke. Listen for it, then hold ${key('use')} at that amp` : !desk && S.past.length === 2 && S.badT > 2.4 && S.goatT > 0 ? `${cast.vocals.short} is always wrong about whose fault it is` : ''; } else if (m === 'setup' && S.clock > 55) tip = `Each power strip takes ${CAP}. ` + KINDS.filter(k => items[k].has).map(k => `${GEAR[k].short} ${GEAR[k].load}`).join(', '); else if (m === 'setup' && !S.rung && KINDS.every(k => !items[k].has || (works(items[k]) && items[k].checked && !items[k].fault))) tip = 'All done. Ring the bell in the left wing to open early'; $('tip').hidden = !tip; put($('tip'), tip); if (m === 'show') $('head').style.left = clamp(S.song / sound.song.len, 0, 1) * 100 + '%';
}
function timeline() { const s = sound.song; $('segs').replaceChildren(...s.sections.map(q => { const e = document.createElement('div'); e.style.width = (q.end - q.t) / s.len * 100 + '%'; e.className = /Chorus|Big/.test(q.name) ? 'big' : /Solo/.test(q.name) ? 'solo' : ''; e.textContent = q.name; return e; })); }

// ---------- The morning after ----------
function finish() {
  S.mode = 'review'; sound.stop(); sound.room(0, 0, 0, 0); document.body.dataset.mode = 'review'; $('review').hidden = false; S.revT = S.t; caption(''); input.clear();
  const worst = STEMK.map(k => [k, S.dead[k] * GEAR[k].w]).sort((a, b) => b[1] - a[1])[0], kind = S.storm ? 'booed' : S.thrown ? 'thrown' : S.power > 5 ? 'power' : worst[1] > 2.2 ? worst[0] : 'none', [h, sub] = REVIEWS[kind], n = Math.round(S.dead[kind] || 0), put1 = s => line(s).replace('%s', n), stars = clamp(Math.round(S.ego / 20), 1, 5); $('rHead').textContent = put1(h); $('rSub').textContent = put1(sub); const on = one(['guitar', 'bass', 'drums', 'keys'].filter(k => items[k].has)); $('rAlso').textContent = on ? `On ${GEAR[on].short.toLowerCase()} was ${cast[on].name}, who ${cast[on].who}.` : ''; S.roll = true; $('rStars').textContent = `Band ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}. Crew: not mentioned.`; $('rSong').textContent = sound.song.custom ? `${cast.band.name} played your song` : `${cast.band.name} played “${NAMES.song}”`;
  const quiet = Math.round(STEMK.reduce((a, k) => a + S.dead[k], 0)), lines = [['Fee for the evening', 60], ['Parking', -35], ['Van diesel', -20], S.thrown && [`Being seen, ${S.thrown} ×`, -8 * S.thrown], S.tripped && [`Electricity, spilled, ${S.tripped} ×`, -6 * S.tripped], quiet && [`Silence, ${quiet} s`, -quiet * 0.25], S.toms && [`Tomato removal, ${S.toms} ×`, -1.5 * S.toms], !works(items.wind) && [`${cast.vocals.short}’s ${cast.vocals.flies}, distress`, -10], [`Crew sandwich (eaten by ${cast.vocals.short})`, -4.5]].filter(Boolean), sum = lines.reduce((a, l) => a + l[1], 0), fmt = v => (v < 0 ? '−' : '') + '€' + Math.abs(v).toFixed(2);
  $('slip').replaceChildren(...[...lines, [sum < 0 ? 'You owe the band' : 'You take home', Math.abs(sum)]].map(([a, b], i, all) => { const r = document.createElement('div'); if (i === all.length - 1) r.className = 'sum'; const x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = fmt(b); r.append(x, y); return r; })); const f = S.fixes + S.saves; $('rNote').textContent = `${S.found ? `Your ears: right first time ${S.first} of ${S.found}. ` : ''}${f ? `You fixed ${f} ${f === 1 ? 'thing' : 'things'}${S.saves ? `, ${S.saves} before anyone noticed` : ''}.` : 'You fixed nothing, bravely.'} ${line('{R} would like it known that {he} did it all {himself}.')}`; $('again').focus({ preventScroll: true }); if (otherPick === 'random') rollOther();
}

// ---------- Buttons ----------
$('start').onclick = () => begin('show'); $('skip').onclick = () => begin('setup'); $('watch').onclick = watch; $('reroll').onclick = () => meet(rollCast(cast)); $('again').onclick = () => begin('show'); $('again2').onclick = () => begin('setup');
function setDesk(on) { desk = on; document.querySelectorAll('.deskBtn').forEach(b => { b.textContent = `Desk: ${on ? 'on, it tells you what broke' : 'off, use your ears'}`; b.setAttribute('aria-pressed', on); }); }
document.querySelectorAll('.deskBtn').forEach(b => { b.onclick = () => setDesk(!desk); }); setDesk(false);
function pause(on) { if (!['setup', 'doors', 'show'].includes(S.mode)) return; S.paused = on; $('pause').hidden = !on; sound.hold(on); if (on) $('resume').focus(); else { document.activeElement?.blur?.(); input.clear(); } }
$('pauseBtn').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('quit').onclick = () => { pause(false); toTitle(); }; $('mute').onclick = e => { sound.mute(!sound.muted); e.target.textContent = sound.muted ? 'Sound: off' : 'Sound: on'; }; $('rumble').onclick = e => { input.rumbleOn = !input.rumbleOn; e.target.textContent = `Rumble: ${input.rumbleOn ? 'on' : 'off'}`; if (input.rumbleOn) input.bump(0.8, 0.5, 250); };
function toTitle() { reset(true); S.roll ? meet(rollCast(cast)) : tonight(); S.mode = 'title'; sound.room(0, 0, 0, 0); $('title').hidden = false; $('review').hidden = true; document.body.dataset.mode = 'title'; S.snap = true; } $('toTitle').onclick = toTitle;
$('otherBtn').onclick = () => { const o = ['random', ...OTHERS]; otherPick = o[(o.indexOf(otherPick) + 1) % o.length]; sound.hint = null; if (otherPick === 'random') rollOther(); else sound.setOther(otherPick); otherText(); }; const otherText = () => { $('otherBtn').textContent = `OTHER plays: ${sound.hint || (otherPick === 'random' ? 'whatever is in the case' : otherPick)}`; }; otherText();
const OWN = $('ownNote').textContent; async function own(fs) { if (!fs.length) return; const n = $('ownNote'); n.textContent = 'Listening to your song…'; await new Promise(r => setTimeout(r, 40)); try { const r = await sound.load(fs), nm = a => a.map(k => GEAR[k].short.toLowerCase()).join(', '); sound.hint = r.hint; otherText(); n.textContent = `On stage: ${nm(r.names)}. About ${Math.round(r.song.bpm)} beats a minute, ${r.song.moments.length} big moments to ruin.${r.home.length ? ` Silent, so staying home: ${nm(r.home)}.` : ''}${r.bad.length ? ` Skipped ${r.bad.join(', ')}.` : ''}`; $('ownOff').hidden = false; toTitle(); } catch (x) { n.textContent = x.message; } }
$('own').onclick = () => $('files').click(); $('files').onchange = e => { const f = [...e.target.files]; e.target.value = ''; own(f); }; $('ownOff').onclick = () => { sound.ownAgain(); sound.hint = null; otherText(); $('ownOff').hidden = true; $('ownNote').textContent = OWN; toTitle(); };
addEventListener('dragover', e => { e.preventDefault(); $('ownBox').classList.add('over'); }); addEventListener('dragleave', () => $('ownBox').classList.remove('over')); addEventListener('drop', e => { e.preventDefault(); $('ownBox').classList.remove('over'); if (S.mode === 'title') own([...(e.dataTransfer?.files || [])]); });
input.bindTouch($('zone'), $('knob'), [...document.querySelectorAll('#acts button')]); for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => sound.start(), { passive: true });
function device() { document.body.dataset.device = input.device; $('padstate').textContent = input.pad ? (input.canRumble ? 'Controller connected, with rumble.' : 'Controller connected. This browser gives no rumble; Chrome or Edge does.') : input.blocked ? 'This viewer blocks controllers. Open the standalone file in Chrome or Edge to use one.' : input.device === 'touch' ? 'Best with a controller. On a phone, turn it sideways.' : 'Press any button on your controller to connect it.'; } input.onDevice = device; let lastPad = null;
const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(innerWidth, innerHeight, false); }; addEventListener('resize', resize); resize(); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
sound.onProgress = p => { if (S.pending) $('start').textContent = `The band is still tuning… ${Math.round(p * 100)}%`; };
sound.rehearse().then(() => { $('start').textContent = 'Start the show'; $('watch').textContent = 'Just watch the band'; if (S.pending) S.pending === 'watch' ? watch() : begin(S.pending); }, () => { $('start').textContent = 'The song did not load. Try again'; $('start').onclick = () => location.reload(); });

meet(cast); toTitle(); device(); $('load').hidden = true; let last = performance.now();
function tick(dt) {
  input.update(); if (!!input.pad !== lastPad) { lastPad = !!input.pad; device(); } const pad = input.device === 'pad', m = S.mode, rev = m === 'review' && S.t - S.revT > 1.2 && pad;
  if (m === 'title' && (input.take('start') || (pad && input.take('use')))) begin('show'); else if (m === 'title' && pad && input.take('skip')) begin('setup'); else if (m === 'title' && pad && input.take('crouch')) meet(rollCast(cast)); else if (rev && input.take('use')) begin('show'); else if (rev && input.take('skip')) begin('setup'); else if (m !== 'title' && m !== 'review' && input.take('start')) pause(!S.paused); else if (S.paused && pad && input.take('use')) pause(false);
  if (!S.paused) step(dt); draw(dt); hud(); if (S.mode === 'title' || S.mode === 'review') input.clear();
}
requestAnimationFrame(function frame(n) { requestAnimationFrame(frame); const d = Math.min(0.05, (n - last) / 1000); last = n; if (!S.frozen) tick(d); });
if (location.hash === '#debug') window.game = { S, items, strips, roadie, band, input, sound, begin, step, tick, finish, option, hud, draw, works, powered, own, sick, setDesk, breakOne, watch, pull, meet, get cast() { return cast; } };
