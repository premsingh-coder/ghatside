// Sun, sky, clouds, haze, rain: one hour of the day and one amount of rain decide them all.
import { T, clamp, lerp, smooth, hash } from './util.js'; import { W } from './world.js'; import { CL, makeClouds, paintClouds } from './clouds.js';
const K = [ // height of the sun -> zenith, horizon, sunlight, how strong, light from the sky
  [-18, '#0a1026', '#1b2443', '#a3b6e8', 1.5, 1.5], [-6, '#1b2757', '#4a3a5e', '#93a5dd', .8, 1.5], [-1, '#2c3f78', '#d9845a', '#ff9a5c', .8, 1.45], [5, '#3f63a4', '#f6b870', '#ffa556', 2.7, 1.55], [16, '#4f86c4', '#f0cb94', '#ffc887', 4.1, 1.45], [28, '#4a86c6', '#dcd9c8', '#ffe2b8', 4.2, 1.42], [42, '#4783c4', '#c6d8e0', '#fff0d6', 4.1, 1.42], [90, '#4785c4', '#cad8dd', '#fff4e2', 4.1, 1.5]].map(k => [k[0], new T.Color(k[1]), new T.Color(k[2]), new T.Color(k[3]), k[4], k[5]]);
export const S = { hour: 17.2, rain: 0, wet: 0, dir: new T.Vector3(), horizon: new T.Color(), zenith: new T.Color() };
export function makeSky(scene, renderer, shadow, ql = 3) {
  S.cas = [[26, 1, shadow], [120, 1, shadow], [760, 9, shadow]].slice(0, ql > 1 ? 3 : 2).map(([z, every, map], i) => { // near, middle, far: lights 1 and 2 give no light, they only carry their shadow maps
    if (ql < 2) z *= 1.5; const l = new T.DirectionalLight(), c = l.shadow.camera; l.castShadow = shadow > 0; l.shadow.mapSize.set(map, map); l.shadow.bias = [-.000028, -.00011, -.0003][i]; l.shadow.normalBias = [[.045, .16, .9], [.07, .3, 1.2]][+(map < 2048)][i]; Object.assign(c, { left: -z, right: z, top: z, bottom: -z, near: 1, far: i > 1 ? 4200 : 1300 }); c.updateProjectionMatrix(); l.shadow.autoUpdate = every === 1; c.userData.n = i; scene.add(l, l.target); return { l, z, every, n: i, map, far: i > 1 ? 1900 : 620 }; });
  S.sun = S.cas[0].l;
  S.hemi = new T.HemisphereLight('#fff', '#8a7f66', 1); scene.add(S.hemi);
  const m = S.mat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { a: { value: S.zenith }, b: { value: S.horizon }, d: { value: S.dir }, c: { value: new T.Color() }, t: W.uni.uTime, r: { value: 0 }, n: W.uni.uNight, lit: { value: new T.Color() }, gd: { value: new T.Color() }, env: { value: 0 }, pa: CL.pa, pb: CL.pb, pk: CL.k },
    vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);}',
    fragmentShader: `#include <common>
varying vec3 v;uniform sampler2D pa,pb;uniform float pk;uniform vec3 a,b,d,c,lit,gd;uniform float t,r,n,env;float h(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float s(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float f4(vec2 p){float x=0.,k=.5;for(int i=0;i<4;i++){x+=k*s(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;k*=.5;}return x;}
float den(vec2 p){float w=f4(p*.8+vec2(t*.003,0.));float x=f4(p*1.15+w*.9+t*.0025);x+=.12*(s(p*19.)-.5)+.07*(s(p*41.)-.5);return x;}
void main(){vec3 q=normalize(v);float y=max(q.y,0.);float su=max(dot(q,d),0.);
vec3 k=mix(b,a,pow(smoothstep(0.,.7,y),.5));k=mix(k,b*1.06,exp(-y*16.)*.6);
k+=c*(pow(su,40.)*.16+pow(su,6.)*.11)*(1.-n*.8);float disc=smoothstep(.99985,.99996,su)*60.+pow(su,2600.)*8.;
if(y>.004){vec2 p=q.xz/(y+.09)*.82+t*.0015;vec2 pu=vec2(atan(q.z,q.x)/6.28318+.5,pow(asin(min(y,1.))/1.5708,1./1.65));vec4 cl=mix(texture2D(pa,pu),texture2D(pb,pu),pk);float m=cl.a;/*mix(.53,.2,r),g=den(p),m=smoothstep(cv,cv+.17,g);disc*=1.-m;
 if(m>.002){vec2 dd=normalize(d.xz+1e-4)*(.05+.09*(1.-d.y));float od=0.;for(int i=1;i<4;i++)od+=max(0.,den(p+dd*float(i)*.8)-cv)*float(i)*.62;float th=smoothstep(cv,cv+.38,g);
  float li=exp(-od*5.5),pw=1.-exp(-th*5.);vec3 amb=mix(a,b,.6)*.82+.05;vec3 cl=amb*(1.-th*.38)+lit*li*(.55+.6*pw)*(1.-r);cl+=c*pow(su,14.)*.9*exp(-th*4.5)*(1.-r);cl=mix(cl,b*mix(1.05,.6,th),r);
  */
 float ci=smoothstep(.5,.85,f4(vec2(p.x*.55+p.y*.2,p.y*2.6)*.8+9.))*.17*(1.-r);k=mix(k,mix(b,lit+a*.4,.7),ci*smoothstep(.02,.3,y));disc*=1.-m;k=k*(1.-m)+cl.rgb;
 if(n>.3){vec2 z=floor(q.xz/(q.y+.4)*460.);k+=step(0.9984,h(z))*pow(h(z+3.),3.)*n*(1.-m)*(1.-r)*1.2;float mo=dot(q,normalize(vec3(-.4,.55,-.5)));k+=vec3(.9,.93,1.)*(smoothstep(.99955,.9997,mo)*2.2+pow(max(mo,0.),500.)*.12)*n*(1.-m*.85)*(1.-r);}}
k+=c*disc*(1.-r)*(1.-n);if(env>.5){k=min(k,vec3(9.));if(q.y<0.)k=mix(b*.7,gd,smoothstep(0.,-.12,q.y));}
gl_FragColor=vec4(k,1.);}` });
  S.dome = new T.Mesh(new T.SphereGeometry(1, 32, 24), m); S.dome.frustumCulled = false; S.dome.renderOrder = -10; scene.add(S.dome);
  const n = 1400, p = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = (hash(i, 1) - .5) * 60, y = hash(i, 2) * 30, z = (hash(i, 3) - .5) * 60; p.set([x, y, z, x + .06, y + .85, z], i * 6); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); S.drops = new T.LineSegments(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: W.uni.uTime, c: { value: new T.Vector3() }, o: { value: 0 }, l: { value: new T.Color() } }, vertexShader: 'uniform float t;uniform vec3 c;varying float a;void main(){vec3 p=position;p.y=mod(p.y-t*17.-c.y,30.)-12.;p.x=mod(position.x-c.x+30.,60.)-30.;p.z=mod(position.z-c.z+30.,60.)-30.;p+=c;a=fract(position.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float o;uniform vec3 l;void main(){gl_FragColor=vec4(l,o);}' })); S.drops.frustumCulled = false; S.drops.renderOrder = 9; scene.add(S.drops);
  // each drop's two ends must wrap together: give both the same base height
  const y0 = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) y0[i] = i % 2 ? .85 : 0; g.setAttribute('e', new T.BufferAttribute(y0, 1)); const q = g.attributes.position; for (let i = 1; i < n * 2; i += 2) q.setXYZ(i, q.getX(i - 1), q.getY(i - 1), q.getZ(i - 1)); S.drops.material.vertexShader = S.drops.material.vertexShader.replace('uniform float t;', 'attribute float e;uniform float t;').replace('p+=c;', 'p+=c;p.y+=e;p.x+=e*.08;');
  makeClouds(renderer, ql, S); S.pm = new T.PMREMGenerator(renderer); S.es = new T.Scene(); S.scene = scene; S.r = renderer; S.envH = -9;
}
const A = new T.Color(), B2 = new T.Color(), gr = new T.Color('#8c959b');
const X = new T.Vector3(), Y = new T.Vector3(), up = new T.Vector3(0, 1, 0), F = new T.Vector3(); let tick = 0;
S.glow = new T.Color(); S.haze = .0001; S.ex = 1; S.night = 0;
export function sky(cam, focus, dt) {
  const h = S.hour, e = Math.sin((h - 6.1) / 12.4 * Math.PI) * 68, az = lerp(1.45, -1.62, clamp((h - 6.1) / 12.4, 0, 1)); const alt = h < 6.1 || h > 18.5 ? -Math.min(18, Math.min(Math.abs(h - 6.1), Math.abs(h - 18.5), Math.abs(h - 30.1), Math.abs(h + 5.5)) * 14) : e;
  let i = 1; while (i < K.length - 1 && K[i][0] < alt) i++; const a = K[i - 1], b = K[i], t = clamp((alt - a[0]) / (b[0] - a[0]), 0, 1), R = S.rain; S.wet = lerp(S.wet, R, 1 - Math.exp(-dt * .3)); const night = S.night = 1 - smooth(-5, 4, alt); W.uni.uNight.value = Math.max(night, R * .35); W.uni.uWet.value = S.wet;
  A.setRGB(gr.r, gr.g, gr.b).multiplyScalar(lerp(.75, .11, night)); S.zenith.copy(a[1]).lerp(b[1], t).lerp(A, R * .85); S.horizon.copy(a[2]).lerp(b[2], t).lerp(B2.copy(A).multiplyScalar(1.15), R * .85);
  const r = alt * Math.PI / 180, d = S.dir.set(Math.sin(az) * Math.cos(r), Math.sin(r), .42 * Math.cos(az) * Math.cos(r)).normalize(), L = S.sun; L.color.copy(a[3]).lerp(b[3], t); L.intensity = lerp(a[4], b[4], t) * (1 - R * .86) * lerp(1.62, 1.12, night); S.hemi.intensity = lerp(a[5], b[5], t) * (1 + R * .25) * lerp(1.02, 1.75, night); S.hemi.color.copy(S.zenith).lerp(A.set('#fff4e6'), .62 - night * .45);
  const ld = alt > -2 ? d : B2v.set(-.4, .55, -.5).normalize(); X.crossVectors(up, ld).normalize(); Y.crossVectors(ld, X); tick++;
  for (const c of S.cas) { if (c.n && c.every > 1 && !(tick % c.every === 0 || !c.at || c.at.distanceTo(focus) > 60)) continue; // each map follows you in whole texels, so its edges hold still
    F.copy(focus); if (c.n > 1) F.copy(cam.position); else if (c.n === 0) F.lerp(S.me ?? focus, .72); if (c.every > 1) { (c.at ??= new T.Vector3()).copy(focus); c.l.shadow.needsUpdate = true; } const px = c.z * 2 / c.map, x = Math.round(F.dot(X) / px) * px - F.dot(X), y = Math.round(F.dot(Y) / px) * px - F.dot(Y); F.addScaledVector(X, x).addScaledVector(Y, y); c.l.target.position.copy(F); c.l.position.copy(F).addScaledVector(ld, c.far); c.l.target.updateMatrixWorld(); }
  if (S.cas[1]) S.cas[1].l.color.setRGB(W.uni.uTime.value * .0011 % 97, clamp((alt - 4) / 14, 0, 1) * .55 * (1 - R), 0), S.cas[1].l.intensity = 1; if (S.cas[2]) S.cas[2].l.color.setRGB(0, 0, 0);
  const u0 = S.mat.uniforms; u0.c.value.copy(L.color); u0.r.value = R; u0.lit.value.copy(L.color).multiplyScalar(alt > -2 ? lerp(.45, 1.15, smooth(0, 20, alt)) : .05); S.glow.copy(L.color).multiplyScalar(1 - R);
  S.haze = lerp(lerp(.000095, .00015, 1 - smooth(4, 26, alt)), .0011, R); S.ex = lerp(lerp(1.42, 1.72, 1 - smooth(6, 30, alt)), 1.95, night) * lerp(1, 1.12, R); S.dome.position.copy(cam.position);
  S.lightDir.copy(ld); if (paintClouds(h, R, W.uni.uTime.value)) S.envH = -9;
  const mh = Math.exp(-(((h - 7.1) / 1.5) ** 2)); S.mist = (.00008 + .0034 * mh + .0005 * night * (1 - mh)) * (1 - R) + .0011 * R + .0006 * S.wet * (1 - R); S.mistY = 84; S.mistT = W.uni.uTime.value * .0016 % 1000;
  W.uni.uKey.value.copy(S.horizon).lerp(A.set('#ffb877'), .3 + night * .5).multiplyScalar(lerp(.17, .13, night));
  W.fm && (W.fm.uniforms.uL.value = lerp(1, .12, night)); if (W.glow) { W.glow.material.opacity = W.uni.uNight.value; W.glow.visible = W.uni.uNight.value > .1; } if (W.mist) W.mist.material.color.copy(S.horizon);
  const u = S.drops.material.uniforms; u.c.value.copy(cam.position); u.o.value = R * .3; u.l.value.copy(S.horizon).multiplyScalar(1.1); S.drops.visible = R > .05;
  if (Math.abs(S.envH - h - R * 3) > .2) { S.envH = h + R * 3; const dm = S.dome, p = dm.position.clone(); u0.gd.value.setRGB(.12, .11, .075).multiply(A.copy(L.color).multiplyScalar(L.intensity * Math.max(.12, d.y) * .32).add(B2.copy(S.zenith).multiplyScalar(.7))); u0.env.value = 1; dm.position.set(0, 0, 0); S.es.add(dm); const rt = S.pm.fromScene(S.es, 0, .1, 10); S.scene.add(dm); dm.position.copy(p); u0.env.value = 0; S.env?.dispose(); S.env = rt; S.scene.environment = rt.texture; } S.scene.environmentIntensity = lerp(.8, .62, night);
}
const B2v = new T.Vector3();
