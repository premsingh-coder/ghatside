// The small lights of the evening: strings of bulbs over the market, a bulb at every stall, lamps on the temples, clay lamps on the steps.
import { T, clamp, lerp, hash } from './util.js'; import { W, height, near, inside } from './world.js'; import { L } from './landmarks.js'; import { GFX } from './gfx.js';
const B = [], wire = [], WARM = [1, .60, .24], GOLD = [1, .72, .36], WHITE = [1, .86, .66], DIYA = [1, .46, .12], MIX = [[1, .30, .10], [1, .62, .18], [.30, .85, .28], [.28, .52, 1], [1, .34, .62]];
const pr = W.prac = []; // lights strong enough to light the ground: x, y, z, strength, colour
const bulb = (x, y, z, c, s = .3, f = 0) => B.push(x, y, z, c[0], c[1], c[2], s, f);
/** Bulbs hung on a sagging wire from a to b. */
function string(a, b, gap, sag, c, s = .26) { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(l / gap)); let p = null; for (let i = 0; i <= n; i++) { const t = i / n, q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, lerp(a[2], b[2], t)]; if (p) wire.push(...p, ...q); p = q; if (i && i < n) bulb(q[0], q[1] - .1, q[2], c.length > 3 ? c[i % c.length] : c, s); } }
const turn = o => (a, y, c) => [o.x + Math.cos(o.h) * a + Math.sin(o.h) * c, o.y + y, o.z - Math.sin(o.h) * a + Math.cos(o.h) * c];
const up = (p, h = .16) => { p[1] = Math.max(p[1], height(p[0], p[2]) + h); return p; };
export function makeLamps() {
  let n = 0; // the market: strings from house to house across the street
  for (const [cx, cz, R, gap] of [[-30, 110, 200, 14], [-1990, -1160, 130, 14], [0, 200, 900, 26]]) for (const r of W.roads) {
    if (r.k || r.link || !/tert|resid|uncl|living|trunk|prim|second/.test(r.c)) continue; let go = 6; for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], l = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l; for (; go < l; go += gap) {
      const x = lerp(a[0], b[0], go / l), z = lerp(a[2], b[2], go / l); if (n > 170 || Math.hypot(x - cx, z - cz) > R || (gap > 20 && (Math.hypot(x + 30, z - 110) < 200 || !near(x, z)))) continue; const e = [];
      for (const s of [-1, 1]) for (let d = r.w / 2; d < 12; d += .5) { const X = x + nx * d * s, Z = z + nz * d * s, h = near(X, Z)?.find(q => inside(q.p, X, Z)); if (h) { const y = height(x, z); if (h.top - y > 4.2) e.push([X, y + Math.min(5.9, h.top - y - .3), Z]); break; } }
      if (e.length < 2) continue; n++; string(e[0], e[1], .62, .55, n % 3 ? GOLD : MIX, .24); if (n % 2) pr.push([x, height(x, z) + 5, z, .75, n % 3 ? GOLD : WARM]);
    } go -= l; }
  }
  W.strings = n;
  for (const [x, y, z, h] of W.sellers ?? []) { bulb(x + Math.sin(h) * .1, y + 1.95, z + Math.cos(h) * .1, WHITE, .42); pr.push([x, y + 1.9, z, .65, WHITE, 0, .26]); }
  for (const s of L.stalls ?? []) { const q = turn(s); string(q(-2.7, 3, 2.4), q(2.7, 3, 2.4), .45, .12, MIX, .22); bulb(...q(0, 2.6, .8), WHITE, .5); pr.push([...q(0, 2.6, 1.2), .95, WHITE, 0, .42]); }
  for (const t of W.temples ?? []) { // eaves, the four edges of the spire, the door, clay lamps on the plinth
    const q = turn(t), k = t.kind; if (t.hall) { const [w, y, z0, z1] = t.hall, c = [q(-w, y, z0), q(w, y, z0), q(w, y, z1), q(-w, y, z1)]; for (let i = 0; i < 4; i++) string(c[i], c[(i + 1) % 4], .55, 0, k ? GOLD : i % 2 ? GOLD : MIX, .22); }
    if (t.spire) { const [z, y, r0, rz, r1, H] = t.spire; for (const a of [-1, 1]) for (const c of [-1, 1]) if (t.curve) { const f = u => { const e = r0 * (1.05 - Math.pow(u, 1.7) * .81) + .12; return q(a * e, y + H * u, z + c * e); }; for (let i = 0; i < 6; i++) { string(f(i / 6), f((i + 1) / 6), .8, 0, GOLD, .26); bulb(...f(i / 6), GOLD, .26); } } else string(q(a * r0, y, z + c * rz), q(a * r1, y + H, z + c * r1), .8, 0, GOLD, .26); bulb(...q(0, y + H + .8, z), GOLD, .8); }
    if (t.door) { const [z, y] = t.door; for (const a of [-1, 1]) bulb(...q(a * 1.3, y + 1.9, z), WARM, .45); pr.push([...q(0, y + 2.4, z + 3.6), .62, WARM]); }
    for (const [a, b, c, d, y, m] of t.steps ?? []) for (let i = 0; i < m; i++) bulb(...up(q(lerp(a, b, i / (m - 1)), y, lerp(c, d, i / (m - 1)))), DIYA, .2, 1 + hash(i, a + y) * 9);
    if (t.steps) { const [a, b, c, d, y] = t.steps[0]; pr.push([...up(q((a + b) / 2, y + .8, (c + d) / 2 + .6), 1.1), .35, DIYA]); }
  }
  const s = L.station; if (s) { const q = turn(s); for (const e of [1, -1]) for (let i = -40; i <= 90; i += 10) { bulb(...q(e * 5.1, 4.25, i), [.82, .92, 1], .5); if (i % 20 === 0) pr.push([...q(e * 5.1, 4.2, i), .8, [.8, .9, 1]]); } }
  const v = L.vireshwar; if (v) { const l = W.lakes.find(a => /Viresh/.test(a[0])); if (l) { let c = 0; l[2].forEach((p, i) => { const o = l[2][(i + 1) % l[2].length], d = Math.hypot(o[0] - p[0], o[1] - p[1]); for (let t = 0; t < d; t += 1.3) { const x = lerp(p[0], o[0], t / d), z = lerp(p[1], o[1], t / d); if (Math.hypot(x - v.x, z - v.z) < 62) { bulb(x, Math.max(height(x, z), l[1]) + .16, z, DIYA, .2, 1 + hash(x, z) * 9); if (++c % 14 === 0) pr.push([x, Math.max(height(x, z), l[1]) + .9, z, .4, DIYA]); } } }); } }
  const N = B.length / 8, P = new Float32Array(N * 3), C = new Float32Array(N * 3), S = new Float32Array(N * 2); for (let i = 0; i < N; i++) { P.set(B.slice(i * 8, i * 8 + 3), i * 3); C.set(B.slice(i * 8 + 3, i * 8 + 6), i * 3); S.set(B.slice(i * 8 + 6, i * 8 + 8), i * 2); }
  const g = new T.BufferGeometry(); for (const [k, a, m] of [['position', P, 3], ['aC', C, 3], ['aS', S, 2]]) g.setAttribute(k, new T.BufferAttribute(a, m));
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: W.uni, vertexShader: 'attribute vec3 aC;attribute vec2 aS;uniform float uH,uTime,uNight;varying vec3 c;varying float k;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=max(-p.z,.3),s=aS.x*2.6*projectionMatrix[1][1]*uH*.5/d,m=clamp(s,2.2,64.);k=min(1.,s*s/(m*m)*2.2);float f=aS.y>.5?.72+.28*sin(uTime*(7.+aS.y)+aS.y*40.)*sin(uTime*3.1+aS.y*17.):1.;c=aC*f*uNight*smoothstep(1500.,700.,d);gl_PointSize=uNight<.05?0.:m;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 c;varying float k;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float h=pow(1.-r,4.)*.16+pow(1.-r,12.)*.6,b=smoothstep(.16,.05,r);gl_FragColor=vec4((c*(h+b*2.6)+vec3(1.,.9,.75)*b*dot(c,vec3(.8)))*k,1.);}' })); m.frustumCulled = false; m.renderOrder = 6; W.group.add(m); W.bulbs = m;
  const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(wire, 3)); W.group.add(new T.LineSegments(w, new T.LineBasicMaterial({ color: '#1b1b1c', transparent: true, opacity: .55 })));
  for (const p of W.lamps) pr.push([p[0] + Math.sin(p[3]) * 1.6, height(p[0], p[2]) + 6.5, p[2] + Math.cos(p[3]) * 1.6, 1.5, WARM, 1]);
}
/** Gives the nearest lights to the picture (soft cones, warm ground) and the very nearest to real light sources. */
const cur = []; export function nearLamps(x, z, night, real, dt) {
  if (night < .04) { GFX.la.forEach(v => { v.w = 0; }); real.forEach(l => { l.intensity = 0; }); cur.length = 0; return; }
  const q = pr.map(p => [Math.hypot(p[0] - x, p[2] - z) - p[3] * 14, p]).filter(a => a[0] < 105).sort((a, b) => a[0] - b[0]);
  const n = GFX.q > 1 ? 8 : 5, pick = []; for (const [, p] of q) { if (pick.length >= n) break; if (pick.every(o => Math.hypot(o[0] - p[0], o[2] - p[2]) > 5)) pick.push(p); }
  for (let i = 0; i < n; i++) { let c = cur[i]; if (!c) c = cur[i] = { p: null, k: 0 }; if (c.p && !pick.includes(c.p)) { c.k -= dt * 2.5; if (c.k <= 0) c.p = null; } else if (c.p) c.k = Math.min(1, c.k + dt * 2.5); }
  for (const p of pick) if (!cur.some(c => c.p === p)) { const c = cur.find(c => !c.p); if (c) { c.p = p; c.k = 0; } }
  for (let i = 0; i < n; i++) { const c = cur[i], l = real[i], v = GFX.la[i]; if (!c.p) { v.w = 0; if (l) l.intensity = 0; continue; } const p = c.p, d = Math.hypot(p[0] - x, p[2] - z), f = c.k * clamp((125 - d) / 30, 0, 1); v.set(p[0], p[1], p[2], p[3] * f); GFX.lc[i].setRGB(...p[4]); if (l) { l.position.set(p[0], p[1] - .1, p[2]); l.color.setRGB(...p[4]); l.intensity = 95 * p[3] * f * night * (p[6] ?? 1); /* a bulb just over a table needs far less than a street lamp */ } }
}
