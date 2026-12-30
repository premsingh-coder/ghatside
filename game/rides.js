// Two more vehicles, a camper van and an old black-and-yellow taxi, and bodywork that dents.
import { T, clamp, hash, Build, GLOSS } from './util.js'; import { W } from './world.js'; import { KIND } from './actors.js'; import { P, hooks } from './play.js'; import { store, save, ui } from './ui.js'; import { snd } from './sound.js';
/** A smooth body drawn through cross-sections from back to front: [z, bottom, top, half width low, half width high, corner]. */
export function loft(B, c, st) {
  const p = [], ix = [], ring = ([z, a, b, w, v, r = .08]) => { r = Math.min(r, (b - a) * .45, v * .9); const k = r * .3, h = [[0, a], [w - r, a], [w - k, a + k], [w, a + r], [v, b - r], [v - k, b - k], [v - r, b], [0, b]]; for (const [x, y] of h) p.push(x, y, z); for (let i = 6; i > 0; i--) p.push(-h[i][0], h[i][1], z); };
  st.forEach(ring); const n = 14; for (let s = 0; s < st.length - 1; s++) for (let i = 0; i < n; i++) { const a = s * n + i, b = s * n + (i + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); }
  for (const s of [0, st.length - 1]) for (let i = 1; i < n - 1; i++) { const o = s * n; s ? ix.push(o, o + i, o + i + 1) : ix.push(o, o + i + 1, o + i); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return B.add(g, c);
}
const Z = new T.Vector3(0, 1, 0), A = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(); /** A flat bar from a to b. */
export function bar(B, c, a, b, w = .06, d = w) { A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = A.length(); E.setFromQuaternion(Q.setFromUnitVectors(Z, A.divideScalar(l))); return B.box(c, w, l, d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, E.x, E.y, E.z); }
const TY = '#161617', CH = '#cfd3d6', GL = '#141c22';
const arch = (B, x, z, r, y) => { const p = [[z - r, .27]]; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12); p.push([z + Math.cos(a) * r, y + Math.sin(a) * r]); } p.push([z + r, .27]); for (const s of [-1, 1]) B.side('#0b0b0c', p, .1, s * x, 0, 0, 0); };
Object.assign(KIND, {
  taxi: { name: ['Old taxi', 'जुनी काळी-पिवळी'], len: 3.95, w: 1.5, max: 31, acc: 5, base: 2.35, wk: 'car', ws: .97, wheels: [[-.70, 1.18, .29], [.70, 1.18, .29], [-.70, -1.17, .29], [.70, -1.17, .29]], cam: [6.4, 2.3], tint: ['#151515'], old: 1,
    make(B, c) {
      const y = '#e8ae12'; loft(B, c, [[-1.96, .46, .74, .60, .56, .1], [-1.9, .36, .84, .70, .66, .1], [-1.55, .29, .90, .745, .69, .09], [-1.0, .27, .93, .76, .71, .08], [0, .26, .94, .765, .72, .07], [.8, .27, .93, .76, .71, .08], [1.1, .28, .91, .75, .69, .09], [1.62, .30, .87, .735, .66, .1], [1.86, .36, .82, .70, .63, .1], [1.95, .46, .74, .62, .58, .1]]);
      loft(B, GL, [[-1.18, .90, .925, .68, .66, .01], [-.80, .90, 1.34, .70, .555, .05], [-.2, .90, 1.41, .71, .57, .05], [.28, .90, 1.39, .70, .565, .05], [.80, .90, .925, .67, .65, .01]]);
      loft(B, y, [[-.94, 1.20, 1.235, .60, .59, .02], [-.80, 1.31, 1.385, .60, .55, .05], [-.2, 1.37, 1.465, .605, .55, .06], [.26, 1.355, 1.44, .60, .55, .05], [.42, 1.27, 1.305, .60, .585, .02]]);
      for (const s of [-1, 1]) { const S = s * .012; bar(B, y, [s * .675 + S, .91, .80], [s * .585 + S, 1.33, .32], .055, .06); bar(B, y, [s * .72, .92, -.12], [s * .59, 1.4, -.12], .035, .07); bar(B, y, [s * .715, .92, .52], [s * .635, 1.2, .5], .02, .03); bar(B, y, [s * .70 + S, .91, -1.14], [s * .575 + S, 1.33, -.80], .06, .15); bar(B, y, [s * .71, .91, -.93], [s * .585, 1.34, -.76], .03, .10);
        for (const z of [.74, -.12, -.86]) B.box('#050505', .012, .5, .012, s * .762, .62, z); for (const z of [.02, -.72]) B.box(CH, .03, .025, .13, s * .765, .8, z); B.box(CH, .012, .022, 3.1, s * .768, .70, -.05);
        B.cyl(CH, .125, .125, .06, s * .5, .66, 1.94, Math.PI / 2, 0, 18).cyl('#fff4d2', .1, .1, .07, s * .5, .66, 1.95, Math.PI / 2, 0, 18).box('#e0851a', .1, .07, .04, s * .5, .48, 1.95).box('#a8140f', .13, .2, .05, s * .57, .66, -1.96).box(CH, .15, .22, .03, s * .57, .66, -1.945).box(CH, .035, .09, .07, s * .74, 1.0, .72).box('#1b1b1c', .02, .07, .1, s * .80, 1.02, .72); }
      B.box('#1c1d1f', .78, .2, .04, 0, .66, 1.95); for (let i = -4; i < 5; i++) B.box(CH, .02, .19, .05, i * .086, .66, 1.96); B.box(CH, .84, .025, .06, 0, .77, 1.955).box(CH, .84, .025, .06, 0, .55, 1.955);
      for (const s of [-1, 1]) B.box(CH, 1.42, .085, .07, 0, .42, s * 2.0).box(CH, .06, .2, .05, .42, .43, s * 2.03).box(CH, .06, .2, .05, -.42, .43, s * 2.03).box('#f2c21a', .42, .11, .02, 0, .55, s * 2.0);
      for (const z of [-.62, -.18, .22]) B.box('#5d6166', 1.0, .025, .03, 0, 1.52, z); for (const s of [-1, 1]) B.box('#5d6166', .03, .03, .98, s * .5, 1.55, -.2).box('#5d6166', .025, .1, .025, s * .5, 1.5, -.6).box('#5d6166', .025, .1, .025, s * .5, 1.5, .2);
      B.slab('#7a4a2a', .56, .2, .36, -.1, 1.54, -.35).slab('#3a5a78', .42, .16, .3, .16, 1.54, .02).box('#2a2a2a', .1, .13, .1, -.72, .98, 1.02).box('#b31d14', .09, .035, .02, -.72, 1.01, 1.075); arch(B, .722, 1.18, .345, .29); arch(B, .722, -1.17, .345, .29); } },
  camper: { name: ['Camper van', 'कॅम्पर व्हॅन'], len: 4.4, w: 1.76, max: 27, acc: 4, base: 2.5, wk: 'car', ws: 1.12, wheels: [[-.81, 1.32, .336], [.81, 1.32, .336], [-.81, -1.18, .336], [.81, -1.18, .336]], cam: [7.6, 3], tint: ['#1f8a8c'],
    make(B, c) {
      const w = '#efe6cf', t = '#f1e9d4'; loft(B, c, [[-2.18, .46, .98, .72, .74, .1], [-2.1, .36, 1.05, .82, .83, .09], [-1.6, .33, 1.07, .875, .875, .06], [1.4, .33, 1.07, .875, .875, .06], [2.0, .35, 1.05, .85, .84, .1], [2.2, .44, 1.0, .74, .74, .12]]);
      loft(B, w, [[-2.17, 1.0, 1.10, .74, .74, .03], [-1.6, 1.02, 1.13, .882, .88, .03], [1.4, 1.02, 1.13, .882, .88, .03], [2.02, 1.0, 1.12, .845, .83, .03], [2.19, .98, 1.08, .735, .72, .03]]);
      loft(B, GL, [[-2.14, 1.08, 1.12, .74, .74, .01], [-2.02, 1.08, 1.70, .82, .77, .08], [1.35, 1.08, 1.70, .865, .795, .06], [1.72, 1.08, 1.70, .84, .775, .07], [2.13, 1.08, 1.12, .76, .74, .01]]);
      loft(B, t, [[-2.1, 1.60, 1.70, .76, .74, .04], [-2.0, 1.64, 1.88, .79, .70, .1], [-1.5, 1.66, 1.96, .81, .70, .12], [1.1, 1.66, 1.96, .81, .70, .12], [1.6, 1.64, 1.9, .79, .69, .12], [1.86, 1.60, 1.70, .76, .73, .04]]);
      for (const s of [-1, 1]) { for (const [z, k] of [[-1.98, .16], [-1.02, .09], [-.12, .09], [.78, .11]]) bar(B, w, [s * .872, 1.1, z], [s * .80, 1.68, z], .035, k); bar(B, w, [s * .80, 1.1, 2.08], [s * .785, 1.68, 1.72], .07, .07); for (const z of [.84, -.12, -1.04]) B.box('#123f40', .012, .66, .014, s * .879, .72, z); B.box(CH, .03, .03, .16, s * .885, .93, .3).box(CH, .03, .03, .16, s * .885, .93, .95); B.box(CH, .014, .03, 3.7, s * .884, 1.02, -.1);
        B.cyl(CH, .15, .15, .06, s * .56, .74, 2.16, Math.PI / 2, 0, 20).cyl('#fff4d2', .125, .125, .08, s * .56, .74, 2.165, Math.PI / 2, 0, 20).cyl('#e0851a', .05, .05, .06, s * .56, .96, 2.15, Math.PI / 2, 0, 12).box('#a8140f', .13, .24, .05, s * .66, .78, -2.17).box('#1b1b1c', .02, .22, .14, s * 1.0, 1.36, 1.62).box('#1b1b1c', .16, .02, .02, s * .92, 1.3, 1.7); }
      for (const s of [-1, 1]) B.box(CH, 1.62, .11, .08, 0, .46, s * 2.24).box('#f4f1e6', .44, .12, .02, 0, .6, s * 2.215); // a spare wheel on the nose, marigolds over it
      B.cyl(TY, .29, .29, .15, 0, .76, 2.2, Math.PI / 2, 0, 24).cyl(w, .19, .19, .17, 0, .76, 2.2, Math.PI / 2, 0, 20).cyl(c, .1, .1, .185, 0, .76, 2.2, Math.PI / 2, 0, 16); for (let i = 0; i <= 26; i++) { const a = i / 26 * 2 - 1; B.ball(i % 5 ? '#f08a12' : '#f4c21c', .034, a * .62, 1.13 - Math.cos(a * 1.57) * .16, 2.17 + Math.cos(a * 1.2) * .06, 1, 6); }
      for (const z of [-1.3, -.3, .7]) B.box('#6b6f73', 1.36, .03, .05, 0, 2.03, z); for (const s of [-1, 1]) B.box('#6b6f73', .035, .035, 2.4, s * .66, 2.06, -.3); B.slab('#8a5a34', .6, .24, .8, -.2, 2.05, -.85).slab('#c0392b', .5, .16, .62, .3, 2.05, -.1).cyl('#e9dcc0', .1, .1, 1.1, 0, 2.15, .5, 0, Math.PI / 2, 12).cyl('#e07a1f', .09, .09, 1, .06, 2.32, -.85, 0, Math.PI / 2, 12);
      arch(B, .836, 1.32, .39, .336); arch(B, .836, -1.18, .39, .336); } }
});
/* ---------- dents ---------- */
const CAN = /^(car|taxi|camper|rickshaw|bus|truck)$/; const V = new T.Vector3();
/** Pushes the bodywork in around the place that was hit. nx, nz point away from what was hit. */
export function dent(nx, nz, k) {
  const v = P.veh; if (!v || !CAN.test(v.k) || k < 4.5) return; const K = KIND[v.k], S = Math.sin(P.h), C = Math.cos(P.h), a = -(nx * S + nz * C), b = -(nx * C - nz * S), m = v.m.body; if (!m) return;
  if (!m.own) { m.geometry = m.geometry.clone(); const g = m.geometry, n = g.attributes.normal, f = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { f[i * 3] = n.getX(i); f[i * 3 + 1] = n.getY(i); f[i * 3 + 2] = n.getZ(i); } g.setAttribute('normal', new T.BufferAttribute(f, 3)); m.own = g.attributes.position.array.slice(); v.hurt = 0; }
  const p = m.geometry.attributes.position, o = m.own, big = K.len > 5, R = big ? 1.5 : 1, cx = clamp(b * 1.6, -1, 1) * K.w / 2, cz = clamp(a * 1.6, -1, 1) * K.len / 2, cy = big ? 1 : .68, deep = Math.min(.34, .035 + (k - 4.5) * .022), lim = big ? .4 : .3; let hit = 0;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x - cx, (y - cy) * 1.15, z - cz); if (d > R) continue; const f = (1 - d / R) ** 1.4 * deep * (.65 + .7 * hash(Math.round(x * 7) + Math.round(y * 9) * 3.1, Math.round(z * 7))); let X = x - b * f, Y = y - f * .16, Zz = z - a * f; V.set(X - o[i * 3], Y - o[i * 3 + 1], Zz - o[i * 3 + 2]); const l = V.length(); if (l > lim) { V.multiplyScalar(lim / l); X = o[i * 3] + V.x; Y = o[i * 3 + 1] + V.y; Zz = o[i * 3 + 2] + V.z; } p.setXYZ(i, X, Y, Zz); hit++; }
  if (!hit) return; p.needsUpdate = true; m.geometry.computeVertexNormals(); v.hurt = Math.min(100, v.hurt + Math.round(k * 2.2));
}
hooks.dent = dent;
export function mend(v = P.veh) { const m = v?.m.body; if (!m?.own) return; m.geometry.attributes.position.array.set(m.own); m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals(); v.hurt = 0; }
/** The second button beside the main one: beat out the dents. */
export const mending = () => P.mode === 'drive' && P.veh.hurt > 12 && Math.abs(P.v) < 1 ? { t: ['Beat out the dents · ₹20', 'पोचे काढा · ₹20'], fn: () => { store.money = Math.max(0, store.money - 20); save(); ui.money(); mend(); [0, 170, 340, 520].forEach(d => setTimeout(() => snd.crash(3), d)); ui.toast('Good as new.', 'नव्यासारखी!'); } } : null;
