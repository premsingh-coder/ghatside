// The way in to everything: the long list of games with their medals, the garage, and the radio in every vehicle.
import { W, height } from './world.js'; import { L, nearest } from './landmarks.js'; import { KIND, trains } from './actors.js'; import { P, C, park, parkAt, enter, drop, teleport } from './play.js'; import { LIST, byId } from './kit.js'; import { SHELF } from './fleet.js'; import { PL, G, spawn } from './games.js'; import { ui, tr, store, save } from './ui.js'; import { snd } from './sound.js'; import { radio, STN } from './radio.js'; import { S } from './sky.js'; import { prog, CH } from './story.js';
const $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
export const CATS = [['rooms', 'Go inside', 'आत जा'], ['race', 'Races', 'शर्यती'], ['work', 'A day’s work', 'दिवसभराची कामं'], ['air', 'In the air', 'हवेत'], ['water', 'On the water', 'पाण्यावर'], ['fair', 'At the jatra', 'जत्रेत'], ['maidan', 'On the maidan', 'मैदानावर'], ['festival', 'Festivals', 'सणवार'], ['town', 'Around town', 'गावात']];
const MD = [['', ''], ['Bronze', 'कांस्य'], ['Silver', 'रौप्य'], ['Gold', 'सुवर्ण']];
/** The groups of games, as open-and-shut lists. `go(id)` starts one. */
export function groups(go, link) {
  return CATS.map(([c, en, mr]) => { const l = LIST.filter(d => d.cat === c), got = l.filter(d => store.med?.[d.id]).length, D = el('details'), s = el('summary'), b = el('b', '', tr(en, mr)), n = el('small', '', got ? `${got}/${l.length}` : String(l.length)); s.append(b, n); D.append(s); const u = el('div', 'gl'); for (const d of l) { const m = store.med?.[d.id] || 0, q = el('button', 'g' + m, tr(...d.n)); q.dataset.do = d.id; if (m) q.title = tr(...MD[m]); q.onclick = () => go(d.id); u.append(q); } D.append(u); return D; });
}
/** The same games on the home page, all of them in view. */
export function shelf(go) {
  const e = $('#games'); if (!e) return; const n = LIST.filter(d => !d.plain).length, gold = LIST.filter(d => !d.plain && store.med?.[d.id] === 3).length, any = LIST.filter(d => !d.plain && store.med?.[d.id]).length; $('#gn').textContent = tr(`${n} more games`, `आणखी ${n} खेळ`); $('#gm').textContent = any ? tr(`${any} medals so far, ${gold} of them gold.`, `आतापर्यंत ${any} पदकं, त्यातली ${gold} सुवर्ण.`) : tr('Each has a bronze, a silver and a gold medal.', 'प्रत्येकात कांस्य, रौप्य आणि सुवर्ण पदक आहे.');
  e.replaceChildren(...CATS.map(([c, en, mr]) => { const d = el('div'), u = el('div', 'gl'); d.append(el('h3', '', tr(en, mr)), u); for (const g of LIST.filter(q => q.cat === c)) { const m = store.med?.[g.id] || 0, b = el('button', 'g' + m); b.dataset.do = g.id; b.append(el('span', '', tr(...g.n))); b.onclick = () => go(g.id); u.append(b); } return d; }));
}
/* ---------- the garage ---------- */
export function garage(pick) { return SHELF.map(([n, k]) => { const D = el('details'), s = el('summary'), u = el('div', 'gl'); s.append(el('b', '', tr(...n)), el('small', '', String(k.length))); for (const v of k) { const b = el('button', 'g0', tr(...KIND[v].name)); b.dataset.v = v; b.onclick = () => pick(v); u.append(b); } D.append(s, u); return D; }); }
/** Puts the player in any vehicle, where that vehicle belongs: the road, the lake or the sky. */
export function take(k) {
  const K = KIND[k]; if (K.boat && k !== 'amph') { const D = L.dock, l = park.find(v => v.k === k && Math.hypot(v.x - D.x, v.z - D.z) < 60), [x, z] = D.at(26, 14); if (!l) { teleport(x, z, D.h); enter(spawn(k, x, z, D.h)); } else { teleport(l.x, l.z, l.h); enter(l); } return k; }
  if (K.air > 1 && k !== 'balloon') { const h = P.h, y = height(P.x, P.z) + (k === 'jet' ? 320 : 190); teleport(P.x, P.z, h, y); enter(spawn(k, P.x, P.z, h, undefined, y)); P.y = y; if (K.air === 2) { P.gnd = 0; P.t0 = 0; P.v = 10; P.vy = 0; } else { P.v = K.fly * 1.6; P.thr = .65; P.pi = 0; P.vy = 0; } C.snap = 1; return k; }
  const q = nearest(P.x, P.z, /trunk|tert|resid|primary|service|unclass|unknown|track/, 900), o = K.air ? 0 : 1.6, x = q.r ? q.x + Math.cos(q.h) * o : P.x, z = q.r ? q.z - Math.sin(q.h) * o : P.z, h = q.r ? q.h : P.h; teleport(x, z, h); enter(spawn(k, x, z, h)); C.snap = 1; return k;
}
/* ---------- the radio ---------- */
let was = 0, card = 0; const lab = () => { const b = $('#rad'), s = STN[radio.station]; b.querySelector('span').textContent = s ? tr(...s.n) : P.veh ? tr('Radio off', 'रेडिओ बंद') : tr('Music', 'संगीत'); b.classList.toggle('off', !s); };
const say = () => { const s = STN[radio.station]; lab(); if (!s) { ui.toast('Radio off', 'रेडिओ बंद'); return; } const t = radio.title(); ui.toast(`♪ ${s.f} ${s.n[0]}: ${t[0]}`, `♪ ${s.f} ${s.n[1]}: ${t[1]}`); };
export function nextStation() { radio.next(); store[P.veh ? 'rad' : 'ear'] = radio.station; save(); say(); }
export function stationTo(i) { radio.tune(i); store.rad = i; save(); lab(); }
export const STATIONS = STN;
const hourly = () => String(Math.floor(S.hour)).padStart(2, '0') + ':' + String(Math.floor(S.hour % 1 * 60)).padStart(2, '0');
/** Lines for the bulletin, made from what is true in the game right now. */
radio.news = told => {
  const mr = store.lang === 'mr', o = [], a = (k, en, m) => o.push({ k, t: mr ? m : en, lang: mr ? 'mr-IN' : 'en-IN' }); const n = PL.filter(p => store.found[p.id]).length, q = PL.find(p => !store.found[p.id]), g = Object.values(store.med || {}).filter(m => m === 3).length, b = Object.entries(store.best || {}).filter(e => byId[e[0]]), t = trains[0];
  a('time', `This is the Khopoli Bulletin. The time is ${hourly()}.`, `नमस्कार, ही खोपोली वार्ता. वेळ ${hourly()}.`);
  a('sky', S.rain > .4 ? 'It is raining over the ghat. Drive slowly on the hairpins.' : S.hour < 6 || S.hour > 19 ? 'A clear night over the Sahyadri. Keep your lights on.' : 'Dry and bright over Khopoli this ' + (S.hour < 12 ? 'morning.' : 'afternoon.'), S.rain > .4 ? 'घाटात पाऊस आहे. वळणांवर हळू चालवा.' : S.hour < 6 || S.hour > 19 ? 'सह्याद्रीवर निरभ्र रात्र. दिवे चालू ठेवा.' : 'खोपोलीत आज स्वच्छ ऊन आहे.');
  if (q) a('place', `${n} of sixteen places found so far. Nobody has yet written in from ${q.n[0]}.`, `सोळापैकी ${n} ठिकाणं सापडली. ${q.n[1]} अजून बाकी आहे.`); else a('place', 'One traveller has now seen all sixteen places in town.', 'एका प्रवाशाने गावातली सोळाही ठिकाणं पाहिली.');
  if (t) a('train', t.wait > 0 && t.v < 1 ? 'The Karjat local is standing at the platform.' : 'The Karjat local is on its way, more or less on time.', t.wait > 0 && t.v < 1 ? 'कर्जत लोकल फलाटावर उभी आहे.' : 'कर्जत लोकल साधारण वेळेवर धावते आहे.');
  if (b.length) { const [id, v] = b[Math.random() * b.length | 0], d = byId[id]; a('best' + id, `Sport. The record in ${d.n[0]} stands at ${(d.f || (x => x))(v)}.`, `खेळ. ${d.n[1]}: विक्रम ${(d.f || (x => x))(v)}.`); }
  if (g) a('gold', `A driver in this very vehicle holds ${g} gold medal${g > 1 ? 's' : ''}.`, `याच गाडीत ${g} सुवर्णपदकं मिळवणारी व्यक्ती बसली आहे.`); const p = prog(); if (p.n > 0 && p.n < CH.length) a('map', `More talk of an old surveyor’s map. ${p.n} of eight pieces are said to be found.`, `जुन्या नकाशाची चर्चा सुरूच. आठपैकी ${p.n} तुकडे सापडले म्हणे.`);
  a('ad1', 'This bulletin comes to you with cutting chai. Half a glass, twice the talk.', 'ही वार्ता सादर करत आहेत कटिंग चहा. अर्धा ग्लास, दुप्पट गप्पा.'); a('cow', 'A cow has been reported on the road. She was there first.', 'रस्त्यावर गाय असल्याची बातमी आहे. ती आधीपासून तिथेच होती.'); a('well', 'At the jatra, the Well of Death is open. The rider asks you to keep your notes ready.', 'जत्रेत मौत का कुआँ सुरू आहे. नोटा तयार ठेवा.');
  const f = o.filter(l => !told.includes(l.k)); return f[0] && f[0].k === 'time' ? f[0] : (f.length ? f : o)[Math.random() * (f.length || o.length) | 0];
};
let nt = 0; /** Called about twenty times a second. */
export function tickHub(dt, inside) {
  const v = !P.lock && P.mode !== 'ride' && !P.sw, car = P.veh && !/^(glider|cycle|horse|cart|tonga|kayak|swan)$/.test(P.veh.k), quiet = G.on?.story || G.on?.k?.mute || ui.talking; const w = !v ? 0 : car ? 2 : 1; if (w !== was) { was = w; $('#rad').hidden = !w; const t = w === 2 ? store.rad ?? 0 : w ? store.ear ?? -1 : -1; if (t !== radio.station) radio.tune(t); lab(); if (w === 2 && radio.on && !card) { card = 1; say(); } } if (v && radio.on) { radio.duck(quiet); const t = radio.tick(); if (t) ui.info2(t), clearTimeout(nt), nt = setTimeout(() => ui.info2(''), 6500); }
}
let pt = 0; /** The sound of the place around you, a few times a second. */
export function air(dt, inside) { if ((pt -= dt) > 0) return; pt = .25; const i = Math.round((P.x - W.x0) / ((W.x1 - W.x0) / (W.nx - 1))), j = Math.round((P.z - W.z0) / ((W.z1 - W.z0) / (W.nz - 1))), q = Math.max(0, Math.min(W.nz - 1, j)) * W.nx + Math.max(0, Math.min(W.nx - 1, i)), h = Math.max(0, 1 - Math.max(0, P.y - height(P.x, P.z) - 20) / 160); let t = 1e9; for (const p of PL) if (/lake|mahad|ashram/.test(p.id)) t = Math.min(t, Math.hypot(p.x - P.x, p.z - P.z)); snd.place({ day: S.hour > 6 && S.hour < 18.8 ? 1 : 0, built: (W.built[q] || 0) / 15 * h, tree: (W.veg[q] || 0) / 15 * h, rain: S.rain || 0, temple: t, in: inside ? 1 : 0 }); }
export function initHub() { $('#rad').onclick = nextStation; }
