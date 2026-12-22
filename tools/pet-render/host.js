// Runs the pet engine with a recording WebGL stand-in, then a small C++ rasteriser compiled from the SAME shader text draws the picture.
const fs=require('fs'),cp=require('child_process'),path=require('path');
const [,,engine,out,spec,W='420',H='420',cols='3',Qy='high',frame='full']=process.argv;
const w=+W,h=+H;const crypto=require('crypto');
global.window=undefined;
const C={ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,VERTEX_SHADER:3,FRAGMENT_SHADER:4,ACTIVE_UNIFORMS:5,COMPILE_STATUS:6,LINK_STATUS:7,DEPTH_TEST:8,BLEND:9,CULL_FACE:10,TRIANGLES:4,TRIANGLE_STRIP:5,TEXTURE_2D:20,RGBA:21,UNSIGNED_BYTE:22,FLOAT:23,UNSIGNED_SHORT:24,COLOR_BUFFER_BIT:1,DEPTH_BUFFER_BIT:2};
const progs=[];let calls=[],texs=[];
function makeGL(canvas){let buf={},attr={},uni={},prog=null,depthMask=true,cull=false,tex=null,div={},constH=0;
 const g={canvas};
 Object.assign(g,C,{createShader:t=>({t}),shaderSource:(s,x)=>s.src=x,compileShader(){},getShaderParameter:()=>true,createProgram:()=>({sh:[]}),attachShader:(p,s)=>p.sh.push(s),bindAttribLocation(){},linkProgram(p){p.vs=p.sh[0].src;p.fs=p.sh[1].src;let k=progs.findIndex(q=>q.vs===p.vs&&q.fs===p.fs);if(k<0){k=progs.length;progs.push({vs:p.vs,fs:p.fs});}p.id=k;const all=[...(p.vs+p.fs).matchAll(/uniform\s+(\w+)\s+([^;]+);/g)];p.us=[];for(const m of all)for(const n of m[2].split(',')){const nm=n.trim();if(!p.us.some(z=>z.name===nm.replace(/\[\d+\]/,'[0]')))p.us.push({name:nm.replace(/\[\d+\]/,'[0]')});}},
 getProgramParameter:(p,x)=>x===5?p.us.length:true,getActiveUniform:(p,i)=>p.us[i],getUniformLocation:(p,n)=>({p:p.id,n:n.replace('[0]','')}),useProgram:p=>prog=p.id,
 createBuffer:()=>({}),bindBuffer:(t,b)=>buf[t]=b,bufferData:(t,d)=>{buf[t].d=d},deleteBuffer(){},createTexture:()=>({}),bindTexture:(t,x)=>tex=x,texImage2D(...a){if(a.length===9){tex.id=texs.length;texs.push({n:a[3],d:a[8]});}else{tex.id=texs.length;texs.push({n:256,d:fxAtlas()});}},generateMipmap(){},texParameteri(){},texParameterf(){},pixelStorei(){},activeTexture(){},getExtension:n=>n==='ANGLE_instanced_arrays'?{vertexAttribDivisorANGLE:(i,n)=>div[i]=n,drawElementsInstancedANGLE:(m,n,t,o,c)=>rec(4,n,c)}:null,
 enableVertexAttribArray:i=>{(attr[i]=attr[i]||{}).on=1},disableVertexAttribArray:i=>{(attr[i]=attr[i]||{}).on=0},vertexAttribPointer:(i,n,t,z,s,o)=>Object.assign(attr[i]=attr[i]||{},{n,s:s/4,o:o/4,b:buf[1].d}),vertexAttrib1f:(i,v)=>constH=v,
 depthMask:v=>depthMask=v,enable:x=>{if(x===10)cull=true},disable:x=>{if(x===10)cull=false},viewport(){},clearColor(){},clearDepth(){},clear(){calls=[]},depthFunc(){},blendFunc(){},
 drawElements:(m,n)=>rec(4,n,0),drawArrays:(m,o,n)=>rec(5,n,0)});
 for(const n of ['uniformMatrix4fv'])g[n]=(l,t,v)=>l&&(uni[l.p+'.'+l.n]=[...v]);
 for(const n of ['uniform3fv','uniform4fv'])g[n]=(l,v)=>l&&(uni[l.p+'.'+l.n]=[...v]);
 for(const n of ['uniform1f','uniform2f','uniform3f','uniform4f','uniform1i'])g[n]=(l,...v)=>l&&(uni[l.p+'.'+l.n]=v);
 function rec(mode,n,inst){if(process.env.NOFX&&uni[prog+'.uShadow']&&uni[prog+'.uShadow'][0]<.5)return;const u={};for(const k in uni)if(k.startsWith(prog+'.'))u[k.slice(k.indexOf('.')+1)]=uni[k];const a=[];for(let i=0;i<7;i++){const x=attr[i];a.push(x&&x.on&&(i<6||inst)?{n:x.n,s:x.s,o:x.o,b:x.b}:null)}calls.push({prog,mode,n,inst,u,a,ix:mode===4?buf[2].d:null,depthMask,cull,tex:tex?tex.id:0,h:constH});}
 return g;}
