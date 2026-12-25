// Zolai pet engine 3 — small friends of thick fur with two upright white eyes, drawn with plain WebGL (no library, no build step).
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
uniform vec4 uOcc[2];
float occ(vec3 w,vec3 n){float a=1.;for(int i=0;i<2;i++){vec3 d=uOcc[i].xyz-w;float l=dot(d,d)+.0001;float f=clamp(dot(n,d)/sqrt(l)*.6+.4,0.,1.);a*=1.-.66*f*min(1.,uOcc[i].w*uOcc[i].w/l);}
 a*=1.-.38*clamp(-n.y*.7+.35,0.,1.)*exp(-max(w.y,0.)*3.2);return a;}`;
  // uSpot: the eyes on the head (place, size): the plush lies flat round them.
  const FUR_V = `precision highp float;
attribute vec3 aPos,aNor,aCol,aComb;attribute vec2 aUv;attribute float aLen,aH;
uniform mat4 uVP,uM,uLag;uniform float uLen,uT;uniform vec4 uSpot[2];
varying vec3 vN,vC,vW,vT,vP;varying vec2 vUv;varying float vH,vL,vA;${OCC}
void main(){mat3 R=mat3(uM);vec3 N=normalize(R*aNor);vec3 P=(uM*vec4(aPos,1.)).xyz;
 float flat0=1.;for(int i=0;i<2;i++)if(uSpot[i].w>0.)flat0=min(flat0,smoothstep(.72,2.30,length(aPos-uSpot[i].xyz)/uSpot[i].w));
 // the hair follows the body: when it hops, turns or leans, the ends stay behind, then swing past and come to rest (uLag: how far
 // the hair is behind, for every place of the body); at rest only a breath of air goes over it, to and fro
 float q=dot(P,vec3(2.3,1.5,.9))-uT*2.1;
 vec3 go=(uLag*vec4(aPos,1.)).xyz*(1.+.22*sin(aPos.x*7.+aPos.y*9.+aPos.z*5.));
 go+=vec3(.15*sin(q)+.07*sin(q*2.1+P.y*3.),.06*sin(q*1.4+2.),.05*sin(q*.8));
 float g=length(go);go*=1.6/(1.6+g*.35);go-=N*min(0.,dot(N,go))*.80;
 vec3 lean=R*aComb*.8+vec3(0.,-.42,0.)+go*mix(.25,1.,flat0);lean/=max(1.,length(lean)*.92);float L=uLen*aLen*mix(.09,1.,flat0);
 vec3 W=P+(N*aH*(1.-.18*aH)+lean*aH*aH)*L;
 // hair that reaches the floor lies down on it, away from the body
 float low=max(0.,.012-W.y);W.y+=low;W.xz+=normalize(N.xz+vec2(1e-4))*low*.45;
 vN=N;vT=normalize(N*.75+lean*1.7*(aH+.15));vC=aCol;vW=W;vP=aPos;vH=aH;vL=aLen;vA=occ(P,N);
 vUv=aUv+.011*aH*vec2(sin(aUv.y*83.+aUv.x*31.),cos(aUv.x*77.-aUv.y*29.));
 gl_Position=uVP*vec4(W,1.);}`;
  const FUR_F = `precision highp float;
