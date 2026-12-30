// The camera and film: draws the scene into an HDR picture, then adds contact shading, haze, light shafts, glow and colour grading.
import { T, clamp } from './util.js'; import { NOISE } from './world.js';
const V = 'out vec2 u;void main(){u=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(u*2.-1.,0.,1.);}';
const pass = (uni, frag, blend) => new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: uni, vertexShader: V, fragmentShader: 'precision highp float;in vec2 u;out vec4 o;\n' + frag, ...(blend ? { blending: T.AdditiveBlending, transparent: true } : {}) });
const POS = `bool bad3(vec3 q){return any(equal(floatBitsToUint(q)&uvec3(0x7f800000u),uvec3(0x7f800000u)));}uniform sampler2D tD;uniform mat4 iP;vec3 at(vec2 q){vec4 p=iP*vec4(vec3(q,texture(tD,q).r)*2.-1.,1.);return p.xyz/p.w;}`;

/* One sun, three shadow maps: near, middle and far. Lights 1 and 2 only carry the maps, and light 1's colour tells how cloudy it is. */
const C = T.ShaderChunk, a = C.lights_fragment_begin, i0 = a.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), i1 = a.indexOf('#if ( NUM_RECT_AREA_LIGHTS'), sh = i => `getShadow(directionalShadowMap[${i}],directionalLightShadows[${i}].shadowMapSize,directionalLightShadows[${i}].shadowIntensity,directionalLightShadows[${i}].shadowBias,directionalLightShadows[${i}].shadowRadius,vDirectionalShadowCoord[${i}])`;
C.lights_fragment_begin = a.slice(0, i0) + `#if NUM_DIR_LIGHTS>0&&defined(RE_Direct)
 DirectionalLight directionalLight=directionalLights[0];getDirectionalLightInfo(directionalLight,directLight);
 #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>1
 if(receiveShadow){vec3 q0=abs(vDirectionalShadowCoord[0].xyz-.5),q1=abs(vDirectionalShadowCoord[1].xyz-.5);float e0=max(q0.x,q0.y),e1=max(q1.x,q1.y),s=1.;
  if(e0<.49){s=${sh(0)};if(e0>.44)s=mix(s,${sh(1)},(e0-.44)*20.);}
  else if(e1<.49)s=${sh(1)};
  #if NUM_DIR_LIGHT_SHADOWS>2
  else s=${sh(2)};
  #endif
  directLight.color*=s;}
 #endif
 #if NUM_DIR_LIGHTS>1
 {vec3 wp=cameraPosition-transpose(mat3(viewMatrix))*vViewPosition;vec3 k=directionalLights[1].color;if(k.g>.01){vec2 c=(wp.xz+wp.y*.6)/900.+k.r;float n=cloudN(c)*.65+cloudN(c*2.7+4.)*.35;directLight.color*=1.-k.g*smoothstep(.48,.66,n);}}
 #endif
 RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
#endif
` + a.slice(i1);
C.lights_pars_begin += `
float cloudH(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float cloudN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cloudH(i),cloudH(i+vec2(1,0)),f.x),mix(cloudH(i+vec2(0,1)),cloudH(i+1.),f.x),f.y);}
`;

