// What everything is made of: grass, soil, basalt, tar, plaster and glass, blended in the shaders.
import { T, canvasTex, hash } from './util.js'; import { W, NOISE } from './world.js';
const LAY = ['grass', 'soil', 'rock', 'tar', 'plaster', 'litter', 'conc', 'gravel', 'peel'], base = new URL('../tex/', import.meta.url).href;
export const TX = { A: { value: null }, B: { value: null } };
const pic = async (u, n) => { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, n, n); b.close?.(); return g.getImageData(0, 0, n, n).data; };
export async function loadSurf(lo, aniso) {
  const n = lo ? 512 : 1024, mk = async (sx, srgb) => { const d = new Uint8Array(n * n * 4 * LAY.length); await Promise.all(LAY.map(async (k, i) => d.set(await pic(base + k + sx + '.webp', n), i * n * n * 4))); const t = new T.DataArrayTexture(d, n, n, LAY.length); t.format = T.RGBAFormat; if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; }; return t; };
  [TX.A.value, TX.B.value] = await Promise.all([mk('', true), mk('_n', false)]);
}
export const leafTex = f => { const t = new T.TextureLoader().load(base + f); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const HEAD = `precision highp sampler2DArray;uniform sampler2DArray tA,tB;uniform sampler2D tN;uniform float uWet,uNight,uTime;varying vec3 vW,vG;
vec3 gN;float gR,gM,gK=0.;vec3 gE=vec3(0.);
vec3 al(vec2 p,float l){return texture(tA,vec3(p,l)).rgb*3.1;}vec3 nr(vec2 p,float l){vec3 n=texture(tB,vec3(p,l)).xyz;return vec3((n.xy-.5)*2.,n.z);}float ns(vec2 p){return texture2D(tN,p).r;}float sq(float x){return x*x;}
float hh(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`;
export function surface(o, vert, decl, body) { // a Standard material whose colour, normal, roughness and glow come from `body`
  const m = o.isMaterial ? o : new T.MeshStandardMaterial(o); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, W.uni, { tA: TX.A, tB: TX.B, tN: { value: NOISE.t } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vG;\n' + vert[0]).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wp4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp4=instanceMatrix*wp4;\n#endif\nvW=(modelMatrix*wp4).xyz;vG=inverseTransformDirection(transformedNormal,viewMatrix);\n' + vert[1]);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (W.Q < 2 ? '#define LITE\n' : '') + HEAD + decl).replace('#include <color_fragment>', 'vec3 vC=vec3(1.);\n#ifdef USE_COLOR\nvC=max(vColor,vec3(0.));\n#endif\nvec3 N=normalize(vG),Vd=normalize(vW-cameraPosition);float D=length(vW-cameraPosition);gN=N;gR=.9;gM=0.;vec3 c=vC;\n' + body + '\nif(bad3(c))c=vC*.1+.03;if(bad3(gN))gN=N;gR=clamp(gR,.03,1.);diffuseColor.rgb=max(c,vec3(0.));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.03,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gE;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n#ifndef LITE\nif(gK>0.)gl_FragColor.a=1.+gK;\n#endif');
  }; return m;
}
/* ---------- the ground ---------- */
export const groundMat = () => surface({ vertexColors: true }, ['attribute vec4 aF;varying vec4 vF;', 'vF=aF;'], 'varying vec4 vF;', `
vec2 p=vW.xz;float n1=ns(p/9.),n2=ns(p.yx/67.),n3=ns(p/430.);float veg=vF.z,town=vF.w;
float st=smoothstep(.42,.72,vF.y+(n1-.5)*.35+(n2-.5)*.4),far=smoothstep(260.,900.,D);
vec3 g=al(p/2.7,0.)*.62+al(p.yx/11.3,0.)*.38;vec3 vc=mix(vec3(dot(vC,vec3(.3,.6,.1)))*vec3(1.10,1.,.68),vC,.55);c=vc*g*(.5+n1*.35+n2*.35+n3*.25);c=mix(c,c*vec3(1.35,1.12,.72),smoothstep(.45,.75,n2)*(1.-veg)*.7);
vec3 nn=vec3(0.,0.,.95);float dn=1.-smoothstep(30.,160.,D);
float so=clamp(town*1.15+smoothstep(.62,.8,n1*.5+n2*.6)*.55*(1.-veg*.6),0.,1.);so=smoothstep(.3,.62,so+(n1-.5)*.7);
vec3 sc=al(p/3.1,1.)*vec3(.195,.143,.100)*(.7+n2*.6);
float li=smoothstep(.3,.6,veg+(n1-.5)*.5)*(1.-far);vec3 lc=al(p/2.3,5.)*mix(vec3(.092,.066,.035),vec3(.062,.075,.026),smoothstep(.4,.6,n2));
#ifndef LITE
vec3 a1=nr(p/2.7,0.),a2=nr(p/3.1,1.),a3=nr(p/2.3,5.);nn=mix(mix(a1,a2,so),a3,li);
#endif
c=mix(c,sc,so);c=mix(c,lc,li*(1.-so*.8));vec3 gr=vec3(nn.x,0.,nn.y)*dn;gR=nn.z;
if(veg>.05&&far>.0){vec2 q=p/54.+n1*.02;vec3 k=al(q,7.),k2=al(q.yx*.37+.3,7.);float w=far*smoothstep(.12,.5,veg);float l=dot(k,vec3(.33))*.65+dot(k2,vec3(.33))*.35;c=mix(c,vC*(.35+.72*l)*(.8+n3*.5),w);vec3 b=nr(q,7.);gr+=vec3(b.x,0.,b.y)*w*1.1;}
if(vF.x>.02){ // paddy: small plots between raised edges, each at its own stage
 float z=floor(p.y/900.)+floor(p.x/1100.)*7.,a=.4+hh(vec2(z,3.))*.9;vec2 rw=mat2(cos(a),-sin(a),sin(a),cos(a))*p,u=rw+n2*7.;rw.y+=n1*.12;u/=vec2(34.,21.);u.x+=hh(vec2(floor(u.y),z))*.7;vec2 ce=floor(u),f=fract(u);
 float h=hh(ce+z);vec3 k=h<.4?vec3(.115,.165,.032):h<.65?vec3(.20,.20,.05):h<.88?vec3(.27,.205,.085):vec3(.145,.10,.062);float e=min(min(f.x,1.-f.x)*34.,min(f.y,1.-f.y)*21.);
 float row=sin(rw.y*18.)*(1.-smoothstep(.4,1.6,fwidth(rw.y*18.)));k*=(.55+.45*g)*(.8+.35*n1)*(1.+row*.28);float bd=1.-smoothstep(.45,.9+fwidth(e),e+(n1-.5)*.5);k=mix(k,vC*g*.8,bd);c=mix(c,k,vF.x*.95*(1.-smoothstep(.15,.45,town)));}
if(st>.01){vec2 r1=vec2(vW.z,-vW.y)/7.5,r2=vec2(vW.x,-vW.y)/7.5;vec3 bw=abs(N);float wx=bw.x/(bw.x+bw.z+1e-4);wx=smoothstep(.3,.7,wx);
 vec3 rc=mix(al(r2,2.),al(r1,2.),wx);
#ifndef LITE
 rc=rc*.6+.4*mix(al(r2*.23+.4,2.),al(r1*.23+.4,2.),wx);vec3 b1=nr(r1,2.),b2=nr(r2,2.);vec3 rg=mix(vec3(b2.x,-b2.y,0.),vec3(0.,-b1.y,b1.x),wx);gr=mix(gr,rg*1.5*(1.-smoothstep(300.,1500.,D)*.6),st);gR=mix(gR,.84,st);
#endif
 float strat=ns(vec2(n2*.2,vW.y/46.))*.8+ns(vec2(n1*.1,vW.y/11.))*.4;rc*=vec3(.118,.105,.09)*(.5+strat*.9);float sp=1.-smoothstep(.50,.78,N.y),n4=ns(vW.xz/23.+vW.y/31.),sh=smoothstep(.40,.56,n1*.3+n2*.3+n4*.45-sp*.16+strat*.06);vec3 sg=mix(vec3(.115,.135,.040),vec3(.185,.145,.062),smoothstep(.4,.65,n2*.6+n3*.5))*(.35+1.1*g)*(.72+.6*n4);rc=mix(rc,sg,sh*mix(.94,.6,sp));gR=mix(gR,.95,sh*st);c=mix(c,rc,st);}
#ifndef LITE
{float cw=smoothstep(150.,520.,D)*smoothstep(.16,.5,veg+(n2-.5)*.3)*(1.-smoothstep(.62,.88,vF.y))*(1.-so);if(cw>.01){ // seen from far off, a wood is one roof of leaves: a crown in every cell, lit on its sunny side
 float cs=9.5;vec2 q=p/cs,i0=floor(q-.5);float bd=9.;vec2 bo=vec2(0.),bi=i0;for(int i=0;i<4;i++){vec2 ii=i0+vec2(float(i&1),float(i>>1));vec2 o=ii+.5+(vec2(hh(ii),hh(ii+17.3))-.5)*.75-q;float r=.62+.5*hh(ii+5.1),d=dot(o,o)/(r*r);if(d<bd){bd=d;bo=o/r;bi=ii;}}
 float dome=sqrt(max(0.,1.-bd)),id=hh(bi+9.7),fd=1.-smoothstep(1100.,3600.,D);vec3 fc=mix(vec3(.040,.072,.018),mix(vec3(.105,.135,.030),vec3(.075,.118,.032),step(.4,id)),id*.75+n3*.3);fc*=mix(.78,.30+.95*dome,fd)*(.8+n1*.35);c=mix(c,fc,cw*.92);gr=mix(gr,vec3(-bo.x,0.,-bo.y)*1.1*fd*step(bd,1.),cw);gR=mix(gR,.95,cw);}}
#endif
gN=normalize(N+gr*1.15);float pw=smoothstep(.66,.72,n1*.55+n2*.55)*uWet*so*(1.-st);c*=1.-uWet*.35;gR=mix(gR,.55,uWet*.7);c=mix(c,vec3(.03,.024,.018),pw);gR=mix(gR,.03,pw);gN=normalize(mix(gN,N,pw));`);
/* ---------- roads ---------- */
export const roadMat = () => { const m = surface({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, ['attribute vec4 aR;varying vec4 vR;', 'vR=aR;'], 'varying vec4 vR;float ln(float d,float w){float f=fwidth(d)+.004;return (1.-smoothstep(w-f*.5,w+f*.5,abs(d)))*min(1.,w*2./f+.15);}', `
vec2 p=vW.xz;float x=vR.x,s=vR.y,hw=vR.z,ty=floor(vR.w+.5),e=hw-abs(x),n1=ns(p/9.),n2=ns(p.yx/47.),n3=ns(p/3.);vec3 gr=vec3(0.);float wt=uWet;
if(ty>3.5&&ty<4.5){ // ballast, concrete sleepers, bright rails
 c=al(p/1.9,7.)*vec3(.15,.13,.115);vec3 b=nr(p/1.9,7.);gr=vec3(b.x,0.,b.y)*1.3;gR=.9;float q=mod(s,.65)-.325,sl=(1.-smoothstep(.12,.13+fwidth(s),abs(q)))*(1.-smoothstep(1.34,1.36+fwidth(x),abs(x)));c=mix(c,al(p/1.5,6.)*vec3(.27,.255,.23),sl);gr*=1.-sl;
 float r=abs(abs(x)-.86),rf=ln(r,.034),rs=(1.-smoothstep(.07,.1+fwidth(x),r));c=mix(c,vec3(.10,.045,.022),rs);c=mix(c,vec3(.55,.55,.56),rf);gM=rf;gR=mix(gR,.24,rf);gr*=1.-rs;c=mix(c,al(p/2.7,0.)*vec3(.09,.1,.04),smoothstep(.9,.2,e+(n1-.5)*1.2)*.7);}
else if(ty>2.5&&ty<3.5){c=al(p/3.1,1.)*vec3(.23,.145,.088)*(.75+n2*.5);vec3 b=nr(p/3.1,1.);gr=vec3(b.x,0.,b.y);float gm=smoothstep(.5,.15,abs(x)+(n1-.5)*.9)+smoothstep(.7,.1,e+(n1-.5)*1.1);c=mix(c,al(p/2.7,0.)*vec3(.105,.115,.045),clamp(gm,0.,1.)*.85);c*=1.-.25*ln(abs(x)-hw*.5,.3);}
else{float mw=step(1.5,ty)*step(ty,2.5),tr=step(.5,ty)*step(ty,1.5);
 vec3 t=al(p/2.6,3.)*.62+al(p.yx/9.7,3.)*.38;vec3 b=nr(p/2.6,3.);gr=vec3(b.x,0.,b.y)*.8;gR=b.z;c=t*mix(mix(vec3(.118,.112,.103),vec3(.082,.080,.077),tr),vec3(.255,.245,.225),mw)*(.9+n2*.16+(n1-.5)*.12);
 float lw=mw>.5?hw/1.55:hw*.5,ax=mw>.5?mod(x+hw,lw)-lw*.5:abs(x)-lw;float wh=exp(-sq((abs(ax)-.78)/.3));c*=1.-wh*(.13+.08*n1);gR-=wh*.12; // where the wheels run
 if(mw<.5){vec2 q=vec2(s/6.3,x/2.1+3.);vec2 ce=floor(q),f=fract(q);float h=hh(ce);vec2 a=.1+.2*vec2(hh(ce+3.),hh(ce+5.));float pt=step(h,.16)*step(a.x,f.x)*step(f.x,1.-a.y)*step(a.y,f.y)*step(f.y,.9);c*=1.-pt*.34;gR+=pt*.03;
  float ph=smoothstep(.765,.80,n1*.62+n3*.42)*(1.-tr*.75);c=mix(c,al(p/3.1,1.)*vec3(.105,.092,.078),ph*.6);gr.xz-=ph*(n3-.5);}
 else{float j=ln(mod(s,4.5)-2.25,.012);c*=1.-j*.6;}
 if(mw<.5){float k1=abs(ns(p/7.3+n3*.05)-.5),k2=abs(ns(p.yx/4.1+n1*.04+.3)-.5),w1=fwidth(k1)+.002,w2=fwidth(k2)+.002,ck=max((1.-smoothstep(.004,.004+w1,k1))*min(1.,.008/w1),(1.-smoothstep(.003,.003+w2,k2))*min(1.,.006/w2)*step(.52,n2));ck*=1.-tr*.45;c*=1.-ck*.6;float ol=smoothstep(.62,.7,n3*.55+n1*.45)*exp(-sq(ax/.55));c*=1.-ol*.35;gR=clamp(gR-ol*.1+(n2-.5)*.18,.62,1.);}
 float du=smoothstep(mix(1.15,.5,mw),0.,e+(n1-.5)*mix(1.5,.5,mw)+(n3-.5)*.4)*mix(mix(.95,.8,tr),.35,mw);vec3 so=al(p/3.1,1.)*vec3(.205,.160,.118);c=mix(c,so,du);gR=mix(gR,.95,du);
 float wr=.5+.5*smoothstep(.3,.55,n1*.5+n3*.5),pn=0.;vec3 pc=vec3(.62,.60,.54);
 if(tr>.5){pn=ln(x,.065)*step(mod(s,9.),3.6);pn=max(pn,ln(e-.42,.06));}if(mw>.5){pn=ln(e-.5,.075);pn=max(pn,max(ln(x-hw/3.,.075),ln(x+hw/3.,.075))*step(mod(s,12.),4.));pc=mix(pc,vec3(.62,.40,.05),step(x,-hw+.9));}
 pn*=wr*(1.-du*.8);c=mix(c,pc,pn*.9);gR=mix(gR,.55,pn);
 float pd=smoothstep(.60,.655,n2*.55+n1*.35+n3*.12+.05*smoothstep(1.4,.3,e)*(1.-mw))*wt;c*=1.-wt*.42;gR=mix(gR,.34,wt);gr*=1.-wt*.45;c=mix(c,c*.45,pd);gR=mix(gR,.025,pd);gr*=1.-pd;gK=clamp(max(pd,wt*.42),0.,.9);wt=0.;}
c*=1.-wt*.35;gR=mix(gR,.4,wt*.8);gN=normalize(N+gr*(1.-smoothstep(25.,120.,D)));`);
  const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'transformed.y+=clamp(length(cameraPosition-(modelMatrix*vec4(transformed,1.)).xyz)-250.,0.,6000.)*.0022;\n#include <project_vertex>'); }; return m; };
