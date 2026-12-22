// Zolai pet engine 3 — real little animals with fur, drawn with plain WebGL (no library, no build step).
// The SAME file is meant for the web app and for Android (WebView). Everything is made in code:
// no model files, no downloads, nothing is sent anywhere.
//
//   const pet = ZolaiPet3.mount(element, { char: 'koko', style: 'real' | 'plush', frame: 'full' | 'close' })
//   pet.play('dance', { secs: 6 }) · pet.work('code') · pet.finish() · pet.setLevel(0..1) · pet.poke(x, y)
//   pet.setChar(id) · pet.setStyle(s) · pet.setGaze(x, y) · pet.pause() · pet.resume() · pet.destroy()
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
 vec3 lean=R*aComb*1.05+vec3(0.,-.2,0.)+uWind;float L=uLen*aLen;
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
 float yu=mix(mid,1.02-.32*x*x,uUp)+uSlant*x*uSide*.55*min(1.,uUp*1.5);float yl=mix(mid,-1.05+.2*x*x,uLow);
 float lid=max(y-yu,yl-y);
 vec3 g=normalize(uGaze);float d=acos(clamp(dot(p,g),-1.,1.));
 vec3 ex=normalize(cross(vec3(0.,1.,0.),g)),ey=cross(g,ex);float an=atan(dot(p,ey),dot(p,ex));
 float R=1.13;float q=d/R;
 float fib=.5+.5*sin(an*38.+sin(an*13.)*2.)*(.5+.5*sin(an*71.));
 vec3 iris=mix(uIris2,uIris,smoothstep(.35,.95,q))*(.72+.5*fib*smoothstep(.3,.7,q));
 iris*=.62+.95*smoothstep(.35,-.75,dot(p,ey)/R);
 float pu=smoothstep(uPupil+.05,uPupil-.03,q);iris=mix(iris,vec3(.006,.005,.009),pu);
 iris*=1.-.88*smoothstep(.80,1.0,q);
 vec3 scl=vec3(.78,.74,.74)*(.5+.5*clamp(dot(N,normalize(KEY))*.7+.5,0.,1.));
 vec3 col=mix(iris,scl,smoothstep(.98,1.06,q));
 col*=1.-.55*smoothstep(-.42,.0,y-yu);
 vec3 r=reflect(-V,N);
 vec3 k1=normalize(vec3(-.40,.62,.70)),k2=normalize(vec3(.42,-.30,.86));
 float s1=smoothstep(.952,.972,dot(r,k1)),s2=smoothstep(.984,.993,dot(r,k2));
 col+=s1*1.35+s2*.55+pow(1.-max(dot(N,V),0.),4.)*.22*sky(r)+smoothstep(.2,1.,r.y)*.035;
 float nl=clamp((dot(N,normalize(KEY))+.42)/1.42,0.,1.);
 vec3 lc=uLid*(sky(N)*.8+KEYC*nl*nl*.8);
 vec2 fq=floor(vec2((x+y*.12)*46.,y*13.));lc*=.80+.42*fract(sin(dot(fq,vec2(12.98,78.23)))*43758.54);
 lc*=.78+.30*smoothstep(.0,.55,lid);
 lc=mix(vec3(.012,.008,.010),lc,smoothstep(.035,.13,lid));
 col=mix(col,lc,smoothstep(-.015,.02,lid));
 gl_FragColor=vec4(film(col),1.);}`;
  // The mouth is drawn on a small patch of the muzzle, so it can smile, talk, yawn or pout.
  const MOUTH_V = `precision highp float;attribute vec3 aPos,aNor;attribute vec2 aUv;uniform mat4 uVP,uM;varying vec2 vQ;varying vec3 vN;
