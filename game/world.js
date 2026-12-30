// The town itself: ground, roads, rails, bridges, water, 25,000 buildings and the forest, all made from data/ at load.
import { loadSurf, groundMat, roadMat, facade, waterMat, wearPaint } from './mats.js'; import { loadPack } from './models.js'; import { addWall, makeStreet } from './near.js'; export { makeTrees, scatter, near3d, makeStreet } from './near.js';
import { T, clamp, lerp, smooth, hash, col, Build, canvasTex, PAINT } from './util.js';
export const W = { uni: { uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uKey: { value: new T.Color() }, uH: { value: 800 } }, group: new T.Group(), eye: new T.Vector3(), dir: new T.Vector3(0, 0, 1) };
const base = new URL('../data/', import.meta.url).href, get = f => fetch(base + f).then(r => { if (!r.ok) throw Error(f + ' ' + r.status); return r; });

export async function load(step, aniso = 4, sm) {
  let n = 0; const tick = p => p.then(v => (step(++n / 9), v)); const rest = Promise.all([tick(loadPack('trees')), tick(loadPack('cars')), tick(loadPack('folk')), tick(loadSurf(W.Q < 2 || sm, aniso))]);
  const [m, b, r, pl, img] = await Promise.all([tick(get('map.json').then(r => r.json())), tick(get('buildings.json').then(r => r.json())), tick(get('roads.json').then(r => r.json())), tick(get('places.json').then(r => r.json())),
    tick(get('ground.png').then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })))]);
  Object.assign(W, m); W.x1 = m.x0 + (m.nx - 1) * m.c; W.z1 = m.z0 + (m.nz - 1) * m.c; W.places = pl; W.rawB = b;
  const c = document.createElement('canvas'); c.width = m.nx; c.height = m.nz; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, m.nx, m.nz).data;
  const H = W.H = new Float32Array(m.nx * m.nz), VG = W.veg = new Uint8Array(H.length), BT = W.built = new Uint8Array(H.length);
  for (let i = 0; i < H.length; i++) { H[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 50; VG[i] = d[i * 4 + 2] >> 4; BT[i] = d[i * 4 + 2] & 15; }
  for (const [x, z, ry, hw, hd, oz] of [[(73.3012 - m.origin[0]) * m.mx, (m.origin[1] - 18.8107) * m.mz, .2, 17, 22, 2], [(73.3533 - m.origin[0]) * m.mx, (m.origin[1] - 18.7863) * m.mz, -.5, 29, 25, 0], [695, 398, -1.1, 8.5, 12.5, 0], [(73.3556 - m.origin[0]) * m.mx, (m.origin[1] - 18.7820) * m.mz, .12, 12, 52, -6]]) { // the hill is dug away where a temple court would run into it
    const y = height(x, z) - .1, c = Math.cos(ry), s = Math.sin(ry), R = Math.hypot(hw, hd) + 40; for (let j = Math.floor((z - R - m.z0) / m.c); j <= (z + R - m.z0) / m.c; j++) for (let i = Math.floor((x - R - m.x0) / m.c); i <= (x + R - m.x0) / m.c; i++) { const dx = m.x0 + i * m.c - x, dz = m.z0 + j * m.c - z, a = dx * c - dz * s, b = dx * s + dz * c - oz, d = Math.hypot(Math.max(0, Math.abs(a) - hw), Math.max(0, Math.abs(b) - hd)), o = j * m.nx + i; if (H[o] > y && d < 38) H[o] = lerp(y, H[o], smooth(13, 38, d)); } }
  W.roads = r.map(a => { // undo the deltas: metres, with heights where the piece leaves the ground
    const [cls, nm, w, k, link] = a, st = k ? 3 : 2, p = []; let X = 0, Z = 0, Y = 0;
    for (let i = 5; i < a.length; i += st) { X += a[i]; Z += a[i + 1]; if (k) Y += a[i + 2]; p.push([X / 2, k ? Y / 10 : height(X / 2, Z / 2), Z / 2]); }
    return { c: m.classes[cls], name: m.names[nm], w: w / 10, k, link, p };
  });
  // passages that have no hill over them are plain road here; the two halves of one tunnel become one, with an even bend
  for (const r of W.roads) if (r.k === 2 && r.c !== 'rail' && r.w < 13) { const [a, b] = r.p, n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 12)); r.k = 0; r.p = [...Array(n + 1).keys()].map(i => { const x = i === n ? b[0] : lerp(a[0], b[0], i / n), z = i === n ? b[2] : lerp(a[2], b[2], i / n); return [x, height(x, z), z]; }); }
  for (const r of W.roads) if (r.k === 2 && r.c !== 'rail') { const q = W.roads.find(q => q !== r && q.k === 2 && q.c === r.c && q.p[0][0] === r.p[1][0] && q.p[0][2] === r.p[1][2]); if (!q) continue; const a = r.p[0], m = r.p[1], b = q.p[1], l = Math.hypot(m[0] - a[0], m[2] - a[2]), k = Math.hypot(b[0] - m[0], b[2] - m[2]), u = 1 - 80 / l, v = 80 / k, A = [lerp(a[0], m[0], u), lerp(a[2], m[2], u)], B = [lerp(m[0], b[0], v), lerp(m[2], b[2], v)], p = [a]; for (let i = 0; i <= 14; i++) { const t = i / 14, c = (x, y, z) => (1 - t) * (1 - t) * x + 2 * t * (1 - t) * y + t * t * z; p.push([c(A[0], m[0], B[0]), 0, c(A[1], m[2], B[1])]); } p.push(b); r.p = p; W.roads.splice(W.roads.indexOf(q), 1); break; }
  const RO = W.rivers.map(r => { const o = []; for (let i = 1; i < r.length; i += 3) o.push(r[i + 2] - height(r[i], r[i + 1])); return o; });
  { // wide roads are cut level into the hillside, and the hill never comes up through a bridge
    const Nd = new Map(), key = p => p[0] + '_' + p[2], WD = /motorway|trunk|primary|secondary|tertiary/; // first an even climb along every main road
    for (const r of W.roads) if (!r.k && WD.test(r.c)) r.p.forEach((p, i) => { const k = key(p); let n = Nd.get(k); if (!n) Nd.set(k, n = { x: p[0], z: p[2], y: p[1], o: p[1], e: [], m: r.c === 'motorway', r }); if (i) { const q = Nd.get(key(r.p[i - 1])), w = 1 / Math.max(3, Math.hypot(p[0] - r.p[i - 1][0], p[2] - r.p[i - 1][2])); if (q !== n) { n.e.push(q, w); q.e.push(n, w); } } });
    for (const r of W.roads) if (r.k && r.c !== 'rail') for (const p of [r.p[0], r.p[r.p.length - 1]]) { const n = Nd.get(key(p)); if (n && Math.abs(n.y - p[1]) < 9) { n.y = n.o = r.k === 1 ? p[1] : n.o; n.f = r.k === 1; } }
    const cell = new Map(), ck = (a, b) => a * 65536 + b, CS = 36; for (const n of Nd.values()) { const k = ck(Math.floor(n.x / CS), Math.floor(n.z / CS)); let L = cell.get(k); if (!L) cell.set(k, L = []); L.push(n); } // roads side by side share one shelf
    for (const n of Nd.values()) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of cell.get(ck(Math.floor(n.x / CS) + a, Math.floor(n.z / CS) + b)) ?? []) { const two = n.m && q.m; if (q.r !== n.r && Math.abs(q.o - n.o) < (two ? 45 : 4) && Math.hypot(q.x - n.x, q.z - n.z) < (two ? 36 : 26)) n.e.push(q, two ? .09 : .04); }
    const NL = [...Nd.values()].filter(n => !n.f); for (let it = 0; it < 220; it++) for (const n of NL) { let s = n.o * .0016, w = .0016; for (let i = 0; i < n.e.length; i += 2) { s += n.e[i].y * n.e[i + 1]; w += n.e[i + 1]; } const lim = n.m ? 26 : 5; n.y = clamp(s / w, n.o - lim, n.o + lim); }
    for (const r of W.roads) if (!r.k && WD.test(r.c)) for (const p of r.p) p[1] = Nd.get(key(p)).y;
    const best = new Float32Array(H.length), to = new Float32Array(H.length), rank = new Float32Array(H.length), nodes = (a, b, R, f) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz || 1; for (let j = Math.max(0, Math.ceil((Math.min(a[2], b[2]) - R - m.z0) / m.c)); j <= Math.min(m.nz - 1, (Math.max(a[2], b[2]) + R - m.z0) / m.c); j++) for (let i = Math.max(0, Math.ceil((Math.min(a[0], b[0]) - R - m.x0) / m.c)); i <= Math.min(m.nx - 1, (Math.max(a[0], b[0]) + R - m.x0) / m.c); i++) { const X = m.x0 + i * m.c - a[0], Z = m.z0 + j * m.c - a[2], t = clamp((X * dx + Z * dz) / l, 0, 1), d = Math.hypot(X - dx * t, Z - dz * t); if (d < R) f(j * m.nx + i, d, t); } };
    for (const r of W.roads) if (r.k === 1 && r.w > 5) for (const p of [r.p[0], r.p[r.p.length - 1]]) { const y = Nd.get(key(p))?.y ?? height(p[0], p[2]), e = r.w / 2 + 8; if (Math.abs(y - p[1]) < 5) nodes(p, p, e + 11, (o, d) => { const w = 1 - smooth(e, e + 11, d); if (w > best[o]) { best[o] = w; rank[o] = w - d * .002 + .02; to[o] = y; } }); }
    for (const r of W.roads) if (!r.k && /motorway|trunk|primary|secondary|tertiary/.test(r.c)) for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], e = r.w / 2 + (/motorway|trunk/.test(r.c) ? 12 : 3); nodes(a, b, e + 14, (o, d, t) => { const w = 1 - smooth(e, e + 14, d), k = w - d * .002; if (k > (rank[o] || 0)) { rank[o] = k; best[o] = w; to[o] = lerp(a[1], b[1], t); } }); }
    for (let o = 0; o < H.length; o++) if (best[o]) H[o] = lerp(H[o], to[o], best[o]);
    for (const r of W.roads) if (r.k === 1) { let L = 0; const at = r.p.map((p, i) => L += i ? Math.hypot(p[0] - r.p[i - 1][0], p[2] - r.p[i - 1][2]) : 0); for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], e = r.w / 2 + 2; nodes(a, b, e + 22, (o, d, t) => { const s = lerp(at[i - 1], at[i], t), y = lerp(a[1], b[1], t) - 1.1 * smooth(10, 26, Math.min(s, L - s)) + Math.max(0, d - e - 6) * 1.4; if (H[o] > y) H[o] = y; }); } }
    for (const r of W.roads) if (!r.k) for (const p of r.p) p[1] = height(p[0], p[2]);
    for (const r of W.roads) if (r.k === 1) for (const E of [r.p, [...r.p].reverse()]) { const dy = height(E[0][0], E[0][2]) - E[0][1]; if (Math.abs(dy) > 5) continue; let s = 0; E.map((p, i) => { if (i) s += Math.hypot(p[0] - E[i - 1][0], p[2] - E[i - 1][2]); return s; }).map((s, i, S) => dy * (1 - smooth(0, Math.min(45, S[S.length - 1]), s))).forEach((d, i) => E[i][1] += d); } // a bridge meets the road at its ends
    W.rivers.forEach((r, n) => RO[n].forEach((o, j) => { const i = 1 + j * 3; r[i + 2] = Math.min(r[i + 2], height(r[i], r[i + 1]) + o); }));
    for (const r of W.roads) if (r.k === 2 && r.c !== 'rail') for (const p of [r.p[0], r.p[r.p.length - 1]]) { const y = height(p[0], p[2]); if (Math.abs(y - p[1]) < 32) p[1] = y; }
    bore(nodes);
    // a bridge is never under its own stream
    for (const r of W.roads) if (r.k === 1) { let up = 0; for (const v of W.rivers) for (let i = 4; i < v.length; i += 3) for (let j = 1; j < r.p.length; j++) { const a = r.p[j - 1], b = r.p[j], ux = b[0] - a[0], uz = b[2] - a[2], vx = v[i] - v[i - 3], vz = v[i + 1] - v[i - 2], det = ux * vz - uz * vx; if (Math.abs(det) < 1e-6) continue; const wx = v[i - 3] - a[0], wz = v[i - 2] - a[2], t = (wx * vz - wz * vx) / det, q = (wx * uz - wz * ux) / det; if (t < 0 || t > 1 || q < 0 || q > 1) continue; up = Math.max(up, lerp(v[i - 1], v[i + 2], q) + 1.5 - lerp(a[1], b[1], t)); }
      if (up <= 0 || up > 6) continue; const E = [r.p[0]]; for (let j = 1; j < r.p.length; j++) { const a = r.p[j - 1], b = r.p[j], n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 4); for (let k = 1; k <= n; k++) E.push(k === n ? b : [lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), lerp(a[2], b[2], k / n)]); } const n = E.length - 1; r.p = E; E.forEach((p, i) => { p[1] += up * Math.min(1, smooth(0, .36, Math.min(i, n - i) / n)); }); }
    // lakes grow deep away from the shore, so there is somewhere to dive
    const bank = [], off = shoreOf;
    for (const l of W.lakes) { const p = l[2], f = p.flat(), X = p.map(a => a[0]), Z = p.map(a => a[1]); for (let j = Math.max(0, Math.ceil((Math.min(...Z) - m.z0) / m.c) - 2); j <= Math.min(m.nz - 1, (Math.max(...Z) - m.z0) / m.c + 2); j++) for (let i = Math.max(0, Math.ceil((Math.min(...X) - m.x0) / m.c) - 2); i <= Math.min(m.nx - 1, (Math.max(...X) - m.x0) / m.c + 2); i++) { const o = j * m.nx + i, x = m.x0 + i * m.c, z = m.z0 + j * m.c; if (best[o] || !inside(f, x, z)) { if (!best[o] && H[o] < l[1] + .3 && H[o] > l[1] - 3 && !inside(f, x, z)) bank.push([o, x, z, l]); continue; } const d = off(p, x, z); if (d < 9) H[o] = Math.max(H[o], l[1] - .3 - d * .17); if (d > 12 && H[o] < l[1] - 1) H[o] = Math.min(H[o], l[1] - 2.5 - Math.min(5.2, (d - 12) * .15) - hash(i, j) * .5 * Math.min(1, (d - 12) / 20)); } }
    for (const [o, x, z, l] of bank) if (off(l[2], x, z) < 18) H[o] = l[1] + .45;
  } await rest;
}
/** The road tunnels: their line, their size, the hill over them, and where the ground is cut open for them. */
function bore(nodes) {
  W.tunnels = []; W.cuts = []; W.bores = [];
  for (const r of W.roads) if (r.k === 2 && r.c !== 'rail') { let L = 0; const p = r.p.map((q, i) => { if (i) L += Math.hypot(q[0] - r.p[i - 1][0], q[2] - r.p[i - 1][2]); return { x: q[0], y: q[1], z: q[2], s: L }; }), y0 = p[0].y, y1 = p[p.length - 1].y; p.forEach((q, i) => { q.y = r.p[i][1] = lerp(y0, y1, q.s / L); }); const far = q => q.x < W.x0 + 90 || q.x > W.x1 - 90 || q.z < W.z0 + 90 || q.z > W.z1 - 90, oe = far(p[p.length - 1]) ? 1 : 0, X = p.map(q => q.x), Z = p.map(q => q.z), hw = r.w / 2, t = { r, p, L, hw, A: hw + 1, crown: 7.6, one: true, new: L > 1000, out: oe || far(p[0]), oe, bx: [Math.min(...X) - 12, Math.max(...X) + 12, Math.min(...Z) - 12, Math.max(...Z) + 12] }; W.tunnels.push(t); }
  const keep = new Uint8Array(W.H.length); for (const r of W.roads) if (r.k !== 2) for (let i = 1; i < r.p.length; i++) nodes(r.p[i - 1], r.p[i], r.w / 2 + 13, o => { keep[o] = 1; });
  for (const t of W.tunnels) for (let i = 1; i < t.p.length; i++) { const a = t.p[i - 1], b = t.p[i]; nodes([a.x, a.y, a.z], [b.x, b.y, b.z], t.A + 34, (o, d, k) => { const s = lerp(a.s, b.s, k); if (keep[o] || s < 17 || s > t.L - 17) return; const y = lerp(a.y, b.y, k) + t.crown + 2.2; if (W.H[o] < y) W.H[o] = lerp(y, W.H[o], smooth(t.A + 6, t.A + 34, d)); }); }
  for (const t of W.tunnels) for (let i = 1; i < t.p.length; i++) { const a = t.p[i - 1], b = t.p[i], l = b.s - a.s, h = Math.atan2(b.x - a.x, b.z - a.z), S = Math.sin(h), C = Math.cos(h), w = t.A + .45, y = a.y + t.crown + .5, g = (b.y - a.y) / l; let c = null; W.bores.push({ t, x: a.x, z: a.z, S, C, w, s0: 0, s1: l, y, g }); for (let s = 0; s < l; s += 2) { const e = Math.min(l, s + 2); let open = 0; for (const u of [s, (s + e) / 2, e]) for (let v = -1; v <= 1; v += .25) if (height(a.x + S * u + C * w * v, a.z + C * u - S * w * v) < lerp(a.y, b.y, u / l) + t.crown + .7) open = 1; if (open) { if (!c) W.cuts.push(c = { t, x: a.x, z: a.z, S, C, w, s0: s, y, g }); c.s1 = e; } else c = null; } }
  for (const c of [...W.cuts, ...W.bores]) { const X = [], Z = []; for (const s of [c.s0, c.s1]) for (const o of [-c.w, c.w]) { X.push(c.x + c.S * s + c.C * o); Z.push(c.z + c.C * s - c.S * o); } c.bx = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]; }
}
/** Inside a road tunnel? Its line there: s along, o to the left, y the road. */
export function tunAt(x, z, y) {
  for (const t of W.tunnels) { const q = t.bx; if (x < q[0] || x > q[1] || z < q[2] || z > q[3]) continue; for (let i = 1; i < t.p.length; i++) { const a = t.p[i - 1], b = t.p[i], l = b.s - a.s, S = (b.x - a.x) / l, C = (b.z - a.z) / l, X = x - a.x, Z = z - a.z, s = X * S + Z * C, o = X * C - Z * S; if (s < (i > 1 ? -1 : 0) || s > l + (i < t.p.length - 1 ? 1 : 0) || Math.abs(o) > t.A + .3) continue; const Y = a.y + (b.y - a.y) * s / l; if (y < Y - 2.5 || y > Y + t.crown) continue; return { T: t, s: a.s + s, o, y: Y + (Math.abs(o) > t.hw + .05 ? .14 : 0), h: Math.atan2(S, C) }; } } return null;
}
export function height(x, z) { // the same triangles that are drawn
  let u = (x - W.x0) / W.c, v = (z - W.z0) / W.c; u = clamp(u, 0, W.nx - 1.001); v = clamp(v, 0, W.nz - 1.001);
  const i = u | 0, j = v | 0, o = j * W.nx + i, H = W.H; u -= i; v -= j; const a = H[o], b = H[o + 1], c = H[o + W.nx], d = H[o + W.nx + 1];
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
export const slope = (x, z, o) => { const e = 6; return o.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); };
const cellAt = (A, x, z) => A[clamp(Math.round((z - W.z0) / W.c), 0, W.nz - 1) * W.nx + clamp(Math.round((x - W.x0) / W.c), 0, W.nx - 1)];
export const builtAt = (x, z) => cellAt(W.built, x, z);