function fxAtlas(){try{return new Uint8Array(fs.readFileSync(__dirname+'/fx.raw'));}catch{const d=new Uint8Array(256*256*4);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const a=Math.hypot(x%64-32,y%64-32)<20?255:0;const o=(y*256+x)*4;const k=(x>>6)+(3-(y>>6))*4;d[o]=a&&[242,255,124,255,127,74,143,255,110,18,226,26,15,200,255,201][k];d[o+1]=a&&[56,190,92,106,140,168,123,90,74,165,113,115,157,196,255,138][k];d[o+2]=a&&[107,60,255,156,255,255,255,79,255,148,10,232,88,214,255,70][k];d[o+3]=a;}return d;}}
global.document={hidden:false,createElement:()=>({style:{},setAttribute(){},addEventListener(){},clientWidth:w,clientHeight:h,getContext(t){if(t==='webgl2')return null;if(t==='webgl')return makeGL(this);return new Proxy({},{get:(o,k)=>k in o?o[k]:()=>({addColorStop(){}}),set:(o,k,v)=>(o[k]=v,true)});},getBoundingClientRect:()=>({width:w,height:h,left:0,top:0})})};
Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});global.requestAnimationFrame=()=>0;global.cancelAnimationFrame=()=>{};global.addEventListener=()=>{};global.removeEventListener=()=>{};global.devicePixelRatio=2;
require('vm').runInThisContext(fs.readFileSync(engine,'utf8'),{filename:engine});
const items=spec.split(',');const jobs=[];
const chunks=[];let off=0;const put=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);chunks.push(b);const o=off;off+=b.length;return o;};const seen=new Map();const putA=a=>{if(!seen.has(a))seen.set(a,put(a));return seen.get(a);};
const L=[];const texSeen=new Map();
for(const s of items){const[c,st,a,t]=s.split(':');calls=[];const el={prepend(){},clientWidth:w,clientHeight:h};const p=ZolaiPet3.mount(el,{char:c,style:st,quality:Qy,frame});p.still(a,+t||1.2);
 L.push(`J ${calls.length}`);
 for(const k of calls){const tx=texs[k.tex];if(tx&&!texSeen.has(k.tex))texSeen.set(k.tex,[tx.n,put(tx.d)]);
  L.push(`C ${k.prog} ${k.mode} ${k.n} ${k.inst||0} ${k.depthMask?1:0} ${k.cull?1:0} ${tx?k.tex:-1} ${k.h} ${k.ix?putA(k.ix):-1} ${k.ix?k.ix.length:0}`);
  for(const x of k.a)L.push(x?`A ${x.n} ${x.s||x.n} ${x.o} ${putA(x.b)} ${x.b.length}`:'A 0 0 0 0 0');
  const us=Object.entries(k.u);L.push(`U ${us.length}`);for(const[n,v]of us)L.push(`${n} ${v.length} ${v.join(' ')}`);}}