uniform sampler2D uTex;uniform vec3 uEye;uniform vec4 uSpot[2];uniform float uFew;
varying vec3 vN,vC,vW,vT,vP;varying vec2 vUv;varying float vH,vL,vA;${LIGHT}
void main(){vec4 s=texture2D(uTex,vUv);vec4 c=texture2D(uTex,vUv*.13+.37);
 float len=mix(.50,1.,s.g)*mix(.90,1.04,c.r*.6+c.g*.5);float a=1.;
 if(vH>0.){if(vL<.03)discard;float t=vH/len;a=smoothstep(0.,.30,s.r-t*t*(.56-.20*uFew)+.03+.05*uFew+.16*pow(1.-abs(dot(normalize(vN),normalize(uEye-vW))),2.));a*=1.-smoothstep(.78,1.06,t);if(a<.02)discard;}
 vec3 N=normalize(vN),V=normalize(uEye-vW),L=normalize(KEY),TT=normalize(vT);
 float h=mix(1.,vH,smoothstep(.02,.25,vL));
 vec3 base=vC*(.66+.62*s.b)*(.95+.10*c.b);
 float dim=1.;for(int i=0;i<2;i++)if(uSpot[i].w>0.)dim=min(dim,mix(.88,1.,smoothstep(.50,1.05,length((vP-uSpot[i].xyz)*vec3(1.25,.92,1.))/uSpot[i].w)));
 float nl=dot(N,L);float w=clamp((nl+.45)/1.45,0.,1.);w*=w;
 vec3 H=normalize(L+V);float th=dot(TT,H);float sp=pow(max(0.,1.-th*th),14.)*clamp(nl+.35,0.,1.);
 float root=mix(.44,1.40,pow(h,1.05));
 float nv=max(dot(N,V),0.);float rim=pow(1.-nv,2.4);
 vec3 col=base*(sky(N)*mix(.35,1.18,vA)+KEYC*w*mix(.55,1.,vA))*root*dim;
 col+=(base*.6+.04)*KEYC*sp*.16*h*vA;
 col+=(base*.75+vec3(.12,.11,.12))*rim*(.10+1.15*h*h)*clamp(N.y*.40+.78,0.,1.)*mix(.5,1.,vA);
 // full colours: as far from grey as they were before the light washed them out
 float grey=dot(col,vec3(.25,.65,.10));vec3 far=mix(vec3(grey),col,1.42);float lo=min(far.r,min(far.g,far.b));if(lo<0.)far=mix(vec3(grey),far,grey/max(grey-lo,1e-4));
 float m=max(far.r,max(far.g,far.b)),top=m<.85?m:.85+.75*(1.-exp((.85-m)/.75));col=far*(top/max(m,1e-4))+vec3(.012)*max(0.,m-top);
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
  // The eye: a soft white pill that stands upright (dark on the white pet: uInk). It opens, narrows, and shut it is a stitched arc: up when glad, down when asleep.
  // uS: half its width, half its height, how thick, how open.  uE: the arc, the slant of the lid (angry > 0, sad < 0), its side.
  const EYE_V = `precision highp float;attribute vec3 aPos;uniform mat4 uVP,uM;uniform vec4 uS;uniform vec3 uE;varying vec3 vL,vN,vW;
void main(){vec3 p=aPos;float o=uS.w,shut=1.-smoothstep(.12,.40,o),q=clamp((abs(p.x)-.70)/.30,0.,1.);
 float r=max(sqrt(max(0.,1.-p.x*p.x)),.05),k=mix(1.,sqrt(max(0.,1.-q*q))/r,shut);
 float w=uS.x*mix(1.,1.26,shut),h=mix(uS.y*o,uS.x*.27,shut),y=mix(p.y*w+sign(p.y)*max(0.,h-w),p.y*k*h,shut),z=p.z*k*mix(uS.z,uS.x*.36,shut);
 float cut=min(1.,abs(uE.y)*1.3)*(1.-shut);y=min(y,h*(1.02-.62*cut+uE.y*uE.z*p.x*.80));
 y+=shut*uE.x*uS.x*(.52-1.25*p.x*p.x)*.92;
 vL=vec3(p.x,h>0.?y/h:0.,p.z);vN=normalize(mat3(uM)*vec3(p.x*mix(1.,q,shut)/w,p.y*k/h,max(p.z*k,.0)/max(z>0.?z/max(p.z*k,.001):uS.z,.001)));
 vec4 W=uM*vec4(p.x*w,y,z,1.);vW=W.xyz;gl_Position=uVP*W;}`;
  const EYE_F = `precision highp float;uniform vec3 uEye;uniform float uInk;varying vec3 vL,vN,vW;${LIGHT}
void main(){vec3 N=normalize(vN),V=normalize(uEye-vW),L=normalize(KEY),H=normalize(L+V);
 vec3 white=vec3(1.,.99,.97)*(sky(N)*1.05+KEYC*max(dot(N,L)*.6+.25,0.)*.78),ink=vec3(.010)*(sky(N)+KEYC*max(dot(N,L),0.))+KEYC*pow(max(dot(N,H),0.),40.)*.10;
 vec3 col=mix(white,ink,uInk);
 gl_FragColor=vec4(film(col),1.);}`;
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

  /** A surface from at(u, v), both 0..1. col(u, v) paints it; with sharp every square has one colour, like threads. out: a point it looks away from. */
  function sheet(n, m, at, col, sharp, out) {
    const e = 2e-3, grid = [], V = new Float32Array((sharp ? n * m * 4 : (n + 1) * (m + 1)) * 15), ix = []; let k = 0;
    const spot = (i, j) => grid[i * (m + 1) + j] || (grid[i * (m + 1) + j] = ((u, v) => { const p = at(u, v), N = norm(cross(sub(at(u + e, v), at(u - e, v)), sub(at(u, v + e), at(u, v - e)))), s = out && dot(N, sub(p, out(u, v))) < 0 ? -1 : 1; return [p[0], p[1], p[2], N[0] * s, N[1] * s, N[2] * s]; })(i / n, j / m));
    const put = (i, j, c) => { V.set(spot(i, j), k * 15); V.set(c, k * 15 + 6); return k++; };
    if (sharp) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const c = col((i + .5) / n, (j + .5) / m); if (!c) continue; const b = put(i, j, c); put(i + 1, j, c); put(i, j + 1, c); put(i + 1, j + 1, c); ix.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    else { for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) put(i, j, col(i / n, j / m)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = i * (m + 1) + j; ix.push(p, p + m + 1, p + m + 2, p, p + m + 2, p + 1); } }
    return { v: V.slice(0, k * 15), i: new Uint16Array(ix), stride: 15 };
  }
  /** Remembers what f gave: a line is asked for the same places again and again. */
  const memo2 = (f) => { const m = new Map(); return (a, b) => { const k = a + ' ' + b; let v = m.get(k); if (!v) m.set(k, v = f(a, b)); return v; }; };
  const memo = (f) => { const m = new Map(); return (t) => { let v = m.get(t); if (!v) m.set(t, v = f(t)); return v; }; };
  /** A band along a line: at(u) → { p: its middle, x: across, y: outwards, w, h: half its width and thickness }. */
  function band(n, m, at, col, sharp) {
    const pow1 = (v, k) => Math.sign(v) * pow(abs(v), k); at = memo(at);
    return sheet(n, m, (u, v) => { const a = v * 2 * PI, q = at(u), c = pow1(cos(a), .55) * q.w, s = pow1(sin(a), .8) * q.h; return [0, 1, 2].map((k) => q.p[k] + q.x[k] * c + q.y[k] * s); }, (u, v) => col(u, cos(v * 2 * PI), sin(v * 2 * PI)), sharp, (u) => at(u).p);
  }
  /** A furry tube along a line: at(t) → { p: its middle, y: which way it goes, w, h: half its width (x) and depth (z) }. color(t, c, z): c across, z to the front. */
  function tube(n, m, at0, o) {
    const V = [], ix = [];
    for (let i = 0; i <= n; i++) {
      const t = sin(i / n * PI / 2), q = at0(t), x = norm(cross(q.y, [0, 0, 1])), z = cross(x, q.y), q2 = at0(max(0, t - .02)), q3 = at0(min(1, t + .02)), dw = clamp((q3.w - q2.w) / max(.001, Math.hypot(...sub(q3.p, q2.p))), -4, 4);
      for (let j = 0; j <= m; j++) {
        const a = j / m * 2 * PI, c = cos(a), s = sin(a), h = max(q.h, .001), w = max(q.w, .001), N = norm([0, 1, 2].map((k) => x[k] * c * h + z[k] * s * w - q.y[k] * dw * (h + w) * .5));
        V.push(...[0, 1, 2].map((k) => q.p[k] + x[k] * c * q.w + z[k] * s * q.h), ...N, ...o.color(t, c, s), ...[0, 1, 2].map((k) => q.y[k] * .5 + (noise(i * .7, j * .9, k * 5) - .5) * .6), j / m * o.uv * .5, t * o.uv * .7, .8 + .35 * noise(i * .8, j * .8, 2));
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = i * (m + 1) + j; ix.push(p, p + m + 1, p + m + 2, p, p + m + 2, p + 1); }
    return { v: new Float32Array(V), i: new Uint16Array(ix), stride: 15 };
  }
  /** Several pieces in one: [[piece, matrix, colour], ...]. */
  function join(list) {
    let n = 0, k = 0; for (const [g] of list) { n += g.v.length; k += g.i.length; } const V = new Float32Array(n), ix = new Uint16Array(k); n = k = 0;
    for (const [g, m = I(), c] of list) {
      const b = n / 15; V.set(g.v, n);
      for (let i = n; i < n + g.v.length; i += 15) { const p = at(m, [V[i], V[i + 1], V[i + 2]]), x = V[i + 3], y = V[i + 4], z = V[i + 5], N = norm([m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z]); V.set([...p, ...N], i); if (c) { V[i + 6] *= c[0]; V[i + 7] *= c[1]; V[i + 8] *= c[2]; } }
      for (let i = 0; i < g.i.length; i++) ix[k + i] = g.i[i] + b; n += g.v.length; k += g.i.length;
    }
    return { v: V, i: ix, stride: 15 };
  }

  // ---------- the pets ----------
  // Nine soft plain shapes in long thick fur that swings with every movement, each with two eyes and nothing else: no mouth, no ears, no arms, no legs. All they
  // do they do with the whole body and the eyes: they hop, lean, turn, get flat and get tall. Each keeps its name from the app and
  // has its own colour and its own shape.
  // a: its colour, b: lighter, t: deeper. body(d): how far its skin is from the middle in direction d;
  // bare: the same under a hat; hull: the same with its gaps closed, for what it wears; ink: dark eyes.
  // eye: [how far apart, how high], chin: how high the lower end of its face is (what it wears and holds goes by it).
  /** Balls [x, y, z, radius] that melt into each other; k: how softly. */
  const blob = (balls, k) => (d) => {
    let r = 0;
    for (const [x, y, z, R] of balls) { const b = d[0] * x + d[1] * y + d[2] * z, q = R * R - x * x - y * y - z * z + b * b, t = b + (q > 0 ? sqrt(q) : q * 5), h = max(0, k - abs(r - t)) / k; r = max(r, t) + h * h * k * .25; }
    return r;
  };
  /** A round one: half its width, height and depth; flat: how much its bottom is pressed in, egg: how much narrower it gets towards the top. */
  const round = (x, y, z, flat = .05, egg = 0) => (d) => { const w = 1 - egg * d[1]; return (1 - flat * smooth(-.70, -1, d[1])) / sqrt((d[0] / (x * w)) ** 2 + (d[1] / y) ** 2 + (d[2] / (z * w)) ** 2); };
  /** A cushion cut to a flat shape: its corners, how round they are, half its depth, how much it bulges (2: like a ball, 4: flat). */
  const pillow = (pts, soft, deep, puff = 2.5) => {
    const n = 360, far = (x, y) => {
      let m = 9, s = 1;
      pts.forEach(([ax, ay], i) => { const [bx, by] = pts[(i || pts.length) - 1], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), a = y >= ay, b = y < by, c = ex * wy > ey * wx; m = min(m, Math.hypot(wx - ex * t, wy - ey * t)); if ((a && b && c) || (!a && !b && !c)) s = -s; });
      return s * m;
    };
    const raw = Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, x = sin(a), y = cos(a); let lo = 0, hi = 1.6; for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (far(x * m, y * m) > soft) hi = m; else lo = m; } return lo; });
    const R = raw.map((_, i) => [1, 2, 3, 4, 3, 2, 1].reduce((v, w, k) => v + w * raw[(i + k - 3 + n) % n], 0) / 16);
    return (d) => { const k = (Math.atan2(d[0], d[1]) / (2 * PI) + 1) % 1 * n, i = Math.floor(k) % n; return pow(pow(Math.hypot(d[0], d[1]) / mix(R[i], R[(i + 1) % n], k - Math.floor(k)), puff) + pow(abs(d[2]) / deep, puff), -1 / puff); };
  };
  /** Corners in a ring, the first one at the top (turned by turn); in: every second one is only so far out (a star). */
  const corners = (n, r, turn = 0, inner = 0) => Array.from({ length: inner ? n * 2 : n }, (_, i) => { const a = turn + i / (inner ? n * 2 : n) * 2 * PI, q = inner && i % 2 ? inner : r; return [sin(a) * q, cos(a) * q]; });
  const petals = (n, far, R, z = -.03) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * 2 * PI; return [sin(a) * far, cos(a) * far, z, R]; });
  const puffs = [[0, -.05, 0, .43], [-.36, -.17, 0, .245], [.36, -.17, 0, .245], [-.275, .165, 0, .245], [.275, .165, 0, .245], [-.15, -.245, .02, .235], [.15, -.245, .02, .235], [0, .10, -.28, .27], [0, 0, .06, .425]];
  /** A heart: the groove between its two halves runs out softly towards the face. */
  const heart = (() => { const f = pillow([[0, -.30], [.265, .115], [.19, .20], [0, .06], [-.19, .20], [-.265, .115]], .275, .48, 2.1); return (d) => { let r = 0, w = 0; const e = .05 + .24 * max(0, d[2]); for (let i = -3; i <= 3; i++) { const k = 4 - abs(i); r += k * f(norm([d[0] + e * i / 3, d[1], d[2]])); w += k; } return r / w; }; })();
  /** A drop: balls that get smaller towards the tip, up to there. */
  const drop = (tip) => blob(Array.from({ length: 13 }, (_, i) => { const t = i / 12 * tip; return [0, -.10 + .56 * t, 0, .455 * (1 - t) + .115 * t - .012 * sin(PI * t)]; }), .05);
  const RIBS = [.80, 1.45, 2.12, 2.80], rib = (d) => { const a = abs(Math.atan2(d[0], d[2])); return max(...RIBS.map((r) => 1 - min(1, abs(a - r) / .30))) * smooth(1, .72, abs(d[1])); };
  /** A shape with its gaps closed by a simpler one inside it. */
  const filled = (a, b) => (d) => max(a(d), b(d));
  const PETS = {
    koko: { name: 'Koko', kind: 'orange', a: '#ff6200', b: '#ffa850', t: '#ff4600', size: 1, eye: [.125, .05], chin: -.115, body: round(.535, .530, .52, .05) },
    zozo: { name: 'Zozo', kind: 'purple', a: '#8a2eff', b: '#ab75ff', t: '#7418ff', size: 1, eye: [.115, -.055], chin: -.220, body: pillow([[-.33, -.24], [.33, -.24], [0, .27]], .33, .50, 2.15), bare: pillow([[-.33, -.24], [.33, -.24], [.10, .12], [-.10, .12]], .33, .50, 2.15) },
    mintu: { name: 'Mintu', kind: 'mint', a: '#00d69a', b: '#5cf0c8', t: '#00c48c', size: 1, eye: [.130, .04], chin: -.125, body: pillow([[-.27, 0], [.27, 0], [.27, .01], [-.27, .01]], .375, .46, 2.15) },
    sunny: { name: 'Sunny', kind: 'yellow', a: '#ffc400', b: '#ffe14d', t: '#ff8a00', top: 'petals', size: .98, eye: [.111, .05], chin: -.115, body: blob([[0, 0, .03, .44], ...petals(6, .345, .255, 0)], .10), hull: filled(blob([[0, 0, .03, .44], ...petals(6, .345, .255, 0)], .10), round(.555, .555, .49, 0)) },
    rosy: { name: 'Rosy', kind: 'pink', a: '#ff3096', b: '#ff8cc6', t: '#ff1c84', size: 1, eye: [.120, .04], chin: -.125, body: heart, hull: filled(heart, round(.42, .47, .46, 0)) },
    lavi: { name: 'Lavi', kind: 'lavender', a: '#b765ff', b: '#d5a8ff', t: '#a44aff', size: 1, eye: [.118, -.10], chin: -.265, body: drop(1), bare: drop(.45) },
    bubu: { name: 'Bubu', kind: 'blue', a: '#0062ff', b: '#4fa0ff', t: '#0050ff', size: 1, eye: [.122, .02], chin: -.145, body: pillow(corners(5, .345, 0), .255, .49, 2.2) },
    pumpum: { name: 'Pumpum', kind: 'coral', a: '#ff2a1a', b: '#ff806a', t: '#ff1c20', top: 'stem', size: 1, eye: [.122, .035], chin: -.130, body: pillow(corners(6, .335, 0), .285, .50, 2.2) },
    puffy: { name: 'Puffy', kind: 'white', a: '#cfc9e4', b: '#dfdaf0', t: '#bdb3dc', top: 'cloud', ink: 1, size: 1, eye: [.104, -.005], chin: -.170, body: blob([...puffs, [.03, .325, 0, .235]], .07), bare: blob([...puffs, [0, .22, 0, .26]], .07), hull: filled(blob(puffs, .07), round(.52, .47, .48, .06)) },
  };
  Object.keys(PETS).forEach((id) => { PETS[id].id = id; });
  // The colours a pet can get in its room; the app's own colour goes with them (brand/Theme.kt ChatTint, the web's tints.js). It
  // comes with what the pet wears ({ color: 'blue' }), so it is right wherever the pet is drawn. suit: the pet whose bow and cap go with it.
  const COLORS = {
    black: { a: '#24212c', b: '#4a4656', t: '#16141c', suit: 'puffy' }, brown: { a: '#8f4f22', b: '#c08552', t: '#74390f', suit: 'zozo' },
    red: { a: '#ff2a1a', b: '#ff806a', t: '#ff1c20', suit: 'pumpum' }, orange: { a: '#ff6200', b: '#ffa850', t: '#ff4600', suit: 'koko' },
    amber: { a: '#ff9400', b: '#ffc257', t: '#ff7600', suit: 'koko' }, gold: { a: '#ffc400', b: '#ffe14d', t: '#ff9d00', suit: 'sunny' },
    green: { a: '#0fc24a', b: '#6fe596', t: '#00a83a', suit: 'puffy' }, teal: { a: '#00bda6', b: '#5ce6d6', t: '#00a692', suit: 'mintu' },
    blue: { a: '#0062ff', b: '#4fa0ff', t: '#0050ff', suit: 'bubu' }, violet: { a: '#8a2eff', b: '#ab75ff', t: '#7418ff', suit: 'zozo' },
    rose: { a: '#ff3096', b: '#ff8cc6', t: '#ff1c84', suit: 'rosy' }, graphite: { a: '#7b7e88', b: '#a9acb5', t: '#666973', suit: 'puffy' },
  };
  const painted = (ch, w) => { const c = COLORS[(w || {}).color]; return c ? { ...ch, a: c.a, b: c.b, t: c.t, suit: c.suit, ink: 0 } : ch; };

  // ---------- things to wear ----------
  // Our own designs. They are built on the head's own skin, so each fits all nine pets; under them the fur lies flat.
  // slot: one thing on the head, one on the face, one round the neck and one round the waist can be worn together.
  // flat(d): how flat (0..1) the fur lies in direction d.  make(x): what is drawn; x knows this pet's shape and colours.
  // The colours that suit each pet: its bow, its cap.
  const SUIT = { koko: ['#2f6fe0', '#fff3d6'], zozo: ['#ffc23d', '#fff6dc'], mintu: ['#ff5f8f', '#fff0f4'], sunny: ['#e2483d', '#fff3d6'], rosy: ['#6a4be0', '#f3edff'], lavi: ['#ff7fae', '#fff2f6'], bubu: ['#ff8a2a', '#fff1dc'], pumpum: ['#1f9e94', '#e9fffb'], puffy: ['#e2483d', '#fff3ec'] };
  // The cloths are the Zomi's own, stripe by stripe in their true order: [how wide, colour, what is woven into it]. The thinnest
  // threads are a little wider here than on the loom, or a small pet would not show them.
  const YARN = { red: '#ad1424', dark: '#5e0a12', green: '#0c6a35', gold: '#e3b83a', olive: '#b9a838', black: '#15110f', white: '#fbf6ea', pink: '#f0389c', blue: '#3b45c4', wine: '#7c1a2c', lime: '#8fc25a' };
  const both = (half, mid) => [...half, ...mid, ...half.slice().reverse()];
  const PUANLAISAN = both([[.05, 'white'], [.024, 'gold'], [.024, 'black'], [.030, 'white', 'dots'], [.135, 'green'], [.024, 'gold'], [.195, 'red'], [.022, 'gold']], [[.064, 'white', 'boxes']]);
  const LAISAN_END = both([[.15, 'green'], [.03, 'gold'], [.24, 'red'], [.024, 'gold']], [[.075, 'white']]);
  const TRIO = [[.072, 'green'], [.115, 'red'], [.072, 'green']], PAIR = [[.042, 'olive'], [.078, 'black'], [.044, 'white'], [.078, 'black'], [.046, 'olive']];
  const PUANDUM = [...PAIR, ...TRIO, [.19, 'black'], ...TRIO, ...PAIR, ...TRIO];
  const WINE = [[.060, 'wine'], [.036, 'black']], ZIG = [.085, 'white', 'zigzag'];
  const PUAN = [[.13, 'black'], ZIG, ...WINE, ...WINE, WINE[0], ZIG, WINE[0], [.022, 'lime'], WINE[1], [.022, 'lime'], WINE[0], ZIG, ...WINE, ...WINE, WINE[0], ZIG, [.13, 'black']];
  /** A cloth ready to lay on a surface: m squares across, every stripe begins and ends on the edge of one. at(v): how far across the edge v is; col(u, v, i): the colour there, i: which square along it is. */
  function weave(list, cells) {
    const all = list.reduce((n, q) => n + q[0], 0), edge = [0], of = []; let p = 0;
    for (const [w, c, how] of list) { const n = max(how === 'zigzag' ? 3 : 1, Math.round(w / all * cells)); for (let k = 1; k <= n; k++) { edge.push((p + w * k / n) / all); of.push([lin(YARN[c]), how, k - 1]); } p += w; }
    const m = of.length, dark = lin(YARN.dark), zig = ['blue', 'pink', 'green'].map((c) => lin(YARN[c]));
    return { m, at: (v) => { const j = clamp(v, 0, 1) * m, k = min(m - 1, Math.floor(j)); return edge[k] + (edge[k + 1] - edge[k]) * (j - k); },
      col: (u, v, i = 0) => {
        const [c, how, row] = of[min(m - 1, Math.floor(v * m))]; let q = c;
        if (how === 'dots' && i % 2) q = dark;
        if (how === 'zigzag') { const part = Math.floor(i / 12) % 4; if (part < 3 && row === [0, 1, 2, 1][i % 4]) q = zig[part]; }
        const k = .91 + .18 * noise(u * 120, v * 34, 3); return [q[0] * k, q[1] * k, q[2] * k];
      }, mid: (() => { let a = 0; for (const [w, , how] of list) { if (how === 'boxes') return [a / all, (a + w) / all]; a += w; } return [0, 0]; })() };
  }
  /** What is woven into the white thread in the middle of a Puanlaisan: three small boxes, then a zigzag from pink to green. Row 0..2, square i along it; nothing where the white shows. */
  const BOXES = { g: lin('#0f6b38'), k: lin(YARN.black), p: lin(YARN.pink), d: lin('#b01676'), v: lin('#4a2a86') };
  const boxes = (row, i) => { const k = i % 64; if (k < 18) { const pink = k > 5 && k < 12, x = (k + row) % 2; return k % 6 === 5 ? 0 : pink ? (x ? BOXES.p : BOXES.d) : x ? BOXES.g : BOXES.k; } if (k < 24 || k > 55 || row !== [0, 1, 2, 1][k % 4]) return 0; return k < 35 ? BOXES.p : k < 46 ? BOXES.v : BOXES.g; };
  /** The outside of a band from one edge over the top to the other, evenly by its length: t → [across, outwards]. thick: how thick it is for its width. */
  const over = (thick) => { const P = []; let len = 0; for (let i = 0; i <= 160; i++) { const a = -.5 + (PI + 1) * i / 160, c = Math.sign(cos(a)) * pow(abs(cos(a)), .55), q = Math.sign(sin(a)) * pow(abs(sin(a)), .8); if (i) len += Math.hypot(c - P[i - 1][0], (q - P[i - 1][1]) * thick); P.push([c, q, len]); } return memo((t) => { const l = clamp(t, 0, 1) * len; let i = 1; while (i < 160 && P[i][2] < l) i++; const a = P[i - 1], b = P[i], k = (l - a[2]) / (b[2] - a[2] || 1); return [mix(a[0], b[0], k), mix(a[1], b[1], k)]; }); };
  const angle = (d, c) => Math.acos(clamp(dot(d, c), -1, 1)), near = (d, c, r, soft = .10) => smooth(r + soft, r, angle(d, c));
  /** A line round a pet, level like a belt and a little tilted: y + k·z is the same all the way round, and it crosses the front y0 high.
   * d(t): t 0 in front, .25 at the pet's left, .5 behind, evenly by its length; side(d): how far d is above it, off(d): how far from it;
   * down(y1): from the line (v 0) down to the height y1 (v 1), at the angle az from the front. */
  const belt = (shape, sz, k, y0) => {
    const N = 90, a = norm([0, 1, k]), dir = (az, e) => [sin(az) * cos(e), sin(e), cos(az) * cos(e)];
    const find = (az, f) => { let lo = -1.5, hi = 1.5; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (f(shape(dir(az, m))) > 0) hi = m; else lo = m; } return (lo + hi) / 2; };
    const h = dot(a, shape(dir(0, find(0, (p) => p[1] - y0 * sz)))), E = [], L = [0];
    for (let i = 0, q; i <= N; i++) { const az = i / N * PI, e = find(az, (p) => dot(a, p) - h), p = shape(dir(az, e)); if (i) L.push(L[i - 1] + Math.hypot(...sub(p, q))); E.push(e); q = p; }
    const of = (list, az) => { const u = abs(((az / PI + 1) % 2 + 2) % 2 - 1) * N, i = min(N - 1, Math.floor(u)); return mix(list[i], list[i + 1], u - i); }, side = (d) => (dot(a, shape(d)) - h) / (.55 * sz);
    return { side, off: (d) => abs(side(d)),
      d: (t) => { const s = (t % 1 + 1) % 1, l = min(s, 1 - s) * 2 * L[N]; let i = 0, j = N; while (j - i > 1) { const m = (i + j) >> 1; if (L[m] <= l) i = m; else j = m; } const az = (i + (l - L[i]) / (L[j] - L[i] || 1)) / N * PI; return dir(s < .5 ? az : -az, of(E, az)); },
      down: (y1) => { const F = E.map((_, i) => find(i / N * PI, (p) => p[1] - y1 * sz)); return (az, v) => dir(az, Math.asin(clamp(mix(sin(of(E, az)), sin(of(F, az)), v), -.995, .995))); } };
  };
  /** The cone round the way up: where the edge of a cap lies. */
  const ring = (axis, cut) => { const a = norm(axis), f = norm([-a[0] * a[2], -a[1] * a[2], 1 - a[2] * a[2]]), r = cross(a, f), s = sqrt(1 - cut * cut); return { d: (t) => { const c = cos(t * 2 * PI) * s, k = sin(t * 2 * PI) * s; return [0, 1, 2].map((i) => a[i] * cut + f[i] * c + r[i] * k); } }; };
  const TOP = norm([0, .975, .22]), SIDE = norm([.50, .82, .36]), BEAD = [ball(3, .027), ball(3, .025, .028, .025), ball(3, .028, .024, .028)];
  const gold = lin('#f0b52e');
  /** Two loops, a knot and (tails) two ends, about .4 wide, looking to +z. */
  function ribbonBow(a, b, tails) {
    const loop = (s) => skin(16, (d) => { const t = (d[0] * s + 1) / 2, w = .030 + .092 * smooth(0, .8, t); return [s * (.012 + .185 * t), d[1] * w * (1 + .10 * sin(t * 5)) + .030 * t, d[2] * (.020 + .042 * smooth(0, .6, t)) + .030 * sin(t * PI) + .010 * sin(d[1] * 8 + 1) * (1 - t)]; }, { color: (d) => mixc(a, mixc(a, lin('#1a1016'), .5), smooth(.35, -.9, d[0] * s) * .55 + .25 * smooth(.5, 0, abs(d[1])) * smooth(.2, -.6, d[0] * s)) });
    const end = (s) => band(8, 14, (u) => ({ p: [s * (.018 + .085 * u), -.02 - .15 * u, .012 + .018 * sin(u * 5)], x: norm([1, .38 * s, 0]), y: [0, 0, 1], w: .028 + .026 * u, h: .009 }), () => a);
    return join([...[1, -1].map((s) => [loop(s)]), ...(tails ? [1, -1].map((s) => [end(s)]) : []), [skin(10, (d) => [d[0] * .036, d[1] * .044, d[2] * .034 + .036]), I(), b]]);
  }
  /** Five petals and a heart, about 2r wide, looking to +z. */
  function blossom(r, petal, tip, heart, n = 5) {
    const one = skin(9, (d) => { const t = (d[1] + 1) / 2, w = pow(smooth(-.12, .62, t), .8) * (1 - .22 * smooth(.72, 1, t) * smooth(.45, 0, abs(d[0]))); return [d[0] * r * .50 * w, r * (.06 + .96 * t - .10 * smooth(.8, 1, t) * smooth(.35, 0, abs(d[0]))), d[2] * r * .05 + r * (.06 + .34 * pow(t, 1.6)) - r * .16 * d[0] * d[0] + r * .05 * smooth(.3, 0, abs(d[0])) * -1]; }, { color: (d) => mixc(mixc(tip, petal, smooth(-.75, .15, d[1])), tip, .35 * smooth(.16, .02, abs(d[0])) * smooth(.75, 0, d[1])) });
    return join([...Array.from({ length: n }, (_, i) => [one, RZ(i / n * 2 * PI)]), [skin(8, (d) => [d[0] * r * .19, d[1] * r * .19, d[2] * r * .16 + r * .16]), I(), heart], ...Array.from({ length: 6 }, (_, i) => [ball(4, r * .055), chain(RZ(i / 6 * 2 * PI), T(0, r * .20, r * .27)), mixc(heart, lin('#ffffff'), .45)])]);
  }
  const leaf = (l, c) => skin(6, (d) => { const t = (d[1] + 1) / 2; return [d[0] * l * .24 * sin(PI * pow(t, .8)) , l * t, d[2] * l * .03 + l * .16 * sin(t * PI) - abs(d[0]) * l * -.05]; }, { color: (d) => mixc(c, lin('#ffffff'), .16 * smooth(.25, 0, abs(d[0]))) });
  const STRINGS = ['string0', 'string1', 'string2'];
  const WEAR = {
    scarf: { slot: 'neck', flat: (d, w) => .93 * smooth(.30, .17, w.way('neck').off(d)), make: (x) => {
      // A Puanlaisan wrapped round, with soft folds along it.
      const L = x.line(x.way('neck'), x.out(.055), (t) => .106 + .009 * sin(t * 37.7), (t) => .050 + .006 * sin(t * 62.8 + 1)), W = weave(PUANLAISAN, 34), O = over(.46), n = 200;
      const lay = (u, t, up = 0) => { const q = L(u), [c, s] = O(t), w = s > 0 ? .012 * sin(c * 5.2 + 1.6 * sin(u * 12.566) + .6) + .010 * (noise(4.2 * cos(u * 2 * PI) + 9, 4.2 * sin(u * 2 * PI) + 9, c * 3) - .5) : 0; return [0, 1, 2].map((k) => q.p[k] + q.x[k] * c * q.w + q.y[k] * (s * q.h + w + up)); }, inside = (u) => L(u).p;
      const fold = sheet(n, W.m, (u, v) => lay(u, W.at(v)), (u, v) => W.col(u, v, Math.floor(u * n)), true, inside), sewn = sheet(640, 3, (u, v) => lay(u, mix(W.mid[0], W.mid[1], .06 + .88 * v), .0022), (u, v) => boxes(Math.floor(v * 3), Math.floor(u * 640)), true, inside);
      const k = x.spot(x.front(x.neck + .02, .17), x.out(.10)(0)), [white, red, green] = ['white', 'red', 'green'].map((c) => lin(YARN[c])), E = weave(LAISAN_END, 14), navy = lin('#1d2260'), pink = lin(YARN.pink), eo = over(.3), R = 46;
      // The two ends: the stripes run down to the fringe, five zigzag threads cross them.
      const end = (s, len, z) => {
        const at = memo((u) => ({ p: [k.p[0] + s * (.015 + .070 * u), k.p[1] - .02 - len * u, k.p[2] + z + .014 * sin(u * 6 + s)], x: norm([1, .20 * s, .10 * s]), y: norm([-.10 * s, 0, 1]), w: .040 + .030 * smooth(0, .5, u), h: .017 }));
        const face = (side) => sheet(R, E.m, (u, v) => { const q = at(u), [c, o] = eo(E.at(v)); return [0, 1, 2].map((i) => q.p[i] + q.x[i] * c * q.w + q.y[i] * o * q.h * side); }, (u, v) => { const i = Math.floor(u * R) - 27, j = Math.floor(v * E.m), row = i >> 1; return i >= 0 && row < 5 && (i & 1) === (j & 1) ? (row & 1 ? pink : navy) : E.col(u * .3, v, i); }, true, (u) => at(u).p);
        return [[face(1)], [face(-1)], ...Array.from({ length: 13 }, (_, j) => { const i = j - 6, l = .024 + .005 * (j * 7 % 3); return [skin(3, (d) => [d[0] * .0046, Math.sign(d[1]) * pow(abs(d[1]), .6) * l, d[2] * .0046]), T(k.p[0] + s * .087 + i * .0102, k.p[1] - .014 - l - len - .20 * s * i * .0102, k.p[2] + z + .014 * sin(6 + s)), i ? (abs(i) > 4 ? green : abs(i) > 1 ? red : white) : white]; })];
      };
      return [{ g: fold, gloss: .03 }, { g: sewn, gloss: .03 }, { g: sheet(26, E.m, (u, v) => { const t = .004 + .992 * E.at(v), a = u * 2 * PI, r = pow(sin(t * PI), .62) * (1 + .07 * sin(t * 15 + a)); return [cos(t * PI) * .098, r * cos(a) * .080, r * sin(a) * .070]; }, (u, v) => E.col(u, v), true, () => [0, 0, 0]), m: chain(k.m, RZ(-.3)), gloss: .03 }, { g: join(end(1, x.out(.185, -.035)(0), .016)), gloss: .03, sway: [k.p, 1] }, { g: join(end(-1, x.out(.140, -.030)(0), .040)), gloss: .03, sway: [k.p, .7] }];
    } },
    bow: { slot: 'head', flat: (d, w) => .94 * near(d, w.side, .26, .16), make: (x) => { const k = x.spot(x.side, .100, 1.3); return [{ g: ribbonBow(x.suit[0], mixc(x.suit[0], x.suit[1], .25), true), m: chain(k.m, RZ(-.42), S(1.22 * x.sz)), gloss: .38 }]; } },
    bowtie: { slot: 'neck', flat: (d, w) => .95 * near([d[0] * .72, d[1], d[2]], w.front(w.neck), .16, .16), make: (x) => { const k = x.spot(x.front(x.neck), x.out(.085)(0)); return [{ g: ribbonBow(x.suit[0], x.suit[1], false), m: chain(k.m, RX(-.22), S(1.16 * x.sz)), gloss: .30 }]; } },
    flower: { slot: 'head', flat: (d, w) => .94 * near(d, w.side, .24, .16), make: (x) => {
      const k = x.spot(x.side, .100, 1.4), white = x.ch.id === 'puffy' && !x.ch.suit, c = white ? ['#ff5f8f', '#ffd0e0', '#ffcf4a'] : ['#fffdf8', '#ff8fb0', '#ffc021'];
      return [{ g: join([...[2.5, 3.9, .5].map((a) => [leaf(.24, lin(a > 1 && a < 3 ? '#2f9d5b' : '#48b06a')), chain(RZ(a), RX(.22), T(0, .07, -.012))]), [blossom(.165, lin(c[0]), lin(c[1]), lin(c[2])), T(0, 0, .012)]]), m: chain(k.m, RZ(.35), S(1.10 * x.sz)), gloss: .16 }];
    } },
    beanie: { slot: 'head', hat: .30, flat: (d) => .97 * near(d, TOP, .66, .12), make: (x) => {
      const R = .64, r = ring(TOP, cos(R)), main = x.suit[0], light = x.suit[1], f = r.d(0), up = TOP, e1 = norm(sub(f, up.map((v) => v * dot(f, up)))), e2 = cross(up, e1);
      const dir = (th, a) => { const c = cos(a) * sin(th), s = sin(a) * sin(th); return [0, 1, 2].map((i) => up[i] * cos(th) + e1[i] * c + e2[i] * s); };
      const rim = (a) => Math.hypot(...x.at(dir(R, a), 0)), flat2 = 1.7 * max(0, (rim(0) + rim(1.57) + rim(3.14) + rim(4.71)) / 4 - Math.hypot(...x.at(up, 0)));
      const dome = sheet(72, 16, (u, v) => { const th = R * v; return x.at(dir(th, u * 2 * PI), .085 + (.085 + flat2) * (1 - v * v) + .008 * abs(sin(u * 2 * PI * 14))); }, (u, v) => (v > .52 && v < .70 ? (Math.floor(u * 36) % 2 === (v > .61 ? 1 : 0) ? light : mixc(main, lin('#000000'), .15)) : main), true, () => [0, .2, 0]);
      const L = x.line(r, .088, () => .066, (t) => .040 + .008 * abs(sin(t * 2 * PI * 18)));
      return [{ g: dome, gloss: .03 }, { g: band(108, 12, L, () => light), gloss: .03 }, { fur: 'pom', len: .10, r: .1, at: x.at(up, .225 + flat2), g: (q) => skin(q.limb, (d) => [d[0] * .092, d[1] * .092, d[2] * .092], { color: () => light, len: () => 1, comb: (d) => [d[0] * .2, .1, d[2] * .2], uv: .7 }) }];
    } },
    wreath: { slot: 'head', flat: (d, w) => .93 * smooth(.26, .14, w.way('brow').off(d)), make: (x) => {
      const BROW = x.way('brow');
      const list = [], n = 13, P = [['#fffdf8', '#ffb3c8', '#ffc021'], ['#ff7fa6', '#ffd9e5', '#ffd75e'], ['#ffd34d', '#fff0b8', '#e8791e'], ['#b48cf2', '#eadcff', '#ffd75e']].map((c) => blossom(1, ...c.map(lin))), green = ['#5cbf6a', '#2f9d5b'].map((c) => leaf(.135, lin(c)));
      for (let i = 0; i < n; i++) { const t = i / n, d = BROW.d(t), k = x.spot(d, .055, .55 * max(0, d[2])), s = i % 3 === 1 ? .092 : .118; list.push([P[[0, 1, 2, 0, 3, 1, 0, 2, 3, 0, 1, 2, 3][i]], chain(k.m, RZ(i * 1.3), T(0, 0, .022), S(s))]); for (const g of [1, -1]) { const q = x.spot(BROW.d(t + g * .026), .04, .3 * max(0, d[2])); list.push([green[i % 2], chain(q.m, RZ(-g * (1.35 + .5 * (i % 2))), RX(.35))]); } }
      return [{ g: join([[band(90, 8, x.line(BROW, .030, () => .013, () => .013), () => lin('#2c7a46'))], ...list]), gloss: .14 }];
    } },
    headband: { slot: 'head', flat: (d, w) => .95 * smooth(.20, .09, w.way('brow').off(d)), make: (x) => {
      // The woven band of the Zomi blouse: diamonds in black, green and red on white, a black zigzag above and below.
      const n = 420, H = 26, L = x.line(x.way('brow'), .050, () => .062, () => .022), O = over(.33), [white, gold, black, green, red] = ['white', 'gold', 'black', 'green', 'red'].map((c) => lin(YARN[c])), five = [black, black, black, black, black, green, green, green, red, red];
      const col = (i, r) => {
        const e = min(r, H - 1 - r); if (e === 0) return black; if (e === 1 || e === 6) return gold; if (e < 6) return abs([0, 1, 2, 3, 2, 1][i % 6] - (e - 2)) < 1 ? black : white;
        const q = abs((i % 7 + .5) / 7 - .5) * 2 + abs(r - 12.5) / 6; return q > .98 ? white : q > .74 ? black : q < .22 ? mixc(five[Math.floor(i / 7) % 10], white, .35) : five[Math.floor(i / 7) % 10];
      };
      return [{ g: sheet(n, H, (u, v) => { const q = L(u), [c, s] = O(v); return [0, 1, 2].map((k) => q.p[k] + q.x[k] * c * q.w + q.y[k] * s * q.h); }, (u, v) => { const k = .93 + .14 * noise(u * 150, v * 26, 3); return col(Math.floor(u * n), Math.floor(v * H)).map((q) => q * k); }, true, (u) => L(u).p), gloss: .05 }];
    } },
    hat: { slot: 'head', hat: .26, flat: (d) => .97 * near(d, TOP, .40, .12), make: (x) => {
      // The men's white hat: tall and round, with a dark woven strip down the front.
      const R = .235, h = .245, n = 132, rows = 24, white = lin('#f7f4ec'), ink = lin(YARN.black), m = chain(x.hat(-.03), RZ(-.09), RX(.05), S(1.20 * x.sz));
      const strip = (i, k) => { const j = i < n / 2 ? i : i - n; return j < -4 || j > 3 ? 0 : j === -4 || j === 3 ? 1 : [0, 1, 2, 3, 4, 5, 4, 3, 2, 1][k % 10] === j + 3 || [5, 4, 3, 2, 1, 0, 1, 2, 3, 4][k % 10] === j + 3 ? 0 : 1; };
      const side = sheet(n, rows, (u, v) => { const a = u * 2 * PI, q = R * (1 + .025 * sin(v * PI)) + .003 * sin(a * 3 + v * 4); return [sin(a) * q, v * h, cos(a) * q]; }, (u, v) => { const c = strip(Math.floor(u * n), Math.floor(v * rows)) ? ink : white, k = .95 + .09 * noise(u * 90, v * 30, 1); return c.map((q) => q * k); }, true, () => [0, .1, 0]);
      return [{ g: join([[side], [torus(R - .001, .009, 64, 8), chain(T(0, h, 0), RX(PI / 2)), white], [skin(12, (d) => [d[0] * R, h + .004 + max(0, d[1]) * .022, d[2] * R]), I(), white]]), m, gloss: .04 }];
    } },
    crown: { slot: 'head', hat: .20, flat: (d) => .97 * near(d, TOP, .36, .12), make: (x) => {
      const n = 7, R = .205, wave = (u) => pow(abs(((u * n) % 1 + 1) % 1 * 2 - 1), 1.25), top = (u) => .075 + .125 * wave(u), wall = (r, s) => sheet(112, 6, (u, v) => { const a = u * 2 * PI, y = v * top(u), q = r + .035 * v * v; return [sin(a) * q, y, cos(a) * q]; }, () => gold, false, (u, v) => [sin(u * 2 * PI) * (r + s), v * .1, cos(u * 2 * PI) * (r + s)]);
      const hoop = (y, w) => [torus(R + .006, w, 56, 10), chain(T(0, y, 0), RX(PI / 2)), gold], gems = ['#e2384d', '#2f7be6', '#1fae6b'].map(lin);
      const m = chain(x.hat(.015, .05), RZ(.10), RX(.06), S(1.18 * x.sz));
      return [{ g: join([[wall(R, -.3)], [wall(R - .014, .3)], hoop(.004, .020), hoop(.058, .010), ...Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, q = R + .040; return [ball(8, .024), T(sin(a) * q, .216, cos(a) * q), gold]; })]), m, gloss: .92, glow: .06 },
        { g: join(Array.from({ length: n * 2 }, (_, i) => { const a = i / n * PI, q = R + .012; return [ball(7, i % 2 ? .014 : .023, i % 2 ? .014 : .023, .014), chain(RY(a), T(0, .031, q)), i % 2 ? lin('#fff6e0') : gems[i / 2 % 3]]; })), m, gloss: 1, glow: .10 },
        { g: skin(12, (d) => [d[0] * (R - .02), max(0, d[1]) * .12 + .02, d[2] * (R - .02)]), m, tint: lin('#a81f35'), gloss: .05 }];
    } },
    grad: { slot: 'head', hat: .14, flat: (d) => .97 * near(d, TOP, .38, .12), make: (x) => {
      const ink = lin('#2a2540'), m = chain(x.hat(0, .10), RZ(.12), RX(.16), S(1.22 * x.sz));
      const p = at(chain(m, T(.235, .165, .235)), [0, 0, 0]);
      return [{ g: join([[sheet(48, 5, (u, v) => { const a = u * 2 * PI, q = .205 - .012 * v; return [sin(a) * q, v * .14, cos(a) * q]; }, (u, v) => (v < .16 ? gold : ink), true, () => [0, .07, 0])], [box(8, .275, .013, .275, .010), chain(T(0, .150, 0), RY(PI / 4)), ink]]), m, gloss: .16 },
        { g: join([[ball(8, .026, .014, .026), T(0, .168, 0), gold], [band(16, 8, (u) => ({ p: [.235 * u, .170 + .004 * sin(u * 9), .235 * u], x: norm([1, 0, -1]), y: [0, 1, 0], w: .009, h: .006 }), () => gold)]]), m, gloss: .3 },
        { g: join([[band(10, 8, (u) => ({ p: [0, -.10 * u, 0], x: [1, 0, 0], y: [0, 0, 1], w: .009, h: .009 }), () => gold)], [ball(8, .020, .022, .020), T(0, -.105, 0), gold], [skin(10, (d) => { const t = (1 - d[1]) / 2; return [d[0] * (.016 + .018 * t) * (1 + .1 * sin(Math.atan2(d[0], d[2]) * 8)), -.125 - .085 * t, d[2] * (.016 + .018 * t)]; }), I(), gold]]), m: T(...p), gloss: .22, sway: [p, 1.6] }];
    } },
    phones: { slot: 'head', hat: .06, flat: (d) => .96 * max(smooth(.17, .09, abs(d[2] - .04)) * smooth(-.05, .25, d[1]), near([abs(d[0]), d[1], d[2]], norm([1, .06, .16]), .34, .14)), make: (x) => {
      const dark = lin('#2b2738'), c = x.suit[0], arc = (t) => { const a = (t - .5) * PI * .97; return [sin(a), cos(a) + .06, .04 + .12 * abs(sin(a))]; };
      const far = (t) => Math.hypot(...x.at(norm(arc(t)), .125)), most = max(...Array.from({ length: 31 }, (_, i) => far(.2 + .6 * i / 30))), go = (t) => { const d = norm(arc(t)), r = mix(most, far(t), smooth(.27, .47, abs(t - .5))); return [d[0] * r, d[1] * r, d[2] * r]; };
      const L = (t) => { const d = norm(arc(t)), a = go(t - .004), b = go(t + .004), t1 = norm(sub(b, a)), n = norm(cross(t1, cross(d, t1))); return { p: go(t), x: norm(cross(t1, n)), y: n, w: .046, h: .024 }; };
      const cup = (s) => { const k = x.spot(norm([s, .06, .16]), .085); return [[skin(14, (d) => [d[0] * .165, d[1] * .190, d[2] * .060]), k.m, dark], [skin(14, (d) => [d[0] * .135, d[1] * .158, d[2] * .075 + .040]), k.m, c], [torus(.078, .011, 32, 8), chain(k.m, T(0, 0, .112)), x.suit[1]]]; };
      return [{ g: join([[band(40, 12, L, (u) => (u > .22 && u < .78 ? c : dark), true)], ...cup(1), ...cup(-1)]), gloss: .5 }];
    } },
    shades: { slot: 'head', prop: 'shades', flat: (d, w) => .93 * smooth(.24, .10, w.way('brow').off(d)) * smooth(.35, .6, d[2]) },
    specs: { slot: 'face', prop: 'specs' },
    pendant: { slot: 'neck', flat: (d, w) => max(.92 * smooth(.15, .06, w.way('neck').off(d)), .95 * near(d, w.front(w.neck - .04), .20, .14)), make: (x) => {
      const k = x.spot(x.front(x.neck - .04), x.out(.075, .09)(0)), cord = lin('#6b3f22');
      return [{ g: band(110, 8, x.line(x.way('neck'), x.out(.055), () => .016, () => .016), (u) => (Math.floor(u * 110) % 2 ? cord : mixc(cord, lin('#ffffff'), .12)), true), gloss: .15 },
        { g: join([[box(6, .022, .105, .017, .012), T(0, -.02, 0), gold], [box(6, .066, .022, .017, .012), T(0, .018, 0), gold], [torus(.018, .006, 20, 8), T(0, .098, 0), gold]]), m: chain(k.m, RX(-.32), S(1.34 * x.sz)), gloss: .92, glow: .05, sway: [x.at(x.front(x.neck), .06), .8] }];
    } },
    beads: { slot: 'neck', flat: (d, w) => .93 * max(...STRINGS.map((n) => smooth(.14, .06, w.way(n).off(d)))), make: (x) => {
      // Three strings of red beads, a few of another colour between them.
      const c = ['#d8301a', '#ea5423', '#c4230f'].map(lin), other = ['#1b7a70', '#f0b52e', '#27408f', '#fbf6ea'].map(lin), list = [];
      STRINGS.forEach((name, k) => { const r = x.way(name), n = 62 + k * 4; for (let i = 0; i < n; i++) { const p = x.at(r.d((i + .5) / n), x.out(.055 + .008 * k, [.035, .055, .075][k])((i + .5) / n)), q = (i * 7 + k * 3) % 13; list.push([BEAD[(i + k) % 3], T(...p), q ? c[(i * 5 + k) % 3] : other[(i + k) % 4]]); } });
      return [{ g: join(list), gloss: .62 }];
    } },
    horn: { slot: 'neck', flat: (d, w) => max(.92 * smooth(.15, .06, w.way('neck').off(d)), .95 * near([d[0] * .45, d[1], d[2]], w.front(w.neck), .20, .14)), make: (x) => {
      // A horn on a cord: grey at the mouth, rings of black and red towards the tip.
      const k = x.spot(x.front(x.neck), x.out(.115)(0)), cord = lin('#5a3a26'), red = lin('#c22418'), ink = lin(YARN.black), grey = lin('#8a8674');
      const mid = (t) => { const X = -.235 + .47 * t; return [X, .020 - .19 * t * (1 - t) + .17 * pow(t, 2.6), -.85 * X * X]; }, r = (t) => mix(.088, .010, pow(t, .85)) * (1 + .10 * smooth(.10, 0, t));
      const rings = [[.05, red], [.33, grey], [.39, red], [.60, ink], [.645, red], [.70, ink], [.75, red], [.79, ink], [.84, red], [.88, ink], [.93, red], [2, ink]];
      const body = sheet(66, 18, (u, v) => { const p = mid(u), t = norm(sub(mid(u + .01), mid(u - .01))), n1 = norm(cross([0, 0, 1], t)), n2 = cross(t, n1), a = v * 2 * PI; return [0, 1, 2].map((i) => p[i] + (n1[i] * cos(a) + n2[i] * sin(a)) * r(u)); }, (u) => rings.find((q) => u < q[0])[1], true, (u) => mid(u));
      const t0 = norm(sub(mid(.02), mid(0))), loop = (t) => [torus(r(t) + .004, .007, 24, 6), chain(T(...mid(t)), facing(norm(sub(mid(t + .01), mid(t - .01))))), lin('#efe6d2')];
      return [{ g: band(110, 8, x.line(x.way('neck'), x.out(.055), () => .015, () => .015), (u) => (Math.floor(u * 110) % 2 ? cord : mixc(cord, lin('#ffffff'), .14)), true), gloss: .12 },
        { g: join([[body], [skin(10, (d) => [d[0] * .080, d[1] * .080, d[2] * .012]), chain(T(...mid(.004)), facing(t0)), lin('#2a211b')], loop(.36), loop(.665)]), m: chain(k.m, RX(-.20), RZ(-.05), S(1.26 * x.sz)), gloss: .5, sway: [x.at(x.front(x.neck), .06), .7] }];
    } },
    wrap: { slot: 'waist', flat: (d, w) => .96 * smooth(.13, -.03, w.way('waist').side(d)), make: (x) => {
      // A puan wound round the waist, its edge a little to the side in front.
      const W = weave(PUAN, 40), fall = x.way('waist').down(x.low + .035), n = 200, turn = 2 * PI + .75;
      return [{ g: sheet(n, W.m, (u, w) => { const v = clamp(W.at(w) + .030 * (u - .5) * W.at(w), 0, 1.1), az = -.15 + u * (turn - .16 * v), d = fall(az, v), p = x.at(d, .050 + .024 * u * smooth(0, .25, v)), h = Math.hypot(d[0], d[2]) || 1, f = .145 * pow(v, 1.15) + .014 * v * sin(az * 13); return [p[0] + d[0] / h * f, p[1], p[2] + d[2] / h * f]; }, (u, w) => W.col(u, w, Math.floor(u * n)), true, () => [0, -.25, 0]), gloss: .03 }];
    } },
    shawl: { slot: 'neck', flat: (d, w) => { const e = -w.way('back').side(d), az = abs(Math.atan2(d[0], d[2])); return .96 * smooth(-.26, -.12, e) * smooth(-.10, .08, az - .02 - .70 * pow(clamp(e / .75, 0, 1), .8)); }, make: (x) => {
      // A Puandum laid round the shoulders, held together under the chin, open below.
      const W = weave(PUANDUM, 62), C = weave(TRIO, 9), co = over(.88), black = lin(YARN.black), red = lin(YARN.red), A0 = .02, A1 = .62, hang = x.way('back').down(x.low + .10);
      // u: from one front edge round the back to the other; v: from the shoulders down.
      const dir = (u, v) => { const s = u < .5 ? -1 : 1, q = abs(u - .5) * 2, open = A0 + A1 * pow(v, .8); return hang(s * (PI - (PI - open) * q), v); };
      const g = sheet(132, W.m, (u, w) => { const v = W.at(w), d = dir(u, v), p = x.at(d, .100), h = Math.hypot(d[0], d[2]) || 1, f = .27 * pow(clamp(v, 0, 1.1), 1.2) + (.004 + .030 * v) * sin(u * 82); return [p[0] + d[0] / h * f, p[1], p[2] + d[2] / h * f]; }, (u, w) => (abs(u - .5) > .493 ? black : W.col(u, w)), true, () => [0, -1.6, 0]);
      const line = memo((t) => { const u = .5 + (t - .5) * .995, d = dir(u, 0), a = x.at(dir(u - .004, 0), .105), b = x.at(dir(u + .004, 0), .105), n = x.outward(d), t1 = norm(sub(b, a)); return { p: x.at(d, .105), x: norm(cross(t1, n)), y: n, w: .034, h: .030 }; });
      const roll = sheet(110, C.m, (u, v) => { const q = line(u), [c, s] = co(C.at(v)); return [0, 1, 2].map((k) => q.p[k] + q.x[k] * c * q.w + q.y[k] * s * q.h); }, (u, v) => C.col(u, v), true, (u) => line(u).p);
      const pin = x.spot(x.way('back').d(0), .145, .3);
      return [{ g, gloss: .03 }, { g: roll, gloss: .04 }, { g: join([[ball(12, .060, .060, .024), I(), gold], [ball(8, .027, .027, .022), T(0, 0, .018), red]]), m: pin.m, gloss: .85 }];
    } },
  };

  function buildAnimal(ch, style, q, wear = {}) {
    const A = lin(ch.a), B = lin(ch.b), Tt = lin(ch.t), dark = lin('#1a1016');
    const furLen = .31, dens = 4.1; const sz = ch.size;
    let high = 0, low = 0, wide = 0, base = 0; const things = Object.values(wear).map((id) => WEAR[id]).filter(Boolean), hat = max(0, ...things.map((w) => w.hat || 0));
    const body = hat && ch.bare ? ch.bare : ch.body;
    const headShape = (d) => { const r = body(d) * sz; return [d[0] * r, d[1] * r, d[2] * r]; };
    // what it wears lies on this: the same shape with its gaps closed
    const over = ch.hull ? (d) => { const r = ch.hull(d) * sz; return [d[0] * r, d[1] * r, d[2] * r]; } : headShape;
    // the lines on which things lie, each by its own height on this pet: [how much lower in front, how high in front]
    const low0 = -body([0, -1, 0]), neck = max(ch.chin - .235, low0 + .15), str = ch.chin - .115, gap = clamp((str - low0 - .10) / 2, .045, .072);
    const LINE = { neck: [.51, neck], back: [.85, neck], waist: [.19, max(ch.chin - .150, low0 + .20)], brow: [-.36, min(ch.eye[1] + .29, body([0, 1, 0]) - .12)], string0: [.39, str], string1: [.45, str - gap], string2: [.51, str - 2 * gap] }, ways = {};
    const lay = { neck, low: low0, side: norm(SIDE), way: (n) => ways[n] || (ways[n] = belt(over, sz, ...LINE[n])), front: memo2((y, x = 0) => { let d = norm([x, y, .45]); for (let i = 0; i < 8; i++) d = norm([x * sz, y * sz, over(d)[2]]); return d; }) };
    const press = (d) => things.reduce((m, w) => (w.flat ? max(m, w.flat(d, lay)) : m), 0);
    /** The skin at d and which way it looks there. */
    const skinAt = (d, e = .03, at0 = headShape) => {
      const t1 = norm(cross(abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)), t2 = cross(d, t1), go = (t, s) => at0(norm([d[0] + t[0] * s, d[1] + t[1] * s, d[2] + t[2] * s]));
      return { p: at0(d), n: norm(cross(sub(go(t1, e), go(t1, -e)), sub(go(t2, e), go(t2, -e)))) };
    };
    const faceC = norm([0, -.05, 1]);
    const headCol = (d, p) => {
      const n = noise(d[0] * 3 + 9, d[1] * 3, d[2] * 3) - .5, y = p[1] / sz; let c = mixc(A, B, clamp(.05 + .16 * y + n * .12, 0, .20));
      c = mixc(c, Tt, smooth(-.08, -.62, y) * .55);
      if (ch.top === 'petals') c = mixc(c, Tt, smooth(.36, .56, Math.hypot(p[0], p[1]) / sz) * .92);
      if (ch.top === 'stem') c = mixc(c, Tt, .62 * pow(rib(d), 1.8));
      if (ch.top === 'cloud') { const q = Math.hypot((p[0] / sz) / .245, (y + .035) / .215); c = mixc(c, B, smooth(1.06, .92, q) * step(0, d[2])); }
      if (things.length) c = mixc(c, mixc(Tt, dark, .45), .35 * press(d)); // a little shade under what it wears
      return c;
    };
    const step = (a, v) => (v >= a ? 1 : 0);
    const headLen = (d, p) => {
      let l = .86 + .28 * noise(d[0] * 9, d[1] * 9 + 3, d[2] * 9);
      l *= mix(1, .35, smooth(-.80, -.98, d[1])); // it sits on the floor, the fur does not go through it
      if (ch.top === 'cloud') { const q = Math.hypot((p[0] / sz) / .245, (p[1] / sz + .035) / .215); l *= d[2] > 0 ? mix(.50, 1.45, smooth(.9, 1.12, q)) : 1.45; }
      return things.length ? l * (1 - press(d)) : l;
    };
    const headComb = (d) => { // short plush lies a little this way and that, away from the face
      const a = noise(d[0] * 7 + 2, d[1] * 7, d[2] * 7) - .5, b = noise(d[0] * 7, d[1] * 7 + 7, d[2] * 7) - .5, o = sub(d, faceC);
      return [o[0] * .55 + a * 1.7, o[1] * .55 - .12 + b * 1.6, o[2] * .4];
    };
    const parts = {}; const nH = q.head, nL = q.limb;
    const add = (name, g, extra = {}) => { parts[name] = { g, len: furLen, ...extra }; };
    add('head', skin(nH, headShape, { color: headCol, len: headLen, comb: headComb, uv: dens }), { r: .55 * sz });

    // --- what is on top ---
    if (ch.top === 'stem' && !hat) {
      const p = headShape([0, 1, 0]), c0 = lin('#2f8f46'), c1 = lin('#1e6b3a');
      add('stem', tube(14, 14, (t) => ({ p: [.085 * t * t, -.05 + .39 * t, 0], y: norm([.17 * t, .39, 0]), w: mix(.098, .074, smooth(0, .6, t)) * pow(1 - pow(t, 9), .5), h: mix(.098, .074, smooth(0, .6, t)) * pow(1 - pow(t, 9), .5) }), { color: (t) => mixc(c1, c0, smooth(0, .8, t)), uv: dens * .5 }), { len: .045, pos: p, r: .08, spring: .6 });
    }

    // --- the eyes: where they are when it looks straight ahead ---
    const [ex, ey] = ch.eye, R = body([0, 0, 1]);
    const face = {
      eyes: [1, -1].map((s) => norm([ex * s, ey, R])), deep: R * sz, x: ex * sz, y: ey * sz,
      size: [.046 * sz, .098 * sz, .026 * sz], ink: ch.ink || 0,
    };
    const hv = parts.head.g.v; for (let i = 0; i < hv.length; i += 15) { high = max(high, hv[i + 1]); low = min(low, hv[i + 1]); wide = max(wide, abs(hv[i])); }
    for (let i = 0; i < hv.length; i += 15) if (hv[i + 1] < low + .045) base = max(base, abs(hv[i]));
    for (const k in parts) if (parts[k].pos) { const o = parts[k], m = chain(T(...o.pos), RZ((o.rot || [0, 0, 0])[2]), RX((o.rot || [0])[0])), v = o.g.v; for (let i = 0; i < v.length; i += 45) { const w = at(m, [v[i], v[i + 1], v[i + 2]]); high = max(high, w[1]); wide = max(wide, abs(w[0])); } }
    const worn = [];
    if (things.length) {
      // which way is out, seen over a wide patch of the skin: petals, curls and ribs do not turn what lies on them
      const outward = (d) => skinAt(d, .26, over).n, on2 = (d, far) => { const o = far > 0 ? far * .5 : far, p = over(d), n = outward(d); return [p[0] + n[0] * o, p[1] + n[1] * o, p[2] + n[2] * o]; };
      const x = { ...lay, ch, sz, suit: SUIT[ch.suit || ch.id].map(lin), at: on2, outward,
        /** Where a hat stands, o above the skin; on a tip it is pulled down over it (up: a flat hat not so far). */
        hat: (o, up = 0) => chain(T(...on2(TOP, o)), x.lid(TOP), T(0, -max(0, (ch.tip || 0) - up) * sz, 0)),
        /** Which way a hat stands at d: y out of the head, z to the front. */
        lid: (d) => { const y = outward(d), a = norm(cross(y, [0, 0, 1])), z = cross(a, y); return [...a, 0, ...y, 0, ...z, 0, 0, 0, 0, 1]; },
        /** A place on the skin: its point, and a matrix with y up and z outwards (turned to the front by turn). */
        spot: (d, o = 0, turn = 0) => { const p = on2(d, o), n = outward(d); return { p, m: chain(T(...p), facing([n[0], n[1], n[2] + turn])) }; },
        /** How far out something at the neck lies at t: over a cloth round the waist it needs more room in front. */
        out: (o, more = .075) => (t) => o + (wear.waist ? more * smooth(.29, .07, min(t, 1 - t)) : 0),
        /** A band along a ring (for band()). */
        line: (r, off, w, h) => memo((t) => { const o = typeof off === 'function' ? off(t) : off, d = r.d(t), a = on2(r.d(t - .002), o), b = on2(r.d(t + .002), o), n = outward(d), t1 = norm(sub(b, a)); return { p: on2(d, o), x: norm(cross(t1, n)), y: n, w: w(t), h: h(t) }; }) };
      for (const w of things) for (const o of w.make ? w.make(x) : []) { if (o.fur) add(o.fur, o.g(q), { len: o.len, r: o.r, pos: o.at }); else worn.push({ tint: [1, 1, 1], gloss: .3, m: I(), ...o }); }
      for (const o of worn) for (let i = 0; i < o.g.v.length; i += 90) { const p = at(o.m, [o.g.v[i], o.g.v[i + 1], o.g.v[i + 2]]); if (p[1] > high) high = p[1]; if (abs(p[0]) > wide) wide = abs(p[0]); }
      if (parts.pom) high = max(high, parts.pom.pos[1] + .1);
      // the long fur makes room for what it wears: the nearer, the shorter, most of all above it, where hair would hang over it
      const touch = [], all = worn.reduce((n, o) => n + o.g.v.length / 15, 0), each = Math.ceil(all / 1100) * 15;
      for (const o of worn) for (let i = 0; i < o.g.v.length; i += each) touch.push(at(o.m, [o.g.v[i], o.g.v[i + 1], o.g.v[i + 2]]));
      for (let i = 0; i < hv.length; i += 15) { let m = 9; for (const t of touch) { const a = t[0] - hv[i], b = (t[1] - hv[i + 1]) * (t[1] < hv[i + 1] ? .62 : 1), c = t[2] - hv[i + 2], e = a * a + b * b + c * c; if (e < m) m = e; } hv[i + 14] *= mix(.10, 1, smooth(.03, furLen * 1.05, Math.sqrt(m))); }
    }
    return { parts, worn, sz, skinAt, face, high, low, wide, base };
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
    P.specs = [...[1, -1].map((s) => it(torus(.405, .034, 40, 10), T(.5 * s, 0, 0), '#26212e', .7)), it(band(14, 8, (t) => ({ p: [-.11 + .22 * t, .10 + .055 * sin(t * PI), .01], x: [0, 1, 0], y: [0, 0, 1], w: .032, h: .032 }), () => [1, 1, 1], true), I(), '#26212e', .7), ...[1, -1].map((s) => it(box(5, .19, .030, .026, .012), chain(T(1.0 * s, .12, -.165), RY(1.05 * s)), '#26212e', .7))];
    const glass = (s) => chain(T(.205 * s, 0, .03), RY(.12 * s)); P.shades = [...[1, -1].map((s) => it(skin(14, (d) => { const k = pow(pow(abs(d[0]), 3) + pow(abs(d[1]), 3) + .001, -1 / 3) * Math.hypot(d[0], d[1]); return [d[0] * .205 * k, d[1] * .150 * k - .02, d[2] * .035]; }), glass(s), '#15131c', 1)), it(box(4, .10, .016, .018, .012), T(0, .06, .05), '#15131c', .9), ...[1, -1].map((s) => it(ball(8, .050, .014, .006), chain(glass(s), T(-.07, .06, .036), RZ(.5)), '#c9d8ff', .2, .7, .55))];
    P.camera = [it(box(8, .20, .125, .07, .025), I(), '#3a3547', .5), it(box(6, .20, .035, .071, .02), T(0, .085, .001), '#e9e4f4', .4), it(torus(.082, .016), T(0, -.01, .075), '#e9e4f4', .8), it(ball(12, .078, .078, .03), T(0, -.01, .07), '#1b2a55', 1), it(ball(6, .018), T(.14, .085, .075), '#ff5a4f', .5, .5), it(box(4, .05, .022, .04, .01), T(-.10, .14, 0), '#3a3547', .5)];
    P.mug = [it(skin(14, (d) => { const m = max(abs(d[1]), Math.hypot(d[0], d[2])); return [d[0] / m * .115, d[1] / m * .12, d[2] / m * .115]; }), I(), '#ffffff', .6), it(ball(12, .098, .008, .098), T(0, .122, 0), '#5a3220', .5), it(torus(.062, .018), chain(T(.145, 0, 0)), '#ffffff', .6), it(ball(8, .045, .04, .01), T(0, 0, .112), '#7c5cff', .2)];
    return P;
  }
  // Which props go with which action, and where: 'hands' = in front of the chest, 'R' = in the right paw, 'face', 'side'.
  const HOLD = { code: ['laptop', 'specs'], read: ['book'], bible: ['book', 'cross'], search: ['lens'], sing: ['mic'], write: ['paper', 'pencil'], draw: ['easel', 'brush'], translate: ['globe'], eat: ['cookie'], love: ['heart'], play: ['ball'], cool: ['shades'], photo: ['camera'], wake: ['mug'] };

  // ---------- every behaviour, as a pose that changes with time ----------
  // x, y: where it is; yaw, roll: turned as a whole; sq: pressed flat (+) or pulled tall (-); lie: melts down to sleep;
  // sp, sr, sw: leans forwards, to the side, twists; hx, hy, hz: nods, turns, tilts; ear: up (+) or down (-);
  // eo: eyes open, ec: how a shut eye bends (1: glad), es: lids angry (+) or sad (-), wk: a wink (1: its left eye, -1: its right one);
  // gx, gy: where it looks; mo: how loud it is (there is no mouth: its eyes grow a little); zoom: the window steps back.
  const REST = { x: 0, y: 0, yaw: 0, roll: 0, sq: 0, lie: 0, sp: 0, sr: 0, sw: 0, hx: 0, hy: 0, hz: 0, ear: 0, eo: 1, ec: 0, es: 0, gx: 0, gy: 0, mo: 0, zoom: 0, wk: 0 };
  const beat = (t, hz) => sin(t * hz * 2 * PI);
  const up = (t, hz) => abs(sin(t * hz * PI));
  /** One hop at a: down, up, down. */
  const hop = (t, a, len = .62, h = .11) => { const p = (t - a) / len; if (p <= 0 || p >= 1) return { y: 0, sq: 0 }; return { y: p > .24 && p < .80 ? h * sin((p - .24) / .56 * PI) : 0, sq: p < .24 ? .16 * sin(p / .24 * PI) : 0 }; };
  /** Hop after hop, hz of them a second. */
  const hops = (t, hz, h = .11) => hop((t * hz) % 1 / hz, 0, 1 / hz, h);
  /** Comes, stays, goes: 0 → 1 → 0. */
  const stay = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));
  const ACT = {
    idle: (t) => ({ hz: .070 * beat(t, .13), sr: .035 * beat(t, .21), hy: .08 * beat(t, .07) }),
    hello: (t) => { const b = beat(t, 1.05), h = hop(t, .02, .60, .16); return { ...h, hz: -.30 * b, sr: -.08 * b, mo: .32, ear: .4 + .3 * b, eo: 1.05 }; },
    nod: (t) => ({ hx: .10 + .30 * beat(t, 1.5), sq: .035 * beat(t, 1.5), eo: .85 }),
    no: (t) => ({ hy: .50 * beat(t, 1.4), sr: .05 * beat(t, 1.4), ear: -.3, eo: .85 }),
    jump: (t) => { const p = (t * 1.45) % 1, h = max(0, sin((p - .16) / .84 * PI)), c = p < .16 ? sin(p / .16 * PI) : 0, s = Math.floor(t * 1.45) % 2 ? 1 : -1; return { y: h * .46, sq: c * .22 - h * .07, hz: .16 * h * s, mo: .45, ear: .6 * h - .3 * c, zoom: .55 }; },
    dance: (t) => { const b = beat(t, 1.05), u = up(t, 2.1); return { x: .15 * b, y: .075 * u, roll: -.09 * b, sr: .18 * b, sw: .34 * b, hz: -.26 * b, hy: .18 * beat(t, .52), sq: .07 * (1 - u) - .03, mo: .28 * u, ec: 1, eo: beat(t, .26) > .2 ? .05 : 1, ear: .4 * b, zoom: .3, fx: 'note' }; },
    spin: (t) => ({ yaw: -(t * 5.2), y: .07 * up(t, 2), sq: -.05, mo: .35, ear: .3, zoom: .35, fx: 'spark', snap: 1 }),
    run: (t) => ({ ...hops(t, 2.5, .13), yaw: .72, sp: .18, hx: -.14, mo: .35, ear: -.6, zoom: .3, fx: 'dust' }),
    clap: (t) => ({ ...hops(t, 2.6, .07), hz: .10 * beat(t, 1.3), mo: .45, eo: .05, ec: 1, ear: .5, fx: 'spark' }),
    highfive: (t) => { const p = t % 1.25, h = hop(p, .05, .70, .20), k = stay(p, .18, .36, .42, .60); return { y: h.y, sq: h.sq, sp: .42 * k, hx: -.10 * k, eo: 1.08, mo: .20 + .25 * k, gy: .15, ear: .5 * k, zoom: .15 }; },
    bow: (t) => { const b = stay(t % 3, 0, .5, 1.5, 2.1); return { sp: .62 * b, hx: .55 * b, sq: .03 * b, eo: mix(1, .05, b), ec: -.6, ear: -.4 * b }; },
    pray: (t) => ({ hx: .42, sp: .12 + .015 * beat(t, .2), eo: .03, ec: -.8, sq: .03 + .015 * beat(t, .2), ear: -.4, fx: 'glow' }),
    sit: (t) => ({ sq: .05, hz: .07 * beat(t, .15), sr: .03 * beat(t, .22) }),
    stretch: (t) => { const s = stay(t % 3.6, 0, .8, 2.4, 3.2); return { sq: -.24 * s, hx: -.30 * s, hz: .12 * beat(t, .5) * s, eo: 1 - .97 * s, ec: -.3, mo: .55 * s, ear: .6 * s, zoom: .2 * s }; },
    yawn: (t) => { const s = stay(t % 3.2, .1, .8, 1.7, 2.3); return { mo: .95 * s, eo: .62 - .6 * s, ec: -.6, hx: -.26 * s, sq: .05 - .13 * s, ear: -.5 * s }; },
    sleep: (t) => ({ lie: 1, eo: .02, ec: -1, mo: .05 + .05 * beat(t, .24), sq: .035 * beat(t, .24), ear: -.45, hz: .12, zoom: .15, fx: 'zzz' }),
    think: (t) => ({ hz: .24 + .05 * beat(t, .3), sr: .05, hx: -.12, gx: .55, gy: .55, sq: -.02, ear: .2 + .3 * beat(t, .4), fx: 'dots' }),
    code: (t) => ({ hx: .17, gy: -.45, gx: .35 * beat(t, .32), y: .010 * up(t, 7.5), sq: .02 + .012 * beat(t, 7.5), hz: .05 * beat(t, .4), ear: .15 * beat(t, .5), zoom: .1, fx: 'code' }),
    read: (t) => ({ hx: .20, hy: .10 * beat(t, .25), gy: -.5, gx: .55 * beat(t, .25), sr: .03 * beat(t, .25), sq: .02 }),
    write: (t) => { const w = (t * .55) % 1; return { hx: .20, hz: .09 + .04 * beat(t, .3), gy: -.55, gx: -.35 + .7 * w, hy: -.06 + .12 * w, sq: .02 }; },
    draw: (t) => ({ yaw: -.16, hy: -.14 + .06 * beat(t, .33), hz: .14 * beat(t, .33), sr: -.06 * beat(t, .33), gx: -.4 + .2 * beat(t, .33), gy: .1 + .3 * beat(t, .52), sq: .03 * beat(t, .66), mo: .1, x: .27, zoom: .4, fx: 'paint' }),
    search: (t) => ({ hy: .40 * beat(t, .33), sw: .16 * beat(t, .33), sr: .06 * beat(t, .33), sp: .16, hx: .04, gx: .3 * beat(t, .33), ear: .5, eo: 1.06 }),
    translate: (t) => ({ hx: .08, hz: .16 * beat(t, .4), sr: .05 * beat(t, .4), mo: .20 * up(t, 3), gy: -.3 }),
    sing: (t) => ({ hx: -.16, hz: .22 * beat(t, .9), sr: .11 * beat(t, .9), y: .025 * up(t, 1.8), sq: -.04 * up(t, 1.8), mo: .35 + .45 * up(t, 2.7), eo: beat(t, .45) > 0 ? .05 : .9, ec: 1, ear: .3 * beat(t, .9), fx: 'note' }),
    talk: (t, lv) => { const m = lv > 0 ? lv * .8 : .10 + .34 * abs(sin(t * 9.1) * sin(t * 5.3 + 1)); return { mo: m, sq: .03 - .11 * m, y: .03 * m, hz: .13 * beat(t, .37), sr: .05 * beat(t, .53), hy: .10 * beat(t, .29), hx: .05 * beat(t, .9), ear: .3 * m }; },
    listen: (t) => ({ hz: .30 + .02 * beat(t, .4), sr: .08, hy: -.12, ear: .8, gx: .1, eo: 1.05 }),
    eat: (t) => ({ hx: .08 + .05 * beat(t, 2.4), sq: .045 * beat(t, 2.4), mo: .10 + .24 * up(t, 4.8), ec: 1, eo: beat(t, .3) > 0 ? .08 : .8, fx: 'crumb' }),
    play: (t) => { const p = up(t, 1.1), hit = 1 - smooth(0, .34, p); return { sq: .16 * hit - .05 * p, y: .05 * smooth(.30, .55, p) * (1 - smooth(.7, .9, p)), hx: -.26 * p, gy: .35 + .7 * p, hz: .06 * beat(t, .55), mo: .35, ear: .4 * p, zoom: .55 }; },
    love: (t) => ({ hz: .20 * beat(t, .5), sr: .08 * beat(t, .5), sq: .02 * beat(t, 2), ec: 1, eo: .05, mo: .15, fx: 'heart' }),
    laugh: (t) => ({ hx: -.18 + .07 * beat(t, 4.6), sq: .055 * beat(t, 4.6), y: .03 * up(t, 4.6), hz: .08 * beat(t, .8), eo: .03, ec: 1, mo: .62 + .16 * beat(t, 4.6), ear: .3 * beat(t, 4.6) }),
    happy: (t) => ({ ...hops(t, 1.7, .10), hz: .16 * beat(t, .85), eo: .04, ec: 1, mo: .30, ear: .4, fx: 'heart' }),
    pat: (t) => ({ sq: .10 + .05 * beat(t, 1.6), hx: .10, hz: .10 * beat(t, .8), eo: .03, ec: 1, ear: -.75, fx: 'heart' }),
    tickle: (t) => ({ sr: .19 * beat(t, 3.1), hz: -.20 * beat(t, 3.1), sq: .04 * beat(t, 6.2), y: .02 * up(t, 6.2), eo: .03, ec: 1, mo: .6, ear: .3 * beat(t, 3.1) }),
    proud: (t) => ({ sq: -.13 + .02 * beat(t, .5), hx: -.22, hz: .05 * beat(t, .5), eo: .55, ec: 1, ear: .5, fx: 'spark' }),
    shy: (t) => { const p = smooth(.1, .5, beat(t, .22)); return { hy: .75 - .30 * p, hx: .22, gx: .25 - 1.0 * p, gy: -.25 + .3 * p, hz: .14, sq: .08, sw: .1 * beat(t, .5), eo: .80, ec: .6, ear: -.8 }; },
    peek: (t) => { const o = smooth(-.2, .1, beat(t, .45)); return { sq: .27 * (1 - o) - .10 * o, y: .07 * o * up(t, 2.2), eo: mix(.03, 1.10, o), ec: 1, mo: .55 * o, hx: .16 * (1 - o), ear: 1.5 * o - .9 }; },
    surprised: (t) => ({ y: .22 * max(0, 1 - t * 3.2) * sin(min(1, t * 3.2) * PI) * 2, sq: -.12 * smooth(.0, .15, t), hx: -.10, eo: 1.14, mo: .55, ear: 1, fx: 'bang' }),
    angry: (t) => { const h = hop(t % 1.1, .1, .42, .07); return { y: h.y, sq: .07 + h.sq, hx: .13, es: .8, eo: .74, ear: -1, sr: .025 * beat(t, 5), fx: 'puff' }; },
    cry: (t) => ({ hx: .24, hz: .10 * beat(t, .7), sq: .07 + .025 * beat(t, 2.2), es: -.85, eo: .66, mo: .10 + .10 * up(t, 2.2), ear: -.95, fx: 'tear' }),
    groom: (t) => ({ sr: .13 * beat(t, 1.7), hz: .10 * beat(t, 1.7 / 2), hy: .10 * beat(t, 1.7), sq: .05 + .03 * beat(t, 3.4), eo: .06, ec: 1, mo: .12 }),
    sniff: (t) => ({ sp: .24, hx: -.10 + .03 * beat(t, 5), hy: .30 * beat(t, .4), ear: .5, eo: 1.05, gx: .3 * beat(t, .4) }),
  };
  /** Wakes up: one eye, then the other, a big stretch, then a cup of something warm. */
  ACT.wake = (t) => { const o = smooth(.5, 1.0, t), st = stay(t, .9, 1.4, 2.0, 2.5); return { lie: 1 - smooth(.7, 1.3, t), eo: mix(.04, 1, o) * (1 - .97 * st) + .001, ec: mix(-1, .8, st), sq: -.20 * st, hx: -.24 * st, hz: .10 * beat(t, .8) * st, mo: .6 * st, ear: st, fx: 'sun', late: t < 2.3 }; };
  /** The work is done: big hops with a twist, a green tick and paper snow. */
  ACT.complete = (t) => { const p = (t * 1.25) % 1, h = t < 2.4 ? max(0, sin((p - .16) / .84 * PI)) : 0, s = Math.floor(t * 1.25) % 2 ? 1 : -1; return { y: h * .32, sq: (p < .16 && t < 2.4 ? sin(p / .16 * PI) * .20 : 0) - h * .06, hz: .18 * h * s, hy: .25 * h * s, mo: .45, ec: 1, eo: beat(t, .5) > .3 ? .05 : 1, ear: .5, zoom: .6, fx: 'done' }; };
  ACT.cool = (t) => ({ hz: .20 * beat(t, .5), sr: .07 * beat(t, 1), hx: -.10, sq: .02 * beat(t, 1), ear: .2, fx: 'spark' });
  ACT.photo = (t) => ({ hx: .02, hz: .09 * beat(t, .4), sq: (t % 2) > 1.5 ? .06 : 0, fx: (t % 2) > 1.5 ? 'spark' : '' });
  ACT.bible = ACT.read;
  // Small things it does by itself while nothing is asked of it: a hop, a wink, a look round.
  const SMALL = {
    hop: [1.0, (t) => ({ ...hop(t, .05), mo: .22, ear: .4 })],
    hops: [1.9, (t) => { const a = t < .85, h = hop(t, a ? .05 : .85, .68, .125); return { ...h, yaw: .42 * smooth(.2, .5, t) - .84 * smooth(1.0, 1.3, t) + .42 * smooth(1.6, 1.9, t), mo: .28, ear: .5 }; }],
    round: [3.4, (t) => { const s = stay(t, 0, .35, 2.9, 3.3), k = 1 - 2 * smooth(1.35, 1.65, t); return { hy: .42 * k * s, gx: .75 * k * s, gy: .10 * s, sr: -.08 * k * s, ear: .4 * s, sq: -.03 * s }; }],
    tilt: [2.2, (t) => { const s = stay(t, 0, .3, 1.8, 2.1); return { hz: .36 * s, sr: .06 * s, gx: -.15 * s, gy: .12 * s, eo: 1 + .10 * s, ear: .7 * s }; }],
    wiggle: [1.7, (t) => { const s = stay(t, 0, .2, 1.2, 1.6), b = beat(t, 2.6); return { sr: .20 * b * s, hz: -.20 * b * s, x: .03 * b * s, ec: s, eo: mix(1, .06, s) }; }],
    rock: [2.0, (t) => { const s = stay(t, 0, .25, 1.4, 1.9), b = beat(t, 1.25); return { hz: .34 * b * s, sr: .05 * b * s, ear: .4 * b * s }; }],
    tall: [2.4, (t) => { const s = stay(t, 0, .45, 1.7, 2.1); return { sq: -.15 * s, gy: .95 * s, hx: -.24 * s, gx: .25 * beat(t, .5) * s, eo: 1 + .08 * s, mo: .12 * s, ear: .6 * s }; }],
    flat: [1.8, (t) => { const s = stay(t, 0, .22, .75, .85); return { sq: .26 * s, eo: mix(1, .5, s), gy: .2 * s, ear: -.6 * s }; }],
    near: [2.4, (t) => { const s = stay(t, 0, .4, 1.8, 2.2); return { sp: .32 * s, hx: .06 * s, gy: .15 * s, eo: 1 + .12 * s, hz: .12 * beat(t, .45) * s, ear: .5 * s, sq: .03 * s }; }],
    wink: [1.5, (t) => { const s = stay(t, .1, .22, 1.0, 1.2); return { wk: s, hz: -.20 * s, ec: 1, ear: .3 * s }; }],
    shake: [1.3, (t) => { const s = stay(t, 0, .12, .7, 1.1), b = beat(t, 6.2); return { hy: .22 * b * s, sr: .06 * b * s, eo: mix(1, .05, s), ec: s, sq: .06 * s, ear: -.3 * s }; }],
    turn: [1.25, (t) => { const k = clamp((t - .12) / .85, 0, 1); return { yaw: -2 * PI * k * k * (3 - 2 * k), snap: 1, y: .10 * sin(k * PI), sq: t < .12 ? .14 : 0, mo: .25 }; }],
    dream: [3.6, (t) => { const s = stay(t, 0, .8, 2.9, 3.4); return { eo: mix(1, .05, s), ec: s * .9, sr: .09 * beat(t, .42) * s, hz: .14 * beat(t, .42) * s }; }],
  };
  const OFTEN = 'hop hop hops round round round tilt tilt wiggle rock rock tall flat near near wink wink shake turn dream'.split(' ');
  const LOOPS = ['idle', 'think', 'code', 'read', 'bible', 'write', 'draw', 'search', 'translate', 'talk', 'listen', 'sleep', 'sit'];
  /** How a part of the pose gets to where it should be: [how fast, how much it swings over (1: not at all)]. What is not here slides. */
  const SPRING = { hx: [11, .50], hy: [10, .60], hz: [9.5, .42], sr: [9.5, .40], sp: [10, .46], sw: [9, .50], sq: [17, .38], roll: [10, .50], ear: [12, .34], ec: [20, .80], es: [15, .70], gx: [24, .86], gy: [24, .86], mo: [28, .72], eo: [28, .72], lie: [9, .60] };
  const SECS = { spin: 2.42, bow: 2.6, yawn: 2.6, stretch: 3.4, surprised: 2.2, highfive: 3, nod: 2, no: 2, hello: 2.9, wake: 5, complete: 3.4, cool: 4, photo: 4 };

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
    zzz: { set: ['z'], n: 3, from: [.24, .95, .7], spread: .06, rise: .56, life: 2.7, size: .12, sway: .08, dx: .20 },
    tear: { set: ['tear'], n: 4, from: [0, 1.27, .66], spread: .27, rise: -.62, life: .95, size: .046, sway: 0, two: 1 },
    dots: { set: ['dot'], n: 3, dots: 1, size: .05 }, bang: { set: ['bang'], n: 1, from: [.52, 1.92, .2], spread: 0, rise: .06, life: 9, size: .19, sway: 0 },
    code: { set: ['code', 'code2'], n: 3, from: [0, 1.62, .1], spread: .85, rise: .5, life: 2.3, size: .125, sway: .06 }, abc: { set: ['en', 'my', 'zo'], n: 3, from: [0, 1.5, .1], spread: .85, rise: .55, life: 2.2, size: .13, sway: .08 },
    puff: { set: ['puff'], n: 2, from: [0, 1.65, 0], spread: .5, rise: .45, life: .9, size: .12, sway: 0 }, dust: { set: ['puff'], floor: 1, n: 3, from: [-.45, .06, .1], spread: .15, rise: .12, life: .7, size: .10, sway: 0, dx: -.5 },
    crumb: { set: ['crumb'], n: 3, from: [0, 1.05, .72], spread: .13, rise: -.6, life: .7, size: .022, sway: 0 }, paint: { set: ['star', 'heart'], n: 2, from: [-1.42, 1.10, .3], spread: .16, rise: .4, life: 1.6, size: .07, sway: .05 },
    done: { set: ['conf1', 'conf2', 'conf3', 'conf4'], n: 14, from: [0, 2.35, .25], spread: 1.0, rise: -1.75, life: 2.1, size: .048, sway: .10, tick: 1 }, sun: { set: ['sun'], n: 1, badge: 1, size: .17 },
    glow: { set: ['star'], n: 3, from: [0, 1.6, 0], spread: .7, rise: .22, life: 2.6, size: .06, sway: .03 },
  };

  // ---------- the engine ----------
  const HAIR = { back: 120, calm: 5.6, far: 14 }; // how fast the hair comes back, how soon it is calm, how far it swings
  const Q = { low: { shells: 15, head: 26, body: 16, limb: 11, tail: 6 }, mid: { shells: 28, head: 32, body: 20, limb: 14, tail: 8 }, high: { shells: 58, head: 44, body: 26, limb: 18, tail: 10 } };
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

  /** Only things there are, one for each place: { head, face, neck, waist }. */
  function clothes(w) { const o = {}; for (const k in w || {}) { const x = WEAR[w[k]]; if (x) o[x.slot] = w[k]; } if (w && COLORS[w.color]) o.color = w.color; return o; }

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
    let char = PETS[opts.char] ? opts.char : 'koko', style = opts.style === 'plush' ? 'plush' : 'real', wear = clothes(opts.wear);

    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
      ['aPos', 'aNor', 'aCol', 'aComb', 'aUv', 'aLen', 'aH'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    const pFur = program(FUR_V, FUR_F), pSolid = program(SOLID_V, SOLID_F), pEye = program(EYE_V, EYE_F), pFx = program(FX_V, FX_F);
    const bufs = new Set();
    function up1(g) { const v = gl.createBuffer(), i = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, g.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.i, gl.STATIC_DRAW); const o = { vb: v, ib: i, n: g.i.length }; bufs.add(o); return o; }
    const free = (o) => { if (!o) return; gl.deleteBuffer(o.vb); gl.deleteBuffer(o.ib); bufs.delete(o); };
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const hBuf = gl.createBuffer(); let shells = 0;
    function setShells(n) { shells = n; const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = pow((i + 1) / n, .56); gl.bindBuffer(gl.ARRAY_BUFFER, hBuf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); }
    setShells(Q[quality].shells);
    const tex = (init, rep) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); init(); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); const w = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an && rep) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
    const tFur = tex(() => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, strandTexture()), true);
    const tFx = tex(() => { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fxCanvas()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }, false);
    const gEye = up1(ball(22, 1)); let props = null, an = null;
    // The eyes slide over the head to where the pet looks.
    const seat = { at: null, eyes: [], spots: new Float32Array(8) };
    function sitFace(fx, fy, open) {
      // the plush lies flat round an open eye; round a shut one nearly as much, or the long hair hides its line
      for (let i = 0; i < 2; i++) seat.spots[i * 4 + 3] = mix(.104, .108, clamp(open[i] * 1.4, 0, 1)) * an.sz;
      if (seat.at && abs(seat.at[0] - fx) + abs(seat.at[1] - fy) < .0015) return;
      seat.at = [fx, fy];
      const m = mul(RY(fx), RX(-fy));
      seat.eyes = an.face.eyes.map((d, i) => { const { p, n } = an.skinAt(at(m, d)), q = norm([n[0] * .85, n[1] * .55, n[2] + .30]); seat.spots.set(p, i * 4); return chain(T(p[0] + n[0] * .016, p[1] + n[1] * .016, p[2] + n[2] * .016), facing(q)); });
    }
    function load() {
      if (an) { Object.values(an.parts).forEach((p) => free(p.b)); an.worn.forEach((p) => free(p.b)); }
      an = buildAnimal(painted(PETS[char], wear), style, Q[quality], wear);
      Object.values(an.parts).forEach((p) => { p.b = up1(p.g); p.g = null; }); an.worn.forEach((p) => { p.b = up1(p.g); p.g = null; });
      seat.at = null;
    }
    load();

    // --- state ---
    const cur = { ...REST }, vel0 = {}; const spring = { ear: 0, earV: 0, jx: 0, jxV: 0, px: 0, py: 0, up: 0 };
    // The hair hangs on the body by a soft spring: hair.m is where the body would be if it were as slow as the hair.
    const hair = { m: null, v: new Float32Array(16), lag: new Float32Array(16), t: 0 };
    function hairStep(M) {
      const dt = time - hair.t; hair.t = time; if (!hair.m || dt <= 0 || dt > .25) { hair.m = Float32Array.from(M); hair.v.fill(0); hair.was = Float32Array.from(M); }
      else if (dt > 0) { const n = Math.ceil(dt / .009), h = dt / n; for (let s = 1; s <= n; s++) for (let i = 0; i < 16; i++) { const to = hair.was[i] + (M[i] - hair.was[i]) * s / n; hair.v[i] += (-HAIR.back * (hair.m[i] - to) - HAIR.calm * hair.v[i]) * h; hair.m[i] += hair.v[i] * h; } hair.was.set(M); }
      for (let i = 0; i < 16; i++) hair.lag[i] = clamp((hair.m[i] - M[i]) * HAIR.far, -4, 4) * clamp(shells / 26, .3, 1);
    }
    let eyesTo = { x: 0, y: 0, until: 0 }, lastSmall = '';
    let action = 'hello', t0 = 0, until = 3, work = false, queue = [], time = 0, last = 0, raf = 0, running = true, visible = true, level = 0, dead = false;
    let gaze = [0, -.2], pointer = null, pointerAt = -9, blinkAt = 2, nextBlink = 2, sq = 0, sqV = 0, micro = null, microAt = 4, propW = {}, prevYaw = 0, lastYaw = 0, fxW = {}, slow = 0, slowed = false, sharp = 1, frames = 0, shade = 0;
    const LOOK = { idle: .55, sit: .5, listen: .3, talk: .35, hello: .15, tilt: .2, near: .2 }; // how often its eyes go somewhere else
    const step = (a, x) => (x >= a ? 1 : 0);
    const wears = (id) => Object.values(wear).includes(id);
    const say = (a) => { try { opts.onAction && opts.onAction(a); } catch { /* the page's own callback */ } };
    function start(a, secs) { if (!ACT[a] && !SMALL[a]) a = 'think'; action = a; t0 = time; until = secs === 0 ? Infinity : time + (secs || SECS[a] || (SMALL[a] && SMALL[a][0]) || (LOOPS.includes(a) ? 8 : 4.5)); micro = null; microAt = time + 2.2; lastYaw = 0; say(a); }
    function next() { const q = queue.shift(); if (q) start(q.act, q.secs); else { work = false; start('idle', 0); } }

    function pose(dt) {
      let a = action;
      if (time > until) { next(); a = action; }
      if (a === 'idle') { // it has a life of its own: small things now and then
        if (!micro && time > microAt) { const h = new Date().getHours(), calm = h >= 22 || h < 5; let n; do n = calm && Math.random() < .3 ? 'yawn' : Math.random() < .08 ? 'stretch' : OFTEN[(Math.random() * OFTEN.length) | 0]; while (n === lastSmall); lastSmall = n; micro = { a: n, t: time }; }
        if (micro && time - micro.t > (SMALL[micro.a] ? SMALL[micro.a][0] : SECS[micro.a] || 3)) { micro = null; microAt = time + 1.6 + Math.random() * 3.2; }
      }
      const m = micro && a === 'idle'; const name = m ? micro.a : a; const lt = time - (m ? micro.t : t0);
      const g = { ...REST, ...(SMALL[name] ? SMALL[name][1] : ACT[name])(lt, level) };
      // its eyes wander: mostly to whoever is there, now and then to something else, and the head comes after
      if (time > eyesTo.until) { const far = Math.random() < (LOOK[name] || 0) && microAt < Infinity; eyesTo = far ? { x: (Math.random() < .5 ? -1 : 1) * (.35 + .55 * Math.random()), y: -.15 + .7 * Math.random(), until: time + .7 + 1.3 * Math.random() } : { x: 0, y: 0, until: time + 1.1 + 2.2 * Math.random() }; if (microAt < Infinity && time - blinkAt > .6 && Math.random() < .35) nextBlink = time; }
      if (LOOK[name]) { g.gx += eyesTo.x; g.gy += eyesTo.y; g.hy += .17 * eyesTo.x; g.hx -= .07 * eyesTo.y; g.sr -= .03 * eyesTo.x; }
      if (level > .02 && name !== 'talk') g.mo = max(g.mo, level * .8); if (level > .02) { g.sq -= .05 * level; g.y += .02 * level * up(time, 2.6); }
      const k = (r) => 1 - exp(-r * dt);
      for (const n in REST) {
        if (n === 'yaw' && g.snap) { cur.yaw = g.yaw; continue; }
        const s = SPRING[n]; if (!s) { cur[n] += (g[n] - cur[n]) * k(n === 'y' ? 34 : n === 'x' || n === 'wk' ? 14 : n === 'zoom' ? 7 : 10); continue; }
        // the spring worked out exactly, so it is the same at any number of pictures a second
        const [w, z] = s, a1 = z * w, wd = w * sqrt(1 - z * z), e = exp(-a1 * dt), co = cos(wd * dt), si = sin(wd * dt), x0 = cur[n] - g[n], v0 = vel0[n] || 0;
        cur[n] = g[n] + e * (x0 * co + (v0 + a1 * x0) / wd * si); vel0[n] = e * (v0 * co - (a1 * v0 + w * w * x0) / wd * si);
      }
      if (!g.snap && abs(cur.yaw) > PI) cur.yaw -= Math.round(cur.yaw / (2 * PI)) * 2 * PI;
      cur.snap = g.snap; cur.fx = g.fx; cur.name = name;
      const hold = (g.late ? [] : HOLD[name] || []).filter((p) => !(p === 'specs' && wears('shades')) && !(p === 'shades' && wears('specs'))).concat(Object.values(wear).map((id) => (WEAR[id] || {}).prop || [])).filter((p) => !(p === 'specs' && name === 'cool' && wears('shades'))); for (const p in props || {}) propW[p] = (propW[p] || 0) + ((hold.includes(p) ? 1 : 0) - (propW[p] || 0)) * k(11);
      shade += ((name === 'cool' ? 1 : 0) - shade) * k(7);
      for (const f in FX) fxW[f] = (fxW[f] || 0) + ((g.fx === f ? 1 : 0) - (fxW[f] || 0)) * k(5);
      // blink
      if (time > nextBlink) { blinkAt = time; nextBlink = time + (Math.random() < .2 ? .32 : 2 + Math.random() * 3.4); }
      const b = time - blinkAt; cur.blink = b < .16 ? 1 - sin(b / .16 * PI) : 1;
      // ears, tail and fur lag behind the body
      const v = (cur.yaw + cur.hy + cur.hz * 1.4 + cur.x * 2 + cur.y * 1.5) - prevYaw; prevYaw += v; const vel = clamp(v / max(dt, .001), -6, 6);
      // soft like a cushion: the top comes after the feet, it gets longer in the air and flat when it lands
      const vx = clamp((cur.x + .30 * cur.sr - spring.px) / max(dt, .001), -3, 3), vy = (cur.y - spring.py) / max(dt, .001); spring.px = cur.x + .30 * cur.sr; if (spring.py > .012 && cur.y <= .012 && vy < -.25) sqV += min(3.2, -vy * 1.5); spring.py = cur.y;
      spring.jxV += (-150 * (spring.jx + .10 * vx) - 8.5 * spring.jxV) * min(dt, .034); spring.jx += spring.jxV * min(dt, .034); spring.up += (clamp(abs(vy) * .040, 0, .08) * step(.004, cur.y) - spring.up) * k(26);
      spring.earV += (-90 * (spring.ear + vel * .05) - 9 * spring.earV) * dt; spring.ear += spring.earV * dt;
      { const h = min(dt, .034); sqV += (-210 * sq - 9.5 * sqV) * h; sq += sqV * h; }
    }

    // --- drawing helpers ---
    let W = 0, H = 0, VP = I(), eye = [0, 1, 6], cam = { d: 0, y: 0, w: 0 };
    const F = 4, NONE = new Float32Array(8);
    function bind(b, on) { gl.bindBuffer(gl.ARRAY_BUFFER, b.vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.ib); const s = 15 * F; const L = [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 3, 9], [4, 2, 12], [5, 1, 14]]; for (const [i, n, o] of L) { if (on >> i & 1) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, s, o * F); } else gl.disableVertexAttribArray(i); } }
    const divisor = (n) => { if (v2) gl.vertexAttribDivisor(6, n); else if (inst) inst.vertexAttribDivisorANGLE(6, n); };
    function solid(b, m, tint, gloss, glow, alpha) { const u = pSolid.u; gl.uniformMatrix4fv(u.uM, false, m); gl.uniform3fv(u.uTint, tint); gl.uniform1f(u.uGloss, gloss); gl.uniform1f(u.uGlow, glow); gl.uniform1f(u.uAlpha, alpha); bind(b, 0b111); gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_SHORT, 0); }

    function draw() {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      const dpr = min(opts.dpr || 2, root.devicePixelRatio || 1, quality === 'low' ? 1.6 : 2) * sharp; const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      if (pw !== W || ph !== H) { canvas.width = W = pw; canvas.height = H = ph; if (quality !== 'low' && !slowed) setShells(clamp(Math.round(min(W, H) / 13), Q[quality].shells, 66)); } // a big picture shows the gaps between hair layers: more of them
      const c = cur, close = opts.frame === 'close';
      // where it looks: the whole face goes there
      let gx = c.gx, gy = c.gy; if (c.name === 'idle' || c.name === 'listen' || c.name === 'sit') { gx += gaze[0] * .5; gy += gaze[1] * .4; } if (pointer && time - pointerAt < 2.5) { gx = mix(gx, pointer[0], .8); gy = mix(gy, pointer[1], .8); }
      const opens = [1, -1].map((s) => { const v = clamp(c.eo * c.blink, 0, 1.12) * (1 - clamp(c.wk * s, 0, 1)); return v < .10 ? 0 : v; });
      sitFace(clamp(gx, -1.15, 1.15) * .44 + .12 * c.hy, clamp(gy, -1.1, 1.1) * .25 - .10 * c.hx, opens);

      // skeleton: a soft cushion that stands on the floor; it squashes, stretches and leans from there
      const S1 = clamp(sq + c.sq - spring.up, -.30, .34), br = .016 * sin(time * 2.2) * (1 - .3 * c.lie);
      const rootM = chain(T(c.x, c.y, 0), RY(c.yaw), RZ(c.roll), S(1 + S1 * .5, 1 - S1, 1 + S1 * .5));
      const sz = an.sz, kx = .24 * c.hz + .22 * c.sr + spring.jx, kz = .16 * c.hx + .20 * c.sp, lean = -.46 * c.hz - .34 * c.sr, nod = .40 * c.hx + .56 * c.sp;
      // it stands on its own bottom; when it tilts, it rocks over the edge like a building block
      const cy = (.075 - an.low) * (1 - .26 * c.lie) + abs(sin(lean)) * an.base * .92 + abs(sin(nod)) * an.face.deep * .30;
      // one round body: what an animal does with its back and neck, a fluffy does by leaning as a whole
      const headM = chain(rootM, [1, 0, 0, 0, kx, 1, kz, 0, 0, 0, 1, 0, 0, 0, 0, 1], T(0, cy, 0), RY(.75 * c.hy + .5 * c.sw), RX(nod), RZ(lean), S(1 + .17 * c.lie + br, 1 - .26 * c.lie - br, 1 + .17 * c.lie + br));
      const M = { head: headM };
      if (an.parts.stem) M.stem = chain(headM, T(...an.parts.stem.pos), RZ(spring.ear * .5), RX(-.10)); if (an.parts.pom) M.pom = chain(headM, T(...an.parts.pom.pos), RZ(spring.ear * .5), S(sz));
      // camera: a close-up window looks at the face; props and big moves make it step back
      const ballY = () => (an.high - an.low) + .10 + .42 * up(time - t0, 1.1);
      const holding = max(0, ...['laptop', 'book', 'easel', 'paper', 'globe', 'heart', 'mug'].map((p) => propW[p] || 0)); const asp = W / H;
      const H0 = (an.high - an.low + abs(sin(lean)) * an.base) * (1 - min(0, S1) * .8) * (1 - .16 * c.lie);
      const td = (close ? 3.9 + .9 * c.zoom : 4.7 + .7 * c.zoom) + .35 * holding, high = max(H0 * (1 + .6 * spring.up) + max(0, c.y - .06) + (close ? .27 : .28), (an.high - an.low + .66) * (propW.ball || 0)), ty = close ? high / 2 - .035 : max(.70, high * .5 + .02) - .10 * holding;
      cam.d = cam.d ? cam.d + (td - cam.d) * .12 : td; cam.y = cam.y ? cam.y + (ty - cam.y) * .12 : ty;
      // the whole pet, long fur and all, always fits its window, across and (close up) from ears to toes
      const wide = max(abs(c.x) + (an.wide + .39) * (1 + max(0, S1) * .5 + .13 * c.lie) + abs(kx) * H0 * .35 + abs(sin(lean)) * H0 * .16, abs(c.x) + an.wide * .72 + abs(kx) * H0 * 1.05 + abs(sin(lean)) * H0 * .92 + .10 * c.lie) + .12 * holding + .10 * max(0, c.y); cam.w = cam.w ? cam.w + (wide - cam.w) * (wide > cam.w ? .30 : .05) : wide; cam.h = cam.h ? cam.h + (high - cam.h) * (high > cam.h ? .34 : .05) : high; if (close) cam.h = max(cam.h, 2 * (c.y + H0 * (1 + .6 * spring.up) + .38 - cam.y)); // a quick jump never leaves the window at the top
      const near = max(close ? .3 : .46, close ? 2 * Math.atan((cam.h * .5 + .125 + .16 * holding) / cam.d) : 0, 2 * Math.atan(cam.w / (cam.d * asp))), fov = opts.back ? 2 * Math.atan(opts.back * Math.tan(near / 2)) : near; eye = [0, cam.y + .26, cam.d]; VP = mul(perspective(fov, asp, .5, 30), lookAt(eye, [0, cam.y - .02, 0]));

      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE);
      // soft shadow on the floor
      const lift = 1 / (1 + max(0, c.y) * 2.2);
      if (!opts.bare) { gl.depthMask(false); gl.useProgram(pFx.p); gl.uniformMatrix4fv(pFx.u.uVP, false, VP); gl.uniform1f(pFx.u.uShadow, 1); for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.uniform3f(pFx.u.uR, 1, 0, 0); gl.uniform3f(pFx.u.uU, 0, 0, -1); gl.uniform1f(pFx.u.uRot, 0); gl.uniform4f(pFx.u.uUvr, 0, 0, 1, 1); for (const [x, z, a, b, o] of [[c.x + .04, .04, an.wide * 1.34, .56, .28], [c.x, .03, mix(an.base, an.wide, .35) * (1.20 + .2 * c.lie), .42, .55]]) { gl.uniform3f(pFx.u.uPos, x, .004, z); gl.uniform2f(pFx.u.uSize, a * (1.15 - .15 * lift), b); gl.uniform1f(pFx.u.uAlpha, o * lift); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.depthMask(true); }
      // occluders: each part throws a soft shade on the others
      const O = [...at(headM, [0, 0, 0]), an.parts.head.r * .92];
      const pull = max(propW.book || 0, propW.laptop || 0, propW.paper || 0); const extra = [0, .22, an.face.deep + .30, .20 * pull];
      const occFor = (self) => { const a = new Float32Array(8); if (self !== 'head' && !/^(pom|stem)/.test(self)) a.set(O, 0); a.set(extra, 4); return a; };

      // what it wears and holds
      gl.useProgram(pSolid.p); gl.uniformMatrix4fv(pSolid.u.uVP, false, VP); gl.uniform3fv(pSolid.u.uEye, eye); gl.uniform4fv(pSolid.u.uOcc, occFor('head'));
      // what it wears; loose ends swing a little
      for (const o of an.worn) { const w = o.sway; solid(o.b, chain(headM, w ? chain(T(...w[0]), RZ(w[1] * (spring.ear * .6 + .05 * sin(time * 1.9 + w[1] * 5))), RX(w[1] * (spring.ear * .3 + .03 * sin(time * 2.3))), T(-w[0][0], -w[0][1], -w[0][2])) : I(), o.m), o.tint, o.gloss, o.glow || 0, 1); }
      if (props) {
        gl.uniform4fv(pSolid.u.uOcc, occFor(''));
        const low = PETS[char].chin + .095, B = (x, y, z) => chain(headM, T(x * sz, (y + low) * sz + .010 * sin(time * 2.4), (z - .50) * sz + an.face.deep)); const bob = sin(time * 6);
        // glasses sit on both eyes, wherever the face looks
        const glasses = (o, k, u = 0) => { const [a, b] = seat.eyes, p = [0, 1, 2].map((i) => (a[12 + i] + b[12 + i]) / 2), n = norm([a[8] + b[8], a[9] + b[9], a[10] + b[10]]); return chain(headM, T(p[0] + n[0] * o, p[1] + n[1] * o + u, p[2] + n[2] * o + .012), facing(n), S(Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]) / .426 * k / .73)); };
        const where = {
          laptop: () => chain(rootM, T(0, .02, an.face.deep + .34), S(.74)), book: () => chain(B(0, -.40, .86), RX(-.42), S(.80)), cross: () => chain(B(0, -.40, .86), RX(-.42), S(.80)), lens: () => { const e = seat.eyes[1]; return chain(headM, T(e[12] * 1.02, e[13] - .005, e[14] + .20), RX(.06), RZ(-.20), S(1.12)); }, mic: () => chain(B(-.10, -.36, .74), RX(-.45), RZ(-.30), S(1.05)),
          paper: () => chain(B(.05, -.42, .76), RX(-.62), S(.86)), pencil: () => { const w = (time * .55) % 1, l = Math.floor(time * .55) % 3; return chain(B(-.03 + .22 * w, -.31 - .06 * l + .012 * sin(time * 21), .80), RX(-.35), RZ(-.55), T(0, .20, .02), S(1.15)); }, easel: () => chain(T(c.x - .84, .52, .48), RY(.40), S(1.15)), brush: () => chain(T(c.x - .78 + .13 * sin(time * 2.1), .56 + .12 * sin(time * 3.3), .64), RY(.40), RZ(-.60 + .18 * cos(time * 2.1)), T(0, .20, 0), S(1.25)),
          globe: () => chain(B(0, -.40, .80), S(.98), RY(time * 1.3)), cookie: () => chain(B(.02, -.285 + .025 * sin((time - t0) * 15), .74), RX(-.1), S(1.05)), heart: () => chain(B(0, -.36 + .02 * bob, .76), S(1.05 + .05 * bob)), ball: () => T(c.x, ballY(), .10), specs: () => { const [a, b] = seat.eyes; return chain(glasses(.036, .73, .004), S(.426)); }, shades: () => { const u = wears('shades') ? 1 - shade : 0, a = glasses(.030, .72, .010); if (u < .01) return a; const up2 = an.skinAt(norm([0, .66, .75])), b = chain(headM, T(up2.p[0], up2.p[1] + up2.n[1] * .05, up2.p[2] + up2.n[2] * .05), facing(up2.n), S(.80 * sz)); return a.map((v, i) => mix(v, b[i], u)); }, camera: () => chain(B(-.02, -.20, .80), S(1.0)), mug: () => chain(B(-.02, -.38, .80), RX(-.06), S(1.05)),
        };
        for (const k in props) { const pwv = propW[k]; if (pwv < .02) continue; const m = mul(where[k](), S(max(.001, pwv))); for (const p of props[k]) { if (p.alpha < 1) gl.depthMask(false); solid(p.b, mul(m, p.m), p.tint, p.gloss, p.glow, p.alpha); gl.depthMask(true); } }
      }
      // eyes
      gl.useProgram(pEye.p); gl.uniformMatrix4fv(pEye.u.uVP, false, VP); gl.uniform3fv(pEye.u.uEye, eye); gl.uniform1f(pEye.u.uInk, an.face.ink); const E = an.face.size;
      for (let i = 0; i < 2; i++) { const side = i ? -1 : 1, big = 1 + (side < 0 ? .30 * (propW.lens || 0) : 0) + .30 * max(0, c.eo - 1) + .24 * c.mo; gl.uniform4f(pEye.u.uS, E[0] * big, E[1] * big, E[2], opens[i]); gl.uniform3f(pEye.u.uE, c.ec, c.es, side); gl.uniformMatrix4fv(pEye.u.uM, false, chain(headM, seat.eyes[i], RZ(-.10 * side * (1 - min(1, opens[i] * 1.6))))); bind(gEye, 1); gl.drawElements(gl.TRIANGLES, gEye.n, gl.UNSIGNED_SHORT, 0); }
      // fur: skins first (solid), then the hair layers from the back part to the front part
      gl.useProgram(pFur.p); const f = pFur.u; gl.uniformMatrix4fv(f.uVP, false, VP); gl.uniform3fv(f.uEye, eye); gl.uniform1f(f.uT, time % 1142); hairStep(headM); gl.uniform1i(f.uTex, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tFur);
      const list = Object.keys(an.parts).map((n) => { const p = at(M[n], [0, 0, 0]); return { n, p: an.parts[n], m: M[n], z: Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) - (n === 'head' ? .22 : 0), occ: occFor(n) }; }).sort((a, b) => b.z - a.z);
      const set = (o) => { gl.uniformMatrix4fv(f.uM, false, o.m); gl.uniform1f(f.uLen, o.p.len * min(1, .35 + shells / 26)); gl.uniform1f(f.uFew, clamp((26 - shells) / 14, 0, 1)); /* few layers: shorter and thicker fur that swings less, so that no gap shows at the edge */ gl.uniform4fv(f.uSpot, o.n === 'head' ? seat.spots : NONE); gl.uniform4fv(f.uOcc, o.occ); bind(o.p.b, 0b111111);
        let g = hair.lag; if (o.n !== 'head') { const p = o.p.pos || [0, 0, 0], t = new Float32Array(16); for (let i = 0; i < 3; i++) t[12 + i] = g[i] * p[0] + g[4 + i] * p[1] + g[8 + i] * p[2] + g[12 + i]; g = t; } gl.uniformMatrix4fv(f.uLag, false, g); };
      gl.enable(gl.CULL_FACE); gl.disableVertexAttribArray(6); gl.vertexAttrib1f(6, 0); divisor(0);
      for (const o of list) { set(o); gl.drawElements(gl.TRIANGLES, o.p.b.n, gl.UNSIGNED_SHORT, 0); }
      gl.enable(gl.CULL_FACE); gl.useProgram(pFur.p); gl.depthMask(false);
      for (const o of list) {
        set(o);
        if (canInst) { gl.bindBuffer(gl.ARRAY_BUFFER, hBuf); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 1, gl.FLOAT, false, 0, 0); divisor(1); if (v2) gl.drawElementsInstanced(gl.TRIANGLES, o.p.b.n, gl.UNSIGNED_SHORT, 0, shells); else inst.drawElementsInstancedANGLE(gl.TRIANGLES, o.p.b.n, gl.UNSIGNED_SHORT, 0, shells); }
        else for (let i = 1; i <= shells; i++) { gl.vertexAttrib1f(6, i / shells); gl.drawElements(gl.TRIANGLES, o.p.b.n, gl.UNSIGNED_SHORT, 0); }
      }
      if (canInst) divisor(0); gl.disableVertexAttribArray(6); gl.disable(gl.CULL_FACE);
      // hearts, notes, stars
      gl.useProgram(pFx.p); gl.uniformMatrix4fv(pFx.u.uVP, false, VP); gl.uniform1f(pFx.u.uShadow, 0); gl.uniform1i(pFx.u.uTex, 0); gl.bindTexture(gl.TEXTURE_2D, tFx); for (let i = 0; i < 6; i++) gl.disableVertexAttribArray(i); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.uniform3f(pFx.u.uR, 1, 0, 0); gl.uniform3f(pFx.u.uU, 0, 1, 0);
      // Nothing that flies is cut by the edge of the window: it fades before it gets there, and what stands still (stay) moves in.
      const spr = (id, x, y, z, s, a, r, stay) => {
        const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15], hx = s * VP[0] / w, hy2 = s * VP[5] / w; let nx = (VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w, ny = (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w;
        if (stay) { x += (clamp(nx, hx - .98, .98 - hx) - nx) * w / VP[0]; y += (clamp(ny, hy2 - .98, .98 - hy2) - ny) * w / VP[5]; } else a *= smooth(0, .14, 1 - abs(nx) - hx * .8) * smooth(0, .14, 1 - abs(ny) - hy2 * .8);
        if (a < .01) return; gl.uniform3f(pFx.u.uPos, x, y, z); gl.uniform2f(pFx.u.uSize, s, s); gl.uniform1f(pFx.u.uAlpha, a); gl.uniform1f(pFx.u.uRot, r); gl.uniform4f(pFx.u.uUvr, (id % 8) / 8, 1 - ((id / 8 | 0) + 1) / 4, .125, .25); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      for (const k in FX) {
        const e = FX[k], w1 = fxW[k] || 0; if (w1 < .03) continue; const hy = headM[13];
        if (e.dots) { for (let i = 0; i < 3; i++) { const p = .5 + .5 * sin(time * 5 - i * .9); spr(FXI.dot, c.x + .62 + i * .15, hy + .52 + p * .05, .2, e.size * (.8 + .4 * p), w1 * (.45 + .55 * p), 0); } continue; }
        if (e.badge) { spr(FXI.sun, c.x - .72, hy + .62 + .02 * sin(time * 2), .1, e.size * w1, w1, .4 * sin(time * .6), true); continue; }
        if (e.tick) { const q = clamp((time - t0) * 3.2, 0, 1), pop = q < 1 ? sin(q * PI * .62) * 1.06 : 1; spr(FXI.check, c.x + .46, hy + .70, .45, .185 * pop * w1, w1, -.08 * sin(time * 3), true); }
        for (let i = 0; i < e.n; i++) {
          const ph = (time / e.life + i / e.n) % 1, sd = sin(i * 12.9 + Math.floor(time / e.life + i / e.n) * 7.7), s2 = e.two ? (i % 2 ? 1 : -1) : sd;
          const by = k === 'zzz' ? hy + .36 : k === 'tear' ? hy + an.face.y - .07 : e.floor ? e.from[1] : e.from[1] + (hy - 1.30); const bz = k === 'tear' ? headM[14] + an.face.deep + .10 : e.from[2] + (k === 'zzz' ? headM[14] * .4 : 0);
          spr(FXI[e.set[i % e.set.length]], c.x + e.from[0] + s2 * (k === 'tear' ? an.face.x + .035 : e.spread) + (e.dx || 0) * ph + e.sway * sin(ph * 7 + i), by + e.rise * ph + (k === 'spark' ? .5 * abs(sd) : 0), bz, e.size * (k === 'zzz' ? .5 + ph : .55 + .45 * min(1, ph * 5)), w1 * smooth(0, .15, ph) * (1 - smooth(.7, 1, ph)), .25 * sin(ph * 5 + i));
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
      // slow phone: a smaller picture and fewer hair layers, so it stays smooth
      if (frames > 40 && !opts.quality) { slow += raw > .045 ? 1 : -1; slow = max(0, slow); if (slow > 40) { // by turns fewer dots and fewer layers: with too few layers the hair would fall apart into dots
          if (sharp > .56 && sharp * 26 >= shells) sharp *= .82; else if (shells > 11) setShells(max(11, Math.round(shells * .72))); else if (sharp > .56) sharp *= .82; slow = 0; slowed = true; } }
    }
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; }) : null; io?.observe(el);
    const onMove = (e) => { const r = canvas.getBoundingClientRect(); if (!r.width) return; pointer = [clamp((e.clientX - r.left - r.width / 2) / r.width * 1.6, -1, 1), clamp(-(e.clientY - r.top - r.height * .4) / r.height * 1.6, -1, 1)]; pointerAt = time; };
    root.addEventListener('pointermove', onMove, { passive: true });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (dead) return; dead = true; try { opts.onLost && opts.onLost(); } catch { /* page */ } });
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
      /** Tap: the top → a pat, the middle → a tickle, a side → it jumps up to you. x, y: -1..1 from the centre. */
      poke(x = 0, y = 0) { sqV += 2.2; if (work) return 'poke'; const a = y > .18 ? 'pat' : abs(x) > .34 ? 'highfive' : 'tickle'; queue = []; start(a, 2.6); return a; },
      setFrame(f) { opts.frame = f; },
      setGaze(x, y) { gaze = [clamp(x, -1, 1), clamp(y, -1, 1)]; }, setLevel(v) { level = clamp(+v || 0, 0, 1); },
      /** Another pet, with what it wears (nothing said: it keeps on what the one before wore). */
      setChar(id, w) { if (PETS[id]) { char = id; if (w) wear = clothes(w); load(); sqV += 1.6; } },
      /** Puts things on: { head, face, neck, waist }. Nothing for a place takes off what was there. */
      setWear(w) { const n = clothes(w); if (JSON.stringify(n) === JSON.stringify(wear)) return; wear = n; load(); sqV += 1.6; }, setStyle(s) { style = s === 'plush' ? 'plush' : 'real'; load(); sqV += 1.6; },
      get action() { return action; }, get working() { return work; }, get char() { return char; }, get quality() { return quality; }, get shells() { return shells; },
      pause() { running = false; }, resume() { running = true; last = 0; }, canvas,
      /** Tests and still pictures: jump to a moment and draw it. o: a few values of the pose changed, like where it looks. */
      still(a, secs = 1.2, o) { running = false; if (!props) { props = buildProps(); for (const k in props) props[k].forEach((p) => { p.b = up1(p.g); p.g = null; }); } queue = []; start(a, 0); microAt = Infinity; nextBlink = Infinity; blinkAt = -9; const n = Math.ceil((secs + 1.5) * 40); t0 = time + 1.5 - 0; t0 = time; for (let i = 0; i < n; i++) { time += .025; pose(.025); } cam.d = cam.y = cam.w = cam.h = 0; const keep = { ...cur }; Object.assign(cur, o); draw(); Object.assign(cur, keep); },
      destroy() { dead = true; cancelAnimationFrame(raf); io?.disconnect(); root.removeEventListener('pointermove', onMove); bufs.forEach((o) => { gl.deleteBuffer(o.vb); gl.deleteBuffer(o.ib); }); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); },
    };
    return api;
  }

  // ---------- pictures of a dressed pet ----------
  // For the places where the 3D pet cannot be: the moment before it shows, notifications, the phone's home screen.
  // Each name is a pose, its moment, and what is different in it: where it looks, how loud it is.
  const LOOKS = {
    idle: ['idle', 1.2], idle_1: ['idle', 1.2, { gx: -.62, gy: .12 }], idle_2: ['idle', 1.2, { gx: .6, gy: .34 }], wake: ['wake', 3.6], wake_1: ['wake', 3.6, { gx: -.5, gy: .12 }],
    bible: ['bible', 1], bible_1: ['bible', 1, { gx: 0, gy: .1 }], listen: ['listen', 1.2], listen_1: ['listen', 1.2, { gx: .4, gy: .2 }], happy: ['happy', 1.05], happy_1: ['happy', 1.05, { eo: 1, gy: .1 }],
    love: ['love', 1.2], love_1: ['love', 2], sleep: ['sleep', 1.6], sleep_1: ['sleep', 2.9], code: ['code', 1.1], code_1: ['code', 1.1, { gx: -.35 }], read: ['read', 1], read_1: ['read', 1, { gx: .3 }],
    write: ['write', 1.1], write_1: ['write', 1.1, { gx: 0, gy: .1 }], draw: ['draw', 1.1], draw_1: ['draw', 1.1, { gx: 0, gy: .1 }], think: ['think', 1.2], sleepy: ['yawn', 1.2], sad: ['cry', 1.2], talk0: ['talk', 1.2, { mo: 0 }], talk1: ['talk', 1.2, { mo: .8 }],
    complete: ['complete', 1.4], sing: ['sing', 1.2], jump: ['jump', .42], dance: ['dance', .9],
  };
  let easel = false;
  /**
   * Draws them one after another with a rest between, so nothing on the page stops: each(name, canvas), at the end end(how many).
   * o: { char, wear, names, square, size, quality }. Framed like the app's own still pictures (480 x 576, or size), or square for the home screen
   * (400 x 400): a step back, so nothing is cut, then all pictures of one pose get the same square, as wide as the pet, standing at the bottom.
   */
  function looks(o, each, end) {
    if (easel) return false; easel = true;
    const W = o.square ? 900 : 800, H = o.square ? 900 : 960, left = o.names.filter((x) => LOOKS[x]), box = document.createElement('div');
    box.style.cssText = `position:fixed;left:-3000px;top:0;width:${W}px;height:${H}px;opacity:0;pointer-events:none`; document.body.append(box);
    let z = null, n = 0, set = [];
    const paper = (w, h, read) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: read }); g.imageSmoothingQuality = 'high'; return [c, g]; };
    const stop = () => { easel = false; try { z && z.destroy(); } catch { /* gone */ } box.remove(); end && end(n); };
    const cut = () => {
      let l = W, t = H, r = 0, b = 0;
      for (const [, , g] of set) { const d = g.getImageData(0, 0, W, H).data; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 14) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; } }
      const side = max(r - l, b - t) + 14, x0 = (l + r - side) / 2, y0 = b + 7 - side;
      for (const [name, c] of set) { const [k, g] = paper(400, 400); g.drawImage(c, x0, y0, side, side, 0, 0, 400, 400); each(name, k); n++; }
      set = [];
    };
    const one = () => {
      const name = left.shift(); if (!name || !z) { stop(); return; }
      try {
        z.still(...LOOKS[name]);
        if (o.square) { const [c, g] = paper(W, H, true); g.drawImage(z.canvas, 0, 0, W, H); set.push([name, c, g]); if (!left[0] || left[0].split('_')[0] !== name.split('_')[0]) cut(); }
        else { const [w, h] = o.size || [480, 576], [c, g] = paper(w, h); g.drawImage(z.canvas, 0, 0, w, h); each(name, c); n++; }
      } catch { stop(); return; }
      setTimeout(one, 260);
    };
    try { z = mount(box, { char: o.char, wear: o.wear, frame: 'close', bare: true, back: o.square ? 1.6 : 0, dpr: 1, quality: o.quality || 'mid', onLost() { z = null; } }); z.pause(); } catch { stop(); return false; }
    setTimeout(one, 60); return true;
  }

  root.ZolaiPet3 = { mount, looks, poses: Object.keys(LOOKS), colors: Object.keys(COLORS), pets: Object.keys(PETS).map((id) => ({ id, name: PETS[id].name, kind: PETS[id].kind })), actions: Object.keys(ACT), small: Object.keys(SMALL), loops: LOOPS, wear: Object.keys(WEAR).map((id) => ({ id, slot: WEAR[id].slot })), version: 3, _fx: fxCanvas };
})(typeof window !== 'undefined' ? window : globalThis);