/* ---------- ground ---------- */
const CH = 40, LODS = [1, 2, 5, 10]; const idxOf = {};
function gridIndex(nx, nz) { // plus a skirt that hides the cracks between levels
  const k = nx + '_' + nz; if (idxOf[k]) return idxOf[k]; const a = [], w = nx + 1;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * w + i; a.push(o, o + w, o + 1, o + 1, o + w, o + w + 1); }
  let s = w * (nz + 1); const edge = (l) => { for (let i = 0; i < l.length - 1; i++) { a.push(l[i], s + i, l[i + 1], l[i + 1], s + i, s + i + 1, l[i], l[i + 1], s + i, l[i + 1], s + i + 1, s + i); } s += l.length; };
  edges(nx, nz).forEach(edge); return idxOf[k] = new T.Uint16BufferAttribute(a, 1);
}
const edges = (nx, nz) => { const w = nx + 1, R = n => [...Array(n + 1).keys()]; return [R(nx), R(nx).map(i => nz * w + i), R(nz).map(i => i * w), R(nz).map(i => i * w + nx)]; };
const G1 = col('#6c6f3e'), G2 = col('#3f4d22'), G3 = col('#665a4f'), G4 = col('#9c8467'), G5 = col('#82764a'), tc = new T.Color();
function chunkGeo(ci, cj, st) {
  const i0 = ci * CH, j0 = cj * CH, nx = Math.floor(Math.min(CH, W.nx - 1 - i0) / st), nz = Math.floor(Math.min(CH, W.nz - 1 - j0) / st); if (nx < 1 || nz < 1) return null;
  const E = edges(nx, nz), n = (nx + 1) * (nz + 1), tot = n + E.reduce((s, e) => s + e.length, 0), P = new Float32Array(tot * 3), N = new Float32Array(tot * 3), C = new Float32Array(tot * 3), A = new Float32Array(tot * 4), H = W.H;
  const at = (i, j) => H[clamp(j, 0, W.nz - 1) * W.nx + clamp(i, 0, W.nx - 1)];
  for (let j = 0, o = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, o++) {
    const gi = i0 + i * st, gj = j0 + j * st, q = gj * W.nx + gi, h = H[q], dx = (at(gi - 1, gj) - at(gi + 1, gj)), dz = (at(gi, gj - 1) - at(gi, gj + 1)), l = Math.hypot(dx, 2 * W.c, dz), ny = 2 * W.c / l;
    P.set([W.x0 + gi * W.c, h, W.z0 + gj * W.c], o * 3); N.set([dx / l, ny, dz / l], o * 3);
    const v = W.veg[q] / 15, b = W.built[q] / 15, r = hash(gi, gj);
    tc.copy(G1).lerp(G5, r * .5 * (1 - v)).lerp(G2, smooth(.2, .75, v)); C.set([tc.r, tc.g, tc.b], o * 3);
    A[o * 4] = (1 - smooth(.15, .45, v)) * (1 - smooth(.03, .25, b)) * smooth(.985, .997, ny); A[o * 4 + 1] = clamp(Math.hypot(dx, dz) / (2 * W.c), 0, 1.6); A[o * 4 + 2] = v; A[o * 4 + 3] = b;
  }
  let s = n; for (const e of E) for (const q of e) { for (let k = 0; k < 3; k++) { P[s * 3 + k] = P[q * 3 + k]; N[s * 3 + k] = N[q * 3 + k]; C[s * 3 + k] = C[q * 3 + k]; } for (let k = 0; k < 4; k++) A[s * 4 + k] = A[q * 4 + k]; P[s * 3 + 1] -= 6 + st * 5; s++; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('aF', new T.BufferAttribute(A, 4)); g.setIndex(gridIndex(nx, nz)); const bx = [W.x0 + i0 * W.c, W.x0 + (i0 + nx * st) * W.c, W.z0 + j0 * W.c, W.z0 + (j0 + nz * st) * W.c], on = c => c.bx[0] <= bx[1] && c.bx[1] >= bx[0] && c.bx[2] <= bx[3] && c.bx[3] >= bx[2], K = st > 1 ? [] : W.cuts.filter(on), R = W.bores.filter(on); if (R.length) cut(g, K, R, nx * nz * 6); g.computeBoundingSphere(); return g;
}
function cut(g, K, R, n0) { // the ground is opened exactly along the tunnel's outer walls and roof
  const nm = ['position', 'normal', 'color', 'aF'], sz = [3, 3, 3, 4], at = nm.map(n => g.attributes[n].array), I = g.index.array, nw = [[], [], [], []], ix = []; let n = at[0].length / 3; const add = v => { let o = 0; for (let k = 0; k < 4; k++) for (let e = 0; e < sz[k]; e++) nw[k].push(v[o++]); return n++; };
  const vert = i => { const v = []; for (let k = 0; k < 4; k++) for (let e = 0; e < sz[k]; e++) v.push(at[k][i * sz[k] + e]); return v; }, half = (P, f) => { const a = [], b = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = f(p), v = f(q); (u >= 0 ? a : b).push(p); if ((u >= 0) !== (v >= 0)) { const t = u / (u - v), m = p.map((e, j) => e + (q[j] - e) * t); a.push(m); b.push(m); } } return [a, b]; };
  for (let i = 0; i < I.length; i += 3) { const id = [I[i], I[i + 1], I[i + 2]], X = id.map(k => at[0][k * 3]), Z = id.map(k => at[0][k * 3 + 2]), C = (i < n0 ? K : R).filter(c => Math.max(...X) >= c.bx[0] && Math.min(...X) <= c.bx[1] && Math.max(...Z) >= c.bx[2] && Math.min(...Z) <= c.bx[3]); if (!C.length) { ix.push(...id); continue; }
    let L = [id.map(vert)], hit = 0; for (const c of C) { const out = [], sv = p => (p[0] - c.x) * c.S + (p[2] - c.z) * c.C, ov = p => (p[0] - c.x) * c.C - (p[2] - c.z) * c.S; for (const P0 of L) { let P = P0; const parts = []; for (const f of [p => c.s0 - sv(p), p => sv(p) - c.s1, p => ov(p) - c.w, p => -c.w - ov(p), p => p[1] - c.y - sv(p) * c.g, p => c.y + sv(p) * c.g - c.t.crown - .8 - p[1]]) { const [a, b] = half(P, f); if (a.length > 2) parts.push(a); P = b; if (P.length < 3) break; } if (P.length < 3) out.push(P0); else { out.push(...parts); hit = 1; } } L = out; }
    if (!hit) { ix.push(...id); continue; } for (const P of L) { const v = P.map(add); for (let k = 2; k < v.length; k++) ix.push(v[0], v[k - 1], v[k]); } }
  nm.forEach((k, j) => { const a = new Float32Array(at[j].length + nw[j].length); a.set(at[j]); a.set(nw[j], at[j].length); g.setAttribute(k, new T.BufferAttribute(a, sz[j])); }); g.setIndex(n > 65535 ? new T.Uint32BufferAttribute(ix, 1) : new T.Uint16BufferAttribute(ix, 1));
}
const noiseTex = () => canvasTex(256, 256, (g, w) => { // tiles: a sum of whole waves
  const d = g.createImageData(w, w), wv = [...Array(46)].map((_, i) => [Math.round((hash(i, 1) - .5) * (6 + i * 1.6)), Math.round((hash(i, 2) - .5) * (6 + i * 1.6)), hash(i, 3) * 6.28]);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let s = 0; for (const [a, b, p] of wv) s += Math.sin((a * x + b * y) / w * 6.2832 + p); const v = clamp(128 + s * 11 + (hash(x, y) - .5) * 60, 0, 255); d.data.set([v, v, v, 255], (y * w + x) * 4); } g.putImageData(d, 0, 0);
});
export const NOISE = {};
export function makeGround() {
  NOISE.t = noiseTex(); NOISE.t.colorSpace = T.NoColorSpace; const mat = groundMat(); W.chunks = []; const back = new T.Color('#4c6a2c');
  for (let j = 0; j * CH < W.nz - 1; j++) for (let i = 0; i * CH < W.nx - 1; i++) {
    const x = W.x0 + (i + .5) * CH * W.c, z = W.z0 + (j + .5) * CH * W.c, m = new T.Mesh(new T.BufferGeometry(), mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; W.group.add(m); W.chunks.push({ i, j, x, z, m, l: -1 });
  }
}
export function lodGround(cam, budget = 6) {
  const q = W.q || 1;
  for (const c of W.chunks) { const d = Math.max(0, Math.hypot(cam.x - c.x, cam.z - c.z) - 340) + Math.max(0, cam.y - height(c.x, c.z)) * .6; c.b ??= W.cuts.some(k => k.bx[0] <= c.x + 240 && k.bx[1] >= c.x - 240 && k.bx[2] <= c.z + 240 && k.bx[3] >= c.z - 240) ? 1 : 0; c.w = d < (c.b ? 1700 : 520 * q) ? 0 : d < 1500 * q ? 1 : d < 3600 * q ? 2 : 3; c.d = d; }
  const todo = W.chunks.filter(c => c.l !== c.w && !(c.l >= 0 && c.w > c.l && !(c.b && !c.w) && c.d < [520, 1500, 3600][c.l] * q * 1.15)).sort((a, b) => a.d - b.d).slice(0, budget);
  for (const c of todo) { const g = chunkGeo(c.i, c.j, LODS[c.w]); if (g) { c.m.geometry.dispose(); c.m.geometry = g; c.m.visible = true; } c.l = c.w; } return todo.length;
}

/* ---------- roads, rails, bridges ---------- */
const matOf = r => r.c === 'motorway' ? 'motorway' : r.c === 'rail' ? 'rail' : /trunk|primary|secondary|tertiary/.test(r.c) && !r.link ? 'trunk' : /track|path|footway|steps/.test(r.c) ? 'track' : 'street';
const order = { motorway: .16, trunk: .13, street: .1, track: .07, rail: .2 };
export const dirs = p => p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], x = b[0] - a[0], z = b[2] - a[2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
class Bins { constructor(s) { this.s = s; this.m = new Map(); } get(x, z, k = '') { const q = Math.floor(x / this.s) + ',' + Math.floor(z / this.s) + ',' + k; let b = this.m.get(q); if (!b) this.m.set(q, b = { k, p: [], n: [], u: [], i: [] }); return b; } }
/** Nothing grows here. */
W.mows = []; W.cut = (x, z, h, hw, hl) => { const c = [x, z, Math.sin(h), Math.cos(h), hw, hl]; W.mows.push(c); W.clrN++; return () => { W.mows = W.mows.filter(q => q !== c); W.clrN++; }; }; /** Keeps grass off a winding track of half width hw, until the function it gives back is called. */ W.mowAlong = (pts, hw) => { const m = new Set(), n = Math.ceil(hw); for (const [x, , z] of pts) for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(i, j) < hw) m.add((Math.floor(x + i) + 9000) * 32768 + Math.floor(z + j) + 9000); W.strips.push(m); W.clrN++; return () => { W.strips = W.strips.filter(q => q !== m); W.clrN++; }; }; W.strips = []; W.mown = (x, z) => W.strips.some(m => m.has((Math.floor(x) + 9000) * 32768 + Math.floor(z) + 9000)) || W.mows.some(([a, b, s, c, w, l]) => { const u = x - a, v = z - b; return Math.abs(u * c - v * s) < w && Math.abs(u * s + v * c) < l; }); W.clr = new Set(); W.clrN = 0; W.mark = (x, z, r) => { W.clrN++; for (let i = Math.floor((x - r) / 3); i <= (x + r) / 3; i++) for (let j = Math.floor((z - r) / 3); j <= (z + r) / 3; j++) if (Math.hypot(i * 3 + 1.5 - x, j * 3 + 1.5 - z) < r + 1.5) W.clr.add(i * 16384 + j); }; W.bare = (x, z) => W.clr.has(Math.floor(x / 3) * 16384 + Math.floor(z / 3));
W.decks = new Map(); const DK = 24; const dk = (x, z) => Math.floor(x / DK) * 4096 + Math.floor(z / DK);
export function makeRoads() {
  const rm = roadMat(), RT = { street: 0, trunk: 1, motorway: 2, track: 3, rail: 4 }, B = new Bins(960), dec = new Build(), posts = []; let xb = null;
  const En = new Map(); for (const r of W.roads) if (r.k !== 2) for (const e of [0, 1]) { const a = r.p[e ? r.p.length - 1 : 0], b = r.p[e ? r.p.length - 2 : 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, k = a[0] + '_' + a[2]; let L = En.get(k); if (!L) En.set(k, L = []); L.push([r, (b[0] - a[0]) / l, (b[2] - a[2]) / l]); }
  const bend = (r, D) => { for (const e of [0, 1]) { const a = r.p[e ? r.p.length - 1 : 0]; let bs = -.5, q = null, me = null; const L = En.get(a[0] + '_' + a[2]); for (const u of L) if (u[0] === r) me = u; for (const u of L) if (u[0] !== r && Math.abs(u[0].w - r.w) < 9) { const d = u[1] * me[1] + u[2] * me[2]; if (d < bs) { bs = d; q = u; } } if (!q) continue; let x = me[1] - q[1], z = me[2] - q[2]; const l = Math.hypot(x, z) * (e ? -1 : 1); D[e ? D.length - 1 : 0] = [x / l, z / l]; } return D; }; // two pieces end to end share one seam
  for (const r of W.roads) {
    if (r.k === 2) { if (r.c !== 'rail') continue; portal(dec, r, 0); portal(dec, r, 1); continue; }
    const k = matOf(r), b = B.get(r.p[0][0], r.p[0][2], k), D = bend(r, dirs(r.p)), hw = r.w / 2; if (r.k === 1) for (const E of [0, 1]) { // its ends lean as the ground road does
      const n = r.p.length, j = E ? n - 1 : 0, p = r.p[j], g = c => height(p[0] - D[j][1] * c * hw, p[2] + D[j][0] * c * hw); if (Math.abs(g(0) - p[1]) > .3) continue; const T0 = clamp((g(1) - g(-1)) / (2 * hw), -.13, .13); let s = 0; const S = []; for (let i = 0; i < n; i++) { const k = E ? n - 1 - i : i, q = E ? k + 1 : k - 1; if (i) s += Math.hypot(r.p[k][0] - r.p[q][0], r.p[k][2] - r.p[q][2]); S[k] = s; } const F = Math.min(40, s); for (let k = 0; k < n; k++) r.p[k][3] = (r.p[k][3] || 0) + T0 * (1 - smooth(0, F, S[k])); }
    const up = order[k], o = b.p.length / 3, cr = r.k ? [-1, 1] : [-1, 0, 1], n = cr.length; let s = 0;
    r.p.forEach((p, i) => {
      if (i) s += Math.hypot(p[0] - r.p[i - 1][0], p[2] - r.p[i - 1][2]);
      for (const c of cr) { const x = p[0] - D[i][1] * c * hw, z = p[2] + D[i][0] * c * hw; b.p.push(x, (r.k ? p[1] + (p[3] || 0) * c * hw : Math.max(height(x, z), c ? -1e9 : p[1])) + up, z); b.n.push(0, 1, 0); b.u.push(c * hw, s, hw, RT[k]); }
      if (i && !r.k) { // where the ground bends under it, the tar is laid in smaller pieces
        const q = r.p[i - 1], l = Math.hypot(p[0] - q[0], p[2] - q[2]), at = (t, c) => { const x = lerp(q[0] - D[i - 1][1] * c * hw, p[0] - D[i][1] * c * hw, t), z = lerp(q[2] + D[i - 1][0] * c * hw, p[2] + D[i][0] * c * hw, t); return [x, height(x, z), z]; }, m = Math.max(2, Math.ceil(l / 3)); let bad = 0;
        for (let a = 0; a <= m && bad < 2; a++) for (const c of [-1, -.75, -.5, -.25, 0, .25, .5, .75, 1]) { const t = a / m, k0 = c < 0 ? -1 : 0, f = c - k0, Y = j => lerp(at(j, k0)[1], at(j, k0 + 1)[1], f); if (at(t, c)[1] > lerp(Y(0), Y(1), t) + .09) { bad = at(t, c)[1] > lerp(Y(0), Y(1), t) + .3 ? 2 : 1; if (bad > 1) break; } }
        if (bad) { const fine = bad > 1, nl = Math.max(1, Math.ceil(l / (fine ? 1.2 : 3))), nc = Math.max(2, Math.ceil(hw / (fine ? .7 : 2)) * 2); (xb ??= []).push(() => { const b = B.get(r.p[0][0], r.p[0][2], k), o = b.p.length / 3; for (let a = 0; a <= nl; a++) for (let c = 0; c <= nc; c++) { const g = c / nc * 2 - 1, v = at(a / nl, g); if (fine && a && a < nl) for (const [j, k] of [[.5, 0], [-.5, 0], [0, 1], [0, -1], [.5, 1], [-.5, -1]]) v[1] = Math.max(v[1], at(clamp((a + j) / nl, 0, 1), clamp(g + k / nc, -1, 1))[1]); b.p.push(v[0], v[1] + up, v[2]); b.n.push(0, 1, 0); b.u.push(g * hw, s0 + l * a / nl, hw, RT[k]); } for (let a = 0; a < nl; a++) for (let c = 0; c < nc; c++) { const w = nc + 1, q = o + a * w + c; b.i.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); } }); const s0 = s - l; return; }
      }
      if (i) for (let c = 0; c < n - 1; c++) { const q = o + (i - 1) * n + c; b.i.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); }
    });
    if (xb) { for (const q of xb) q(); xb = null; }
    if (r.k === 1) deck(dec, r, D);
    if (/trunk|motorway|primary|tertiary/.test(r.c) && !r.link && !r.k) { let a = 0; r.p.forEach((p, i) => { if (i) a += Math.hypot(p[0] - r.p[i - 1][0], p[2] - r.p[i - 1][2]); if (a > 38) { a = 0; if (builtAt(p[0], p[2]) > 1) posts.push([p[0] - D[i][1] * (hw + .8), p[1], p[2] + D[i][0] * (hw + .8), Math.atan2(D[i][1], -D[i][0])]); } }); }
  }
  for (const b of B.m.values()) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('aR', new T.Float32BufferAttribute(b.u, 4)); g.setIndex(b.i); const m = new T.Mesh(g, rm); m.receiveShadow = true; m.renderOrder = 1; W.group.add(m); }
  W.group.add(dec.mesh());
  // street lamps, but never in the middle of a crossing
  const tar = W.tar = new Set(), tk = (x, z) => Math.floor(x / 2) * 16384 + Math.floor(z / 2); W.onTar = (x, z) => tar.has(tk(x, z));
  for (const r of W.roads) if (!r.k && !/path|footway|steps/.test(r.c)) for (let i = 1; i < r.p.length; i++) { const [x0, , z0] = r.p[i - 1], [x1, , z1] = r.p[i], l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 1.6), m = Math.ceil(r.w / 1.6); for (let a = 0; a <= n; a++) for (let b = 0; b <= m; b++) { const s = (b / m - .5) * r.w; tar.add(tk(x0 + (x1 - x0) * a / n - (z1 - z0) / (l || 1) * s, z0 + (z1 - z0) * a / n + (x1 - x0) / (l || 1) * s)); } }
  const rs = new Map(); for (const r of W.roads) if (!r.k) { const u = order[matOf(r)]; for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], s = [a[0], a[2], b[0], b[2], r.w / 2, u], e = r.w / 2 + 1; for (let x = Math.floor((Math.min(a[0], b[0]) - e) / 24); x <= Math.floor((Math.max(a[0], b[0]) + e) / 24); x++) for (let z = Math.floor((Math.min(a[2], b[2]) - e) / 24); z <= Math.floor((Math.max(a[2], b[2]) + e) / 24); z++) { const k = x * 4096 + z; let L = rs.get(k); if (!L) rs.set(k, L = []); L.push(s); } } }
  /** How high the road lies above the bare ground here: nothing beside it. */
  W.roadUp = (x, z) => { let m = .01; for (const s of rs.get(Math.floor(x / 24) * 4096 + Math.floor(z / 24)) ?? []) { const dx = s[2] - s[0], dz = s[3] - s[1], t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t) - s[4]; if (d < .35) m = Math.max(m, s[5] * clamp(1 - d / .35, 0, 1)); } return m; };
  const ok = posts.filter(p => !W.onTar(p[0], p[2]) && !near(p[0], p[2])?.some(b => inside(b.p, p[0], p[2]))); posts.length = 0; posts.push(...ok);
  const lamp = new Build().cyl('#8b9296', .09, .06, 7, 0, 3.5, 0, 0, 0, 6).box('#8b9296', .07, .07, 1.7, 0, 6.95, .8).box('#e9e4d2', .2, .1, .5, 0, 6.9, 1.6).geo(), I = new T.InstancedMesh(lamp, PAINT, posts.length), M = new T.Object3D(); W.lamps = posts;
  posts.forEach((p, i) => { M.position.set(p[0], height(p[0], p[2]), p[2]); M.rotation.y = p[3]; M.updateMatrix(); I.setMatrixAt(i, M.matrix); }); I.frustumCulled = false; W.group.add(I);
  const lp = []; for (const p of posts) lp.push(p[0] + Math.sin(p[3]) * 1.6, height(p[0], p[2]) + 6.8, p[2] + Math.cos(p[3]) * 1.6);
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lp, 3)); W.glow = new T.Points(lg, new T.PointsMaterial({ size: 5, map: haloTex(), color: '#ffc477', transparent: true, depthWrite: false, blending: T.AdditiveBlending })); W.glow.frustumCulled = false; W.group.add(W.glow);
}
export const haloTex = () => { const n = 64, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.hypot(i % n - 31.5, (i / n | 0) - 31.5) / 32, v = r >= 1 ? 0 : Math.min(1, (.0035 / (r * r + .0032)) * (1 - r) ** 1.5); d.set([255, 255, 255, 255 * v], i * 4); } const t = new T.DataTexture(d, n, n); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };
const dotTex = () => dotTex.t ??= canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, false);
function deck(B, r, D) {
  B.at(); const rail = r.c === 'rail', old = /Amrutanjan/.test(r.name || ''), c = old ? '#6e6152' : rail ? '#6b625a' : '#b1aca1'; let s = 99, L = 0; r.p.forEach((p, i) => { if (i) L += Math.hypot(p[0] - r.p[i - 1][0], p[2] - r.p[i - 1][2]); });
  for (let i = 1; i < r.p.length; i++) {
    const a = r.p[i - 1], b = r.p[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]), h = Math.atan2(b[0] - a[0], b[2] - a[2]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, z = (a[2] + b[2]) / 2, tl = -Math.atan2(b[1] - a[1], l), hw = r.w / 2 + .35, ll = Math.hypot(l, b[1] - a[1]) + .25;
    const e = { a, b, hw: hw + .2 }; const R = hw + 1.5; for (let i = Math.floor((Math.min(a[0], b[0]) - R) / DK); i <= Math.floor((Math.max(a[0], b[0]) + R) / DK); i++) for (let j = Math.floor((Math.min(a[2], b[2]) - R) / DK); j <= Math.floor((Math.max(a[2], b[2]) + R) / DK); j++) { const k = i * 4096 + j; let u = W.decks.get(k); if (!u) W.decks.set(k, u = new Set()); u.add(e); }
    const at = (j, o, u) => { const p = r.p[j]; return [p[0] - D[j][1] * o, p[1] + u + (p[3] || 0) * o, p[2] + D[j][0] * o]; }, strip = (c, o0, u0, o1, u1) => B.quad(c, at(i - 1, o0, u0), at(i - 1, o1, u1), at(i, o1, u1), at(i, o0, u0)), pc = old ? '#7d705f' : '#c9c4b6', H = hw + .12, G = hw - .13;
    strip(c, -H, -.03, H, -.03); strip(c, H, -1.13, -H, -1.13); strip(c, H, -.03, H, -1.13); strip(c, -H, -1.13, -H, -.03);
    strip(pc, -G, .88, -G, -.03); strip(pc, -H, .88, -G, .88); strip(pc, -H, -.03, -H, .88); strip(pc, G, -.03, G, .88); strip(pc, G, .88, H, .88); strip(pc, H, .88, H, -.03);
    if (y - height(x, z) < 11) for (let q = 0; q <= l; q += 4) W.mark(lerp(a[0], b[0], q / l), lerp(a[2], b[2], q / l), hw + 3.2);
    s += l; const g = height(x, z); if (s > (L > 200 ? 34 : 20) && y - g > 3.2) { s = 0; const ph = y - g - 1; B.box(c, hw * (r.w > 8 ? 1.1 : 1.5), ph + 3, 2.2, x, g + ph / 2 - 1.5, z, 0, h, 0); B.box(c, hw * 1.9, 1.2, 2.8, x, y - 1.6, z, 0, h, 0); }
  }
}
function portal(B, r, e) { { const a = r.p[e], b = r.p[1 - e], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; for (let q = -14; q < 7; q += 4) W.mark(a[0] + (b[0] - a[0]) / l * q, a[2] + (b[2] - a[2]) / l * q, r.w / 2 + 3); }
  const p = r.p[e], q = r.p[1 - e], h = Math.atan2(q[0] - p[0], q[2] - p[2]), g = height(p[0], p[2]), w = r.w / 2 + 1.2; B.at(p[0], Math.min(g, p[1]), p[2], h);
  B.slab('#8b8378', 1.6, 8.4, 5, -w - .4, 0, 1).slab('#8b8378', 1.6, 8.4, 5, w + .4, 0, 1).slab('#958c80', w * 2 + 5, 2.6, 5, 0, 6.6, 1).box('#0b0b0c', w * 2, 7, .3, 0, 3.4, 3.2); B.at();
}
/** Highest thing to stand on at x,z that isn't above y. */
export function floor(x, z, y = 1e9) {
  if (y < 1e8 && !W.fly) { const t = tunAt(x, z, y); if (t) return t.y; }
  let g = height(x, z); const s = W.decks.get(dk(x, z));
  if (s) for (const { a, b, hw } of s) { const dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz, t = ((x - a[0]) * dx + (z - a[2]) * dz) / l; if (t < -.03 || t > 1.03) continue; if (Math.abs((x - a[0]) * dz - (z - a[2]) * dx) / Math.sqrt(l) > hw) continue; const h = a[1] + (b[1] - a[1]) * t + lerp(a[3] || 0, b[3] || 0, t) * ((z - a[2]) * dx - (x - a[0]) * dz) / Math.sqrt(l); if (h > g && h < y + 2.2) g = h; }
  if (W.paved?.(x, z)) g += W.paveH; const B = near(x, z); if (B) for (const b of B) if (b.top > g && b.top < y + .9 && inside(b.p, x, z)) g = b.top; return g;
}