const head=[`H ${w*2} ${h*2} ${items.length} ${cols}`,`T ${texSeen.size}`,...[...texSeen].map(([i,[n,o]])=>`${i} ${n} ${o}`),...L].join('\n');
fs.writeFileSync('/tmp/scene.txt',head+'\n');fs.writeFileSync('/tmp/scene.bin',Buffer.concat(chunks));
// shaders → C++
function conv(src,ns,kind,V){src=src.replace(/precision highp float;/,'');const decl=[];const grab=(q)=>{src=src.replace(new RegExp('\\b'+q+'\\s+(\\w+)\\s+([^;]+);','g'),(m,t,l)=>{l.split(',').forEach(n=>decl.push([q,t,n.trim()]));return '';});};['attribute','varying','uniform'].forEach(grab);
 src=src.replace(/\.(xyz|xy|zw)\b(?!\()/g,'.$1()').replace(/\bvUv\*\.13\+\.37/,'vUv*.13+.37');src=src.replace(/discard;/g,'{DISC=true;return;}').replace(/void main\(\)/,`void ${kind}()`).replace(/\bconst vec3/g,'static const vec3');src=src.replace(/vec2 q=vec2\(([^;]*)\)\*uSize;/,'vec2 q=vec2($1)*uSize;');return{decl,src};}
let cc='#include "glsl.h"\nthread_local bool DISC;thread_local vec4 gl_Position,gl_FragColor;\n';const size={float:1,vec2:2,vec3:3,vec4:4,mat4:16};const AI=['aPos','aNor','aCol','aComb','aUv','aLen','aH'];
progs.forEach((p,i)=>{const a=conv(p.vs,i,'vs'),b=conv(p.fs,i,'fs');const nm=x=>x.replace(/\[.*/,'');cc+=`namespace P${i}{using namespace G;\n`;const un=new Map();for(const[q,t,n]of[...a.decl,...b.decl]){if(q==='uniform')un.set(nm(n),[t,n]);}
 for(const[k,[t,n]]of un)cc+=t==='sampler2D'?`static sampler2D ${k};`:`static ${t} ${n};`;cc+='\n';for(const[q,t,n]of a.decl)if(q!=='uniform')cc+=`static thread_local ${t} ${n};`;
 cc+='\nnamespace V{'+a.src+'}\nnamespace F{'+b.src+'}\n';
 cc+=`void setU(const char*n,const float*v,int c){`;for(const[k,[t,n]]of un)if(t!=='sampler2D')cc+=`if(!strcmp(n,"${k}"))memcpy((void*)&${k},v,c*4);`;cc+='}\n';
 cc+=`void setT(const sampler2D&t){`;for(const[k,[t]]of un)if(t==='sampler2D')cc+=`${k}=t;`;cc+='}\n';
 cc+=`void setA(int i,const float*v){switch(i){`;for(const[q,t,n]of a.decl)if(q==='attribute')cc+=`case ${AI.indexOf(n)}:memcpy((void*)&${n},v,${size[t]*4});break;`;cc+='}}\n';
 const va=a.decl.filter(d=>d[0]==='varying');let o=0;let g='',s='';for(const[,t,n]of va){g+=`memcpy(o+${o},(void*)&${n},${size[t]*4});`;s+=`memcpy((void*)&${n},o+${o},${size[t]*4});`;o+=size[t];}
 let uvo=-1,oo=0;for(const[,t,n]of va){if(n==='vUv')uvo=oo;oo+=size[t];}
 cc+=`void getV(float*o){${g}}void putV(const float*o){${s}}const int NV=${o},UV=${uvo};}\n`;});
cc+=`#define ALL(X) ${progs.map((_,i)=>`X(${i})`).join(' ')}\n#include "raster.inc"\n`;
fs.writeFileSync('/tmp/scene.cc',cc);const hash=crypto.createHash('md5').update(cc+fs.readFileSync(__dirname+'/raster.inc')+fs.readFileSync(__dirname+'/glsl.h')).digest('hex').slice(0,10);const bin='/tmp/rs_'+hash;
if(!fs.existsSync(bin))cp.execSync(`g++ -O3 -ffast-math -fsingle-precision-constant -march=native -std=c++17 -w -I${__dirname} /tmp/scene.cc -o ${bin} -lpthread`,{stdio:'inherit'});
cp.execFileSync(bin,['/tmp/scene.txt','/tmp/scene.bin','/tmp/out.ppm'],{stdio:'inherit'});cp.execFileSync('python3',['-c','from PIL import Image;import sys;Image.open("/tmp/out.ppm").save(sys.argv[1])',out]);
