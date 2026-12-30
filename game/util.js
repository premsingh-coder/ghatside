// Small helpers shared by every module: colours, hashing and a builder that merges simple shapes into one mesh.
import * as T from '../lib/three.module.min.js';
export { T };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const hash = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const cc = {}; export const col = s => cc[s] ??= new T.Color(s);
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

const M = new T.Matrix4(), Qn = new T.Quaternion(), Eu = new T.Euler(), V = new T.Vector3(), S = new T.Vector3(), N3 = new T.Matrix3(), v = new T.Vector3();
export class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.base = new T.Matrix4(); }
  at(x = 0, y = 0, z = 0, ry = 0) { this.base.makeRotationY(ry).setPosition(x, y, z); return this; }
  add(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    if (g.index) g = g.toNonIndexed();
    M.compose(V.set(x, y, z), Qn.setFromEuler(Eu.set(rx, ry, rz)), S.set(sx, sy, sz)).premultiply(this.base); N3.getNormalMatrix(M);
    const P = g.attributes.position, N = g.attributes.normal; c = col(c);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(N3).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b);
    }
    return this;
  }
  quad(c, a, b, d, e) { // four corners, seen from the side they turn left around
    c = col(c); V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); v.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]); V.cross(v).normalize();
    for (const q of [a, b, d, a, d, e]) { this.p.push(...q); this.n.push(V.x, V.y, V.z); this.c.push(c.r, c.g, c.b); } return this;
  }
  box(c, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.add(BOX, c, x, y, z, rx, ry, rz, w, h, d); } // centred
  slab(c, w, h, d, x = 0, y = 0, z = 0, ry = 0) { return this.add(BOX, c, x, y + h / 2, z, 0, ry, 0, w, h, d); } // stands on y
  cyl(c, r0, r1, h, x = 0, y = 0, z = 0, rx = 0, rz = 0, seg = 10) { return this.add(new T.CylinderGeometry(r1, r0, h, seg), c, x, y, z, rx, 0, rz); }
  ball(c, r, x, y, z, sy = 1, seg = 10) { return this.add(new T.SphereGeometry(r, seg, Math.ceil(seg * .7)), c, x, y, z, 0, 0, 0, 1, sy, 1); }
  lathe(c, pts, x = 0, y = 0, z = 0, seg = 16) { return this.add(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg), c, x, y, z); }
  gable(c, w, h, d, x = 0, y = 0, z = 0, ry = 0) { return this.add(GAB, c, x, y, z, 0, ry, 0, w, h, d); }
  side(c, pts, w, x = 0, y = 0, z = 0, bev = .06) { // a side view (z forward, y up) given a width: car bodies
    const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
    const g = new T.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(-Math.PI / 2); return this.add(g, c, x, y, z);
  }
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    return g;
  }
  mesh(mat = PAINT, cast = true) { const m = new T.Mesh(this.geo(), mat); m.castShadow = cast; m.receiveShadow = true; return m; }
}
const BOX = new T.BoxGeometry(1, 1, 1).toNonIndexed();
const GAB = (() => { // ridge along z, unit size, stands on y=0
  const a = [-.5, 0, -.5], b = [.5, 0, -.5], c = [.5, 0, .5], d = [-.5, 0, .5], e = [0, 1, -.5], f = [0, 1, .5], t = [a, d, f, a, f, e, c, b, e, c, e, f, b, a, e, d, c, f];
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(t.flat(), 3)); g.computeVertexNormals(); return g;
})();
export const PAINT = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .05, side: T.DoubleSide });
export const GLOSS = new T.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .25 });

export function canvasTex(w, h, draw, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
/** A painted board: lines = [[text, size, colour]] */
export function board(w, h, bg, lines, border) {
  const k = 512 / w, t = canvasTex(512, Math.round(h * k), (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(10, 10, W - 20, H - 20); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; const tot = lines.reduce((s, l) => s + l[1], 0); let y = (H - tot * H) / 2;
    for (const [s, sz, c] of lines) { let px = sz * H * .82; g.font = `700 ${px}px "Baloo 2", Mukta, sans-serif`; const m = g.measureText(s).width; if (m > W * .9) { px *= W * .9 / m; g.font = `700 ${px}px "Baloo 2", Mukta, sans-serif`; } g.fillStyle = c; g.fillText(s, W / 2, y + sz * H / 2 + px * .06); y += sz * H; }
  }, false);
  const q = new T.PlaneGeometry(w, h), v = (n, k, l) => new T.Float32BufferAttribute([...q.attributes[n].array, ...q.attributes[n].array].map((e, i) => i >= 4 * k ? l(e, i % k) : e), k), G = new T.BufferGeometry(); G.setAttribute('position', v('position', 3, (e, i) => i === 0 ? -e : i === 2 ? -.004 : e)); G.setAttribute('normal', v('normal', 3, e => -e)); G.setAttribute('uv', v('uv', 2, e => e)); G.setIndex([...q.index.array, ...[...q.index.array].map(i => i + 4)]); // both sides read the right way round
  const m = new T.Mesh(G, new T.MeshStandardMaterial({ map: t, roughness: .7 })); m.castShadow = true; return m;
}

/** A phone or tablet. Many Samsung phones also report a mouse-like pointer, so asking whether there is one is not enough. */
export const PHONE = navigator.userAgentData?.mobile === true || /Android|iPhone|iPad|iPod|SamsungBrowser/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches;