/* A number that is not a number (some graphics cards give one where others give 0) must never reach the picture: it shows as a black dot and spreads. */
const BAD = 'bool bad3(vec3 q){return any(equal(floatBitsToUint(q)&uvec3(0x7f800000u),uvec3(0x7f800000u)));}\n';
C.common += BAD.replace('bool', '\n#ifndef BAD3\n#define BAD3\nbool') + '#endif\n';
C.opaque_fragment = 'if(bad3(outgoingLight))outgoingLight=bad3(diffuseColor.rgb)?vec3(.12):clamp(diffuseColor.rgb,0.,1.)*.45;outgoingLight=clamp(outgoingLight,vec3(0.),vec3(900.));\n' + C.opaque_fragment;
export const GFX = { q: 3, ao: 1, on: false, la: Array.from({ length: 8 }, () => new T.Vector4()), lc: Array.from({ length: 8 }, () => new T.Color()) };
let r, main, half, half2, rays, refl, mips = [], quad, cam0, W0 = 0, H0 = 0; const M = {}, scene = new T.Scene(), oc = new T.Camera(), v = new T.Vector3();
const rt = (w, h, o = {}) => new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o });
export function initGfx(renderer, q) {
  r = renderer; GFX.q = q; GFX.ao = q > 1; quad = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)), null); quad.geometry.setDrawRange(0, 3); quad.frustumCulled = false; scene.add(quad); const n = () => ({ value: null });
  // half size: contact shading, light bounced from what stands nearby, and the fine shadows the maps are too coarse for
  M.ao = pass({ tD: n(), t: n(), iP: n(), P: n(), px: { value: new T.Vector2() }, sv: { value: new T.Vector4() } }, POS + `uniform sampler2D t;uniform mat4 P;uniform vec2 px;uniform vec4 sv;
void main(){vec2 sz=vec2(textureSize(tD,0));vec2 u=(floor(u*sz-.25)+.5)/sz;float d=texture(tD,u).r;if(d>=1.){o=vec4(0.,0.,0.,1.);return;}vec3 p=at(u);if(-p.z>420.){o=vec4(0.,0.,0.,1.);return;}
vec3 l=p-at(u-vec2(px.x,0.)),R=at(u+vec2(px.x,0.))-p,b=p-at(u-vec2(0.,px.y)),t1=at(u+vec2(0.,px.y))-p;vec3 n=normalize(cross(abs(l.z)<abs(R.z)?l:R,abs(b.z)<abs(t1.z)?b:t1)+vec3(0.,0.,1e-8));
float g=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),s=g*6.2832,ac=0.,wg=0.;vec3 gi=vec3(0.);
for(int k=0;k<${q > 2 ? 3 : 2};k++){float rad=k==0?.55:k==1?2.6:9.,rr=min(rad*P[1][1]*.5/-p.z,k==2?.4:.22);for(int i=0;i<7;i++){float a=s+float(i+k*3)*2.39996,q=sqrt((float(i)+.6)/7.);vec2 z=u+vec2(cos(a)*P[0][0]/P[1][1],sin(a))*rr*q;vec3 w=at(z)-p;float L=dot(w,w),e=dot(w,n);
 float f=smoothstep(rad*rad*2.2,0.,L);if(k<2)ac+=max(0.,e-.02-.0016*-p.z)/(L+.02)*sqrt(L)*f;if(k>0){vec3 c=texture(t,clamp(z,.002,.998)).rgb;c/=1.+max(c.r,max(c.g,c.b))*.12;gi+=c*max(0.,e/sqrt(L+.01)-.06)*f;wg+=1.;}}}
float cs=0.;if(sv.w>.01&&-p.z<70.){float nl=dot(n,sv.xyz);if(nl>.02){float len=min(.9,.18+.03*-p.z),bi=.012+.0022*-p.z;for(int i=0;i<${q > 2 ? 10 : 7};i++){vec3 w=p+n*bi*.7+sv.xyz*len*(float(i)+g)/${q > 2 ? '10.' : '7.'};vec4 h=P*vec4(w,1.);vec2 z=h.xy/h.w*.5+.5;float y=at(z).z-w.z;if(y>bi*.6&&y<.16+.02*-p.z){cs=1.-float(i)/12.;break;}}cs*=sv.w*smoothstep(70.,40.,-p.z)*smoothstep(.02,.2,nl);}}
o=vec4(gi/max(wg,1.),pow(clamp(1.-ac*.19,0.,1.),1.25)*(1.-cs*.55));if(bad3(o.rgb)||bad3(o.aaa))o=vec4(0.,0.,0.,1.);}`);
  M.blur = pass({ t: n(), tD: n(), iP: n(), d: { value: new T.Vector2() } }, 'uniform sampler2D t,tD;uniform vec2 d;uniform mat4 iP;float z(vec2 q){float e=texture(tD,q).r*2.-1.;return (iP[2][2]*e+iP[3][2])/(iP[2][3]*e+iP[3][3]);}void main(){float g=z(u);vec4 s=texture(t,u)*2.;float w=2.;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 q=u+d*float(i);float k=max(0.,1.-abs(z(q)-g)/(abs(g)*.03+.05));s+=texture(t,q)*k;w+=k;}o=s/w;}');
  // still water and wet tar mirror what is on the screen
  M.ssr = pass({ t: n(), tD: n(), tN: n(), iP: n(), P: n(), iV: { value: new T.Matrix4() }, V: { value: new T.Matrix4() }, ti: { value: 0 } }, POS + `uniform sampler2D t,tN;uniform mat4 P,iV,V;uniform float ti;
void main(){o=vec4(0.);float m=clamp(texture(t,u).a-1.,0.,1.);if(m<.03)return;vec3 p=at(u),w=(iV*vec4(p,1.)).xyz;float am=m>.93?.030:.006;vec2 g=(vec2(texture(tN,w.xz/9.+ti*.011).r,texture(tN,w.zx/7.-ti*.013).r)-.5)*am*2.+(vec2(texture(tN,w.xz/1.7+ti*.05).r,texture(tN,w.zx/1.4-ti*.04).r)-.5)*am;
 vec3 n=normalize(mat3(V)*vec3(g.x,1.,g.y)),v=normalize(p),r=reflect(v,n);float j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),s=.12+.004*-p.z,h=s;s*=1.+j*.3;float a=0.;vec2 z=u;
 for(int i=0;i<${q > 2 ? 34 : 24};i++){vec3 q=p+r*s;if(q.z>-.05)break;vec4 c=P*vec4(q,1.);z=c.xy/c.w*.5+.5;if(z.x<0.||z.x>1.||z.y<0.||z.y>1.)break;float e=texture(tD,z).r,y=at(z).z-q.z;
  if(e<1.&&y>0.&&y<(s-h)*1.6+.6){float lo=h,hi=s;for(int k=0;k<5;k++){float x=(lo+hi)*.5;q=p+r*x;c=P*vec4(q,1.);z=c.xy/c.w*.5+.5;if(at(z).z>q.z)hi=x;else lo=x;}a=1.;break;}h=s;s*=${q > 2 ? '1.27' : '1.38'};}
 if(a>0.){vec2 e=smoothstep(vec2(0.),vec2(.09),z)*smoothstep(vec2(0.),vec2(.09),1.-z);float f=.03+.97*pow(1.-max(dot(-v,n),0.),${"m>.93?4.2:3.4"});o=vec4(min(texture(t,z).rgb,vec3(12.)),1.)*a*e.x*e.y*clamp(f*m,0.,1.);}if(bad3(o.rgb)||bad3(o.aaa))o=vec4(0.);}`);
  M.down = pass({ t: n(), px: { value: new T.Vector2() }, f: { value: 0 } }, `uniform sampler2D t;uniform vec2 px;uniform float f;vec3 s(vec2 d){vec3 c=texture(t,u+d*px).rgb;if(any(equal(floatBitsToUint(c)&uvec3(0x7f800000u),uvec3(0x7f800000u))))c=vec3(0.);c=clamp(c,vec3(0.),vec3(60.));if(f>0.)c/=1.+max(c.r,max(c.g,c.b))*.6;return c;}
void main(){vec3 c=s(vec2(-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.));c=c*.25;if(f>0.){float m=max(c.r,max(c.g,c.b));c/=max(1.-m*.6,.05);m=max(c.r,max(c.g,c.b));c*=smoothstep(f*.7,f*2.,m);}o=vec4(c,1.);}`);
  M.up = pass({ t: n(), px: { value: new T.Vector2() }, k: { value: 1 } }, 'uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)c+=texture(t,u+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.);o=vec4(c/16.*k,1.);}', true);
  M.rays = pass({ tD: n(), s: { value: new T.Vector3() } }, 'uniform sampler2D tD;uniform vec3 s;void main(){vec2 d=(s.xy-u)*.055,q=u;float g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),a=0.;q+=d*g;for(int i=0;i<16;i++){a+=step(1.,texture(tD,clamp(q,0.,1.)).r)*(1.-float(i)/18.);q+=d;}vec2 e=(u-s.xy)*vec2(1.7,1.);o=vec4(a/8.5*s.z*exp(-dot(e,e)*2.6),0.,0.,1.);}');
  M.end = pass({ t: n(), tD: n(), iP: n(), tA: n(), tB: n(), tR: n(), tS: n(), iV: { value: new T.Matrix4() }, cp: { value: new T.Vector3() }, hz: { value: new T.Color() }, zn: { value: new T.Color() }, sc: { value: new T.Color() }, sd: { value: new T.Vector3() }, den: { value: new T.Vector2(.0001, .003) }, ex: { value: 1 }, nt: { value: 0 }, ti: { value: 0 }, wet: { value: 0 }, asp: { value: 1 }, tN: { value: NOISE.t ?? null }, uw: { value: new T.Vector2() }, uwt: { value: 0 }, mi: { value: new T.Vector3() }, La: { value: GFX.la }, Lc: { value: GFX.lc } }, POS + `
#define NL ${q > 1 ? 8 : 5}
uniform sampler2D t,tA,tB,tR,tS,tN;uniform mat4 iV;uniform vec3 cp,hz,zn,sc,sd,mi;uniform float uwt;uniform vec2 den,uw;uniform float ex,nt,ti,wet,asp;uniform vec4 La[8];uniform vec3 Lc[8];
// low mist: a layer that lies in the valley (thick at mi.x metres, gone 60 m higher), its banks drifting with the wind
float mist(vec3 v,float l){float m=min(l,2600.),k=v.y/24.,b=exp(-max((cp.y-mi.x)/24.,-1.2)),f=abs(k)<2e-4?b*m:(b-exp(-max((cp.y+v.y*m-mi.x)/24.,-1.2)))/k;float n=0.,w=0.;
 for(int i=0;i<${q > 1 ? 4 : 2};i++){float s=m*(float(i)+.6)/${q > 1 ? '4.' : '2.'};vec3 p=cp+v*s;float e=exp(-max(p.y-mi.x,0.)/24.)+.02;n+=e*smoothstep(.28,.72,texture(tN,p.xz/900.+vec2(mi.z,mi.z*.4)).r*.65+texture(tN,p.zx/260.-vec2(mi.z*1.7,0.)).r*.35);w+=e;}
 return (1.-exp(-mi.y*max(f,0.)*mix(.12+2.2*n/w,1.,smoothstep(500.,2100.,m))))*smoothstep(60.,1000.,l)*.74;}
vec3 haze(vec3 c,vec3 v,float l){ float k=den.y*v.y,f=den.x*exp(-max(cp.y,0.)*den.y)*(abs(k)<1e-5?l:(1.-exp(-l*k))/k);float a=1.-exp(-f);float s=max(dot(v,sd),0.);vec3 h=mix(hz,zn,.16)+sc*(pow(s,40.)*.16+pow(s,6.)*.11)*(1.-nt*.8);c=mix(c,h,vec3(a*.93,a*.97,min(1.,a*1.06)));if(mi.y>1e-5)c=mix(c,h*1.04+sc*.02,mist(v,l));return c;}
vec3 film(vec3 x){x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;vec3 a=x*(x+.0245786)-.000090537,b=x*(.983729*x+.4329510)+.238081;x=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
vec3 whole(vec2 q){vec3 c=texture(t,q).rgb;if(!bad3(c))return max(c,vec3(0.));vec2 s=1./vec2(textureSize(t,0));vec3 a=vec3(0.);float n=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec3 k=texture(t,q+vec2(x,y)*s).rgb;if(!bad3(k)){a+=k;n+=1.;}}return max(a/max(n,1.),vec3(0.));}
void main(){vec2 c0=u-.5;vec3 c=whole(u);
 vec4 A=texture(tA,u);float lum=dot(c,vec3(.3,.6,.1));vec3 ab=c/(lum+.12);c*=mix(A.a,1.,clamp(lum*.22,0.,.4));c+=A.rgb*ab*.62;{vec4 rf=texture(tS,u);c=c*(1.-rf.a)+rf.rgb;}float d=texture(tD,u).r;vec3 p=(iV*vec4(at(u),1.)).xyz,v=p-cp;float l0=length(v);v/=l0;
 vec3 gl=vec3(0.);if(nt>.02){vec3 k=vec3(0.);for(int i=0;i<NL;i++){vec4 L=La[i];if(L.w<=0.)continue;vec3 e=L.xyz-cp;float b=dot(e,v),h=sqrt(max(dot(e,e)-b*b,0.)+.05),s=(atan((l0-b)/h)+atan(b/h))/h;s=s*s/(s+2.2);vec3 q=cp+v*clamp(b,0.,l0);float dy=L.y-q.y,cn=smoothstep(-.25,.5,dy)*smoothstep(1.05,.35,length(L.xz-q.xz)/(dy*.62+.5))*exp(-dy*.16);
  gl+=Lc[i]*L.w*(s*.010+s*cn*.10);if(d<1.){vec3 f=L.xyz-p;k+=Lc[i]*L.w*9./(6.+dot(f,f));}}c+=c*k*nt;gl*=nt;}
 if(uw.x>.5){ // under water: red goes first, light dances on the bed
  float lw=min(l0,300.),z=max(uw.y-p.y,0.);vec3 dl=(zn*.55+hz*.35+.004)*vec3(.08,.62,.72)*exp(-max(uw.y-cp.y,0.)*.05)*(1.+v.y*.55);
  if(z>.12){vec2 q=p.xz;float a=texture(tN,q/7.+vec2(uwt*.012,uwt*.008)).r,b=texture(tN,q.yx/6.1-vec2(uwt*.01,uwt*.014)).r,k=pow(clamp(1.-abs(a-b)*4.2,0.,1.),5.);c*=(1.+k*1.6*(1.-nt)*exp(-z*.18))*exp(-z*vec3(.13,.035,.04));}
  vec3 ab=exp(-lw*vec3(.12,.042,.036));c=c*ab+dl*(1.-ab);}
 else if(d<1.)c=haze(c,v,l0);if(uw.x<.5)c+=gl*(1.+wet*1.2);
 c+=texture(tR,u).r*sc*.42*(1.-nt);c+=texture(tB,u).rgb*mix(.075,.13,nt);c*=ex;
 if(bad3(c))c=whole(u)*ex;c=film(clamp(c,vec3(0.),vec3(4000.)));
 float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,mix(1.17,1.06,nt)-wet*.12);c=pow(max(c,0.),vec3(.90));c=mix(c,c*c*(3.-2.*c),mix(.25,.36,nt));c*=mix(mix(vec3(.96,1.,1.045),vec3(.88,.99,1.10),nt),mix(vec3(1.03,1.004,.955),vec3(1.05,1.,.92),nt),smoothstep(.04,.62,l));
 vec2 e=c0*vec2(min(asp,1.6)*.8,1.);c*=1.-smoothstep(.25,1.05,dot(e,e)*1.9)*.2;
 c=pow(max(c,0.),vec3(1./2.2));c+=(fract(sin(dot(gl_FragCoord.xy+ti*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022*(1.-l*.6);o=vec4(c,1.);}`);
  GFX.on = true;
}
export function sizeGfx(w, h) {
  if (!GFX.on || (w === W0 && h === H0)) return; W0 = w; H0 = h; for (const x of [main, half, half2, rays, refl, ...mips]) x?.dispose(); main?.depthTexture?.dispose(); const q = GFX.q;
  const d = new T.DepthTexture(w, h, T.UnsignedIntType); d.minFilter = d.magFilter = T.NearestFilter; main = rt(w, h, { depthBuffer: true, depthTexture: d, samples: q > 2 ? 4 : q > 1 ? 2 : 0 }); half = rt(w / 2, h / 2); half2 = rt(w / 2, h / 2); rays = rt(w / 4, h / 4); refl = q > 1 ? rt(w / (q > 2 ? 1 : 2), h / (q > 2 ? 1 : 2)) : null; mips = []; let a = w / 2, b = h / 2; for (let i = 0; i < 6 && b > 4; i++, a /= 2, b /= 2) mips.push(rt(a, b));
}
const run = (m, to, clr = true) => { quad.material = m; r.setRenderTarget(to); r.autoClear = clr; r.render(scene, oc); r.autoClear = true; };
GFX.rt = () => ({ main, half, refl, mips });
let white; export function draw(sc, cam, S) {
  white ??= (() => { const t = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; })(); const bk = GFX.black ??= (() => { const t = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; })();
  r.setRenderTarget(main); r.render(sc, cam); const D = main.depthTexture, U = M.end.uniforms, info = { calls: r.info.render.calls, tri: r.info.render.triangles }; GFX.info = info;
  if (GFX.ao) { const a = M.ao.uniforms; a.tD.value = D; a.iP.value = cam.projectionMatrixInverse; a.t.value = main.texture; a.P.value = cam.projectionMatrix; v.copy(S.lightDir).transformDirection(cam.matrixWorldInverse); a.sv.value.set(v.x, v.y, v.z, (1 - S.rain * .9) * (1 - S.night * .6) * (S.inside ? 0 : 1)); a.px.value.set(1 / W0, 1 / H0); run(M.ao, half); const b = M.blur.uniforms; b.tD.value = D; b.iP.value = cam.projectionMatrixInverse; b.t.value = half.texture; b.d.value.set(2 / W0, 0); run(M.blur, half2); b.t.value = half2.texture; b.d.value.set(0, 2 / H0); run(M.blur, half); }
  const wr = refl && (GFX.shine?.() ?? true); if (wr) { const a = M.ssr.uniforms; a.t.value = main.texture; a.tD.value = D; a.tN.value = NOISE.t; a.iP.value = cam.projectionMatrixInverse; a.P.value = cam.projectionMatrix; a.iV.value.copy(cam.matrixWorld); a.V.value.copy(cam.matrixWorldInverse); a.ti.value = S.mat.uniforms.t.value % 1000; run(M.ssr, refl); } U.tS.value = wr ? refl.texture : GFX.nil ??= (() => { const t = new T.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; })();
  const n = M.down.uniforms; let s = main.texture, w = W0, h = H0; mips.forEach((m, i) => { n.t.value = s; n.px.value.set(.5 / w * 1.0, .5 / h * 1.0).multiplyScalar(2); n.f.value = i ? 0 : 1.1; run(M.down, m); s = m.texture; w /= 2; h /= 2; }); const p = M.up.uniforms; for (let i = mips.length - 1; i > 0; i--) { p.t.value = mips[i].texture; p.px.value.set(1 / mips[i].width, 1 / mips[i].height); p.k.value = 1; run(M.up, mips[i - 1], false); }
  v.copy(S.dir).multiplyScalar(9e3).add(cam.position).project(cam); const f = cam.getWorldDirection(new T.Vector3()).dot(S.dir), z = f > .1 && Math.max(Math.abs(v.x), Math.abs(v.y)) < 1.8 && S.dir.y > -.02 ? clamp((f - .1) * 1.6, 0, 1) * (1 - S.rain) * clamp(1.25 - S.dir.y, .25, 1) : 0; if (z > 0 && GFX.q > 1) { const q = M.rays.uniforms; q.tD.value = D; q.s.value.set(v.x * .5 + .5, v.y * .5 + .5, z); run(M.rays, rays); }
  U.t.value = main.texture; U.tD.value = D; U.iP.value = cam.projectionMatrixInverse; U.tA.value = GFX.ao ? half.texture : bk; U.tB.value = mips[0].texture; U.tR.value = z > 0 && GFX.q > 1 ? rays.texture : bk; U.iV.value.copy(cam.matrixWorld); U.cp.value.copy(cam.position); U.hz.value.copy(S.horizon); U.zn.value.copy(S.zenith); U.sc.value.copy(S.glow); U.sd.value.copy(S.dir); U.den.value.set(S.haze, .0022); U.ex.value = S.ex; if (GFX.uw) { U.uw.value.set(GFX.uw.x, GFX.uw.y); U.uwt.value = S.mat.uniforms.t.value % 5000; } U.nt.value = S.night; U.ti.value = (U.ti.value + .37) % 7; U.tN.value = NOISE.t; U.mi.value.set(S.mistY ?? 70, S.mist ?? 0, S.mistT ?? 0); U.wet.value = S.rain; U.asp.value = cam.aspect; run(M.end, null); r.setRenderTarget(null);
}
