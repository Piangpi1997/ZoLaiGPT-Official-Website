// Zolai pet engine 3 — round balls of fur with googly eyes, drawn with plain WebGL (no library, no build step).
// The SAME file is meant for the web app and for Android (WebView). Everything is made in code:
// no model files, no downloads, nothing is sent anywhere.
//
//   const pet = ZolaiPet3.mount(element, { char: 'koko', frame: 'full' | 'close' })
//   pet.play('dance', { secs: 6 }) · pet.work('code') · pet.finish() · pet.setLevel(0..1) · pet.poke(x, y)
//   pet.setChar(id) · pet.setGaze(x, y) · pet.pause() · pet.resume() · pet.destroy()
(function (root) {
  'use strict';

  // ---------- small maths ----------
  const { sin, cos, tan, abs, min, max, exp, sqrt, PI, pow } = Math;
  const clamp = (v, a, b) => max(a, min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  function mul(a, b) {
    const o = new Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const S = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
  const RX = (a) => { const c = cos(a), s = sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
  const RY = (a) => { const c = cos(a), s = sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
  const RZ = (a) => { const c = cos(a), s = sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const chain = (...m) => m.reduce(mul);
  const at = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  function perspective(fov, asp, n, f) { const t = 1 / tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]; }
  function lookAt(e, c) {
    const z = norm(sub(e, c)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1];
  }
  /** Turns +z towards n (used to sit eyes and the nose on the head). */
  function facing(n) { const z = norm(n), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return [...x, 0, ...y, 0, ...z, 0, 0, 0, 0, 1]; }
  const lin = (hex) => [1, 3, 5].map((i) => pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
  const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  /** Smooth noise, for coat markings with natural edges. */
  function noise(x, y, z) {
    const h = (a, b, c) => { const v = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let r = 0;
    const f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z);
    for (let i = 0; i < 8; i++) { const a = i & 1, b = (i >> 1) & 1, c = i >> 2; r += h(X + a, Y + b, Z + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); }
    return r;
  }
  const lobe = (d, c, k) => exp(k * (dot(d, c) - 1));

  // ---------- shaders (GLSL ES 1.00: runs on WebGL 1 and 2) ----------
  const LIGHT = `
const vec3 KEY=vec3(-.42,.62,.66); const vec3 KEYC=vec3(1.32,1.2,1.06);
vec3 sky(vec3 n){return mix(vec3(.58,.50,.50),vec3(.64,.69,.79),n.y*.5+.5);}
vec3 film(vec3 c){c*=1.04;c=c*(1.+c*.16)/(1.+c*.42);return pow(clamp(c,0.,1.),vec3(1./2.2));}`;
  const OCC = `
uniform vec4 uOcc[8];
float occ(vec3 w,vec3 n){float a=1.;for(int i=0;i<8;i++){vec3 d=uOcc[i].xyz-w;float l=dot(d,d)+.0001;float f=clamp(dot(n,d)/sqrt(l)*.6+.4,0.,1.);a*=1.-.66*f*min(1.,uOcc[i].w*uOcc[i].w/l);}
 a*=1.-.38*clamp(-n.y*.7+.35,0.,1.)*exp(-max(w.y,0.)*3.2);return a;}`;
  const FUR_V = `precision highp float;
attribute vec3 aPos,aNor,aCol,aComb;attribute vec2 aUv;attribute float aLen,aH;
uniform mat4 uVP,uM;uniform float uLen;uniform vec3 uWind;
varying vec3 vN,vC,vW,vT;varying vec2 vUv;varying float vH,vL,vA;${OCC}
void main(){mat3 R=mat3(uM);vec3 N=normalize(R*aNor);vec3 P=(uM*vec4(aPos,1.)).xyz;
 vec3 lean=R*aComb*.74+vec3(0.,-.2,0.)+uWind;float L=uLen*aLen;
 vec3 W=P+(N*aH*(1.-.22*aH)+lean*aH*aH)*L;
 vN=N;vT=normalize(N*.75+lean*1.7*(aH+.15));vC=aCol;vW=W;vUv=aUv;vH=aH;vL=aLen;vA=occ(P,N);
 gl_Position=uVP*vec4(W,1.);}`;
  const FUR_F = `precision highp float;
uniform sampler2D uTex;uniform vec3 uEye;uniform float uSss,uBlush;
varying vec3 vN,vC,vW,vT;varying vec2 vUv;varying float vH,vL,vA;${LIGHT}
void main(){vec4 s=texture2D(uTex,vUv);vec4 c=texture2D(uTex,vUv*.17+.37);
 float len=mix(.42,1.,s.g)*mix(.60,1.12,c.r*.6+c.g*.5);float a=1.;
 if(vH>0.){if(vL<.03)discard;float t=vH/len;a=smoothstep(0.,.3,s.r-t*t*.78-.03);a*=1.-smoothstep(.75,1.05,t);if(a<.02)discard;}
 vec3 N=normalize(vN),V=normalize(uEye-vW),L=normalize(KEY),TT=normalize(vT);
 float h=mix(1.,vH,smoothstep(.02,.25,vL));
 vec3 base=vC*(.72+.46*s.b)*(.90+.2*c.b)*mix(vec3(.9,.86,.86),vec3(1.05),h);
 float nl=dot(N,L);float w=clamp((nl+.42)/1.42,0.,1.);w*=w;
 vec3 H=normalize(L+V);float th=dot(TT,H);float sp=pow(max(0.,1.-th*th),26.)*clamp(nl+.35,0.,1.);
 float root=mix(.30,1.06,pow(h,.62));
 float nv=max(dot(N,V),0.);float rim=pow(1.-nv,2.6);
 vec3 col=base*(sky(N)*vA+KEYC*w*mix(.5,1.,vA))*root;
 col+=(base*.5+.10)*KEYC*sp*.34*h*vA;
 col+=mix(vec3(1.),base,.45)*rim*(.10+.42*h)*clamp(N.y*.6+.62,0.,1.)*vec3(.95,.97,1.1)*mix(.5,1.,vA);
 col+=uSss*vec3(.55,.13,.09)*(.35+.65*clamp(-dot(N,L)*.5+.5,0.,1.))*(1.-vL*.7);
 gl_FragColor=vec4(film(col)*a,a);}`;
  const SOLID_V = `precision highp float;
attribute vec3 aPos,aNor,aCol;uniform mat4 uVP,uM;varying vec3 vN,vC,vW,vP;varying float vA;${OCC}
void main(){vec4 w=uM*vec4(aPos,1.);vW=w.xyz;vP=aPos;vN=normalize(mat3(uM)*aNor);vC=aCol;vA=occ(vW,vN);gl_Position=uVP*w;}`;
  const SOLID_F = `precision highp float;
uniform vec3 uEye,uTint;uniform float uGloss,uGlow,uAlpha;varying vec3 vN,vC,vW,vP;varying float vA;${LIGHT}
void main(){vec3 N=normalize(vN),V=normalize(uEye-vW),L=normalize(KEY);vec3 H=normalize(L+V);
 float w=clamp((dot(N,L)+.3)/1.3,0.,1.);vec3 b=vC*uTint;
 vec3 col=b*(sky(N)*vA+KEYC*w*mix(.5,1.,vA));
 float f=.04+.96*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);
 col+=uGloss*(pow(max(dot(N,H),0.),mix(14.,150.,uGloss))*1.5+f*sky(R)*.9+smoothstep(.55,.95,R.y)*.05)*mix(.4,1.,vA);
 col=mix(col,b*1.5,uGlow);
 gl_FragColor=vec4(film(col)*uAlpha,uAlpha);}`;
  // The eye: iris with fibres, a wet highlight, and the eyelids (they make most of the expression).
  const EYE_V = `precision highp float;attribute vec3 aPos;uniform mat4 uVP,uM;varying vec3 vL,vN,vW;
void main(){vL=aPos;vec4 w=uM*vec4(aPos,1.);vW=w.xyz;vN=normalize(mat3(uM)*aPos);gl_Position=uVP*w;}`;
  const EYE_F = `precision highp float;uniform vec3 uEye,uGaze,uIris,uIris2,uLid;uniform float uUp,uLow,uCurve,uSlant,uPupil,uSide;
varying vec3 vL,vN,vW;${LIGHT}
void main(){vec3 p=normalize(vL),N=normalize(vN),V=normalize(uEye-vW);float x=p.x,y=p.y;
 float mid=-.10+uCurve*(.26-1.0*x*x);
 float yu=mix(mid,1.08-.10*x*x,uUp)+uSlant*x*uSide*.55*min(1.,uUp*1.5);float yl=mix(mid,-1.08+.06*x*x,uLow);
 float lid=mix(abs(y-(yu+yl)*.5)+.02,max(y-yu,yl-y),smoothstep(.06,.14,yu-yl));
 vec3 g=normalize(uGaze);float d=acos(clamp(dot(p,g),-1.,1.));
 vec3 ex=normalize(cross(vec3(0.,1.,0.),g)),ey=cross(g,ex);float an=atan(dot(p,ey),dot(p,ex));
 float R=.68;float q=d/R;
 float fib=.5+.5*sin(an*38.+sin(an*13.)*2.)*(.5+.5*sin(an*71.));
 vec3 iris=mix(uIris2,uIris,smoothstep(.35,.95,q))*(.72+.5*fib*smoothstep(.3,.7,q));
 iris*=.62+.95*smoothstep(.35,-.75,dot(p,ey)/R);
 float pu=smoothstep(uPupil+.12,uPupil+.05,q);iris=mix(iris,vec3(.006,.005,.009),pu);
 iris*=1.-.88*smoothstep(.80,1.0,q);
 float wl=clamp(dot(N,normalize(KEY))*.62+.52,0.,1.);vec3 scl=mix(vec3(.40,.42,.56),vec3(1.02,1.,.97),smoothstep(0.,.8,wl));
 vec3 col=mix(iris,scl,smoothstep(.98,1.06,q));
 col*=1.-.30*smoothstep(-.30,.0,y-yu);
 vec3 r=reflect(-V,N);
 vec3 k1=normalize(vec3(-.40,.62,.70)),k2=normalize(vec3(.42,-.30,.86));
 float s1=smoothstep(.952,.972,dot(r,k1)),s2=smoothstep(.984,.993,dot(r,k2));
 col+=s1*1.35+s2*.55+pow(1.-max(dot(N,V),0.),4.)*.22*sky(r)+smoothstep(.2,1.,r.y)*.035;
 float nl=clamp((dot(N,normalize(KEY))+.42)/1.42,0.,1.);
 vec3 lc=uLid*(sky(N)*.8+KEYC*nl*nl*.8);
 vec2 fq=floor(vec2((x+y*.12)*120.,y*30.));lc*=.93+.13*fract(sin(dot(fq,vec2(12.98,78.23)))*43758.54);
 lc*=.80+.30*smoothstep(.0,.55,lid);
 lc=mix(vec3(.012,.008,.010),lc,smoothstep(.03,.10,lid));
 col=mix(col,lc,smoothstep(-.015,.02,lid));
 gl_FragColor=vec4(film(col),1.);}`;
  // The mouth is drawn on a small patch of the muzzle, so it can smile, talk, yawn or pout.
  const MOUTH_V = `precision highp float;attribute vec3 aPos,aNor;attribute vec2 aUv;uniform mat4 uVP,uM;varying vec2 vQ;varying vec3 vN;
void main(){vQ=aUv;vN=normalize(mat3(uM)*aNor);gl_Position=uVP*uM*vec4(aPos,1.);}`;
  const MOUTH_F = `precision highp float;uniform float uSmile,uOpen,uWide,uTongue,uSplit,uTeeth;varying vec2 vQ;varying vec3 vN;${LIGHT}
float line(float v,float w){return 1.-smoothstep(w*.45,w,abs(v));}
void main(){float x=vQ.x,y=vQ.y,ax=abs(x);float W=.62*uWide;float u=clamp(ax/W,0.,1.);
 float up=.34-uSplit*.16*sin(3.1416*min(u*1.02,1.))+uSmile*.34*u*u-(1.-uSplit)*uSmile*.10;
 float m=0.;m=max(m,line(y-up,.062)*(1.-smoothstep(W-.02,W+.05,ax)));
 m=max(m,uSplit*line(x,.05)*step(up,y)*step(y,.80));
 float ow=W*mix(.55,.9,uOpen);float lo=up-uOpen*1.12*sqrt(max(0.,1.-pow(ax/ow,2.2)));
 float in1=smoothstep(.0,.03,up-y)*smoothstep(.0,.03,y-lo)*step(ax,ow)*step(.02,uOpen);
 vec3 col=vec3(.030,.014,.016);float a=m;
 vec3 deep=mix(vec3(.24,.035,.05),vec3(.07,.012,.02),smoothstep(-.6,.3,y));
 float ty=lo+uOpen*.40;float tg=smoothstep(.04,-.02,length(vec2(x/(ow*.78),(y-lo-uOpen*.18)/(max(uOpen,.05)*.42)))-1.);
 vec3 tc=mix(vec3(.80,.20,.24),vec3(.98,.42,.44),smoothstep(-.3,.3,y-lo-uOpen*.2))*(1.-.25*line(x,.05));
 deep=mix(deep,tc,tg*uTongue);
 float edge=smoothstep(.07,.0,min(up-y,y-lo));deep=mix(deep,vec3(.05,.014,.02),edge*.8);
 col=mix(col,deep,in1);a=max(a,in1);
 for(int i=0;i<2;i++){float sx=i==0?1.:-1.;if(i==1&&uTeeth<1.5)break;float cx=uTeeth<1.5?.16:.19*sx;float hh=.15+.05*uOpen;vec2 tq=vec2((x-cx)/.085,(y-(up-hh*.5+.02))/(hh*.5));
  float tt=smoothstep(1.12,.92,pow(abs(tq.x),3.)+pow(abs(tq.y),3.))*step(.5,uTeeth);col=mix(col,vec3(.92,.90,.84)*(.82+.18*tq.y),tt);a=max(a,tt);}
 if(a<.03)discard;gl_FragColor=vec4(film(col)*a,a);}`;
  const FX_V = `precision highp float;attribute vec2 aPos;uniform mat4 uVP;uniform vec3 uPos,uR,uU;uniform vec4 uUvr;uniform vec2 uSize;uniform float uRot;varying vec2 vUv;varying vec2 vP;
void main(){vec2 q=vec2(aPos.x*cos(uRot)-aPos.y*sin(uRot),aPos.x*sin(uRot)+aPos.y*cos(uRot))*uSize;vP=aPos;vUv=uUvr.xy+(aPos*.5+.5)*uUvr.zw;gl_Position=uVP*vec4(uPos+uR*q.x+uU*q.y,1.);}`;
  const FX_F = `precision highp float;uniform sampler2D uTex;uniform float uAlpha,uShadow;varying vec2 vUv,vP;
void main(){if(uShadow>.5){float d=length(vP);float a=uAlpha*pow(max(0.,1.-d),1.6);gl_FragColor=vec4(vec3(.09,.05,.12)*a,a);return;}
 vec4 c=texture2D(uTex,vUv);gl_FragColor=c*uAlpha;}`;

  // ---------- geometry ----------
  const FACES = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
  /** A closed skin from six square grids. shape(dir) → point; the other functions paint and comb it. */
  function skin(n, shape, o = {}) {
    const V = [], ix = []; const uvs = o.uv || 1;
    FACES.forEach(([f, r, u], k) => {
      const b = V.length / 15;
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const a = tan((i / n - .5) * PI / 2), c = tan((j / n - .5) * PI / 2);
        const d = norm([f[0] + r[0] * a + u[0] * c, f[1] + r[1] * a + u[1] * c, f[2] + r[2] * a + u[2] * c]);
        const p = shape(d);
        const t1 = norm(cross(abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)), t2 = cross(d, t1), e = .012;
        const p1 = shape(norm([d[0] + t1[0] * e, d[1] + t1[1] * e, d[2] + t1[2] * e])), p2 = shape(norm([d[0] + t2[0] * e, d[1] + t2[1] * e, d[2] + t2[2] * e]));
        let nn = norm(cross(sub(p1, p), sub(p2, p)));
        const col = o.color ? o.color(d, p, nn) : [1, 1, 1], len = o.len ? o.len(d, p, nn) : 1;
        let cb = o.comb ? o.comb(d, p, nn) : [0, -.5, 0]; const q = dot(cb, nn); cb = [cb[0] - nn[0] * q, cb[1] - nn[1] * q, cb[2] - nn[2] * q];
        V.push(...p, ...nn, ...col, ...cb, (i / n + k * .37) * uvs, (j / n + k * .61) * uvs, len);
      }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = b + j * (n + 1) + i; ix.push(p, p + 1, p + n + 2, p, p + n + 2, p + n + 1); }
    });
    return { v: new Float32Array(V), i: new Uint16Array(ix), stride: 15 };
  }
  const ball = (n, x, y = x, z = x, color) => skin(n, (d) => [d[0] * x, d[1] * y, d[2] * z], { color });
  /** A box with rounded edges. */
  const box = (n, x, y, z, r, color) => skin(n, (d) => { const m = max(abs(d[0]), abs(d[1]), abs(d[2])); return [clamp(d[0] / m * x * 1.35, -x + r, x - r) + d[0] * r, clamp(d[1] / m * y * 1.35, -y + r, y - r) + d[1] * r, clamp(d[2] / m * z * 1.35, -z + r, z - r) + d[2] * r]; }, { color });
  function torus(R, r, n = 40, m = 12, color = [1, 1, 1]) {
    const V = [], ix = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = i / n * 2 * PI, b = j / m * 2 * PI; const N = [cos(a) * cos(b), sin(a) * cos(b), sin(b)]; V.push(cos(a) * R + N[0] * r, sin(a) * R + N[1] * r, N[2] * r, ...N, ...color, 0, 0, 0, 0, 0, 0); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = i * (m + 1) + j; ix.push(p, p + m + 1, p + m + 2, p, p + m + 2, p + 1); }
    return { v: new Float32Array(V), i: new Uint16Array(ix), stride: 15 };
  }
  /** A thin tapering hair (whiskers). */
  function hair(p0, p1, p2, w) {
    const V = [], ix = [], n = 10;
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = [0, 1, 2].map((k) => (1 - t) * (1 - t) * p0[k] + 2 * t * (1 - t) * p1[k] + t * t * p2[k]); const r = w * (1 - t * .85);
      for (let j = 0; j < 4; j++) { const a = j * PI / 2; V.push(p[0], p[1] + cos(a) * r, p[2] + sin(a) * r, 0, cos(a), sin(a), 1, 1, 1, 0, 0, 0, 0, 0, 0); }
      if (i) for (let j = 0; j < 4; j++) { const a = (i - 1) * 4 + j, b = (i - 1) * 4 + (j + 1) % 4; ix.push(a, b, b + 4, a, b + 4, a + 4); }
    }
    return { v: new Float32Array(V), i: new Uint16Array(ix), stride: 15 };
  }

  // ---------- the fluffies ----------
  // Round balls of long fur with big googly eyes. Each keeps its name from the app and has its own colour and hair-do.
  // eye: size, gap: how far apart, eyes: [left, right] size, top: what grows on its head, hair: how long the fur is.
  const PETS = {
    koko: { name: 'Koko', kind: 'orange', a: '#ff8a1f', b: '#ffb347', t: '#e8590c', iris: '#5a3fd6', iris2: '#9a86ff', eye: .205, eyes: [1, 1], top: 'ears', hair: 1, size: 1, teeth: 0 },
    zozo: { name: 'Zozo', kind: 'purple', a: '#7a2fd0', b: '#a35cf0', t: '#4b1696', iris: '#0f8f86', iris2: '#5fe0cf', eye: .215, eyes: [1.06, .94], top: 'sweep', hair: 1.2, size: .97, teeth: 0 },
    mintu: { name: 'Mintu', kind: 'mint', a: '#12b8ab', b: '#58dccb', t: '#0b8a86', iris: '#2f5fd0', iris2: '#7fb0ff', eye: .195, eyes: [1, 1], top: 'antennae', hair: .9, size: .98, teeth: 2 },
    sunny: { name: 'Sunny', kind: 'yellow', a: '#ffc21a', b: '#ffdf6b', t: '#ff8f1f', iris: '#7a4212', iris2: '#c98a3a', eye: .205, eyes: [1, 1], top: 'mane', hair: 1, size: 1, teeth: 0 },
    rosy: { name: 'Rosy', kind: 'pink', a: '#ff5f9e', b: '#ff9cc4', t: '#d92f7a', iris: '#1f7fd0', iris2: '#7cc8ff', eye: .200, eyes: [1, 1], top: 'buns', hair: 1.05, size: .97, teeth: 0 },
    lavi: { name: 'Lavi', kind: 'lavender', a: '#a99bf2', b: '#d3caff', t: '#7f6fe0', iris: '#a0357f', iris2: '#f08fd0', eye: .195, eyes: [1, 1], top: 'long', hair: .95, size: .95, teeth: 1 },
    bubu: { name: 'Bubu', kind: 'blue', a: '#1f86d8', b: '#59b8f5', t: '#0f569c', iris: '#a86a0a', iris2: '#ffd257', eye: .210, eyes: [.94, 1.06], top: 'horns', hair: 1.1, size: 1.05, teeth: 2 },
    pumpum: { name: 'Pumpum', kind: 'coral', a: '#ff6a4d', b: '#ffa07f', t: '#b3122f', iris: '#3b1d10', iris2: '#94532a', eye: .210, eyes: [1, 1], top: 'mohawk', hair: .95, size: 1, teeth: 0 },
    puffy: { name: 'Puffy', kind: 'white', a: '#e9ecf4', b: '#ffffff', t: '#c9d3ea', iris: '#23262f', iris2: '#5a6172', eye: .185, eyes: [1, 1], top: 'cloud', hair: 1.2, size: .92, teeth: 0 },
  };
  const HEAD = [.60, .565, .55];

  function buildAnimal(ch, style, q) {
    const A = lin(ch.a), B = lin(ch.b), Tt = lin(ch.t), dark = lin('#1a1016');
    const furLen = .235 * ch.hair, dens = 1.7; const sz = ch.size;
    const eyeR = [ch.eye * 1.12 * ch.eyes[0], ch.eye * 1.12 * ch.eyes[1]];
    // the eyes touch each other in the middle, a little above the centre
    const eyeD = [1, -1].map((s, i) => norm([(eyeR[i] * .90) / HEAD[0] * s, .26, .90]));
    const headShape = (d) => {
      const n = noise(d[0] * 2 + 5, d[1] * 2, d[2] * 2) - .5; let r = 1 + .05 * n;
      r += .07 * smooth(.1, -.8, d[1]); // heavier below, like a beanbag
      return [d[0] * r * HEAD[0] * sz, d[1] * r * HEAD[1] * sz, d[2] * r * HEAD[2] * sz];
    };
    const ang = (d, c) => Math.acos(clamp(dot(d, c), -1, 1));
    const eyeDist = (d) => min(ang(d, eyeD[0]) - eyeR[0] / .58, ang(d, eyeD[1]) - eyeR[1] / .58);
    const mouthC = norm([0, -.16, .98]);
    const UP = norm([0, 1, .10]);
    const crest = (d) => smooth(.30, .06, abs(d[0]) + .16 * (noise(d[0] * 9 + 3, d[1] * 9, d[2] * 9) - .5)) * smooth(.15, .5, d[1] + .25 * max(0, -d[2])) * smooth(-.75, -.4, d[2] + d[1] * .6 + .1);
    const mane = (d) => smooth(.30, .55, d[1]) * (1 - smooth(.75, .95, d[2]));
    const headCol = (d) => {
      const n = noise(d[0] * 4 + 9, d[1] * 4, d[2] * 4) - .5; let c = mixc(A, B, clamp(.35 + .5 * d[1] + n * .9, 0, 1) * .75);
      c = mixc(c, Tt, smooth(-.35, -1, d[1]) * .45);
      if (ch.top === 'mohawk') c = mixc(c, Tt, crest(d));
      if (ch.top === 'mane') c = mixc(c, Tt, mane(d) * smooth(.45, .9, d[1] + n * .5));
      if (ch.top === 'sweep') c = mixc(c, Tt, smooth(.55, .9, dot(d, norm([.35, .85, .3]))) * .8);
      if (ch.top === 'cloud') c = mixc(c, Tt, max(0, -n) * .8);
      return mixc(c, mixc(Tt, dark, .3), smooth(.16, -.04, eyeDist(d)) * .75);
    };
    const headLen = (d) => {
      const e = eyeDist(d); if (e < -.10) return 0; let l = .78 + .5 * noise(d[0] * 7, d[1] * 7 + 3, d[2] * 7);
      l *= mix(.16, 1, smooth(-.08, .34, e));
      l *= mix(.22, 1, smooth(.14, .58, ang([d[0] * .72, d[1], d[2]], mouthC)));
      l *= 1 + .25 * smooth(.2, -.4, d[1]) * smooth(.95, .5, d[2]);
      l *= mix(1, .22, smooth(-.45, -.85, d[1])); // it stands on the floor, the hair does not go through it
      if (ch.top === 'mohawk') l *= 1 + 1.15 * crest(d);
      if (ch.top === 'mane') l *= 1 + .8 * mane(d);
      if (ch.top === 'sweep') l *= 1 + .75 * smooth(.6, .95, dot(d, norm([.2, .95, .15])));
      if (ch.top === 'ears' || ch.top === 'antennae') l *= 1 + .7 * smooth(.95, .995, dot(d, UP));
      return l;
    };
    const headComb = (d) => {
      const a = noise(d[0] * 6 + 2, d[1] * 6, d[2] * 6) - .5, b = noise(d[0] * 6, d[1] * 6 + 7, d[2] * 6) - .5; // tufts that lean this way and that
      const o = sub(d, norm([0, .12, .99])); let c = [o[0] * .55 + a * 1.0, o[1] * .55 - .16 + b * .9, o[2] * .4];
      if (ch.top === 'mohawk') { const k = crest(d); c = [c[0] * (1 - k), mix(c[1], .9, k), mix(c[2], -.25, k)]; }
      if (ch.top === 'mane') { const k = mane(d); c = [mix(c[0], d[0] * 1.2 + a, k), mix(c[1], .8, k), c[2]]; }
      if (ch.top === 'sweep') { const k = smooth(.5, .9, d[1]); c = [mix(c[0], -1.1, k), mix(c[1], .15, k), mix(c[2], .35, k)]; }
      return c;
    };
    const parts = {}; const nH = q.head, nL = q.limb;
    const add = (name, g, extra = {}) => { parts[name] = { g, len: furLen, sss: 0, ...extra }; };
    add('head', skin(nH, headShape, { color: headCol, len: headLen, comb: headComb, uv: dens }), { r: .58 * sz });

    // --- little mitts and feet, in the same fur ---
    const pawC = mixc(A, B, .55), padC = mixc(B, lin('#fff2ec'), .5);
    for (const s of [1, -1]) {
      const k = s > 0 ? 'L' : 'R';
      // an arm points along -y: its root hides in the fur, the round hand comes out
      add('arm' + k, skin(nL, (d) => { const y = d[1], w = .80 + .34 * smooth(.3, -.6, y); return [d[0] * .108 * w, -.10 + y * .185, d[2] * .108 * w]; }, { color: (d) => mixc(A, pawC, smooth(.2, -.6, d[1])), len: (d) => mix(.62, 1, smooth(-.9, .3, d[1])) * (.7 + .6 * noise(d[0] * 6, d[1] * 6, d[2] * 6)), comb: (d) => [d[0] * .3, -.7, d[2] * .3], uv: dens * .4 }), { r: .12, len: .15 });
      add('leg' + k, skin(nL, (d) => [d[0] * .150, d[1] * .092, d[2] * .185 + .05], { color: (d) => mixc(mixc(A, Tt, .35), padC, smooth(.72, .9, d[2]) * .0), len: (d) => .85 * smooth(-1, -.4, d[1]) + .10, comb: (d) => [d[0] * .4, -.2, .6], uv: dens * .4 }), { r: .15, len: .14 });
    }

    // --- what grows on top ---
    const solids = [];
    const on = (s, x, y, z) => { const d = norm([x * s, y, z]); return { d, p: headShape(d) }; };
    for (const s of [1, -1]) {
      const k = 'ear' + (s > 0 ? 'L' : 'R');
      if (ch.top === 'ears') {
        const { p } = on(s, .62, .76, -.02);
        add(k, skin(nL, (d) => [d[0] * .135, .07 + d[1] * .13, d[2] * .080 - .05 * max(0, d[2]) * (1 - d[0] * d[0])], { color: (d, pp, n) => mixc(Tt, mixc(B, lin('#ffd9c2'), .5), smooth(.35, .75, n[2]) * smooth(.8, .45, abs(d[0]))), len: (d, pp, n) => mix(.8, .25, smooth(.2, .7, n[2])), comb: (d) => [d[0] * .5, .4, 0], uv: dens * .35 }), { pos: p, rot: [0, .2 * s, -.55 * s], r: .13, side: s, len: .10 });
      } else if (ch.top === 'buns') {
        const { p } = on(s, .66, .74, .02);
        add(k, skin(nL, (d) => [d[0] * .135, .08 + d[1] * .135, d[2] * .135], { color: (d) => mixc(Tt, A, smooth(-.4, .8, d[1])), len: () => 1, comb: (d) => [d[0] * .5, .3, d[2] * .4], uv: dens * .4 }), { pos: p, rot: [0, 0, -.6 * s], r: .14, side: s, len: .17 });
      } else if (ch.top === 'long') {
        const { p } = on(s, .46, .88, -.05);
        add(k, skin(nL, (d) => { const y = d[1], w = .78 + .30 * smooth(-.4, .7, y); return [d[0] * .105 * w, .27 + y * .33, d[2] * .062 * w]; }, { color: (d, pp, n) => mixc(mixc(A, Tt, smooth(.2, 1, d[1])), lin('#ffd3ea'), smooth(.45, .85, n[2]) * smooth(.7, .3, abs(d[0]))), len: (d, pp, n) => mix(.9, .35, smooth(.3, .8, n[2])), comb: () => [0, .7, 0], uv: dens * .4 }), { pos: p, rot: [-.05, .1 * s, -.42 * s], r: .15, side: s, len: .13, bend: 1 });
      } else if (ch.top === 'horns') {
        const { p } = on(s, .52, .84, .12); const c0 = lin('#fff3d6'), c1 = lin('#f2b54a');
        solids.push({ side: s, pos: p, rot: [.12, 0, -.42 * s], tint: [1, 1, 1], gloss: .55, g: skin(12, (d) => { const t = (d[1] + 1) / 2, w = .078 * pow(1 - t * .93, .8) * (1 + .10 * sin(t * 26)); return [d[0] * w * 1.15 + s * -.05 * t * t, -.03 + t * .30, d[2] * w * 1.15]; }, { color: (d) => mixc(c1, c0, smooth(-.3, .7, d[1])) }) });
      } else if (ch.top === 'antennae') {
        const { p } = on(s, .34, .92, .12);
        solids.push({ side: s, pos: p, rot: [.1, 0, -.30 * s], tint: ch.t, gloss: .4, spring: 1, g: skin(8, (d) => { const t = (d[1] + 1) / 2; return [d[0] * .021 + s * .05 * t * t, t * .36, d[2] * .021]; }) });
        solids.push({ side: s, pos: p, rot: [.1, 0, -.30 * s], tint: '#ffd257', gloss: .75, glow: .18, spring: 1, g: skin(12, (d) => [d[0] * .066 + s * .05, .39 + d[1] * .066, d[2] * .066]) });
      }
    }

    // --- eyes, mouth ---
    const eyes = eyeD.map((d, i) => { const r = eyeR[i] * sz, p = headShape(d); const n = norm([d[0] * .22, d[1] * .22, 1]); return { side: i ? -1 : 1, m: chain(T(p[0], p[1], p[2] - r * .16), facing(n), S(r)), lid: mixc(A, B, .35) }; });
    const patch = (() => {
      const V = [], ix = [], n = 18, c = norm([0, -.235, .97]);
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const x = i / n * 2 - 1, y = j / n * 2 - 1; const d = norm([c[0] + x * .40, c[1] + y * .33 * c[2], c[2] - y * .33 * c[1]]);
        const p = headShape(d), nn = norm([d[0] / HEAD[0], d[1] / HEAD[1], d[2] / HEAD[2]]); const o = .052 * sz;
        V.push(p[0] + nn[0] * o, p[1] + nn[1] * o, p[2] + nn[2] * o, ...nn, 1, 1, 1, 0, 0, 0, x, y, 0);
      }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i; ix.push(p, p + 1, p + n + 2, p, p + n + 2, p + n + 1); }
      return { v: new Float32Array(V), i: new Uint16Array(ix), stride: 15 };
    })();
    return { parts, eyes, patch, solids, teeth: ch.teeth, sz };
  }

  // ---------- props the pet holds ----------
  function buildProps() {
    const c = lin, P = {};
    const it = (g, m, tint, gloss = .3, glow = 0, alpha = 1) => ({ g, m, tint: Array.isArray(tint) ? tint : c(tint), gloss, glow, alpha });
    P.laptop = [it(box(8, .30, .013, .20, .012), T(0, 0, 0), '#c9ccd6', .6), it(box(8, .30, .195, .011, .011), chain(T(0, .185, .235), RX(.24)), '#d6d9e2', .65), it(ball(10, .035, .035, .006), chain(T(0, .195, .252), RX(.24)), '#8f7bff', .3, .8), it(box(6, .27, .165, .004, .004), chain(T(0, .188, .222), RX(.24)), '#a9c8ff', .1, .9)];
    P.book = [it(box(8, .175, .225, .017, .014), chain(T(-.165, 0, 0), RY(.30)), '#7a2f3d', .35), it(box(8, .175, .225, .017, .014), chain(T(.165, 0, 0), RY(-.30)), '#7a2f3d', .35), it(box(8, .16, .208, .022, .01), chain(T(-.155, 0, -.028), RY(.30)), '#fff6e2', .05), it(box(8, .16, .208, .022, .01), chain(T(.155, 0, -.028), RY(-.30)), '#fff6e2', .05)];
    P.cross = [it(box(4, .012, .085, .006, .005), chain(T(.165, .01, .021), RY(-.30)), '#f0c768', .9, .25), it(box(4, .048, .012, .006, .005), chain(T(.165, .04, .021), RY(-.30)), '#f0c768', .9, .25)];
    P.lens = [it(torus(.135, .02), I(), '#e8b84a', .9), it(ball(12, .13, .13, .012), I(), '#dff1ff', 1, 0, .24), it(box(6, .021, .12, .021, .018), T(0, -.265, 0), '#6b3f2a', .5)];
    P.mic = [it(ball(12, .072), T(0, .15, 0), '#4b4f5c', .75), it(torus(.068, .012), chain(T(0, .105, 0), RX(PI / 2)), '#f0c768', .9), it(skin(10, (d) => [d[0] * .040 * (1 + .22 * d[1]), d[1] * .13, d[2] * .040 * (1 + .22 * d[1])]), T(0, -.02, 0), '#7c5cff', .6)];
    P.pencil = [it(skin(8, (d) => [d[0] * .019, clamp(d[1] * 1.4, -1, 1) * .15, d[2] * .019]), I(), '#ffc23d', .5), it(skin(8, (d) => [d[0] * .019 * max(.08, (d[1] + 1) / 2), d[1] * .035, d[2] * .019 * max(.08, (d[1] + 1) / 2)]), T(0, -.178, 0), '#f6dcb4', .1), it(ball(6, .019), T(0, .155, 0), '#f2828c', .2)];
    P.paper = [it(box(8, .20, .25, .009, .008), I(), '#fffdf6', .05), ...[0, 1, 2, 3].map((i) => it(box(4, i === 3 ? .08 : .13, .008, .004, .004), T(i === 3 ? -.05 : 0, .13 - i * .075, .010), '#a9a4c9', .05))];
    P.brush = [it(skin(8, (d) => [d[0] * .016, d[1] * .17, d[2] * .016]), I(), '#b5763c', .5), it(ball(8, .021, .045, .021), T(0, -.19, 0), '#ff5fa0', .3)];
    P.easel = [it(box(10, .25, .20, .014, .012), I(), '#fffdf8', .08), it(box(6, .27, .014, .02, .01), T(0, -.215, .005), '#b5763c', .35), it(ball(10, .062, .062, .008), T(.12, .09, .014), '#ffc94a', .1, .2), it(ball(10, .13, .062, .008), T(-.07, -.105, .013), '#63c98d', .1), it(ball(10, .105, .075, .008), T(.12, -.105, .012), '#3fae7c', .1), it(ball(8, .058, .028, .008), T(-.12, .10, .013), '#9cc9ff', .1)];
    P.globe = [it(skin(16, (d) => [d[0] * .155, d[1] * .155, d[2] * .155], { color: (d) => noise(d[0] * 2.6 + 4, d[1] * 2.6, d[2] * 2.6 + 2) > .52 ? c('#63c07c') : c('#3f8fe6') }), I(), [1, 1, 1], .7), it(torus(.19, .008), chain(RZ(.4), RY(PI / 2)), '#f0c768', .9)];
    P.cookie = [it(ball(12, .10, .10, .03), I(), '#d99a52', .15), ...[[.03, .04], [-.045, .02], [.005, -.045], [.055, -.03], [-.03, .06]].map(([x, y]) => it(ball(6, .016), T(x, y, .024), '#4a2a1c', .4))];
    P.heart = [it(skin(16, (d) => { const x = d[0], y = d[1]; const r = 1 - .30 * exp(-26 * x * x) * max(0, y) + .13 * max(0, y) * abs(x) - .12 * abs(x) * max(0, -y); return [x * .195 * r * (1 - .32 * max(0, -y)), y * .185 * r, d[2] * .10]; }), I(), '#ff4f7b', .75)];
    P.ball = [it(skin(16, (d) => [d[0] * .155, d[1] * .155, d[2] * .155], { color: (d) => abs(d[1]) < .16 ? c('#ffffff') : d[1] > 0 ? c('#ff6b6b') : c('#4f8cff') }), I(), [1, 1, 1], .7)];
    P.specs = [it(torus(.222, .017), T(.213, 0, 0), '#2a2330', .8), it(torus(.222, .017), T(-.213, 0, 0), '#2a2330', .8)];
    const glass = (s) => chain(T(.205 * s, 0, .03), RY(.12 * s)); P.shades = [...[1, -1].map((s) => it(skin(14, (d) => { const k = pow(pow(abs(d[0]), 3) + pow(abs(d[1]), 3) + .001, -1 / 3) * Math.hypot(d[0], d[1]); return [d[0] * .205 * k, d[1] * .150 * k - .02, d[2] * .035]; }), glass(s), '#15131c', 1)), it(box(4, .10, .016, .018, .012), T(0, .06, .05), '#15131c', .9), ...[1, -1].map((s) => it(ball(8, .050, .014, .006), chain(glass(s), T(-.07, .06, .036), RZ(.5)), '#c9d8ff', .2, .7, .55))];
    P.camera = [it(box(8, .20, .125, .07, .025), I(), '#3a3547', .5), it(box(6, .20, .035, .071, .02), T(0, .085, .001), '#e9e4f4', .4), it(torus(.082, .016), T(0, -.01, .075), '#e9e4f4', .8), it(ball(12, .078, .078, .03), T(0, -.01, .07), '#1b2a55', 1), it(ball(6, .018), T(.14, .085, .075), '#ff5a4f', .5, .5), it(box(4, .05, .022, .04, .01), T(-.10, .14, 0), '#3a3547', .5)];
    P.mug = [it(skin(14, (d) => { const m = max(abs(d[1]), Math.hypot(d[0], d[2])); return [d[0] / m * .115, d[1] / m * .12, d[2] / m * .115]; }), I(), '#ffffff', .6), it(ball(12, .098, .008, .098), T(0, .122, 0), '#5a3220', .5), it(torus(.062, .018), chain(T(.145, 0, 0)), '#ffffff', .6), it(ball(8, .045, .04, .01), T(0, 0, .112), '#7c5cff', .2)];
    return P;
  }
  // Which props go with which action, and where: 'hands' = in front of the chest, 'R' = in the right paw, 'face', 'side'.
  const HOLD = { code: ['laptop', 'specs'], read: ['book'], bible: ['book', 'cross'], search: ['lens'], sing: ['mic'], write: ['paper', 'pencil'], draw: ['easel', 'brush'], translate: ['globe'], eat: ['cookie'], love: ['heart'], play: ['ball'], cool: ['shades'], photo: ['camera'], wake: ['mug'] };

  // ---------- every behaviour, as a pose that changes with time ----------
  const REST = { x: 0, y: 0, yaw: 0, roll: 0, sq: 0, sit: 0, lie: 0, sp: 0, sr: 0, sw: 0, hx: 0, hy: 0, hz: 0, aS: 1, aLf: .12, aLo: .22, aRf: .12, aRo: .22, lL: 0, lR: 0, wag: .25, wf: 2.4, tu: 0, ear: 0, eo: 1, el: 1, ec: 0, es: 0, gx: 0, gy: 0, pu: .62, sm: .45, mo: 0, mw: 1, tg: 1, zoom: 0 };
  const beat = (t, hz) => sin(t * hz * 2 * PI);
  const up = (t, hz) => abs(sin(t * hz * PI));
  const ACT = {
    idle: (t) => ({ hz: .035 * beat(t, .11), hy: .07 * beat(t, .07), sm: .5 }),
    hello: (t) => ({ aS: 1.32, aRo: 1.98 + .32 * beat(t, 2.1), aRf: .42, hz: -.14, sr: -.05, sm: 1, mo: .32, wag: .9, wf: 5, ear: .3 }),
    nod: (t) => ({ hx: .10 + .22 * beat(t, 1.5), sm: .9, eo: .85 }),
    no: (t) => ({ hy: .42 * beat(t, 1.4), sm: -.25, ear: -.3, eo: .85 }),
    jump: (t) => { const p = (t * 1.45) % 1, h = max(0, sin((p - .16) / .84 * PI)); const c = p < .16 ? sin(p / .16 * PI) : 0; return { y: h * .52, sq: c * .16 - h * .07, aLo: 1.1 + h * .95, aRo: 1.1 + h * .95, lL: -.25 * h, lR: .25 * h, sm: 1, mo: .55 * h + .2, ear: .5 - h, eo: 1.05, wag: 1, wf: 6, zoom: .5, fx: 'spark' }; },
    dance: (t) => { const b = beat(t, 1.05), u = up(t, 2.1); return { x: .13 * b, y: .055 * u, roll: -.07 * b, sr: .16 * b, sw: .28 * b, hz: -.20 * b, hy: .16 * beat(t, .52), aLo: .9 + .75 * b, aRo: .9 - .75 * b, aLf: .55, aRf: .55, lL: .20 * max(0, b), lR: .20 * max(0, -b), sm: 1, mo: .28 * u, ec: 1, eo: beat(t, .26) > .2 ? .06 : 1, el: 1, wag: 1.1, wf: 6.6, zoom: .35, fx: 'note' }; },
    spin: (t) => ({ yaw: -(t * 5.2), y: .05 * up(t, 2), aLo: 1.35, aRo: 1.35, sm: 1, mo: .35, wag: .8, zoom: .35, fx: 'spark', snap: 1 }),
    run: (t) => { const b = beat(t, 2.6); return { y: .06 * up(t, 5.2), yaw: .75, sp: .22, hx: -.14, aLf: .5 + .9 * b, aRf: .5 - .9 * b, aLo: .1, aRo: .1, lL: .75 * b, lR: -.75 * b, sm: .9, mo: .35, tg: 1, ear: -.7, wag: .5, wf: 9, zoom: .3, fx: 'dust' }; },
    clap: (t) => { const c = .5 + .5 * beat(t, 2.3); return { aLf: 1.42, aRf: 1.42, aLo: -.52 + .52 * c, aRo: -.52 + .52 * c, y: .02 * up(t, 2.3), sm: 1, mo: .4, ec: 1, wag: .9, wf: 5, fx: 'spark' }; },
    highfive: (t) => ({ aS: 1.35, aRo: .12, aRf: 1.90 + .12 * beat(t, 1.6), hz: .10, sm: 1, mo: .35, gx: -.2, gy: .2, ear: .4, wag: .9, wf: 5 }),
    bow: (t) => { const b = smooth(0, .5, t) * (1 - smooth(1.5, 2.1, t % 3)); return { sp: .50 * b, hx: .28 * b, aLf: 1.25, aRf: 1.25, aLo: -.50, aRo: -.50, eo: mix(1, .05, b), ec: -.6, sm: .5, wag: .1 }; },
    pray: (t) => ({ sit: 1, aLf: 1.62, aRf: 1.62, aLo: -.53, aRo: -.53, hx: .30, eo: .03, ec: -.8, sm: .35, wag: .08, wf: 1.2, sp: .05 + .015 * beat(t, .2), fx: 'glow' }),
    sit: (t) => ({ sit: 1, aLf: .5, aRf: .5, aLo: -.05, aRo: -.05, sm: .6, hz: .05 * beat(t, .15), wag: .45 }),
    stretch: (t) => { const s = smooth(0, .8, t % 3.6) * (1 - smooth(2.4, 3.2, t % 3.6)); return { aLo: .3 + 1.85 * s, aRo: .3 + 1.85 * s, aLf: .3 * s, aRf: .3 * s, sq: -.10 * s, hx: -.25 * s, eo: 1 - .97 * s, ec: -.3, mo: .7 * s, sm: .2, ear: -.4 * s, tu: .5 * s }; },
    yawn: (t) => { const s = smooth(.1, .8, t % 3.2) * (1 - smooth(1.7, 2.3, t % 3.2)); return { sit: 1, mo: .95 * s, mw: .82, eo: .62 - .6 * s, ec: -.6, sm: 0, hx: -.20 * s, aRf: .4 + 1.35 * s, aRo: -.1 - .3 * s, ear: -.5 * s, wag: .1 }; },
    sleep: (t) => ({ lie: 1, eo: .02, ec: -1, el: 1, sm: .3, mo: .05 + .05 * beat(t, .24), sq: .022 * beat(t, .24), ear: -.35, wag: .06, wf: .6, hz: .12, zoom: .15, fx: 'zzz' }),
    think: (t) => ({ aRf: 1.72, aRo: -.36, hz: .17, hx: -.07, gx: .55, gy: .5, sm: .1, mw: .75, ear: .2 + .3 * beat(t, .4), wag: .35, wf: 1.6, fx: 'dots' }),
    code: (t) => ({ sit: 1, aLf: 1.12 + .11 * beat(t, 4.6), aRf: 1.12 - .11 * beat(t, 5.1), aLo: -.18, aRo: -.18, hx: .17, gy: -.45, gx: .35 * beat(t, .32), sm: .35, ear: .15 * beat(t, .5), wag: .4, wf: 2, zoom: .1, fx: 'code' }),
    read: (t) => ({ sit: 1, aLf: 1.28, aRf: 1.28 + .10 * max(0, beat(t, .25)), aLo: -.08, aRo: -.08, hx: .19, hy: .06 * beat(t, .25), gy: -.5, gx: .5 * beat(t, .25), sm: .5, wag: .25 }),
    write: (t) => ({ sit: 1, aLf: 1.10, aLo: -.16, aRf: 1.22 + .06 * beat(t, 3.1), aRo: -.30 + .13 * beat(t, 1.3), hx: .20, hz: .09, gy: -.55, gx: -.2, sm: .35, tg: 1, wag: .3 }),
    draw: (t) => ({ aRf: 1.30 + .24 * beat(t, .9), aRo: .10 + .28 * beat(t, .63), yaw: -.30, hy: -.18, hz: .10 * beat(t, .3), gx: -.5, gy: .1, sm: .75, mo: .1, wag: .6, x: .40, zoom: .75, fx: 'paint' }),
    search: (t) => ({ aRf: 1.62, aRo: -.16, hy: .34 * beat(t, .33), sw: .16 * beat(t, .33), sp: .12, hx: .02, gx: .3 * beat(t, .33), sm: .4, ear: .5, eo: 1.06, wag: .5, wf: 3 }),
    translate: (t) => ({ sit: 1, aLf: 1.32, aRf: 1.32, aLo: -.06, aRo: -.06, hx: .08, hz: .10 * beat(t, .4), sm: .7, mo: .18 * up(t, 3), gy: -.3, wag: .5, fx: 'abc' }),
    sing: (t) => ({ aRf: 1.72, aRo: -.30, aLo: 1.0 + .35 * beat(t, .9), aLf: .5, hx: -.13, hz: .15 * beat(t, .9), sr: .09 * beat(t, .9), mo: .35 + .45 * up(t, 2.7), mw: .8, eo: beat(t, .45) > 0 ? .05 : .9, ec: 1, sm: .6, wag: .8, wf: 3.6, fx: 'note' }),
    talk: (t, lv) => ({ mo: lv > 0 ? lv * .8 : .10 + .34 * abs(sin(t * 9.1) * sin(t * 5.3 + 1)), aLf: .55 + .35 * beat(t, .55), aLo: .32, aRf: .55 - .30 * beat(t, .47), aRo: .32, hz: .08 * beat(t, .37), hx: .04 * beat(t, .9), sm: .75, wag: .5, wf: 3 }),
    listen: (t) => ({ hz: .24, hy: -.10, aRo: 1.9, aRf: .8, ear: .8, gx: .1, sm: .45, eo: 1.05, pu: .68, wag: .3 }),
    eat: (t) => ({ sit: 1, aLf: 1.62, aRf: 1.62, aLo: -.50, aRo: -.50, hx: .08 + .05 * beat(t, 2.4), mo: .10 + .24 * up(t, 4.8), mw: .7, sm: .8, ec: 1, eo: beat(t, .3) > 0 ? .08 : .8, wag: .8, wf: 4, fx: 'crumb' }),
    play: (t) => { const p = up(t, 1.1); return { aLf: 1.3 + .3 * p, aRf: 1.3 + .3 * p, aLo: -.05, aRo: -.05, hx: -.22 * p, gy: .8 * p - .1, y: .03 * p, sm: 1, mo: .35, wag: 1.1, wf: 6, ear: .5, zoom: .25 }; },
    love: (t) => ({ aLf: 1.36, aRf: 1.36, aLo: -.32, aRo: -.32, hz: .14 * beat(t, .5), sr: .05 * beat(t, .5), ec: 1, eo: .05, sm: 1, mo: .15, wag: 1, wf: 4.4, fx: 'heart' }),
    laugh: (t) => ({ hx: -.16 + .06 * beat(t, 4.6), sq: .025 * beat(t, 4.6), aLf: 1.25, aRf: 1.25, aLo: -.32, aRo: -.32, eo: .03, ec: 1, mo: .62 + .16 * beat(t, 4.6), sm: 1, wag: 1, wf: 5, ear: -.2 }),
    happy: (t) => ({ y: .035 * up(t, 2.4), hz: .11 * beat(t, 1.2), eo: .04, ec: 1, sm: 1, mo: .28, wag: 1.2, wf: 6, aLo: .55, aRo: .55, fx: 'heart' }),
    pat: (t) => ({ hx: .10, hz: .10 * beat(t, .8), eo: .03, ec: 1, sm: 1, ear: -.75, wag: .9, wf: 3.4, sq: .02, fx: 'heart' }),
    tickle: (t) => ({ sr: .13 * beat(t, 3.1), hz: -.14 * beat(t, 3.1), aLf: 1.1, aRf: 1.1, aLo: -.40, aRo: -.40, eo: .03, ec: 1, mo: .6, sm: 1, wag: 1, wf: 7 }),
    proud: (t) => ({ aLf: .1, aRf: .1, aLo: .85, aRo: .85, hx: -.17, sp: -.10, sm: .9, eo: .55, ec: 1, el: .75, wag: .8, tu: .5, fx: 'spark' }),
    shy: (t) => ({ aS: 1.72, aLf: 2.10, aRf: 2.10, aLo: -.13, aRo: -.13 + .20 * smooth(.6, .9, beat(t, .22)), hx: .20, hz: .09, eo: .5, sm: .3, ear: -.8, wag: .5, sw: .1 * beat(t, .5) }),
    peek: (t) => { const o = smooth(-.2, .2, beat(t, .45)); return { aS: 1.72, aLf: 2.10, aRf: 2.10, aLo: -.13 + .85 * o, aRo: -.13 + .85 * o, hx: .06, eo: mix(.03, 1.08, o), ec: 1, mo: .55 * o, sm: 1, ear: .6 * o, wag: .9 }; },
    surprised: (t) => ({ y: .22 * max(0, 1 - t * 3.2) * sin(min(1, t * 3.2) * PI) * 2, eo: 1.12, pu: .44, mo: .55, mw: .5, sm: 0, ear: 1, aLo: .95, aRo: .95, aLf: .8, aRf: .8, tu: .8, wag: .05, fx: 'bang' }),
    angry: (t) => ({ hx: .13, es: .8, eo: .74, sm: -.75, ear: -1, aLf: .1, aRf: .1, aLo: .72, aRo: .72, sr: .02 * beat(t, 5), lL: .22 * max(0, beat(t, 2)), wag: .9, wf: 2.2, fx: 'puff' }),
    cry: (t) => ({ sit: 1, hx: .24, hz: .06 * beat(t, .7), es: -.85, eo: .66, sm: -.95, mo: .10 + .10 * up(t, 2.2), mw: .8, ear: -.95, aRf: 1.9, aRo: -.22, sq: .014 * beat(t, 2.2), wag: .03, fx: 'tear' }),
    groom: (t) => ({ sit: 1, aRf: 1.92 + .12 * beat(t, 1.7), aRo: -.36, hx: .16 + .07 * beat(t, 1.7), hz: -.12, eo: .06, ec: 1, mo: .12, sm: .4, wag: .4 }),
    sniff: (t) => ({ sp: .20, hx: -.10 + .03 * beat(t, 5), hy: .26 * beat(t, .4), sm: .3, ear: .5, eo: 1.05, gx: .3 * beat(t, .4) }),
  };
  /** Wakes up: one eye, then the other, a big stretch, then a cup of something warm. */
  ACT.wake = (t) => { const o = smooth(.5, 1.0, t), st = smooth(.9, 1.4, t) * (1 - smooth(2.0, 2.5, t)), cup = smooth(2.3, 2.8, t); return { lie: 1 - smooth(.7, 1.3, t), eo: mix(.04, 1, o) * (1 - .97 * st) + .001, ec: mix(-1, .8, st), aLo: .22 + 1.85 * st, aRo: .22 + 1.85 * st - .1 * cup, aLf: 1.2 * cup, aRf: 1.2 * cup, aS: 1 + .3 * st, sq: -.10 * st, hx: -.22 * st, mo: .75 * st, sm: mix(.2, 1, o), y: 0, ear: st, fx: 'sun', late: t < 2.3 }; };
  /** The work is done: a hop, both hands up, a green tick and paper snow. */
  ACT.complete = (t) => { const p = (t * 1.25) % 1, h = t < 2.4 ? max(0, sin((p - .16) / .84 * PI)) : 0; return { y: h * .30, sq: (p < .16 && t < 2.4 ? sin(p / .16 * PI) * .12 : 0) - h * .05, aS: 1.3, aLo: 1.95 + .15 * beat(t, 2), aRo: 1.95 + .15 * beat(t, 2), lL: -.2 * h, lR: .2 * h, sm: 1, mo: .45, ec: 1, eo: beat(t, .5) > .3 ? .05 : 1, ear: .5, zoom: .6, wag: 1, fx: 'done' }; };
  ACT.cool = (t) => ({ hz: .14 * beat(t, .5), hx: -.08, sm: .9, aRf: 1.5, aRo: .15, aLo: .55, sr: .05 * beat(t, 1), ear: .2, wag: .6, fx: 'spark' });
  ACT.photo = (t) => ({ aS: 1.1, aLf: 1.62, aRf: 1.62, aLo: .02, aRo: .02, hx: .02, hz: .05 * beat(t, .4), sm: .9, eo: 1, fx: (t % 2) > 1.5 ? 'spark' : '' });
  ACT.bible = ACT.read;
  const LOOPS = ['idle', 'think', 'code', 'read', 'bible', 'write', 'draw', 'search', 'translate', 'talk', 'listen', 'sleep', 'sit'];
  const SECS = { spin: 2.42, bow: 2.6, yawn: 2.6, stretch: 3.4, surprised: 2.2, highfive: 3, nod: 2, no: 2, hello: 3.2, wake: 5, complete: 3.4, cool: 4, photo: 4 };

  // ---------- drawings for hearts, notes, stars ... ----------
  const FXI = { heart: 0, star: 1, note: 2, note2: 3, z: 4, tear: 5, dot: 6, bang: 7, code: 8, code2: 9, my: 10, en: 11, zo: 12, puff: 13, blob: 14, crumb: 15, check: 16, conf1: 17, conf2: 18, conf3: 19, conf4: 20, sun: 21 };
  function fxCanvas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); const s = 128;
    const cell = (i, f) => { g.save(); g.translate((i % 8) * s + s / 2, ((i / 8) | 0) * s + s / 2); f(); g.restore(); };
    const txt = (t, col, px = 74, font = 'system-ui, "Noto Sans Myanmar", sans-serif') => { g.font = `800 ${px}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.strokeText(t, 0, 4); g.fillStyle = col; g.fillText(t, 0, 4); };
    cell(0, () => { const a = g.createLinearGradient(0, -40, 0, 45); a.addColorStop(0, '#ff8fb0'); a.addColorStop(1, '#f2386b'); g.fillStyle = a; g.beginPath(); g.moveTo(0, 44); g.bezierCurveTo(-70, -4, -46, -56, 0, -24); g.bezierCurveTo(46, -56, 70, -4, 0, 44); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-20, -18, 10, 6, -.7, 0, 7); g.fill(); });
    cell(1, () => { const a = g.createRadialGradient(0, 0, 2, 0, 0, 50); a.addColorStop(0, '#fff'); a.addColorStop(.4, '#ffe28a'); a.addColorStop(1, '#ffb52e'); g.fillStyle = a; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 13 : 50, q = i * PI / 4; g.lineTo(cos(q) * r, sin(q) * r); } g.fill(); });
    cell(2, () => txt('♪', '#7c5cff', 96)); cell(3, () => txt('♫', '#ff6a9c', 92)); cell(4, () => txt('Z', '#7f8cff', 84));
    cell(5, () => { const a = g.createLinearGradient(0, -40, 0, 40); a.addColorStop(0, '#dff3ff'); a.addColorStop(1, '#4aa8ff'); g.fillStyle = a; g.beginPath(); g.moveTo(0, -44); g.bezierCurveTo(34, 2, 30, 42, 0, 42); g.bezierCurveTo(-30, 42, -34, 2, 0, -44); g.fill(); });
    cell(6, () => { g.fillStyle = '#8f7bff'; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); }); cell(7, () => txt('!', '#ff5a4f', 104)); cell(8, () => txt('</>', '#6e4aff', 52)); cell(9, () => txt('{ }', '#12a594', 58));
    cell(10, () => txt('က', '#e2710a', 72)); cell(11, () => txt('A', '#1a73e8', 80)); cell(12, () => txt('Z', '#0f9d58', 80));
    cell(13, () => { g.fillStyle = 'rgba(200,196,214,.95)'; for (const [x, y, r] of [[-22, 8, 22], [6, -8, 28], [28, 12, 18]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
    cell(14, () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill(); }); cell(15, () => { g.fillStyle = '#c98a46'; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill(); });
    cell(16, () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 58, 0, 7); g.fill(); const a = g.createLinearGradient(0, -50, 0, 50); a.addColorStop(0, '#3ddc84'); a.addColorStop(1, '#12a05a'); g.fillStyle = a; g.beginPath(); g.arc(0, 0, 50, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 15; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-23, 2); g.lineTo(-6, 19); g.lineTo(25, -17); g.stroke(); });
    ['#ff5a7a', '#ffc21a', '#3b8cff', '#2ec27e'].forEach((col, i) => cell(17 + i, () => { g.fillStyle = col; if (i % 2) { g.beginPath(); g.arc(0, 0, 26, 0, 7); g.fill(); } else g.fillRect(-18, -34, 36, 68); }));
    cell(21, () => { g.fillStyle = '#ffb52e'; for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * PI / 6); g.beginPath(); g.moveTo(-8, -40); g.lineTo(0, -60); g.lineTo(8, -40); g.fill(); g.restore(); } const a = g.createRadialGradient(-8, -10, 3, 0, 0, 38); a.addColorStop(0, '#fff3b8'); a.addColorStop(1, '#ffc83d'); g.fillStyle = a; g.beginPath(); g.arc(0, 0, 36, 0, 7); g.fill(); });
    return c;
  }
  // effect → what flies, how many, how it moves
  const FX = {
    heart: { set: ['heart'], n: 4, from: [0, 1.75, .3], spread: .62, rise: .62, life: 1.9, size: .105, sway: .1 },
    note: { set: ['note', 'note2'], n: 4, from: [0, 1.55, .2], spread: .85, rise: .55, life: 1.9, size: .13, sway: .14 },
    spark: { set: ['star'], n: 6, from: [0, 1.1, .1], spread: .95, rise: .35, life: 1.1, size: .085, sway: .02 },
    zzz: { set: ['z'], n: 3, from: [.42, .95, .7], spread: .08, rise: .75, life: 2.7, size: .13, sway: .10, dx: .28 },
    tear: { set: ['tear'], n: 4, from: [0, 1.27, .66], spread: .27, rise: -.62, life: .95, size: .046, sway: 0, two: 1 },
    dots: { set: ['dot'], n: 3, dots: 1, size: .05 }, bang: { set: ['bang'], n: 1, from: [.52, 1.92, .2], spread: 0, rise: .06, life: 9, size: .19, sway: 0 },
    code: { set: ['code', 'code2'], n: 3, from: [0, 1.62, .1], spread: .85, rise: .5, life: 2.3, size: .125, sway: .06 }, abc: { set: ['en', 'my', 'zo'], n: 3, from: [0, 1.5, .1], spread: .85, rise: .55, life: 2.2, size: .13, sway: .08 },
    puff: { set: ['puff'], n: 2, from: [0, 1.65, 0], spread: .5, rise: .45, life: .9, size: .12, sway: 0 }, dust: { set: ['puff'], n: 3, from: [-.45, .1, .1], spread: .15, rise: .12, life: .7, size: .10, sway: 0, dx: -.5 },
    crumb: { set: ['crumb'], n: 3, from: [0, 1.05, .72], spread: .13, rise: -.6, life: .7, size: .022, sway: 0 }, paint: { set: ['star', 'heart'], n: 2, from: [-.6, 1.0, .3], spread: .3, rise: .4, life: 1.6, size: .07, sway: .05 },
    done: { set: ['conf1', 'conf2', 'conf3', 'conf4'], n: 14, from: [0, 2.35, .25], spread: 1.0, rise: -1.75, life: 2.1, size: .048, sway: .10, tick: 1 }, sun: { set: ['sun'], n: 1, badge: 1, size: .17 },
    glow: { set: ['star'], n: 3, from: [0, 1.6, 0], spread: .7, rise: .22, life: 2.6, size: .06, sway: .03 },
  };

  // ---------- the engine ----------
  const Q = { low: { shells: 16, head: 26, body: 16, limb: 11, tail: 6 }, mid: { shells: 26, head: 32, body: 20, limb: 14, tail: 8 }, high: { shells: 44, head: 44, body: 26, limb: 18, tail: 10 } };
  function strandTexture(size = 256, cells = 52) {
    const d = new Uint8Array(size * size * 4), pts = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < cells * cells; i++) pts.push([rnd(), rnd(), rnd(), rnd()]);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size * cells, v = y / size * cells, cx = Math.floor(u), cy = Math.floor(v); let best = 9, id = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = ((cy + j + cells) % cells) * cells + (cx + i + cells) % cells; const p = pts[k]; const D = Math.hypot(cx + i + p[0] - u, cy + j + p[1] - v); if (D < best) { best = D; id = k; } }
      const o = (y * size + x) * 4; d[o] = 255 * max(0, 1 - best * 1.18); d[o + 1] = 255 * pts[id][2]; d[o + 2] = 255 * pts[id][3]; d[o + 3] = 255;
    }
    return d;
  }

  function mount(el, opts = {}) {
    const canvas = document.createElement('canvas'); canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y'; canvas.setAttribute('aria-hidden', 'true');
    const att = { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' };
    let why = ''; canvas.addEventListener('webglcontextcreationerror', (e) => { why = ' ' + (e.statusMessage || ''); });
    const gl = canvas.getContext('webgl2', att) || canvas.getContext('webgl', att); if (!gl) throw new Error('no webgl' + why);
    const v2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    const inst = v2 ? null : gl.getExtension('ANGLE_instanced_arrays'); const canInst = v2 || !!inst;
    el.prepend(canvas);
    const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
    let quality = Q[opts.quality] ? opts.quality : (mem <= 3 || cores <= 4) ? 'low' : 'mid';
    let char = PETS[opts.char] ? opts.char : 'koko', style = opts.style === 'plush' ? 'plush' : 'real';

    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
      ['aPos', 'aNor', 'aCol', 'aComb', 'aUv', 'aLen', 'aH'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    const pFur = program(FUR_V, FUR_F), pSolid = program(SOLID_V, SOLID_F), pEye = program(EYE_V, EYE_F), pMouth = program(MOUTH_V, MOUTH_F), pFx = program(FX_V, FX_F);
    const bufs = new Set();
    function up1(g) { const v = gl.createBuffer(), i = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, g.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW); const o = { vb: v, ib: i, n: g.i.length }; bufs.add(o); return o; }
    const free = (o) => { if (!o) return; gl.deleteBuffer(o.vb); gl.deleteBuffer(o.ib); bufs.delete(o); };
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const hBuf = gl.createBuffer(); let shells = 0;
    function setShells(n) { shells = n; const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = pow((i + 1) / n, .74); gl.bindBuffer(gl.ARRAY_BUFFER, hBuf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); }
    setShells(Q[quality].shells);
    const tex = (init, rep) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); init(); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const w = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an && rep) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
    const tFur = tex(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, strandTexture()), true);
    const tFx = tex(() => { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fxCanvas()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }, false);
    const gEye = up1(ball(20, 1)); let props = null, an = null;
    function load() {
      if (an) { Object.values(an.parts).forEach((p) => free(p.b)); an.solids.forEach((p) => free(p.b)); free(an.patchB); }
      an = buildAnimal(PETS[char], style, Q[quality]);
      Object.values(an.parts).forEach((p) => { p.b = up1(p.g); p.g = null; }); an.solids.forEach((p) => { p.b = up1(p.g); p.g = null; if (typeof p.tint === 'string') p.tint = lin(p.tint); }); an.patchB = up1(an.patch);
    }
    load();

    // --- state ---
    const cur = { ...REST }; const spring = { ear: 0, earV: 0, tail: 0, tailV: 0, wx: 0, wy: 0 };
    let action = 'hello', t0 = 0, until = 3, work = false, queue = [], time = 0, last = 0, raf = 0, running = true, visible = true, level = 0, dead = false;
    let gaze = [0, -.2], pointer = null, pointerAt = -9, blinkAt = 2, nextBlink = 2, sq = 0, sqV = 0, micro = null, microAt = 5, propW = {}, prevYaw = 0, lastYaw = 0, fxW = {}, slow = 0, slowed = false, frames = 0;
    const say = (a) => { try { opts.onAction && opts.onAction(a); } catch { /* the page's own callback */ } };
    function start(a, secs) { if (!ACT[a]) a = 'think'; action = a; t0 = time; until = secs === 0 ? Infinity : time + (secs || SECS[a] || (LOOPS.includes(a) ? 8 : 4.5)); micro = null; microAt = time + 5; lastYaw = 0; say(a); }
    function next() { const q = queue.shift(); if (q) start(q.act, q.secs); else { work = false; start('idle', 0); } }

    function pose(dt) {
      let a = action;
      if (time > until) { next(); a = action; }
      if (a === 'idle') { // it has a life of its own: small things now and then
        if (!micro && time > microAt) { const h = new Date().getHours(); const list = ['groom', 'sniff', 'nod', 'stretch', 'happy', 'sit']; if (h >= 22 || h < 5) list.push('yawn', 'yawn'); micro = { a: list[(Math.random() * list.length) | 0], t: time }; }
        if (micro && time - micro.t > (SECS[micro.a] || 3)) { micro = null; microAt = time + 5 + Math.random() * 6; }
      }
      const m = micro && a === 'idle'; const name = m ? micro.a : a; const lt = time - (m ? micro.t : t0);
      const g = { ...REST, ...ACT[name](lt, level) };
      if (level > .02 && name !== 'talk') g.mo = max(g.mo, level * .8);
      const k = (r) => 1 - exp(-r * dt);
      for (const n in REST) { const r = n === 'eo' || n === 'el' || n === 'mo' ? 17 : n[0] === 'a' || n === 'y' || n === 'x' || n[0] === 'l' ? 13 : n === 'lie' || n === 'sit' || n === 'zoom' ? 6 : 9; if (n === 'yaw' && g.snap) cur.yaw = g.yaw; else cur[n] += (g[n] - cur[n]) * k(r); }
      if (!g.snap && abs(cur.yaw) > PI) cur.yaw -= Math.round(cur.yaw / (2 * PI)) * 2 * PI;
      cur.snap = g.snap; cur.fx = g.fx; cur.name = name;
      const hold = g.late ? [] : HOLD[name] || []; for (const p in props || {}) propW[p] = (propW[p] || 0) + ((hold.includes(p) ? 1 : 0) - (propW[p] || 0)) * k(11);
      for (const f in FX) fxW[f] = (fxW[f] || 0) + ((g.fx === f ? 1 : 0) - (fxW[f] || 0)) * k(5);
      // blink
      if (time > nextBlink) { blinkAt = time; nextBlink = time + (Math.random() < .2 ? .32 : 2 + Math.random() * 3.4); }
      const b = time - blinkAt; cur.blink = b < .16 ? 1 - sin(b / .16 * PI) : 1;
      // ears, tail and fur lag behind the body
      const v = (cur.yaw + cur.hy + cur.hz * 1.4 + cur.x * 2 + cur.y * 1.5) - prevYaw; prevYaw += v; const vel = clamp(v / max(dt, .001), -6, 6);
      spring.earV += (-90 * (spring.ear + vel * .05) - 9 * spring.earV) * dt; spring.ear += spring.earV * dt;
      sqV += (-190 * sq - 11 * sqV) * dt; sq += sqV * dt;
      spring.wx += (clamp(-vel * .09, -.5, .5) - spring.wx) * k(8);
    }

    // --- drawing helpers ---
    let W = 0, H = 0, VP = I(), eye = [0, 1, 6], cam = { d: 0, y: 0, w: 0 };
    const F = 4;
    function bind(b, on) { gl.bindBuffer(gl.ARRAY_BUFFER, b.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.ib); const s = 15 * F; const L = [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 3, 9], [4, 2, 12], [5, 1, 14]]; for (const [i, n, o] of L) { if (on >> i & 1) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, s, o * F); } else gl.disableVertexAttribArray(i); } }
    const divisor = (n) => { if (v2) gl.vertexAttribDivisor(6, n); else if (inst) inst.vertexAttribDivisorANGLE(6, n); };
    function solid(b, m, tint, gloss, glow, alpha) { const u = pSolid.u; gl.uniformMatrix4fv(u.uM, false, m); gl.uniform3fv(u.uTint, tint); gl.uniform1f(u.uGloss, gloss); gl.uniform1f(u.uGlow, glow); gl.uniform1f(u.uAlpha, alpha); bind(b, 0b111); gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_SHORT, 0); }

    function draw() {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      const dpr = min(opts.dpr || 2, root.devicePixelRatio || 1, quality === 'low' ? 1.6 : 2); const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      if (pw !== W || ph !== H) { canvas.width = W = pw; canvas.height = H = ph; if (quality !== 'low' && !slowed) setShells(clamp(Math.round(min(W, H) / 15), Q[quality].shells, 46)); } // a big picture shows the gaps between hair layers: more of them
      const c = cur, close = opts.frame === 'close';
      // skeleton
      const S1 = sq + c.sq, br = .012 * sin(time * 2.2) * (1 - .3 * c.lie);
      const rootM = chain(T(c.x, c.y - .02 * c.sit, 0), RY(c.yaw), RZ(c.roll), S(1 + S1 * .5, 1 - S1, 1 + S1 * .5));
      const sz = an.sz, cy = (mix(.665, .60, c.sit) - .10 * c.lie) * sz;
      // one round body: what an animal does with its back and neck, a fluffy does by leaning as a whole
      const headM = chain(rootM, T(0, cy, 0), RY(.75 * c.hy + .5 * c.sw), RX(.62 * c.hx + .45 * c.sp), RZ(-.8 * c.hz - .55 * c.sr), S(1 + .09 * c.lie + br, 1 - .15 * c.lie + br * .6, 1 + .09 * c.lie + br));
      // a mitt comes out of the fur on the side where the arm would reach
      const arm = (s, f, o) => {
        const l = .48 * c.aS, hx = (.325 + sin(o) * l) * s, hh = .62 - cos(o) * cos(f) * l, hz = .07 + cos(o) * sin(f) * l;
        const y = mix(-.46, -.30, smooth(.1, .7, hh)) + .80 * smooth(.68, .95, hh) - .26 * smooth(.3, .6, hz) * smooth(.7, .9, hh) - .10 * c.lie;
        const d = norm([hx, y, hz]), e = [d[0] * HEAD[0] * sz, d[1] * HEAD[1] * sz, d[2] * HEAD[2] * sz], out = .02 + .16 * max(0, c.aS - 1) + .05 * smooth(.7, .95, hh);
        const n = norm([d[0], d[1] - .30 * smooth(.3, 0, y + .2), d[2]]);
        return chain(headM, T(e[0] + n[0] * out, e[1] + n[1] * out, e[2] + n[2] * out), facing(n), RX(-PI / 2), S(sz));
      };
      const leg = (s, f) => chain(rootM, T((.235 + .05 * c.sit) * s * sz, .085 + .10 * max(0, f), (.17 + .22 * c.sit + .10 * c.lie) * sz), RY(.28 * s), RX(-.9 * f - .75 * c.sit), S(sz));
      const M = { head: headM, armL: arm(1, c.aLf, c.aLo), armR: arm(-1, c.aRf, c.aRo), legL: leg(1, c.lL), legR: leg(-1, c.lR) };
      for (const k of ['earL', 'earR']) { const p = an.parts[k]; if (!p) continue; const s = p.side, flick = k === 'earL' && (time % 7.3) < .22 ? .35 * sin((time % 7.3) / .22 * PI) : 0, e = c.ear, b = p.bend || 0; M[k] = chain(headM, T(...p.pos), RZ(p.rot[2] + s * (.36 * min(0, e) * (1 + b) + .12 * max(0, e)) + spring.ear * (.4 + .5 * b) - s * flick * .6 - s * .35 * b * c.lie), RY(p.rot[1]), RX(p.rot[0] - .10 * max(0, e) + spring.ear * .25 * b)); }
      const top = (o) => chain(headM, T(...o.pos), RZ(o.rot[2] + spring.ear * (o.spring ? 1.1 : 0) + (o.spring ? .06 * sin(time * 2.6 + o.side) + o.side * .25 * min(0, c.ear) : 0)), RX(o.rot[0] + (o.spring ? spring.ear * .5 + .05 * sin(time * 2.1) : 0)));
      // camera: a close-up window looks at the face; props and big moves make it step back
      const holding = max(0, ...['laptop', 'book', 'easel', 'paper', 'globe'].map((p) => propW[p] || 0)); const asp = W / H;
      const tall = { long: 1, antennae: .7, mohawk: .45, mane: .4, buns: .3 }[PETS[char].top] || .15; const td = close ? 3.35 + .55 * tall + .9 * c.zoom + .45 * holding : 4.15 + .75 * tall + .7 * c.zoom + .3 * holding; const high = (1.36 + .50 * (tall > .5 ? tall * (1 - .5 * c.lie) : 0)) * sz + max(0, c.y); const ty = close ? high / 2 - .04 : .77 + .17 * tall - .05 * c.lie - .10 * holding + c.y * .5;
      cam.d = cam.d ? cam.d + (td - cam.d) * .12 : td; cam.y = cam.y ? cam.y + (ty - cam.y) * .12 : ty;
      // the whole pet, long fur and all, always fits its window, across and (close up) from ears to toes
      const wide = (HEAD[0] + .30 * PETS[char].hair) * sz + .05 + .16 * max(0, c.aS - 1) + .10 * abs(c.hz) + abs(c.x) + .12 * holding + .30 * max(0, c.y) + (PETS[char].top === 'long' ? .22 * max(0, -c.ear) + .10 * c.lie : 0); cam.w = cam.w ? cam.w + (wide - cam.w) * .12 : wide; cam.h = cam.h ? cam.h + (high - cam.h) * .12 : high;
      const near = max(close ? .3 : .46, close ? 2 * Math.atan((cam.h * .5 + .13) / cam.d) : 0, 2 * Math.atan(cam.w / (cam.d * asp))), fov = opts.back ? 2 * Math.atan(opts.back * Math.tan(near / 2)) : near; eye = [0, cam.y + .22, cam.d]; VP = mul(perspective(fov, asp, .5, 30), lookAt(eye, [0, cam.y - .02, 0]));

      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE);
      // soft shadow on the floor
      const lift = 1 / (1 + max(0, c.y) * 2.2);
      if (!opts.bare) { gl.depthMask(false); gl.useProgram(pFx.p); gl.uniformMatrix4fv(pFx.u.uVP, false, VP); gl.uniform1f(pFx.u.uShadow, 1); for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.uniform3f(pFx.u.uR, 1, 0, 0); gl.uniform3f(pFx.u.uU, 0, 0, -1); gl.uniform1f(pFx.u.uRot, 0); gl.uniform4f(pFx.u.uUvr, 0, 0, 1, 1); for (const [x, z, a, b, o] of [[c.x + .06, .12 + .2 * c.lie, .86, .68, .30], [c.x, .08 + .25 * c.sit + .3 * c.lie, .60, .46, .46]]) { gl.uniform3f(pFx.u.uPos, x, .004, z); gl.uniform2f(pFx.u.uSize, a * (1.15 - .15 * lift), b); gl.uniform1f(pFx.u.uAlpha, o * lift); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.depthMask(true); }
      // occluders: each part throws a soft shade on the others
      const occN = ['head', 'armL', 'armR', 'legL', 'legR']; const O = {}; const cen = { head: [0, 0, 0], armL: [0, -.16, 0], armR: [0, -.16, 0], legL: [0, 0, .05], legR: [0, 0, .05] };
      for (const n of occN) O[n] = [...at(M[n], cen[n]), an.parts[n].r * .92];
      const pull = max(propW.book || 0, propW.laptop || 0, propW.paper || 0); const extra = [0, .25, .80, .20 * pull];
      const occFor = (self) => { const a = new Float32Array(32); occN.forEach((n, i) => { if (n !== self && !(self && self.startsWith('ear') && n === 'head')) a.set(O[n], i * 4); }); a.set(extra, 24); return a; };

      // solids: horns and props
      gl.useProgram(pSolid.p); gl.uniformMatrix4fv(pSolid.u.uVP, false, VP); gl.uniform3fv(pSolid.u.uEye, eye); gl.uniform4fv(pSolid.u.uOcc, occFor('head'));
      for (const o of an.solids) solid(o.b, top(o), o.tint, o.gloss, o.glow || 0, 1);
      if (props) {
        gl.uniform4fv(pSolid.u.uOcc, occFor(''));
        const hand = (k, d = .27) => { const q = at(M[k], [0, -d, 0]); return T(q[0], q[1], q[2]); };
        const B = (x, y, z) => chain(headM, T(x * sz, y * sz, z * sz)); const bob = sin(time * 6);
        const where = {
          laptop: () => chain(rootM, T(0, .07, .86 * sz), S(.88)), book: () => chain(B(0, -.35, .74), RX(-.30), S(.88)), cross: () => chain(B(0, -.35, .74), RX(-.30), S(.88)), lens: () => chain(B(-.215, .15, .86), RX(.06), RZ(-.20), S(1.35)), mic: () => chain(B(-.13, -.43, .74), RX(-.5), RZ(-.34), S(1.05)),
          paper: () => chain(B(.07, -.36, .76), RX(-.50), S(.90)), pencil: () => chain(hand('armR'), RX(.25), RZ(.75), T(.07, .10, .10), S(1.25)), easel: () => chain(T(c.x - .98, .70, .30), RY(.46), S(1.15)), brush: () => chain(hand('armR', .25), RZ(-2.35), RX(.15), T(0, -.12, .06), S(1.25)),
          globe: () => chain(B(0, -.40, .80), S(.98), RY(time * 1.3)), cookie: () => chain(B(0, -.34, .76), RX(-.1), S(1.15)), heart: () => chain(B(0, -.36 + .02 * bob, .76), S(1.05 + .05 * bob)), ball: () => T(c.x, .55 + .62 * up(time - t0, 1.1), .78), specs: () => chain(B(0, .165, .665), S(PETS[char].eye / .2)), shades: () => chain(B(0, .165, .70), S(PETS[char].eye / .2)), camera: () => chain(B(-.02, -.02, .92), S(1.1)), mug: () => chain(B(-.02, -.38, .80), RX(-.06), S(1.05)),
        };
        for (const k in props) { const pwv = propW[k]; if (pwv < .02) continue; const m = mul(where[k](), S(max(.001, pwv))); for (const p of props[k]) { if (p.alpha < 1) gl.depthMask(false); solid(p.b, mul(m, p.m), p.tint, p.gloss, p.glow, p.alpha); gl.depthMask(true); } }
      }
      // eyes
      gl.useProgram(pEye.p); gl.uniformMatrix4fv(pEye.u.uVP, false, VP); gl.uniform3fv(pEye.u.uEye, eye); const ch = PETS[char]; gl.uniform3fv(pEye.u.uIris, lin(ch.iris)); gl.uniform3fv(pEye.u.uIris2, lin(ch.iris2));
      let gx = c.gx, gy = c.gy; if (c.name === 'idle' || c.name === 'listen' || c.name === 'sit') { gx += gaze[0] * .5; gy += gaze[1] * .4; } if (pointer && time - pointerAt < 2.5) { gx = mix(gx, pointer[0], .8); gy = mix(gy, pointer[1], .8); }
      gx -= c.hy * .5; let op = clamp(c.eo * c.blink, 0, 1.12); if (op < .14) op = 0;
      gl.uniform1f(pEye.u.uUp, op); gl.uniform1f(pEye.u.uLow, clamp(min(c.el, op * 1.7), 0, 1)); gl.uniform1f(pEye.u.uCurve, c.ec); gl.uniform1f(pEye.u.uSlant, c.es); gl.uniform1f(pEye.u.uPupil, c.pu + .03 * sin(time * .9));
      for (const e of an.eyes) { const big = e.side < 0 ? 1 + .22 * (propW.lens || 0) : 1; gl.uniform1f(pEye.u.uSide, e.side); gl.uniform3fv(pEye.u.uGaze, norm([gx * .52 + e.side * -.13, gy * .44 + .02, 1])); gl.uniform3fv(pEye.u.uLid, e.lid); gl.uniformMatrix4fv(pEye.u.uM, false, chain(headM, e.m, S(big * (1 + .05 * max(0, c.eo - 1) * 8)))); bind(gEye, 1); gl.drawElements(gl.TRIANGLES, gEye.n, gl.UNSIGNED_SHORT, 0); }
      // fur: skins first (solid), then the hair layers from the back part to the front part
      gl.useProgram(pFur.p); const f = pFur.u; gl.uniformMatrix4fv(f.uVP, false, VP); gl.uniform3fv(f.uEye, eye); gl.uniform3f(f.uWind, spring.wx + .03 * sin(time * 1.7), -c.y * 0 - clamp((cur.y - (spring.wy || 0)) * 3, -.5, .5), 0); spring.wy = cur.y; gl.uniform1i(f.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tFur);
      const list = Object.keys(an.parts).map((n) => { const p = at(M[n], cen[n] || [0, 0, 0]); return { n, p: an.parts[n], m: M[n], z: Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) - (n === 'head' ? .22 : 0), occ: occFor(n) }; }).sort((a, b) => b.z - a.z);
      const set = (o) => { gl.uniformMatrix4fv(f.uM, false, o.m); gl.uniform1f(f.uLen, o.p.len); gl.uniform1f(f.uSss, o.p.sss); gl.uniform4fv(f.uOcc, o.occ); bind(o.p.b, 0b111111); };
      gl.enable(gl.CULL_FACE); gl.disableVertexAttribArray(6); gl.vertexAttrib1f(6, 0); divisor(0);
      for (const o of list) { set(o); gl.drawElements(gl.TRIANGLES, o.p.b.n, gl.UNSIGNED_SHORT, 0); }
      // the mouth, on the skin and under the hair
      gl.disable(gl.CULL_FACE); gl.useProgram(pMouth.p); const mu = pMouth.u; gl.uniformMatrix4fv(mu.uVP, false, VP); gl.uniformMatrix4fv(mu.uM, false, headM); gl.uniform1f(mu.uSmile, c.sm); gl.uniform1f(mu.uOpen, clamp(c.mo, 0, 1)); gl.uniform1f(mu.uWide, c.mw); gl.uniform1f(mu.uTongue, c.tg); gl.uniform1f(mu.uSplit, 0); gl.uniform1f(mu.uTeeth, an.teeth); bind(an.patchB, 0b10011); gl.drawElements(gl.TRIANGLES, an.patchB.n, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.CULL_FACE); gl.useProgram(pFur.p); gl.depthMask(false);
      for (const o of list) {
        set(o);
        if (canInst) { gl.bindBuffer(gl.ARRAY_BUFFER, hBuf); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 1, gl.FLOAT, false, 0, 0); divisor(1); if (v2) gl.drawElementsInstanced(gl.TRIANGLES, o.p.b.n, gl.UNSIGNED_SHORT, 0, shells); else inst.drawElementsInstancedANGLE(gl.TRIANGLES, o.p.b.n, gl.UNSIGNED_SHORT, 0, shells); }
        else for (let i = 1; i <= shells; i++) { gl.vertexAttrib1f(6, i / shells); gl.drawElements(gl.TRIANGLES, o.p.b.n, gl.UNSIGNED_SHORT, 0); }
      }
      if (canInst) divisor(0); gl.disableVertexAttribArray(6); gl.disable(gl.CULL_FACE);
      // hearts, notes, stars
      gl.useProgram(pFx.p); gl.uniformMatrix4fv(pFx.u.uVP, false, VP); gl.uniform1f(pFx.u.uShadow, 0); gl.uniform1i(pFx.u.uTex, 0); gl.bindTexture(gl.TEXTURE_2D, tFx); for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.uniform3f(pFx.u.uR, 1, 0, 0); gl.uniform3f(pFx.u.uU, 0, 1, 0);
      const spr = (id, x, y, z, s, a, r) => { gl.uniform3f(pFx.u.uPos, x, y, z); gl.uniform2f(pFx.u.uSize, s, s); gl.uniform1f(pFx.u.uAlpha, a); gl.uniform1f(pFx.u.uRot, r); gl.uniform4f(pFx.u.uUvr, (id % 8) / 8, 1 - ((id / 8 | 0) + 1) / 4, .125, .25); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      for (const k in FX) {
        const e = FX[k], w1 = fxW[k] || 0; if (w1 < .03) continue; const hy = headM[13];
        if (e.dots) { for (let i = 0; i < 3; i++) { const p = .5 + .5 * sin(time * 5 - i * .9); spr(FXI.dot, c.x + .62 + i * .15, hy + .52 + p * .05, .2, e.size * (.8 + .4 * p), w1 * (.45 + .55 * p), 0); } continue; }
        if (e.badge) { spr(FXI.sun, c.x - .72, hy + .62 + .02 * sin(time * 2), .1, e.size * w1, w1, .4 * sin(time * .6)); continue; }
        if (e.tick) { const q = clamp((time - t0) * 3.2, 0, 1), pop = q < 1 ? sin(q * PI * .62) * 1.06 : 1; spr(FXI.check, c.x + .46, hy + .70, .45, .185 * pop * w1, w1, -.08 * sin(time * 3)); }
        for (let i = 0; i < e.n; i++) {
          const ph = (time / e.life + i / e.n) % 1, sd = sin(i * 12.9 + Math.floor(time / e.life + i / e.n) * 7.7), s2 = e.two ? (i % 2 ? 1 : -1) : sd;
          const by = k === 'zzz' ? hy + .42 : k === 'tear' ? hy + .02 : e.from[1] + (hy - 1.30); const bz = k === 'tear' ? headM[14] + .74 : e.from[2] + (k === 'zzz' ? headM[14] * .4 : 0);
          spr(FXI[e.set[i % e.set.length]], c.x + e.from[0] + s2 * e.spread + (e.dx || 0) * ph + e.sway * sin(ph * 7 + i), by + e.rise * ph + (k === 'spark' ? .5 * abs(sd) : 0), bz, e.size * (k === 'zzz' ? .5 + ph : .55 + .45 * min(1, ph * 5)), w1 * smooth(0, .15, ph) * (1 - smooth(.7, 1, ph)), .25 * sin(ph * 5 + i));
        }
      }
      gl.depthMask(true);
    }

    const gap = 1000 / (opts.fps || 40);
    function tick(ms) {
      raf = requestAnimationFrame(tick); if (!running || !visible || document.hidden || dead) { last = 0; return; }
      if (last && ms - last < gap - 3) return; const raw = last ? (ms - last) / 1000 : .016; last = ms; const dt = min(.05, raw); time += dt;
      if (!props && frames > 2) { props = buildProps(); for (const k in props) props[k].forEach((p) => { p.b = up1(p.g); p.g = null; }); }
      pose(dt); draw(); frames++;
      // slow phone: fewer hair layers, so it stays smooth
      if (frames > 40 && !opts.quality) { slow += raw > .045 ? 1 : -1; slow = max(0, slow); if (slow > 40 && shells > 9) { setShells(max(9, Math.round(shells * .72))); slow = 0; slowed = true; } }
    }
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; }) : null; io?.observe(el);
    const onMove = (e) => { const r = canvas.getBoundingClientRect(); if (!r.width) return; pointer = [clamp((e.clientX - r.left - r.width / 2) / r.width * 1.6, -1, 1), clamp(-(e.clientY - r.top - r.height * .4) / r.height * 1.6, -1, 1)]; pointerAt = time; };
    root.addEventListener('pointermove', onMove, { passive: true });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true; try { opts.onLost && opts.onLost(); } catch { /* page */ } });
    start('hello', 3.2); raf = requestAnimationFrame(tick);

    const api = {
      /** Do one thing now (then go back to normal). secs: 0 = until told otherwise. */
      play(a, o = {}) { queue = []; work = false; start(a, o.secs); },
      /** Do several things one after the other: [{ act, secs }, ...] */
      sequence(list) { queue = list.slice(); work = false; next(); },
      /** Keep doing a job until finish() is called (coding, painting, ...). */
      work(a) { queue = []; work = true; start(a, 0); },
      finish(ok = true) { if (work) { work = false; queue = []; start(ok ? 'complete' : 'cry', ok ? 3.2 : 3.6); } },
      stop() { queue = []; work = false; start('idle', 0); },
      /** Tap: the head → a pat, the tummy → a tickle, a paw → high five. x, y: -1..1 from the centre. */
      poke(x = 0, y = 0) { sqV += 2.2; if (work) return 'poke'; const a = y > .18 ? 'pat' : abs(x) > .34 ? 'highfive' : 'tickle'; queue = []; start(a, 2.6); return a; },
      setFrame(f) { opts.frame = f; },
      setGaze(x, y) { gaze = [clamp(x, -1, 1), clamp(y, -1, 1)]; }, setLevel(v) { level = clamp(+v || 0, 0, 1); },
      setChar(id) { if (PETS[id]) { char = id; load(); sqV += 1.6; } }, setStyle(s) { style = s === 'plush' ? 'plush' : 'real'; load(); sqV += 1.6; },
      get action() { return action; }, get working() { return work; }, get char() { return char; }, get quality() { return quality; }, get shells() { return shells; },
      pause() { running = false; }, resume() { running = true; last = 0; }, canvas,
      /** Tests and still pictures: jump to a moment and draw it. */
      still(a, secs = 1.2) { running = false; if (!props) { props = buildProps(); for (const k in props) props[k].forEach((p) => { p.b = up1(p.g); p.g = null; }); } queue = []; start(a, 0); microAt = Infinity; nextBlink = Infinity; blinkAt = -9; const n = Math.ceil((secs + 1.5) * 40); t0 = time + 1.5 - 0; t0 = time; for (let i = 0; i < n; i++) { time += .025; pose(.025); } cam.d = cam.y = 0; draw(); },
      destroy() { cancelAnimationFrame(raf); io?.disconnect(); root.removeEventListener('pointermove', onMove); bufs.forEach((o) => { gl.deleteBuffer(o.vb); gl.deleteBuffer(o.ib); }); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); },
    };
    return api;
  }

  root.ZolaiPet3 = { mount, pets: Object.keys(PETS).map((id) => ({ id, name: PETS[id].name, kind: PETS[id].kind })), actions: Object.keys(ACT), loops: LOOPS, version: 3, _fx: fxCanvas };
})(typeof window !== 'undefined' ? window : globalThis);