/* ---------- buildings ---------- */
const BG = 32, bk = (x, z) => Math.floor(x / BG) * 4096 + Math.floor(z / BG); W.bgrid = new Map(); export const near = (x, z) => W.bgrid.get(bk(x, z));
export function inside(p, x, z) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }
export function solid(p, y0, top) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]); } const o = { p, y0, top, x: (a + b) / 2, z: (c + d) / 2 }; for (let x = Math.floor((a - 2) / BG); x <= Math.floor((b + 2) / BG); x++) for (let z = Math.floor((c - 2) / BG); z <= Math.floor((d + 2) / BG); z++) { const k = x * 4096 + z; let q = W.bgrid.get(k); if (!q) W.bgrid.set(k, q = []); q.push(o); } return o; }
export const solidBox = (x, z, w, d, ry, y0, h) => { const c = Math.cos(ry), s = Math.sin(ry); return solid([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => [x + a * w / 2 * c + b * d / 2 * s, z - a * w / 2 * s + b * d / 2 * c]), y0, y0 + h); };
const WALLS = ['#d9cdb4', '#cbb995', '#d6ae8a', '#b9c2b3', '#cfbcb6', '#a9b7bd', '#ddd6c8', '#c39a7b', '#d3c189', '#b3a797', '#c4cbc6', '#b5806c', '#9aad97', '#c8a9a0', '#8fa9ad', '#d8d2c4'], TIN = ['#8a4a35', '#7a3c2c', '#97908a', '#6f7d86', '#3f6f9e', '#a5573c', '#8c8078', '#4d86b0', '#6d5546'], SLAB = ['#a39d92', '#8f8a80', '#b3aca0', '#97907f', '#a7624a'];
// Plots where a temple, mosque or shrine of its own stands instead (real.js).
const GT0 = [[73.28357, 18.8043], [73.2851, 18.80095]], FREE = [[-236, 120, 9], [-337, 29, 8], [-117, 913, 9], [15, -1427, 9], [-589, -813, 8], [-317, 539, 9], [-1637, -815, 7]];
export async function makeBuildings(step) {
  let WA = [0, 0, 0, 0]; const mat = W.fac = facade(), B = new Map(), raw = W.rawB, big = new Set(); let t0 = performance.now();
  for (const r of W.roads) if (/trunk|primary|tertiary|secondary/.test(r.c)) for (const p of r.p) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) big.add(Math.floor(p[0] / 16 + a) * 4096 + Math.floor(p[2] / 16 + b));
  for (let n = 0; n < raw.length; n++) {
    if (!n) for (const [lo, la] of GT0) FREE.push([(lo - W.origin[0]) * W.mx, (W.origin[1] - la) * W.mz, 36]); const a = raw[n], k = a[0], p = []; let y0 = a[1] / 10 - .3, h = a[2] / 10 + .3; let X = 0, Z = 0, cx = 0, cz = 0; for (let i = 3; i < a.length; i += 2) { X += a[i]; Z += a[i + 1]; p.push(X / 2, Z / 2); cx += X / 2; cz += Z / 2; } const m = p.length / 2; cx /= m; cz /= m; if (FREE.some(f => Math.hypot(cx - f[0], cz - f[1]) < f[2])) continue; if (W.tunnels.some(t => t.way(p))) continue; { let lo = 1e9, hi = -1e9; for (let i = 0; i < p.length; i += 2) { const g = height(p[i], p[i + 1]); lo = Math.min(lo, g); hi = Math.max(hi, g); } const top = Math.max(y0 + h, hi + 2.3); y0 = Math.min(y0, lo - .3); h = top - y0; } // down to the lowest corner, and never drowned by the slope
    solid(p, k === 3 ? y0 + h - 1 : y0, y0 + h); const key = Math.floor(cx / 720) + ',' + Math.floor(cz / 720); let g = B.get(key); if (!g) B.set(key, g = { p: [], n: [], c: [], b: [], w: [], i: [] });
    const r = hash(cx, cz), r2 = hash(cz, cx), shop = k === 1 && big.has(Math.floor(cx / 16) * 4096 + Math.floor(cz / 16)), wc = k === 2 ? col(['#b8c0c2', '#9fb1ba', '#c9c3b4', '#8fa39a'][r * 4 | 0]) : col(WALLS[r * WALLS.length | 0]), kind = (k === 2 ? 3 : shop ? 4 : 2) + r2 * .98, top = y0 + h;
    const V = (x, y, z, nx, ny, nz, c, u, v, H, kd) => { g.p.push(x, y, z); g.n.push(nx, ny, nz); g.c.push(c.r, c.g, c.b); g.b.push(u, v, H, kd); g.w.push(...WA); return g.p.length / 3 - 1; };
    if (k !== 3) { const par = k === 1 ? .6 : .25; for (let i = 0; i < m; i++) { const j = (i + 1) % m, x0 = p[i * 2], z0 = p[i * 2 + 1], x1 = p[j * 2], z1 = p[j * 2 + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < .05) continue; const nx = (z1 - z0) / l, nz = -(x1 - x0) / l, cols = Math.max(1, Math.floor(l / (2.7 + r * .8))), bal = k === 1 && l > 5 && hash(x0, z1) < .5 ? Math.floor(hash(z0, x1) * cols) : -1; WA = [l, cols, bal, par]; const up = Math.min(Math.max(0, height((x0 + x1) / 2, (z0 + z1) / 2) - y0 - .1), Math.max(0, h - 3)), hu = h - up, vb = -1.5 - up; if (k < 2 && l > 1.5 && hu > 2.3) addWall([x0, z0, (x1 - x0) / l, (z1 - z0) / l, l, y0 + up, hu, kind, cols, bal, par, wc]);
      const o = V(x0, y0 - 1.5, z0, nx, 0, nz, wc, 0, vb, hu, kind); V(x1, y0 - 1.5, z1, nx, 0, nz, wc, l, vb, hu, kind); V(x1, top, z1, nx, 0, nz, wc, l, hu, hu, kind); V(x0, top, z0, nx, 0, nz, wc, 0, hu, hu, kind); g.i.push(o, o + 2, o + 1, o, o + 3, o + 2); } WA = [0, 0, 0, 0]; }
    const quad = m === 4, L1 = Math.hypot(p[2] - p[0], p[3] - p[1]), L2 = quad ? Math.hypot(p[4] - p[2], p[5] - p[3]) : 0;
    if (quad && (k === 0 || k === 2 || r2 < .12)) { // pitched sheet roof over the long side, with eaves
      const c = col(k === 2 ? ['#8fa0a8', '#6f8fa6', '#a9aaa4', '#7c5a4a'][r2 * 4 | 0] : TIN[r2 * TIN.length | 0]), s = L1 >= L2 ? 0 : 1, q = i => [p[((i + s) % 4) * 2], p[((i + s) % 4) * 2 + 1]], ex = (P) => [cx + (P[0] - cx) * 1.07, cz + (P[1] - cz) * 1.07], [A, Bq, C, D] = [0, 1, 2, 3].map(i => ex(q(i))), rh = Math.min(L1, L2) * (k === 2 ? .12 : .2), E = [(A[0] + D[0]) / 2, (A[1] + D[1]) / 2], F = [(Bq[0] + C[0]) / 2, (Bq[1] + C[1]) / 2], w = Math.min(L1, L2) / 2;
      const f = (P1, P2, R2, R1) => { const l = Math.hypot(P2[0] - P1[0], P2[1] - P1[1]) || 1, mx = (P1[0] + P2[0]) / 2 - (R1[0] + R2[0]) / 2, mz = (P1[1] + P2[1]) / 2 - (R1[1] + R2[1]) / 2, ml = Math.hypot(mx, mz) || 1, ny = ml / Math.hypot(ml, rh), hx = mx / ml * rh / Math.hypot(ml, rh), hz = mz / ml * rh / Math.hypot(ml, rh), o = V(P1[0], top - .1, P1[1], hx, ny, hz, c, 0, 0, 0, 1 + r * .9); V(P2[0], top - .1, P2[1], hx, ny, hz, c, l, 0, 0, 1 + r * .9); V(R2[0], top + rh, R2[1], hx, ny, hz, c, l, w, 0, 1 + r * .9); V(R1[0], top + rh, R1[1], hx, ny, hz, c, 0, w, 0, 1 + r * .9); g.i.push(o, o + 2, o + 1, o, o + 3, o + 2); };
      f(A, Bq, F, E); f(C, D, E, F); for (const [P1, P2, R] of [[D, A, E], [Bq, C, F]]) { const l = Math.hypot(P2[0] - P1[0], P2[1] - P1[1]) || 1, ex = (P2[1] - P1[1]) / l, ez = -(P2[0] - P1[0]) / l, o = V(P1[0], top - .1, P1[1], ex, 0, ez, wc, 0, 0, 0, .3); V(P2[0], top - .1, P2[1], ex, 0, ez, wc, 1, 0, 0, .3); V(R[0], top + rh, R[1], ex, 0, ez, wc, 0, 1, 0, .3); g.i.push(o, o + 1, o + 2, o, o + 2, o + 1); }
    } else {
      const c = col(k === 3 ? '#d9dfe0' : SLAB[r2 * SLAB.length | 0]), in1 = k === 1 ? .55 : 0, rt = top - in1, o = g.p.length / 3, sh = T.ShapeUtils.triangulateShape(p.reduce((a, v, i) => (i % 2 ? a[a.length - 1].y = v : a.push(new T.Vector2(v, 0)), a), []), []);
      for (let i = 0; i < m; i++) V(p[i * 2], rt, p[i * 2 + 1], 0, 1, 0, c, p[i * 2], p[i * 2 + 1], 0, r * .9); for (const t of sh) g.i.push(o + t[0], o + t[2], o + t[1]);
      if (in1) { // the inside of the parapet, and what stands on roofs here: the stair room and black water tanks
        for (let i = 0; i < m; i++) { const j = (i + 1) % m, x0 = p[i * 2], z0 = p[i * 2 + 1], x1 = p[j * 2], z1 = p[j * 2 + 1], o = V(x0, rt, z0, 0, .5, 0, c, 0, 0, 0, .2); V(x1, rt, z1, 0, .5, 0, c, 1, 0, 0, .2); V(x1, top, z1, 0, .5, 0, wc, 1, 1, 0, .2); V(x0, top, z0, 0, .5, 0, wc, 0, 1, 0, .2); g.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
        const e = Math.atan2(p[3] - p[1], p[2] - p[0]), cb = (x, z, w, H, d, c2, y) => { const co = Math.cos(e), si = Math.sin(e), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2 * co - b * d / 2 * si, z + a * w / 2 * si + b * d / 2 * co]); q.forEach((P, i) => { const Q = q[(i + 1) % 4], nx = (P[0] + Q[0]) / 2 - x, nz = (P[1] + Q[1]) / 2 - z, l = Math.hypot(nx, nz), o = V(P[0], y, P[1], nx / l, 0, nz / l, c2, 0, 0, 0, .4); V(Q[0], y, Q[1], nx / l, 0, nz / l, c2, 1, 0, 0, .4); V(Q[0], y + H, Q[1], nx / l, 0, nz / l, c2, 1, 1, 0, .4); V(P[0], y + H, P[1], nx / l, 0, nz / l, c2, 0, 1, 0, .4); g.i.push(o, o + 2, o + 1, o, o + 3, o + 2); }); const o = V(...[q[0][0], y + H, q[0][1]], 0, 1, 0, c2, 0, 0, 0, .4); for (let i = 1; i < 4; i++) V(q[i][0], y + H, q[i][1], 0, 1, 0, c2, 0, 0, 0, .4); g.i.push(o, o + 2, o + 1, o, o + 3, o + 2); };
        if (inside(p, cx, cz) && Math.min(L1, L2 || L1) > 6) { if (r < .55) cb(cx, cz, 3, 2.4, 2.8, wc, rt); const tx = cx + Math.cos(e) * 2.6, tz = cz + Math.sin(e) * 2.6; if (r2 > .35 && inside(p, tx, tz)) { cb(tx, tz, 1.15, 1.3, 1.15, col('#17181a'), rt + .3); cb(tx + Math.cos(e) * 1.4, tz + Math.sin(e) * 1.4, 1.1, 1.2, 1.1, r > .5 ? col('#17181a') : col('#d8d8d2'), rt + .3); } }
      }
    }
    if (performance.now() - t0 > 30) { step(n / raw.length); await new Promise(r => setTimeout(r)); t0 = performance.now(); }
  }
  W.rawB = null; W.bm = [];
  for (const [k, b] of B) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(b.n.map(v => v * 127)), 3, true)); g.setAttribute('color', new T.BufferAttribute(new Uint8Array(b.c.map(v => Math.sqrt(v) * 255)), 3, true)); g.setAttribute('aB', new T.Float32BufferAttribute(b.b, 4)); g.setAttribute('aW', new T.Float32BufferAttribute(b.w, 4)); g.setIndex(b.i); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; const [i, j] = k.split(',').map(Number); W.bm.push({ m, x: (i + .5) * 720, z: (j + .5) * 720 }); W.group.add(m); }
  mat.onBeforeCompile = (f => s => { f(s); s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb*=vColor.rgb;'); })(mat.onBeforeCompile);
}

/* ---------- water ---------- */
/** Lakes as a fine net that knows how far each point is from the shore; rivers as strips that know the same. */
/** Metres from a lake's mapped outline. */
export function shoreOf(p, x, z) { let d = 1e9; for (let k = 0; k < p.length; k++) { const a = p[k], b = p[(k + 1) % p.length], ux = b[0] - a[0], uz = b[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1), 0, 1); d = Math.min(d, Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t)); } return d; }
const LIP = 14; // the water reaches this far under the banks, and the ground draws the shoreline
export function makeWater() {
  wearPaint(PAINT); const P = [], A = [], I = [];
  for (const [, y, p] of W.lakes) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const c = clamp(Math.max(x1 - x0, z1 - z0) / 72, 3, 12), e = Math.ceil(LIP / c) + 1, nx = Math.ceil((x1 - x0) / c) + 1 + 2 * e, nz = Math.ceil((z1 - z0) / c) + 1 + 2 * e, f = p.flat(), o = P.length / 3, sd = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const X = x0 + (i - e) * c, Z = z0 + (j - e) * c; let d = shoreOf(p, X, Z); const ins = inside(f, X, Z), dep = y - height(X, Z); if (ins) d = Math.min(d + LIP, Math.max(dep, .04) * 4); else d = dep > 1.4 || W.onTar(X, Z) ? -d : Math.min(LIP - d, dep * 4); sd.push(d); P.push(X, y, Z); A.push(d); }
    for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) { const k = j * nx + i, q = [k - nx - 1, k - nx, k - 1, k]; if (q.every(e => sd[e] < 0)) continue; I.push(o + q[0], o + q[2], o + q[1], o + q[1], o + q[2], o + q[3]); }
  }
  for (const r of W.rivers) { const w = r[0], p = []; for (let i = 1; i < r.length; i += 3) { const b = [r[i], r[i + 2], r[i + 1]], a = p[p.length - 1], l = a ? Math.hypot(b[0] - a[0], b[2] - a[2]) : 0, m = Math.max(1, Math.ceil(l / 2.5)); let tar = 0; for (let k = 0; k <= m && !tar && a; k++) tar = W.onTar(lerp(a[0], b[0], k / m), lerp(a[2], b[2], k / m)); if (tar) for (let k = 1; k < m; k++) p.push([lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m), lerp(a[2], b[2], k / m)]); p.push(b); } const D = dirs(p), o = P.length / 3; p.forEach((q, i) => { for (const c of [-1, 0, 1]) { P.push(q[0] - D[i][1] * c * w * .62, q[1], q[2] + D[i][0] * c * w * .62); A.push((1 - Math.abs(c)) * w * .62); } if (i && !W.onTar((q[0] + p[i - 1][0]) / 2, (q[2] + p[i - 1][2]) / 2)) for (const e of [0, 1]) { const k = o + i * 3 + e; // under a road it runs in a pipe
      I.push(k - 3, k - 2, k, k - 2, k + 1, k); } }); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aD', new T.Float32BufferAttribute(A, 1)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I); const m = new T.Mesh(g, W.wm = waterMat()); m.receiveShadow = true; W.group.add(W.water = m);
}
export const lakeAt = (x, z) => { for (const l of W.lakes) { if (!l.f) { l.f = l[2].flat(); const X = l[2].map(a => a[0]), Z = l[2].map(a => a[1]); l.b = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]; } const b = l.b; if (x < b[0] - 12 || x > b[1] + 12 || z < b[2] - 12 || z > b[3] + 12) continue; if (inside(l.f, x, z)) return l[1]; const g = l[1] - height(x, z); if (g > .05 && g < 1.4 && shoreOf(l[2], x, z) < 12 && !W.onTar(x, z)) return l[1]; } return null; };
/** Falls: from the foot up the steepest way, a moving white veil. */
export function makeFalls() {
  const mat = W.fm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...W.uni, tN: { value: NOISE.t }, uL: { value: 1 } }, 
    vertexShader: 'varying vec2 u;void main(){u=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;}',
    fragmentShader: '#include <common>\nuniform sampler2D tN;uniform float uTime,uL;varying vec2 u;void main(){float n=texture2D(tN,vec2(u.x*.7,u.y*.05+uTime*.55)).r*.6+texture2D(tN,vec2(u.x*1.7,u.y*.09+uTime*.9)).r*.6;float e=smoothstep(0.,.3,u.x)*smoothstep(1.,.7,u.x);float a=smoothstep(.32,.8,n*e+.12*e);gl_FragColor=vec4(vec3(.86,.93,.96)*uL,a*.93);}' });
  const mist = [], spots = W.falls.map(f => [f[0], f[1], f[2] ? 11 : 6]); for (let i = 0, n = 0; i < 4000 && n < 16; i++) { const x = lerp(W.x0 + 300, W.x1 - 300, hash(i, 5)), z = lerp(W.z0 + 300, W.z1 - 300, hash(i, 9)), s = Math.hypot(height(x + 30, z) - height(x - 30, z), height(x, z + 30) - height(x, z - 30)) / 60; if (s > 1.05) { spots.push([x, z, 3 + hash(i) * 3]); n++; } }
  W.fallAt = [];
  for (let [x, z, w] of spots) {
    const p = [], n = new T.Vector3(); let y = height(x, z), y0 = y; for (let i = 0; i < 60; i++) { p.push([x, height(x, z), z]); slope(x, z, n); const l = Math.hypot(n.x, n.z); if (l < .3 && i > 8) break; x -= n.x / (l || 1) * 4; z -= n.z / (l || 1) * 4; } if (p[p.length - 1][1] - y0 < 25) continue; W.fallAt.push(p[0]);
    const P = [], U = [], I = [], D = dirs(p); p.forEach((q, i) => { for (const c of [0, .33, .67, 1]) { const ww = w * (1.25 - .5 * i / p.length), X = q[0] - D[i][1] * (c - .5) * ww, Z = q[2] + D[i][0] * (c - .5) * ww; P.push(X, height(X, Z) + 1 + Math.sin(c * 3.14) * .6, Z); U.push(c, q[1] - y0); } if (i) for (let c = 0; c < 3; c++) { const k = i * 4 + c; I.push(k - 4, k - 3, k, k - 3, k + 1, k); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = new T.Mesh(g, mat); m.renderOrder = 3; W.group.add(m); for (let i = 0; i < 14; i++) mist.push(p[0][0] + (hash(i, x) - .5) * w * 2, y0 + 1 + hash(i, z) * 7, p[0][2] + (hash(z, i) - .5) * w * 2);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(mist, 3)); W.mist = new T.Points(g, new T.PointsMaterial({ size: 16, map: dotTex(), transparent: true, opacity: .16, depthWrite: false, color: '#e8f1f4' })); W.group.add(W.mist);
}