/* ---------- walls, windows, shops, roofs ---------- */
export const facade = () => surface({ vertexColors: true }, ['attribute vec4 aB,aW;varying vec4 vB;flat varying vec4 vL;flat varying float vKd;', 'vB=aB;vL=aW;vKd=aB.w;'], `varying vec4 vB;flat varying vec4 vL;flat varying float vKd;
float ed(float d){float f=fwidth(d)+1e-4;return smoothstep(-f*.5,f*.5,d);}
float bx(vec2 p,vec2 a,vec2 b){vec2 f=fwidth(p)+1e-4;vec2 q=smoothstep(a-f*.5,a+f*.5,p)*(1.-smoothstep(b-f*.5,b+f*.5,p));return q.x*q.y;}
vec3 room(vec2 p,vec3 d,vec3 sz,vec2 id,out float z){vec3 iv=1./(d+vec3(1e-4,1e-4,0.)),ro=vec3(p,0.),t=max((vec3(0.)-ro)*iv,(sz-ro)*iv);float m=min(t.x,min(t.y,t.z));vec3 h=ro+d*m;z=h.z;float r=hh(id);vec3 w=mix(vec3(.52,.47,.38),mix(vec3(.30,.44,.42),vec3(.52,.36,.30),step(.7,r)),step(.4,r));bool tx=t.x<t.y&&t.x<t.z,ty=!tx&&t.y<t.z;vec3 k=ty?(d.y>0.?vec3(.62):vec3(.22,.17,.13)):w;
 if(!tx&&!ty){vec2 q=h.xy/sz.xy;k*=1.-.65*bx(q,vec2(.12,0.),vec2(.45,.42))+.5*bx(q,vec2(.58,.5),vec2(.8,.75));}else if(tx)k*=1.-.5*bx(vec2(h.z/sz.z,h.y/sz.y),vec2(.5,0.),vec2(.9,.62));return k*exp(-h.z*.22);}`, `
float kind=floor(vKd+.001),seed=floor(fract(vKd)*512.+.5)/512.;vec3 Tn=normalize(vec3(-N.z,1e-5,N.x));float n1=ns(vB.xy/8.+seed),n2=ns(vB.yx/31.+seed*3.);
if(kind<.5){vec2 q=N.y>.5?vW.xz:vec2(dot(vW,Tn),vW.y);c=vC*al(q/3.3,6.)*(.75+.5*n1);vec3 b=nr(q/3.3,6.);gN=normalize(N+(N.y>.5?vec3(b.x,0.,b.y):Tn*b.x+vec3(0.,b.y,0.))*.8*(1.-smoothstep(20.,90.,D)));gR=.92;float pd=smoothstep(.55,.62,ns(q/13.))*uWet*step(.5,N.y);c*=1.-uWet*.35;gR=mix(gR,.03,pd);gN=mix(gN,N,pd);}
else if(kind<1.5){float a=vB.x*41.,f=1.-smoothstep(.6,2.4,fwidth(a));gN=normalize(N+Tn*cos(a)*.42*f);c=vC*(.82+.18*sin(a)*f)*(.72+n1*.5);float ru=smoothstep(.5,.72,n1*.7+n2*.45);c=mix(c,vec3(.17,.066,.03)*(.7+n1*.6),ru*.8);gM=.45*(1.-ru);gR=mix(.46,.9,ru);c*=1.-.35*ed(mod(vB.y,2.4)-2.36);}
else{float L=max(vL.x,.1),par=vL.w,fl=max(1.,floor(vB.z/3.2+.4)),fh=(vB.z-par)/fl,cols=max(vL.y,1.),wd=L/cols,y=vB.y,top=vB.z-y;bool shed=kind<3.5&&kind>2.5,shop=kind>3.5;
 vec2 q=vec2(vB.x+seed*40.,y);vec3 pl=mix(vec3(.96),al(q/2.3,4.),.55)*(.9+.2*n2);vec3 b=nr(q/2.3,4.);c=vC*pl;if(!shed){float old=.25+.75*fract(seed*11.7);vec3 pq=al(q/3.4,8.);float lw=smoothstep(4.5,0.,y)*.045+smoothstep(2.5,0.,top)*.03,pe=smoothstep(.215,.16,pq.g*.33-lw*old+(.5-n1)*.16+(.5-n2)*.10)*smoothstep(.4,.75,old);c=mix(c*mix(vec3(1.),.7+.3*pq,.6),al(q/2.1,6.)*vec3(.235,.215,.185),pe);b.xy=mix(b.xy,nr(q/3.4,8.).xy*1.5,.6);}if(!shed&&fract(seed*7.3)>.45&&vB.z>2.6){float da=1.-ed(y-(.75+.3*fract(seed*3.1)));vec3 dc=fract(seed*5.7)<.4?vec3(.20,.075,.045):fract(seed*5.7)<.7?vec3(.13,.17,.18):vec3(.24,.19,.13);c=mix(c,dc*pl*(.8+.3*n1),da*.9);}float dn=1.-smoothstep(12.,60.,D);vec3 gr=(Tn*b.x+vec3(0.,b.y,0.))*1.25*dn;gR=clamp(b.z+(n1-.5)*.4-.06,.3,1.);
 float dr=ns(vec2(q.x/2.1,q.y/38.)),dr2=ns(vec2(q.x/.55,q.y/19.));{float od=.45+.55*fract(seed*11.7);c*=1.-.58*od*smoothstep(2.6,0.,top)*smoothstep(.30,.74,dr*.68+dr2*.32);c*=1.-.34*od*smoothstep(.55,.8,dr*.7+n2*.35);}c*=mix(vec3(1.),vec3(.93,.88,.79),smoothstep(5.,0.,y)*.7);c*=1.-.22*smoothstep(.5,.8,dr2)*smoothstep(.4,.6,n1);c=mix(c,vec3(.17,.115,.075),(1.-smoothstep(0.,.9,y+(n1-.5)*.9))*.7);c=mix(c,vec3(.05,.06,.03),smoothstep(.62,.85,n1*.6+dr*.5)*smoothstep(1.6,0.,min(y,top))*.6);
 float fy=clamp(floor(y/fh),0.,fl-1.),ly=y-fy*fh,cx=clamp(floor(vB.x/wd),0.,cols-1.),lx=vB.x-cx*wd;vec2 id=vec2(cx+seed*91.,fy+seed*37.);float r=hh(id),r2=hh(id+7.);
 vec3 d=vec3(dot(Vd,Tn),Vd.y,max(-dot(Vd,N),.02));float lod=1.-smoothstep(170.,420.,D);
 if(shed){float a=vB.x*21.,f=1.-smoothstep(.6,2.4,fwidth(a));gr=Tn*cos(a)*.35*f;c=vC*(.75+n1*.5)*(.9+.1*sin(a)*f);c=mix(c,vec3(.16,.065,.03),smoothstep(.55,.8,dr*.6+n1*.45)*.7);gM=.35;gR=.5;
  float g=bx(vec2(lx,top),vec2(.2,.9),vec2(wd-.2,2.));c=mix(c,vec3(.06,.08,.09),g);gM*=1.-g;gR=mix(gR,.12,g);
  if(cx==floor(cols*.5)&&vB.z>4.){float dw=min(1.7,wd*.45),g2=bx(vec2(lx-wd*.5,y),vec2(-dw,0.),vec2(dw,3.6));c=mix(c,vec3(.075,.12,.17)*(.8+.2*sin(y*38.)),g2);}}
 else if(vB.z>2.3&&L>1.5){
  c*=1.-.3*bx(vec2(.5,ly),vec2(0.,fh-.36),vec2(1.,fh-.27))*step(fy,fl-1.5);
  if(shop&&fy<.5){ // the ground floor is a row of shops
   vec2 a=vec2(.16,.0),z=vec2(wd-.16,2.45);float g=bx(vec2(lx,y),a,z);
   if(g>.001){vec3 k;if(r<.17){float w=y*52.,f=1.-smoothstep(.8,2.6,fwidth(w));k=mix(mix(vec3(.26,.28,.29),vec3(.07,.17,.30),step(.11,r)),vec3(.30,.08,.05),step(.19,r))*(.7+.45*n1)*(1.+.2*sin(w)*f);gr=mix(gr,vec3(0.,cos(w)*.6*f,0.),g);gM=.35*g;gR=mix(gR,.5,g);}
    else{vec2 p=vec2(lx,y),p2=p+d.xy/d.z*.32;float inn=step(a.x,p2.x)*step(p2.x,z.x)*step(p2.y,z.y);if(inn<.5)k=vC*pl*.32;else{vec3 sz=vec3(wd,3.,3.6),iv=1./(d+vec3(1e-4,1e-4,0.)),ro=vec3(p2,0.),t=max(-ro*iv,(sz-ro)*iv);float m=min(t.x,min(t.y,t.z));vec3 h=ro+d*m;bool tx=t.x<t.y&&t.x<t.z,ty=!tx&&t.y<t.z;vec2 w=tx?h.zy:h.xy;
      if(ty)k=d.y>0.?vec3(.55):mix(vec3(.30,.27,.22),vec3(.20,.18,.15),step(.5,fract((floor(h.x*2.)+floor(h.z*2.))*.5)));else{if(r<.45){vec2 cell=vec2(.42,.34);vec2 u=w/cell;u.x+=hh(vec2(floor(u.y),id.y))*.7;vec2 ci=floor(u),cf=fract(u);float h3=hh(ci+id+9.),h4=hh(ci+id*3.);k=mix(vec3(.36,.25,.15),mix(vec3(.55,.52,.46),h4<.5?vec3(.40,.13,.10):vec3(.14,.22,.33),step(.72,h3)),step(.45,h3))*(.7+.4*h4);float in1=bx(cf,vec2(.04,.0),vec2(.96,.55+.35*h4));k*=in1*.85+.15;k=mix(k,vec3(.62,.6,.54)*.9,bx(cf,vec2(.3,.18),vec2(.7,.4))*step(.5,h4)*.6);k+=vec3(.11,.08,.05)*step(.94,cf.y);}
	else if(r<.62){float u=w.x/.3,h3=hh(vec2(floor(u),id.x)),f=fract(u);k=mix(vec3(.42,.36,.30),.32+.22*cos(6.283*(h3*2.1+vec3(0.,.33,.6))),.6)*(.62+.38*sin(f*3.14))*(.8+.2*sin(w.x*70.))*step(.25+.5*h3,w.y)*(1.-step(2.35,w.y))+vec3(.05)*step(w.y,.25+.5*h3);}
	else if(r<.84){vec2 cell=vec2(.115,.17);vec2 u=w/cell;vec2 ci=floor(u),cf=fract(u);float h3=hh(vec2(ci.x,floor(ci.y/6.))+id+9.);k=mix(vec3(.5,.45,.36),.36+.25*cos(6.283*(h3*1.6+vec3(.02,.3,.52))),.65)*(.35+.65*bx(cf,vec2(.08,.06),vec2(.92,.94)))*(.85+.3*hh(ci));k*=.35+.65*step(.9,w.y);}
	else{k=vec3(.44,.42,.36)*(.8+.3*n1);vec2 pp=(w-vec2(wd*.5,1.75))/vec2(.45,.32);k=mix(k,vec3(.42,.2,.12),step(max(abs(pp.x),abs(pp.y)),1.));k=mix(k,vec3(.18,.13,.09),step(w.y,.95));}
	k*=.6;}
      k*=exp(-h.z*.2);if(p2.y<.95&&r2>.35)k=mix(k,mix(vec3(.16,.09,.05),vec3(.33,.35,.36),step(.7,r2))*(.7+.3*step(.06,mod(p2.x,.9))),step(.25,p2.x)*step(p2.x,wd-.9));{ // the window display: a string of packets, jars on the counter, a tube light and marigolds over the door
      float pw=fwidth(p.x),nf=1.-smoothstep(.05,.16,pw);if(r2<.55){float u=p.x/.14,ci=floor(u),h3=hh(vec2(ci,id.x+4.)),yb=2.3-.22*floor(1.+h3*3.4),py=(2.3-p.y)/.11;float it=bx(vec2(fract(u),fract(py)),vec2(.1,.06),vec2(.9,.94))*step(yb,p.y)*step(p.y,2.3)*step(.24,hh(vec2(ci,9.)))*(step(p.x,wd*.34)+step(wd*.66,p.x));vec3 pc=.38+.34*cos(6.283*(hh(vec2(ci,id.y))*3.+vec3(0.,.33,.67)));k=mix(k,pc*(.75+.4*fract(u)),it*nf);}
      if(r2>.35&&p2.y>.95&&p2.y<1.27){float u=(p2.x-.25)/.19,ci=floor(u),f=fract(u)-.5;float ja=step(abs(f),.4)*step(p2.x,wd-.9)*step(.25,p2.x)*step(.3,hh(vec2(ci,id.x)));vec3 jc=mix(vec3(.62,.34,.10),.4+.3*cos(6.283*(hh(vec2(ci,2.))+vec3(.0,.25,.5))),.6);jc=mix(jc,vec3(.52,.05,.04),step(1.215,p2.y));k=mix(k,jc*(1.-abs(f)*1.1)+.16*step(.2,f)*step(f,.27),ja*nf);}
      k+=vec3(.95,1.,1.)*bx(p2,vec2(wd*.5-.55,2.30),vec2(wd*.5+.55,2.335))*(.35+uNight*1.3);
      if(r2>.42&&r2<.82){float u=p.x/.062,sw=2.42-.10*abs(sin(p.x*3.1416/(wd/3.)));float dd=length(vec2(fract(u)-.5,(p.y-sw)/.062));float be=max(step(dd,.55),step(abs(p.x-.2)-.03,0.)*step(1.6,p.y)+step(abs(p.x-wd+.2)-.03,0.)*step(1.6,p.y));k=mix(k,mix(vec3(.85,.30,.02),vec3(.92,.58,.03),step(.5,hh(vec2(floor(u*.25),floor(p.y*4.)))))*(.7+.4*hh(vec2(floor(u),floor(p.y/.062)))),min(be,1.)*max(nf,.6));}}
      gE+=k*mix(.16,1.35,uNight)*mix(vec3(1.,.97,.90),vec3(1.,.80,.52),step(.6,r2))*g;k*=.55;}
     gr*=1.-g;gR=mix(gR,.85,g);}
    c=mix(c,k,g);}
   float hs=hh(id*3.+1.);vec3 sc=hs<.25?vec3(.50,.03,.03):hs<.5?vec3(.70,.42,.02):hs<.7?vec3(.02,.10,.32):hs<.85?vec3(.01,.19,.08):vec3(.62,.60,.54);c=mix(c,sc*.8,bx(vec2(lx,y),vec2(.05,2.5),vec2(wd-.05,3.12))*smoothstep(150.,260.,D));}
  else{ // homes: real window depth, grilles, curtains, and a room behind
   bool bal=cx==vL.z&&fy>.5,door=fy<.5&&cx==floor(cols*.5)&&!shop;float w=min(1.62,wd*.56)*.5,hd=min(2.2,fh-.55);if(bal||door)w=min(bal?.8:.52,wd*.4);vec2 a=vec2(wd*.5-w,bal||door?.04:.98),z=vec2(wd*.5+w,hd),p=vec2(lx,ly);
   float g=bx(p,a,z),tr=bx(p,a-.11,z+.11)-g;c=mix(c,mix(vC*1.12,vec3(.62,.60,.55),step(.5,seed))*pl,max(tr,0.)*.85);
   c*=1.-.32*smoothstep(1.1,0.,a.y-ly)*step(ly,a.y)*step(abs(lx-wd*.5),w)*smoothstep(.4,.7,dr2)*(1.-step(a.y,.1));
   if(g>.001){vec3 k;vec2 p2=p+d.xy/d.z*.17*lod;if(p2.x<a.x||p2.x>z.x||p2.y<a.y||p2.y>z.y){k=vC*pl*(p2.y>z.y?.28:.62);gE*=1.;gR=.9;}
    else{float fr=1.-bx(p2,a+.055,z-.055),mu=1.-ed(abs(p2.x-wd*.5)-.028);fr=max(fr,mu);vec3 fc=seed<.35?vec3(.16,.085,.04):seed<.7?vec3(.62,.61,.57):vec3(.20,.21,.22);
     if(door){float pn=bx(vec2(abs(p2.x-wd*.5),p2.y),vec2(.07,.25),vec2(w-.09,1.02))+bx(vec2(abs(p2.x-wd*.5),p2.y),vec2(.07,1.14),vec2(w-.09,1.95));k=mix(vec3(.16,.075,.03),mix(vec3(.05,.13,.17),vec3(.22,.12,.05),r2),step(.4,r))*(1.-.25*pn)*(.8+.4*n1);gr=vec3(0.);gR=.5;}
     else if(fr>.5){k=fc;gr=vec3(0.);gR=.45;}
     else{float zz;vec3 rm=room(p2,d,vec3(wd,fh,4.4),id,zz);float cu=step(.42,r2)*max(step(p2.x,mix(a.x,z.x,.18+.3*r)),step(mix(z.x,a.x,.1+.35*r2),p2.x));vec3 cc=mix(vec3(.46,.40,.31),.33+.2*cos(6.283*(r*1.7+vec3(0.,.12,.3))),.6);rm=mix(rm,cc*(.65+.35*sin(p2.x*46.)),cu);float on=step(r,.46);vec3 lt=mix(vec3(1.,.66,.32),vec3(.82,.92,1.),step(.62,r2));k=rm*.20;gE+=rm*lt*on*uNight*1.5*g;gR=.07;gM=.18;k+=.03;gr=(vec3(ns(vW.xy*.23),0.,ns(vW.zy*.21))-.5)*.05;}
     if(!bal&&!door&&seed>.2){vec2 p3=p+d.xy/d.z*.06*lod;float s=.115,gb=abs(mod(p3.x-wd*.5,s)-s*.5),ga=1.-ed(gb-.008);ga=max(ga,1.-ed(abs(mod(p3.y-a.y,.42)-.21)-.009));ga*=(1.-smoothstep(.03,.09,fwidth(p3.x)));k=mix(k,vec3(.05,.045,.04),ga);gR=mix(gR,.6,ga);gM*=1.-ga;gE*=1.-ga;}
     k*=1.-.45*smoothstep(.35,0.,z.y-p2.y);}
    c=mix(c,k,g);}
  }}
 gN=normalize(N+gr);c*=1.-uWet*.2;gR=mix(gR,gR*.75,uWet);}`);