void main(){vQ=aUv;vN=normalize(mat3(uM)*aNor);gl_Position=uVP*uM*vec4(aPos,1.);}`;
  const MOUTH_F = `precision highp float;uniform float uSmile,uOpen,uWide,uTongue,uSplit;varying vec2 vQ;varying vec3 vN;${LIGHT}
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

  // ---------- the animals ----------
  const WHITE = lin('#fffaf4'), PINK = lin('#f2a3a4');
  // Names stay the same as in the app; each one becomes a real animal in its own colour.
  const PETS = {
    koko: { name: 'Koko', kind: 'cat', a: '#e58a3c', b: '#b45a1e', w: '#fff6ea', iris: '#5f8f2e', iris2: '#d8d765', nose: '#e58b8b', marks: 'tabby', muzzle: .12, eye: .158, ears: 'cat', tail: 'cat', whiskers: 1 },
    pumpum: { name: 'Pumpum', kind: 'redpanda', a: '#c4532a', b: '#3a1c18', w: '#fff3e6', iris: '#3b1d10', iris2: '#8a4a22', nose: '#221a1c', marks: 'redpanda', muzzle: .15, eye: .142, ears: 'tuft', tail: 'ring', whiskers: 1 },
    lavi: { name: 'Lavi', kind: 'bunny', a: '#d9cfc9', b: '#a8988f', w: '#fffdfb', iris: '#4a2a1c', iris2: '#9a6038', nose: '#eda0a4', marks: 'bunny', muzzle: .10, eye: .150, ears: 'bunny', tail: 'pom', whiskers: 1 },
    bubu: { name: 'Bubu', kind: 'bear', a: '#8a5835', b: '#5b3620', w: '#e2bd92', iris: '#2c160c', iris2: '#74421f', nose: '#241a1a', marks: 'bear', muzzle: .19, eye: .128, ears: 'round', tail: 'pom', whiskers: 0 },
    puffy: { name: 'Puffy', kind: 'puppy', a: '#f1dcbd', b: '#b8753c', w: '#fffaf2', iris: '#3a1e0f', iris2: '#8d5428', nose: '#2a1f20', marks: 'puppy', muzzle: .21, eye: .142, ears: 'flop', tail: 'dog', whiskers: 0 },
  };
  const HEAD = [.585, .55, .535];

  function buildAnimal(ch, style, q) {
    const plush = style === 'plush';
    const A = lin(ch.a), B = lin(ch.b), W = lin(ch.w), dark = lin('#1c1214');
    const furLen = plush ? .215 : .165, dens = plush ? 2.5 : 3.3;
    const eyeR = ch.eye * (plush ? 1.2 : 1.07);
    const eyeD = [1, -1].map((s) => norm([.405 * s, plush ? -.03 : .015, .9]));
    const muzC = norm([0, -.40, .92]);
    const headShape = (d) => {
      let r = 1 + ch.muzzle * lobe(d, muzC, 11) + (plush ? .09 : .06) * (lobe(d, norm([.8, -.42, .45]), 7) + lobe(d, norm([-.8, -.42, .45]), 7));
      r += .055 * (lobe(d, norm([.17, -.42, .9]), 42) + lobe(d, norm([-.17, -.42, .9]), 42));
      r -= .05 * (lobe(d, eyeD[0], 22) + lobe(d, eyeD[1], 22));
      return [d[0] * r * HEAD[0], d[1] * r * HEAD[1], d[2] * r * HEAD[2]];
    };
    const eyeDist = (d) => min(Math.acos(clamp(dot(d, eyeD[0]), -1, 1)), Math.acos(clamp(dot(d, eyeD[1]), -1, 1)));
    const eyeAng = eyeR / .56;
    // --- coat markings ---
    const headCol = (d) => {
      const n = (noise(d[0] * 5 + 9, d[1] * 5, d[2] * 5) - .5), x = abs(d[0]);
      let c = A;
      const muz = lobe(d, norm([0, -.55, .85]), 5.5) + n * .18;
      if (ch.marks === 'tabby') {
        const crown = smooth(.38, .62, d[1] + n * .2) * smooth(-.5, .1, d[2]);
        const bars = smooth(.15, .75, cos(d[0] * 19 + n * 2)); c = mixc(c, B, crown * bars * .85 * smooth(.62, .3, x));
        const side = smooth(.55, .8, x) * smooth(-.65, -.3, d[1]) * smooth(.45, .1, d[1]); c = mixc(c, B, side * smooth(.2, .8, sin(d[1] * 21 + x * 6 + n * 4)) * .7);
        c = mixc(c, mixc(A, B, .35), smooth(.2, -.7, d[2]) * .6);
        c = mixc(c, W, smooth(.42, .62, muz));
        c = mixc(c, W, .42 * smooth(.30, .16, Math.acos(clamp(dot(d, norm([.36 * Math.sign(d[0] || 1), .42, .84])), -1, 1))) * smooth(.12, .2, x));
      } else if (ch.marks === 'redpanda') {
        c = mixc(A, lin('#e07a3c'), smooth(.2, .8, d[1]) * .45);
        const brow = smooth(.34, .20, Math.acos(clamp(dot(d, norm([.46 * Math.sign(d[0] || 1), .40, .80])), -1, 1)) + n * .12);
        const cheek = smooth(.44, .28, Math.acos(clamp(dot(d, norm([.80 * Math.sign(d[0] || 1), -.22, .55])), -1, 1)) + n * .12);
        c = mixc(c, W, max(brow, cheek)); c = mixc(c, W, smooth(.44, .62, muz + .02));
        const tear = smooth(.10, .04, abs(x - .40 - (-.1 - d[1]) * .32)) * smooth(.02, -.08, d[1]) * smooth(-.72, -.55, d[1]) * smooth(.2, .5, d[2]); c = mixc(c, lin('#7e2c17'), tear * .9);
        c = mixc(c, B, smooth(-.72, -.9, d[1]));
      } else if (ch.marks === 'bunny') {
        c = mixc(A, B, smooth(.3, -.8, d[2]) * .35 + max(0, n) * .35); c = mixc(c, W, smooth(.30, .55, muz)); c = mixc(c, W, .75 * smooth(eyeAng + .22, eyeAng + .06, eyeDist(d)));
        c = mixc(c, W, smooth(.13, .05, x) * smooth(.1, .4, d[2]) * smooth(-.3, .1, d[1]) * .8);
      } else if (ch.marks === 'bear') {
        c = mixc(A, B, smooth(.2, -.8, d[2]) * .5 + max(0, n) * .4); c = mixc(c, W, smooth(.52, .72, lobe(d, muzC, 7) + n * .1));
      } else {
        c = mixc(A, W, smooth(.3, .6, muz)); const patch = smooth(.52, .40, Math.acos(clamp(dot(d, norm([.60, .22, .78])), -1, 1)) + n * .16); c = mixc(c, B, patch * .92);
        c = mixc(c, B, smooth(.62, .8, x) * smooth(-.1, .2, d[1]) * .5);
      }
      const e = eyeDist(d); c = mixc(c, dark, smooth(eyeAng + .035, eyeAng - .045, e) * .85);
      return c;
    };
    const nearNose = (d) => Math.acos(clamp(dot(d, muzC), -1, 1));
    const headLen = (d) => {
      const e = eyeDist(d); let l = 1;
      l *= mix(.09, 1, smooth(eyeAng - .02, eyeAng + .40, e)); if (e < eyeAng) l = 0;
      l *= mix(.045, 1, smooth(.16, .80, nearNose(d)));
      l *= 1 + .75 * smooth(.40, .85, abs(d[0])) * smooth(.30, -.25, d[1]) * smooth(-.7, 0, d[2]); // cheek ruff
      l *= mix(1, .60, smooth(.3, .9, d[2]) * smooth(-.2, .5, d[1]));
      return l;
    };
    const headComb = (d) => { const o = sub(d, muzC); const k = .62; return [o[0] * k, o[1] * k * .8 - .12, o[2] * k - .1]; };
    const parts = {};
    const nH = q.head, nB = q.body, nL = q.limb;
    const add = (name, g, extra = {}) => { parts[name] = { g, len: furLen, sss: 0, ...extra }; };
    add('head', skin(nH, headShape, { color: headCol, len: headLen, comb: headComb, uv: dens }), { r: .56 });

    // --- body: a small pear, belly in the light colour ---
    const bodyShape = (d) => { const w = 1 - .20 * d[1] + .05 * cos(d[1] * 3); return [d[0] * .40 * w, d[1] * .47, d[2] * .345 * w + .03 * lobe(d, [0, -.35, .94], 4)]; };
    const dkBelly = ch.kind === 'redpanda';
    add('body', skin(nB, bodyShape, {
      color: (d) => {
        const n = noise(d[0] * 5, d[1] * 5 + 3, d[2] * 5) - .5; let c = mixc(A, B, smooth(.1, -.9, d[2]) * .4);
        if (ch.marks === 'tabby') c = mixc(c, B, smooth(.1, .7, sin(d[1] * 14 + n * 4)) * smooth(.35, .7, abs(d[0])) * .75);
        const bel = smooth(dkBelly ? .20 : .52, dkBelly ? .42 : .78, lobe([d[0], d[1] * .55, d[2]].map((v) => v), [0, 0, 1], 2.4) + n * .16 + .14 * d[1]);
        return mixc(c, dkBelly ? B : (ch.kind === 'bear' ? mixc(A, W, .55) : W), bel * (ch.kind === 'bear' ? .8 : 1));
      }, len: (d) => .80 + .42 * lobe(d, norm([0, .5, .86]), 6) * (ch.kind === 'bear' ? .4 : 1), comb: (d) => [d[0] * .2, -.8, .1], uv: dens * .8,
    }), { r: .40 });

    // --- arms and legs, with paws (and pink toe beans under the feet) ---
    const sock = dkBelly ? B : (ch.kind === 'bear' ? B : W);
    const limbCol = (from) => (d, p) => { const n = noise(d[0] * 6, d[1] * 6, d[2] * 6) - .5; let c = dkBelly ? B : A; if (ch.marks === 'tabby') c = mixc(c, B, smooth(.3, .8, sin(p[1] * 34 + n * 3)) * .7); return mixc(c, sock, smooth(from, from - .1, p[1] + n * .08)); };
    const armShape = (d) => { const y = d[1], w = y < -.35 ? 1.14 : 1; return [d[0] * .118 * w, -.205 + y * .275, d[2] * .122 * w + (y < -.3 ? .028 * (-y) : 0)]; };
    const beans = (p, cx, cy, cz, s) => { let m = smooth(.075 * s, .060 * s, Math.hypot(p[0] - cx, (p[1] - cy) * 1, (p[2] - cz) * 1.25)); for (const [a, b] of [[-.075, .085], [0, .112], [.075, .085]]) m = max(m, smooth(.036 * s, .026 * s, Math.hypot(p[0] - cx - a * s, p[1] - cy, p[2] - cz - b * s))); return m; };
    for (const s of [1, -1]) {
      const k = s > 0 ? 'L' : 'R';
      add('arm' + k, skin(nL, armShape, { color: limbCol(-.27), len: (d) => mix(.45, .8, smooth(-.7, .1, d[1])), comb: () => [0, -1, .1], uv: dens * .42 }), { r: .13 });
      const legShape = (d) => { const f = smooth(.1, -.75, d[1]); return [d[0] * (.150 + .012 * f), -.11 + d[1] * .185, d[2] * (.150 + .062 * f) + .062 * f]; };
      const padCol = dkBelly || ch.kind === 'bear' ? lin('#6d4a47') : PINK;
      add('leg' + k, skin(nL, legShape, {
        color: (d, p) => mixc(limbCol(-.10)(d, p), padCol, smooth(-.80, -.93, d[1]) * beans(p, 0, p[1], .035, 1)),
        len: (d, p) => mix(.8, .45, smooth(0, -.7, d[1])) * (1 - .97 * smooth(-.80, -.93, d[1]) * beans(p, 0, p[1], .035, 1.12)), comb: () => [0, -.8, .35], uv: dens * .42,
      }), { r: .15 });
    }

    // --- ears ---
    const earInner = (c) => (d, p, n) => mixc(c, mixc(PINK, W, .25), smooth(.35, .75, n[2]) * smooth(1.0, .55, abs(d[0]) * 1.2) * smooth(.95, .55, d[1]));
    for (const s of [1, -1]) {
      const k = 'ear' + (s > 0 ? 'L' : 'R'); let g, pos, rot = [0, 0, 0], sss = .35, r = .14;
      if (ch.ears === 'cat' || ch.ears === 'tuft') {
        const wide = ch.ears === 'cat' ? .185 : .20, tall = ch.ears === 'cat' ? .20 : .165;
        const shape = (d) => { const t = (d[1] + 1) / 2, w = pow(max(0, 1 - pow(t, ch.ears === 'cat' ? 1.9 : 3)), .7) + .16; return [d[0] * wide * w * 1.12, .10 + d[1] * tall, d[2] * .062 * (.45 + w) - .045 * max(0, d[2]) * (1 - d[0] * d[0])]; };
        const c = ch.ears === 'cat' ? A : W;
        g = skin(nL, shape, { color: (d, p, n) => ch.ears === 'cat' ? earInner(A)(d, p, n) : mixc(c, mixc(A, B, .75), smooth(.55, .2, abs(d[0])) * smooth(.2, .7, n[2]) * smooth(.8, .4, d[1])), len: (d, p, n) => mix(.55, .22, smooth(.2, .7, n[2]) * smooth(.9, .5, abs(d[0]))) * mix(1, .25, smooth(.72, .95, d[1])), comb: () => [0, .6, 0], uv: dens * .4 });
        pos = [.375 * s, .40, -.02]; rot = [-.08, .25 * s, -.38 * s];
      } else if (ch.ears === 'bunny') {
        g = skin(nL, (d) => { const y = d[1]; const w = 1 - .22 * y * y + .1 * y; return [d[0] * .108 * w, .36 + y * .40, d[2] * .055 * w - .035 * max(0, d[2]) * (1 - d[0] * d[0]) - .05 * y * y]; }, { color: earInner(mixc(A, B, .25)), len: (d, p, n) => mix(.5, .16, smooth(.2, .7, n[2]) * smooth(.95, .5, abs(d[0]))), comb: () => [0, 1, 0], uv: dens * .5 });
        pos = [.20 * s, .42, -.06]; rot = [-.10, .18 * s, -.17 * s]; sss = .5; r = .18;
      } else if (ch.ears === 'round') {
        g = skin(nL, (d) => [d[0] * .165, .06 + d[1] * .16, d[2] * .075 - .045 * max(0, d[2]) * (1 - d[0] * d[0])], { color: (d, p, n) => mixc(A, mixc(W, B, .35), smooth(.3, .7, n[2]) * smooth(.85, .5, abs(d[0]))), len: (d, p, n) => mix(.9, .4, smooth(.2, .7, n[2])), comb: (d) => [d[0] * .6, .5, 0], uv: dens * .4 });
        pos = [.42 * s, .37, -.02]; rot = [0, .3 * s, -.5 * s]; sss = .1;
      } else {
        g = skin(nL, (d) => { const y = d[1]; const w = .8 + .30 * smooth(.4, -.6, y); return [d[0] * .165 * w, -.24 + y * .315, d[2] * .062 * w]; }, { color: (d) => mixc(B, mixc(B, dark, .3), smooth(.2, -1, d[1]) * .5), len: (d) => .9, comb: () => [0, -1, 0], uv: dens * .45 });
        pos = [.500 * s, .36, .13]; rot = [-.06, .42 * s, .26 * s]; sss = 0; r = .16;
      }
      add(k, g, { pos, rot, sss, r, side: s });
    }

    // --- tail: a chain, so it can swing ---
    const segs = ch.tail === 'pom' ? 1 : ch.tail === 'ring' ? 8 : ch.tail === 'dog' ? 6 : 8;
    const tl = { cat: [.070, .098, .85], ring: [.115, .105, 1.35], dog: [.075, .088, 1.5], pom: [.145, 0, 1.2] }[ch.tail];
    for (let i = 0; i < segs; i++) {
      const t = i / max(1, segs - 1), r0 = tl[0] * (ch.tail === 'ring' ? 1 + .25 * sin(t * PI) : ch.tail === 'dog' ? 1 + .3 * sin(t * PI) - .2 * t : 1 - .12 * t);
      const c = ch.tail === 'ring' ? (i % 2 ? mixc(A, B, .55) : mixc(A, W, .35)) : ch.tail === 'pom' ? (ch.kind === 'bear' ? A : W) : ch.tail === 'cat' ? (i >= segs - 1 ? W : i % 2 ? mixc(A, B, .7) : A) : mixc(A, W, t * .7);
      add('tail' + i, skin(q.tail, (d) => [d[0] * r0, d[1] * r0 * 1.12, d[2] * r0], { color: () => c, len: () => tl[2], comb: () => ch.tail === 'pom' ? [0, 0, -.2] : [0, .9, 0], uv: dens * .3 }), { r: r0, tail: i });
    }

    // --- eyes, nose, mouth patch, whiskers ---
    const eyes = eyeD.map((d, i) => { const p = headShape(d), n = norm([d[0] * .55, d[1] * .3, d[2]]); return { side: i ? -1 : 1, m: chain(T(p[0] - n[0] * eyeR * .52, p[1] - n[1] * eyeR * .52, p[2] - n[2] * eyeR * .52), facing(n), S(eyeR, eyeR * 1.04, eyeR)), lid: headCol(norm([d[0] * 1.02, d[1] + (plush ? .46 : .36), d[2]])) }; });
    const noseD = norm([0, -.235, .97]), nP = headShape(noseD);
    const noseC = lin(ch.nose), nk = ch.kind === 'cat' || ch.kind === 'bunny' ? .82 : ch.kind === 'redpanda' ? 1.05 : 1.3;
    const nose = { g: skin(12, (d) => { const w = 1 + .32 * d[1]; return [d[0] * .068 * w * nk, d[1] * .046 * nk, d[2] * .042 * nk]; }, { color: (d) => mixc(noseC, dark, smooth(.17, .06, Math.hypot(abs(d[0]) - .45, d[1] + .18)) * smooth(.2, .6, d[2]) * .75) }), m: chain(T(nP[0], nP[1], nP[2] + .006), RX(-.18)) };
    const patch = (() => {
      const V = [], ix = [], n = 18, c = norm([0, -.47, .88]);
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const x = i / n * 2 - 1, y = j / n * 2 - 1; const d = norm([c[0] + x * .37, c[1] + y * .30 * c[2], c[2] - y * .30 * c[1]]);
        const p = headShape(d), nn = norm([d[0] / HEAD[0], d[1] / HEAD[1], d[2] / HEAD[2]]); const o = .017 + .012 * abs(x);
        V.push(p[0] + nn[0] * o, p[1] + nn[1] * o, p[2] + nn[2] * o, ...nn, 1, 1, 1, 0, 0, 0, x, y, 0);
      }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i; ix.push(p, p + 1, p + n + 2, p, p + n + 2, p + n + 1); }
      return { v: new Float32Array(V), i: new Uint16Array(ix), stride: 15 };
    })();
    const wh = [];
    if (ch.whiskers) for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const p = headShape(norm([.27 * s, -.40 - i * .055, .85])); wh.push(hair(p, [p[0] + .22 * s, p[1] + .05 - i * .035, p[2] + .06], [p[0] + .46 * s, p[1] + .03 - i * .085, p[2] - .06], .0042)); }
    return { parts, eyes, nose, patch, whiskers: wh, segs, tailKind: ch.tail, split: ch.kind === 'bear' ? .8 : 1 };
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
    P.specs = [it(torus(.155, .013), T(.235, 0, 0), '#2a2330', .8), it(torus(.155, .013), T(-.235, 0, 0), '#2a2330', .8), it(box(4, .075, .010, .010, .008), T(0, .02, .01), '#2a2330', .8)];
    return P;
  }
  // Which props go with which action, and where: 'hands' = in front of the chest, 'R' = in the right paw, 'face', 'side'.
  const HOLD = { code: ['laptop', 'specs'], read: ['book'], bible: ['book', 'cross'], search: ['lens'], sing: ['mic'], write: ['paper', 'pencil'], draw: ['easel', 'brush'], translate: ['globe'], eat: ['cookie'], love: ['heart'], play: ['ball'] };

  // ---------- every behaviour, as a pose that changes with time ----------
  const REST = { x: 0, y: 0, yaw: 0, roll: 0, sq: 0, sit: 0, lie: 0, sp: 0, sr: 0, sw: 0, hx: 0, hy: 0, hz: 0, aS: 1, aLf: .12, aLo: .22, aRf: .12, aRo: .22, lL: 0, lR: 0, wag: .25, wf: 2.4, tu: 0, ear: 0, eo: .93, el: .96, ec: 0, es: 0, gx: 0, gy: 0, pu: .62, sm: .45, mo: 0, mw: 1, tg: 1, zoom: 0 };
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
    draw: (t) => ({ aRf: 1.30 + .24 * beat(t, .9), aRo: .10 + .28 * beat(t, .63), yaw: -.30, hy: -.18, hz: .10 * beat(t, .3), gx: -.5, gy: .1, sm: .75, mo: .1, wag: .6, x: .22, zoom: .35, fx: 'paint' }),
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
  ACT.bible = ACT.read;
  const LOOPS = ['idle', 'think', 'code', 'read', 'bible', 'write', 'draw', 'search', 'translate', 'talk', 'listen', 'sleep', 'sit'];
  const SECS = { spin: 2.42, bow: 2.6, yawn: 2.6, stretch: 3.4, surprised: 2.2, highfive: 3, nod: 2, no: 2, hello: 3.2 };

  // ---------- drawings for hearts, notes, stars ... ----------
  const FXI = { heart: 0, star: 1, note: 2, note2: 3, z: 4, tear: 5, dot: 6, bang: 7, code: 8, code2: 9, my: 10, en: 11, zo: 12, puff: 13, blob: 14, crumb: 15 };
  function fxCanvas() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); const s = 128;
    const cell = (i, f) => { g.save(); g.translate((i % 4) * s + s / 2, ((i / 4) | 0) * s + s / 2); f(); g.restore(); };
    const txt = (t, col, px = 74, font = 'system-ui, "Noto Sans Myanmar", sans-serif') => { g.font = `800 ${px}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.strokeText(t, 0, 4); g.fillStyle = col; g.fillText(t, 0, 4); };
    cell(0, () => { const a = g.createLinearGradient(0, -40, 0, 45); a.addColorStop(0, '#ff8fb0'); a.addColorStop(1, '#f2386b'); g.fillStyle = a; g.beginPath(); g.moveTo(0, 44); g.bezierCurveTo(-70, -4, -46, -56, 0, -24); g.bezierCurveTo(46, -56, 70, -4, 0, 44); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-20, -18, 10, 6, -.7, 0, 7); g.fill(); });
    cell(1, () => { const a = g.createRadialGradient(0, 0, 2, 0, 0, 50); a.addColorStop(0, '#fff'); a.addColorStop(.4, '#ffe28a'); a.addColorStop(1, '#ffb52e'); g.fillStyle = a; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 13 : 50, q = i * PI / 4; g.lineTo(cos(q) * r, sin(q) * r); } g.fill(); });
    cell(2, () => txt('♪', '#7c5cff', 96)); cell(3, () => txt('♫', '#ff6a9c', 92)); cell(4, () => txt('Z', '#7f8cff', 84));
    cell(5, () => { const a = g.createLinearGradient(0, -40, 0, 40); a.addColorStop(0, '#dff3ff'); a.addColorStop(1, '#4aa8ff'); g.fillStyle = a; g.beginPath(); g.moveTo(0, -44); g.bezierCurveTo(34, 2, 30, 42, 0, 42); g.bezierCurveTo(-30, 42, -34, 2, 0, -44); g.fill(); });
    cell(6, () => { g.fillStyle = '#8f7bff'; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); }); cell(7, () => txt('!', '#ff5a4f', 104)); cell(8, () => txt('</>', '#6e4aff', 52)); cell(9, () => txt('{ }', '#12a594', 58));
    cell(10, () => txt('က', '#e2710a', 72)); cell(11, () => txt('A', '#1a73e8', 80)); cell(12, () => txt('Z', '#0f9d58', 80));
    cell(13, () => { g.fillStyle = 'rgba(200,196,214,.95)'; for (const [x, y, r] of [[-22, 8, 22], [6, -8, 28], [28, 12, 18]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } });
    cell(14, () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill(); }); cell(15, () => { g.fillStyle = '#c98a46'; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill(); });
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
    glow: { set: ['star'], n: 3, from: [0, 1.6, 0], spread: .7, rise: .22, life: 2.6, size: .06, sway: .03 },
  };

  // ---------- the engine ----------
  const Q = { low: { shells: 13, head: 26, body: 16, limb: 11, tail: 6 }, mid: { shells: 20, head: 32, body: 20, limb: 14, tail: 8 }, high: { shells: 30, head: 42, body: 26, limb: 18, tail: 10 } };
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
    const gl = canvas.getContext('webgl2', att) || canvas.getContext('webgl', att); if (!gl) throw new Error('no webgl');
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
    function setShells(n) { shells = n; const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = (i + 1) / n; gl.bindBuffer(gl.ARRAY_BUFFER, hBuf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); }
    setShells(Q[quality].shells);
    const tex = (init, rep) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); init(); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const w = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an && rep) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
    const tFur = tex(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, strandTexture()), true);
    const tFx = tex(() => { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fxCanvas()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }, false);
    const gEye = up1(ball(20, 1)); let props = null, an = null;
    function load() {
      if (an) { Object.values(an.parts).forEach((p) => free(p.b)); free(an.nose.b); free(an.patchB); an.whB.forEach(free); }
      an = buildAnimal(PETS[char], style, Q[quality]);
      Object.values(an.parts).forEach((p) => { p.b = up1(p.g); p.g = null; }); an.nose.b = up1(an.nose.g); an.patchB = up1(an.patch); an.whB = an.whiskers.map(up1);
    }
    load();

    // --- state ---
    const cur = { ...REST }; const spring = { ear: 0, earV: 0, tail: 0, tailV: 0, wx: 0, wy: 0 };
    let action = 'hello', t0 = 0, until = 3, work = false, queue = [], time = 0, last = 0, raf = 0, running = true, visible = true, level = 0, dead = false;
    let gaze = [0, -.2], pointer = null, pointerAt = -9, blinkAt = 2, nextBlink = 2, sq = 0, sqV = 0, micro = null, microAt = 5, propW = {}, prevYaw = 0, lastYaw = 0, fxW = {}, slow = 0, frames = 0;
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
      const hold = HOLD[name] || []; for (const p in props || {}) propW[p] = (propW[p] || 0) + ((hold.includes(p) ? 1 : 0) - (propW[p] || 0)) * k(11);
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
    let W = 0, H = 0, VP = I(), eye = [0, 1, 6], cam = { d: 0, y: 0 };
    const F = 4;
    function bind(b, on) { gl.bindBuffer(gl.ARRAY_BUFFER, b.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.ib); const s = 15 * F; const L = [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 3, 9], [4, 2, 12], [5, 1, 14]]; for (const [i, n, o] of L) { if (on >> i & 1) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, s, o * F); } else gl.disableVertexAttribArray(i); } }
    const divisor = (n) => { if (v2) gl.vertexAttribDivisor(6, n); else if (inst) inst.vertexAttribDivisorANGLE(6, n); };
    function solid(b, m, tint, gloss, glow, alpha) { const u = pSolid.u; gl.uniformMatrix4fv(u.uM, false, m); gl.uniform3fv(u.uTint, tint); gl.uniform1f(u.uGloss, gloss); gl.uniform1f(u.uGlow, glow); gl.uniform1f(u.uAlpha, alpha); bind(b, 0b111); gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_SHORT, 0); }

    function draw() {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      const dpr = min(opts.dpr || 2, root.devicePixelRatio || 1, quality === 'low' ? 1.6 : 2); const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      if (pw !== W || ph !== H) { canvas.width = W = pw; canvas.height = H = ph; }
      const c = cur, close = opts.frame === 'close';
      // skeleton
      const S1 = sq + c.sq, br = .012 * sin(time * 2.2) * (1 - .3 * c.lie);
      const rootM = chain(T(c.x, c.y - .02 * c.sit, 0), RY(c.yaw), RZ(c.roll), S(1 + S1 * .5, 1 - S1, 1 + S1 * .5));
      const hipY = mix(mix(.33, .20, c.sit), .20, c.lie);
      const spine = chain(rootM, T(0, hipY, -.30 * c.lie), RX(c.sp + 1.12 * c.lie), RZ(-c.sr), RY(c.sw));
      const bodyM = chain(spine, T(0, .36, 0), S(1 + br, 1 + br * .4, 1 + br * 1.4));
      const headM = chain(spine, T(0, .80, .03), RY(c.hy), RX(c.hx - 1.10 * c.lie), RZ(-c.hz), T(0, .33 - .10 * c.lie, .02 + .10 * c.lie), S(plushScale()));
      const arm = (s, f, o) => chain(spine, T(.325 * s, .62, .07), RX(-f - .55 * c.lie), RZ(o * s), S(1, c.aS, 1));
      const leg = (s, f) => chain(rootM, T((.185 + .06 * c.sit) * s, mix(mix(.31, .165, c.sit), .16, c.lie), .04 + .10 * c.sit - .32 * c.lie), RY(.30 * s * c.sit), RX(-f - 1.38 * c.sit));
      const M = { head: headM, body: bodyM, armL: arm(1, c.aLf, c.aLo), armR: arm(-1, c.aRf, c.aRo), legL: leg(1, c.lL), legR: leg(-1, c.lR) };
      for (const k of ['earL', 'earR']) { const p = an.parts[k], s = p.side, flick = k === 'earL' && (time % 7.3) < .22 ? .35 * sin((time % 7.3) / .22 * PI) : 0; const flop = PETS[char].ears === 'flop'; const e = c.ear; M[k] = chain(headM, T(...p.pos), RZ(p.rot[2] + s * (flop ? .35 * max(0, e) + .25 * min(0, e) : (.38 * min(0, e) * -1) * -1) + spring.ear * .5 * (flop ? 1.6 : 1) + s * flick * -.6), RY(p.rot[1] + (flop ? 0 : s * .5 * min(0, e))), RX(p.rot[0] + (flop ? -.25 * max(0, e) : .45 * min(0, e) - .08 * max(0, e)) + (PETS[char].ears === 'bunny' ? spring.ear * .3 : 0))); }
      { // tail
        const kind = an.tailKind; const seg = { cat: .098, ring: .105, dog: .088, pom: 0 }[kind]; const wag = c.wag * sin(time * c.wf);
        let m = kind === 'pom' ? chain(spine, T(0, .16, -.36)) : chain(spine, T(0, .10, -.30), RX(kind === 'ring' ? -1.75 : kind === 'cat' ? -1.55 : -1.15), RZ(kind === 'cat' ? .55 : kind === 'ring' ? .62 : 0));
        for (let i = 0; i < an.segs; i++) { M['tail' + i] = m; const a = i / an.segs; m = chain(m, RZ((kind === 'ring' ? .10 : kind === 'cat' ? .16 : .05) + wag * (kind === 'dog' ? .55 : .20) * (i ? 1 : 1.2) + .10 * sin(time * 1.3 - i * .6)), RX((kind === 'cat' ? .16 : kind === 'dog' ? .30 : .13) + .12 * c.tu + spring.ear * .1 * a), T(0, seg, 0)); }
      }
      // camera: a close-up window looks at the face; props and big moves make it step back
      const holding = max(0, ...['laptop', 'book', 'easel', 'paper', 'globe'].map((p) => propW[p] || 0)); const asp = W / H;
      const tall = PETS[char].ears === 'bunny' ? 1 : 0; const td = close ? 4.35 + .35 * tall + 1.5 * c.zoom + .95 * holding : 5.6 + (style === 'plush' ? 1.15 : .75) * tall + .8 * c.zoom; const ty = close ? mix(1.22, 1.08, max(holding, c.zoom)) - .13 * c.sit - .42 * c.lie : 1.02 + .15 * tall - .06 * c.sit - .20 * c.lie + c.y * .5;
      cam.d = cam.d ? cam.d + (td - cam.d) * .12 : td; cam.y = cam.y ? cam.y + (ty - cam.y) * .12 : ty;
      const fov = .46 / (asp < .92 ? max(.62, asp / .92) : 1); eye = [0, cam.y + .22, cam.d]; VP = mul(perspective(fov, asp, .5, 30), lookAt(eye, [0, cam.y, 0]));

      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE);
      // soft shadow on the floor
      const lift = 1 / (1 + max(0, c.y) * 2.2);
      if (!opts.bare) { gl.depthMask(false); gl.useProgram(pFx.p); gl.uniformMatrix4fv(pFx.u.uVP, false, VP); gl.uniform1f(pFx.u.uShadow, 1); for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.uniform3f(pFx.u.uR, 1, 0, 0); gl.uniform3f(pFx.u.uU, 0, 0, -1); gl.uniform1f(pFx.u.uRot, 0); gl.uniform4f(pFx.u.uUvr, 0, 0, 1, 1); for (const [x, z, a, b, o] of [[c.x + .10, .12 + .2 * c.lie, .98, .72, .30], [c.x, .08 + .25 * c.sit + .3 * c.lie, .60, .46, .46]]) { gl.uniform3f(pFx.u.uPos, x, .004, z); gl.uniform2f(pFx.u.uSize, a * (1.15 - .15 * lift), b); gl.uniform1f(pFx.u.uAlpha, o * lift); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.depthMask(true); }
      // occluders: each part throws a soft shade on the others
      const occN = ['head', 'body', 'armL', 'armR', 'legL', 'legR']; const O = {}; const cen = { head: [0, 0, 0], body: [0, 0, 0], armL: [0, -.26, 0], armR: [0, -.26, 0], legL: [0, -.12, .04], legR: [0, -.12, .04] };
      for (const n of occN) O[n] = [...at(M[n], cen[n]), an.parts[n].r * .92];
      const pull = max(propW.book || 0, propW.laptop || 0, propW.paper || 0); const extra = [0, .62, .75, .20 * pull];
      const occFor = (self) => { const a = new Float32Array(32); occN.forEach((n, i) => { if (n !== self && !(self && self.startsWith('ear') && n === 'head')) a.set(O[n], i * 4); }); a.set(extra, 24); return a; };

      // solids: nose, whiskers, props
      gl.useProgram(pSolid.p); gl.uniformMatrix4fv(pSolid.u.uVP, false, VP); gl.uniform3fv(pSolid.u.uEye, eye); gl.uniform4fv(pSolid.u.uOcc, occFor('head'));
      solid(an.nose.b, mul(headM, an.nose.m), [1, 1, 1], .85, 0, 1);
      for (const b of an.whB) solid(b, headM, [.95, .93, .92], .2, .5, .85);
      if (props) {
        gl.uniform4fv(pSolid.u.uOcc, occFor(''));
        const paw = (k, y = -.40) => chain(M[k], T(0, y, .05));
        const where = {
          laptop: () => chain(rootM, T(0, .30, .72), RY(.0)), book: () => chain(spine, T(0, .40, .66), RX(-.22)), cross: () => chain(spine, T(0, .40, .66), RX(-.22)), lens: () => chain(headM, T(-.245, -.015, .70), RX(.10), RZ(-.22), S(1.22)), mic: () => chain(headM, T(-.13, -.50, .70), RX(-.42), RZ(-.30), S(1.15)), paper: () => chain(spine, T(.03, .40, .62), RX(-.42)), pencil: () => chain(paw('armR'), RX(1.0), T(0, .02, .02), RZ(-.45)),
          easel: () => chain(T(-.64, .84, .42), RY(.42)), brush: () => chain(paw('armR'), RX(-1.35), RZ(.3), T(0, -.12, 0)), globe: () => chain(spine, T(0, .52, .62), S(1.05), RY(time * 1.3)), cookie: () => chain(spine, T(0, .66 , .64), RX(-.1)), heart: () => chain(spine, T(0, .42 + .02 * sin(time * 6), .56), S(1 + .05 * sin(time * 6))), ball: () => T(c.x, .92 + .62 * up(time - t0, 1.1), .62), specs: () => chain(headM, T(0, .035, .565), RX(-.02)),
        };
        for (const k in props) { const pwv = propW[k]; if (pwv < .02) continue; const m = mul(where[k](), S(max(.001, pwv))); for (const p of props[k]) { if (p.alpha < 1) gl.depthMask(false); solid(p.b, mul(m, p.m), p.tint, p.gloss, p.glow, p.alpha); gl.depthMask(true); } }
      }
      // eyes
      gl.useProgram(pEye.p); gl.uniformMatrix4fv(pEye.u.uVP, false, VP); gl.uniform3fv(pEye.u.uEye, eye); const ch = PETS[char]; gl.uniform3fv(pEye.u.uIris, lin(ch.iris)); gl.uniform3fv(pEye.u.uIris2, lin(ch.iris2));
      let gx = c.gx, gy = c.gy; if (c.name === 'idle' || c.name === 'listen' || c.name === 'sit') { gx += gaze[0] * .5; gy += gaze[1] * .4; } if (pointer && time - pointerAt < 2.5) { gx = mix(gx, pointer[0], .8); gy = mix(gy, pointer[1], .8); }
      gx -= c.hy * .5; const op = clamp(c.eo * c.blink, 0, 1.12);
      gl.uniform1f(pEye.u.uUp, op); gl.uniform1f(pEye.u.uLow, clamp(min(c.el, op * 1.7), 0, 1)); gl.uniform1f(pEye.u.uCurve, c.ec); gl.uniform1f(pEye.u.uSlant, c.es); gl.uniform1f(pEye.u.uPupil, c.pu + .03 * sin(time * .9));
      for (const e of an.eyes) { const big = e.side < 0 ? 1 + .22 * (propW.lens || 0) : 1; gl.uniform1f(pEye.u.uSide, e.side); gl.uniform3fv(pEye.u.uGaze, norm([gx * .34 + e.side * -.07, gy * .28, 1])); gl.uniform3fv(pEye.u.uLid, e.lid); gl.uniformMatrix4fv(pEye.u.uM, false, chain(headM, e.m, S(big * (1 + .05 * max(0, c.eo - 1) * 8)))); bind(gEye, 1); gl.drawElements(gl.TRIANGLES, gEye.n, gl.UNSIGNED_SHORT, 0); }
      // fur: skins first (solid), then the hair layers from the back part to the front part
      gl.useProgram(pFur.p); const f = pFur.u; gl.uniformMatrix4fv(f.uVP, false, VP); gl.uniform3fv(f.uEye, eye); gl.uniform3f(f.uWind, spring.wx + .03 * sin(time * 1.7), -c.y * 0 - clamp((cur.y - (spring.wy || 0)) * 3, -.5, .5), 0); spring.wy = cur.y; gl.uniform1i(f.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tFur);
      const list = Object.keys(an.parts).map((n) => { const p = at(M[n], cen[n] || [0, 0, 0]); return { n, p: an.parts[n], m: M[n], z: Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) - (n === 'head' ? .22 : 0), occ: occFor(n) }; }).sort((a, b) => b.z - a.z);
      const set = (o) => { gl.uniformMatrix4fv(f.uM, false, o.m); gl.uniform1f(f.uLen, o.p.len); gl.uniform1f(f.uSss, o.p.sss); gl.uniform4fv(f.uOcc, o.occ); bind(o.p.b, 0b111111); };
      gl.enable(gl.CULL_FACE); gl.disableVertexAttribArray(6); gl.vertexAttrib1f(6, 0); divisor(0);
      for (const o of list) { set(o); gl.drawElements(gl.TRIANGLES, o.p.b.n, gl.UNSIGNED_SHORT, 0); }
      // the mouth, on the skin and under the hair
      gl.disable(gl.CULL_FACE); gl.useProgram(pMouth.p); const mu = pMouth.u; gl.uniformMatrix4fv(mu.uVP, false, VP); gl.uniformMatrix4fv(mu.uM, false, headM); gl.uniform1f(mu.uSmile, c.sm); gl.uniform1f(mu.uOpen, clamp(c.mo, 0, 1)); gl.uniform1f(mu.uWide, c.mw); gl.uniform1f(mu.uTongue, c.tg); gl.uniform1f(mu.uSplit, an.split); bind(an.patchB, 0b10011); gl.drawElements(gl.TRIANGLES, an.patchB.n, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.CULL_FACE); gl.useProgram(pFur.p); gl.depthMask(false);
      for (const o of list) {
        set(o);
        if (canInst) { gl.bindBuffer(gl.ARRAY_BUFFER, hBuf); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 1, gl.FLOAT, false, 0, 0); divisor(1); if (v2) gl.drawElementsInstanced(gl.TRIANGLES, o.p.b.n, gl.UNSIGNED_SHORT, 0, shells); else inst.drawElementsInstancedANGLE(gl.TRIANGLES, o.p.b.n, gl.UNSIGNED_SHORT, 0, shells); }
        else for (let i = 1; i <= shells; i++) { gl.vertexAttrib1f(6, i / shells); gl.drawElements(gl.TRIANGLES, o.p.b.n, gl.UNSIGNED_SHORT, 0); }
      }
      if (canInst) divisor(0); gl.disableVertexAttribArray(6); gl.disable(gl.CULL_FACE);
      // hearts, notes, stars
      gl.useProgram(pFx.p); gl.uniformMatrix4fv(pFx.u.uVP, false, VP); gl.uniform1f(pFx.u.uShadow, 0); gl.uniform1i(pFx.u.uTex, 0); gl.bindTexture(gl.TEXTURE_2D, tFx); for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.uniform3f(pFx.u.uR, 1, 0, 0); gl.uniform3f(pFx.u.uU, 0, 1, 0);
      const spr = (id, x, y, z, s, a, r) => { gl.uniform3f(pFx.u.uPos, x, y, z); gl.uniform2f(pFx.u.uSize, s, s); gl.uniform1f(pFx.u.uAlpha, a); gl.uniform1f(pFx.u.uRot, r); gl.uniform4f(pFx.u.uUvr, (id % 4) / 4, 1 - ((id / 4 | 0) + 1) / 4, .25, .25); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      for (const k in FX) {
        const e = FX[k], w1 = fxW[k] || 0; if (w1 < .03) continue; const hy = headM[13];
        if (e.dots) { for (let i = 0; i < 3; i++) { const p = .5 + .5 * sin(time * 5 - i * .9); spr(FXI.dot, c.x + .60 + i * .15, hy + .42 + p * .05, .2, e.size * (.8 + .4 * p), w1 * (.45 + .55 * p), 0); } continue; }
        for (let i = 0; i < e.n; i++) {
          const ph = (time / e.life + i / e.n) % 1, sd = sin(i * 12.9 + Math.floor(time / e.life + i / e.n) * 7.7), s2 = e.two ? (i % 2 ? 1 : -1) : sd;
          const by = k === 'zzz' ? hy - 1.13 + .95 : k === 'tear' ? hy - .02 : e.from[1] + (hy - 1.46); const bz = k === 'tear' ? headM[14] + .56 : e.from[2] + (k === 'zzz' ? headM[14] * .4 : 0);
          spr(FXI[e.set[i % e.set.length]], c.x + e.from[0] + s2 * e.spread + (e.dx || 0) * ph + e.sway * sin(ph * 7 + i), by + e.rise * ph + (k === 'spark' ? .5 * abs(sd) : 0), bz, e.size * (k === 'zzz' ? .5 + ph : .55 + .45 * min(1, ph * 5)), w1 * smooth(0, .15, ph) * (1 - smooth(.7, 1, ph)), .25 * sin(ph * 5 + i));
        }
      }
      gl.depthMask(true);
      function plushScale() { return style === 'plush' ? 1.08 : 1; }
    }

    const gap = 1000 / (opts.fps || 40);
    function tick(ms) {
      raf = requestAnimationFrame(tick); if (!running || !visible || document.hidden || dead) { last = 0; return; }
      if (last && ms - last < gap - 3) return; const raw = last ? (ms - last) / 1000 : .016; last = ms; const dt = min(.05, raw); time += dt;
      if (!props && frames > 2) { props = buildProps(); for (const k in props) props[k].forEach((p) => { p.b = up1(p.g); p.g = null; }); }
      pose(dt); draw(); frames++;
      // slow phone: fewer hair layers, so it stays smooth
      if (frames > 40 && !opts.quality) { slow += raw > .045 ? 1 : -1; slow = max(0, slow); if (slow > 40 && shells > 9) { setShells(max(9, Math.round(shells * .72))); slow = 0; } }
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
      finish(ok = true) { if (work) { work = false; queue = []; start(ok ? 'happy' : 'cry', ok ? 2.4 : 3.6); } },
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
