// Loads the packed shapes (trees, vehicles, people) and the paint that vehicles share.
import { T } from './util.js'; import { W } from './world.js';
const base = new URL('../data/', import.meta.url).href;
export const MD = {};
export async function loadPack(f) {
  const g = u => fetch(base + u).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r; }), [j, b] = await Promise.all([g(f + '.json').then(r => r.json()), g(f + '.b64.json').then(r => r.json()).then(a => { const s = atob(a[0]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; })]);
  for (const k in j) { const e = j[k]; if (e.p === undefined) { MD[k] = e; continue; } const G = new T.BufferGeometry(), at = (n, A, o, s, nm) => G.setAttribute(n, new T.BufferAttribute(new A(b, o, e.n * s), s, nm)); { const q = new Int16Array(b, e.p, e.n * 4), p = new Float32Array(e.n * 3), s = e.s / 32767; for (let i = 0; i < e.n; i++) for (let a = 0; a < 3; a++) p[i * 3 + a] = q[i * 4 + a] * s; G.setAttribute('position', new T.BufferAttribute(p, 3)); }
    { const q = new Int8Array(b, e.q, e.n * 4); G.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(q, 4), 3, 0, true)); } if (e.u !== undefined) at('uv', Float32Array, e.u, 2); at(e.u !== undefined ? 'aC' : 'aCol', Uint8Array, e.c, 4, true); if (e.x !== undefined) at('aX', Uint8Array, e.x, 4, true); G.setIndex(new T.BufferAttribute(e.n < 65536 ? new Uint16Array(b, e.i, e.k) : new Uint32Array(b, e.i, e.k), 1)); G.computeBoundingSphere(); MD[k] = G; }
}
/** Car paint: colour, shine, lamps and door lines all come from the shape itself; instance colour (or `tint`) recolours the painted parts. */
export function paint(tint) {
  const m = new T.MeshStandardMaterial({ roughness: 1, metalness: 1 }); m.uTint = { value: new T.Color(tint || '#fff') }; m.uBrake = { value: 0 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, W.uni, { uTint: m.uTint, uBrake: m.uBrake });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCol,aX;varying vec4 vCol,vX;varying vec3 vO,vT;uniform vec3 uTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol=vec4(aCol.rgb*aCol.rgb,aCol.a);vX=aX;vO=position;vT=uTint;\n#ifdef USE_INSTANCING_COLOR\nvT=instanceColor;\n#endif').replace('#include <color_vertex>', '');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vCol,vX;varying vec3 vO,vT;uniform float uNight,uWet,uBrake;uniform vec3 uKey;float ln(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}`)
      .replace('#include <color_fragment>', `diffuseColor.rgb=mix(vCol.rgb,vT,step(.5,vCol.a));float gap=0.;
if(vX.a>.5){vec2 q=vec2(vO.z,vO.y);float d=min(min(ln(q,vec2(.92,.34),vec2(.88,.96)),ln(q,vec2(-.13,.3),vec2(-.13,1.42))),min(ln(q,vec2(-.98,.55),vec2(-1.06,1.0)),ln(q,vec2(-.98,.55),vec2(-.8,.3))));d=min(d,ln(q,vec2(.92,.34),vec2(-.8,.3)));d=abs(vO.x)>.62?d:9.;if(vO.y>.7&&vO.y<1.02&&vO.z>.7)d=min(d,abs(abs(vO.x)-.63-.02*vO.z));float w=fwidth(d);gap=1.-smoothstep(.003,.0045+w,d);gap*=clamp(.009/max(w,.001),0.,1.);diffuseColor.rgb*=1.-gap*.85;}
if(vX.a>.25&&vX.a<.36){diffuseColor.rgb=vO.y>3.0?vec3(.62,.58,.5):vO.y>1.2&&vO.y<1.5?vec3(.74,.62,.42):vO.y<.62?vec3(.12,.01,.01):vCol.rgb;}
if(vX.a>.36&&vX.a<.5){float ed=max(abs(vO.x)-1.185,abs(vO.z+.85)-2.865);vec3 q=vT;if(vO.z>2.03){q=vO.y>1.38&&vO.y<1.5?vec3(.8,.58,.07):vO.y<.85?vec3(.4,.03,.02):vT;}else if(ed>.0)q=vec3(.03,.09,.3);else{if(abs(vO.y-1.62)<.1)q=vec3(.76,.5,.05);float c=mod(vO.z+3.7,.95)-.475;if(abs(vO.x)>1.1){vec2 g=vec2(c,vO.y-1.98);float a=atan(g.y,g.x),r=length(g);q=r<.1+.035*cos(a*6.)?(r<.04?vec3(.8,.5,.05):vec3(.75,.75,.7)):q;}}diffuseColor.rgb=q;}
float dust=smoothstep(.75,.1,vO.y)*.32*step(.04,vCol.r+vCol.g+vCol.b+.03);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.17,.11),dust*(1.-uWet*.6));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(clamp(vX.r+dust*1.1,.04,1.),.12,uWet*.5*step(vX.r,.6));').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vX.g*(1.-dust);')
      .replace('#include <emissivemap_fragment>', '{vec3 kn=normalize(normal),kv=normalize(vViewPosition);float kd=dot(kn,normalize(vec3(-.55,.62,.56)))*.5+.5,kr=1.-max(dot(kn,kv),0.);totalEmissiveRadiance+=diffuseColor.rgb*uKey*kd*kd*1.5+uKey*kr*kr*kr*(.5+.5*kn.y)*.35;vec3 rr=(vec4(reflect(-kv,kn),0.)*viewMatrix).xyz;float bx=smoothstep(.60,.72,rr.y)*(1.-smoothstep(.92,.98,rr.y));totalEmissiveRadiance+=uKey*bx*(1.-min(roughnessFactor,1.))*(1.-min(roughnessFactor,1.))*.7;}if(vX.b>.75)totalEmissiveRadiance+=vec3(1.,.03,.015)*(.05+uNight*1.6+uBrake*2.5);else if(vX.b>.3)totalEmissiveRadiance+=vec3(1.,.9,.7)*uNight*9.;else if(vX.b>.05)totalEmissiveRadiance+=diffuseColor.rgb*uNight*.8;');
  }; return m;
}