/* ---------- plain painted things (temples, bridges, stalls): worn, stained and a little rough ---------- */
export const wearPaint = m => surface(m, ['', ''], '', `
if(!gl_FrontFacing)N=-N;vec3 w=abs(N);bool up=w.y>.6,xs=w.x>w.z;vec2 q=up?vW.xz:xs?vW.zy:vW.xy;vec3 A1=up?vec3(1.,0.,0.):xs?vec3(0.,0.,1.):vec3(1.,0.,0.),A2=up?vec3(0.,0.,1.):vec3(0.,1.,0.);
float n1=ns(q/7.),n2=ns(q.yx/31.+.2),n3=ns(q/2.3),dn=1.-smoothstep(14.,75.,D);vec3 t=al(q/2.6,4.),b=nr(q/2.6,4.);
c*=mix(vec3(1.),t,mix(.35,.6,dn))*(.80+.26*n1+.14*n2);if(!up){float dr=ns(vec2(q.x/4.3,q.y/31.));c*=1.-.2*smoothstep(.5,.78,dr)*smoothstep(.35,.7,n1);}else c*=1.-.18*smoothstep(.5,.7,n1);
gN=normalize(N+(A1*b.x+A2*b.y)*.85*dn);gR=clamp(b.z*.82+(n1-.5)*.45,.28,.96);gM=.04;c*=1.-uWet*.22;gR=mix(gR,gR*.55,uWet);`);
/* ---------- water: you look through moving waves at a bed that bends with them ---------- */
export const waterMat = () => surface({ transparent: false, polygonOffset: true, polygonOffsetFactor: -1 }, ['attribute float aD;varying float vD;', 'vD=aD;'], `varying float vD;
#ifdef LITE
#define WV 5
#else
#define WV 7
#endif
vec2 wv(vec2 p,float far){vec2 g=vec2(0.);float a=.034,f=.55,t=uTime;vec2 d=vec2(.8,.6);p+=(texture2D(tN,p/160.).rg-.5)*9.;for(int i=0;i<WV;i++){g+=d*cos(dot(p,d)*f+t*(1.1+float(i)*.45))*a*(1.-far*step(3.,float(i)));f*=1.62;a*=.94;d=vec2(d.x*.36-d.y*.93,d.x*.93+d.y*.36);}return g;}`, `
if(vD<0.)discard;vec2 p=vW.xz;float fr=smoothstep(40.,260.,D);vec2 g=wv(p,fr)*mix(1.,.35,smoothstep(80.,700.,D))*.42*(.3+.7*smoothstep(.25,.75,ns(p/210.+uTime*.002)));gN=normalize(vec3(-g.x,1.,-g.y));
float dp=.12+min(vD*.17,1.1)+min(max(vD-6.,0.)*.05,3.);vec3 rf=refract(Vd,normalize(vec3(-g.x*2.2,1.,-g.y*2.2)),.752);float tl=dp/max(-rf.y,.3);vec2 q=p+rf.xz*tl;
float n1=ns(q/9.),n2=ns(q.yx/33.);vec3 bed=mix(al(q/2.4,7.)*vec3(.21,.175,.125),al(q/3.1,1.)*vec3(.20,.15,.095),smoothstep(.4,.6,n1))*(.55+.8*n2);bed=mix(bed,al(q/1.9,5.)*vec3(.045,.07,.022),smoothstep(.55,.7,n1*.5+n2*.5)*.7);
float a1=ns(q/3.1+vec2(uTime*.021,uTime*.013)),a2=ns(q.yx/2.7-vec2(uTime*.018,uTime*.024)),ca=pow(clamp(1.-abs(a1-a2)*5.5,0.,1.),5.)*(1.-smoothstep(25.,90.,D))*(1.-uNight)*(1.-uWet*.8);bed*=1.+ca*1.5*exp(-dp*.5);
vec3 ab=exp(-tl*vec3(.72,.36,.44));c=bed*ab+vec3(.016,.046,.037)*(1.-ab);float ed=vD+(ns(p/3.+uTime*.01)-.5)*.7,fo=smoothstep(.55,.2,ed)*smoothstep(-.1,.15,ed);c=mix(c,vec3(.5,.52,.48),fo*.35);
gR=mix(.05,.2,smoothstep(60.,900.,D))+fo*.4+uWet*.05;if(smoothstep(0.,.45*clamp(22./length(vViewPosition),.06,1.),vD)<fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))))discard;gK=1.;`);
/* ---------- signs ---------- */
export const SIGNS = [['किराणा स्टोअर', '#b3140f', '#ffe14d'], ['मेडिकल', '#f4f6f2', '#0b7a3b'], ['ज्वेलर्स', '#5a0d1c', '#f3c94a'], ['MOBILE · RECHARGE', '#0d2f7a', '#ffffff'], ['चहा · नाष्टा', '#f2b70c', '#8f1010'], ['ELECTRICALS', '#f5d90a', '#1a2a6b'], ['वडापाव', '#d6420c', '#ffffff'], ['छत्री · रेनकोट', '#0f5f6e', '#fff3c4'], ['साडी सेंटर', '#8a1257', '#ffe9f2'], ['CYCLE MART', '#1c6b2f', '#ffffff'], ['टी स्टॉल', '#7a1f0d', '#ffd36b'], ['HAIR SALON', '#121317', '#ff5b8a'], ['मिठाई · फरसाण', '#e88a0a', '#5a1405'], ['HARDWARE · PAINTS', '#d9d4c5', '#a3180f'], ['पुस्तके · वह्या', '#143a66', '#ffffff'], ['TYRE · PUNCTURE', '#e0261b', '#ffffff'], ['फोटो स्टुडिओ', '#2b1450', '#ffcf40'], ['ताजी मासळी', '#0c7ba0', '#ffffff'], ['भोजनालय', '#c7112a', '#fff2b0'], ['TAILORS', '#efe7d2', '#23407a'], ['चप्पल · बूट', '#f0c419', '#17302a'], ['CEMENT · STEEL', '#2f6f3c', '#ffe88a'], ['बेकरी', '#a3240c', '#ffe36b'], ['XEROX · PRINT', '#0f3f36', '#d8f3e4']]; // trades only: the named boards are the real ones, in real.js
export function signMat() {
  const t = canvasTex(1024, 1536, (g, w, h) => { SIGNS.forEach(([s, bg, fg], i) => { const x = i % 2 * 512, y = (i >> 1) * 128; const q = g.createLinearGradient(0, y, 0, y + 128); g.fillStyle = bg; g.fillRect(x, y, 512, 128); q.addColorStop(0, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = q; g.fillRect(x, y, 512, 128); g.strokeStyle = fg; g.globalAlpha = .7; g.lineWidth = 4; g.strokeRect(x + 7, y + 7, 498, 114); g.globalAlpha = 1; let px = 66; const f = () => { g.font = `700 ${px}px "Baloo 2",Mukta,sans-serif`; }; f(); g.textAlign = 'center'; g.textBaseline = 'middle'; const m = g.measureText(s).width; if (m > 440) { px *= 440 / m; f(); } g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(s, x + 259, y + 73); g.fillStyle = fg; g.fillText(s, x + 256, y + 70); }); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${40 + hash(i) * 40},35,25,${hash(i, 2) * .12})`; g.fillRect(hash(i, 3) * w, hash(i, 4) * h, 2 + hash(i, 5) * 5, 8 + hash(i, 6) * 60); } }, false);
  const m = new T.MeshStandardMaterial({ map: t, roughness: .5, side: T.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uNight = W.uni.uNight; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*1.25;'); }; return m;
}
