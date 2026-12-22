// Runs every pet, style and action through the real engine loop with a WebGL stand-in (no pictures).
const fs=require('fs');let raf=null,now=0,frames=0,draws=0;
const gl=()=>new Proxy({getShaderParameter:()=>true,createShader:()=>({}),createProgram:()=>({}),createBuffer:()=>({}),createTexture:()=>({}),getProgramParameter:(p,x)=>x==='ACTIVE_UNIFORMS'?0:true,getExtension:n=>n==='ANGLE_instanced_arrays'?{vertexAttribDivisorANGLE(){},drawElementsInstancedANGLE(){draws++}}:null,uniformMatrix4fv:(l,t,m)=>{if(m.some(v=>!Number.isFinite(v)))throw new Error('bad matrix')},drawElements(){draws++}},{get:(o,k)=>k in o?o[k]:/^[A-Z0-9_]+$/.test(String(k))?String(k):()=>undefined});
global.document={hidden:false,createElement:()=>({style:{},setAttribute(){},addEventListener(){},remove(){},clientWidth:200,clientHeight:240,getBoundingClientRect:()=>({width:200,height:240,left:0,top:0}),getContext:t=>t==='webgl'?gl():t==='2d'?new Proxy({},{get:(o,k)=>k in o?o[k]:()=>({addColorStop(){}}),set:(o,k,v)=>(o[k]=v,true)}):null})};
Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});global.requestAnimationFrame=f=>{raf=f;return 1};global.cancelAnimationFrame=()=>{};global.addEventListener=()=>{};global.removeEventListener=()=>{};
require('vm').runInThisContext(fs.readFileSync(process.argv[2],'utf8'));
const run=s=>{const n=Math.round(s*40);for(let i=0;i<n;i++){now+=25;raf(now);frames++}};const eq=(a,b,m)=>{if(a!==b)throw new Error(`${m}: ${a} != ${b}`)};
const seen=[];const p=ZolaiPet3.mount({prepend(){}},{char:'koko',onAction:a=>seen.push(a)});run(4);eq(p.action,'idle','after hello');
for(const c of ZolaiPet3.pets)for(const s of ['real','plush']){p.setChar(c.id);p.setStyle(s);run(.1)}
for(const f of ['full','close'])for(const a of ZolaiPet3.actions){p.setFrame(f);p.play(a);run(.8);eq(p.action,a,'play')}
p.sequence([{act:'jump',secs:1},{act:'dance',secs:1},{act:'sleep',secs:1}]);run(.5);eq(p.action,'jump','seq1');run(1);eq(p.action,'dance','seq2');run(1);eq(p.action,'sleep','seq3');run(1);eq(p.action,'idle','seq end');
p.work('code');run(20);eq(p.action,'code','work keeps');eq(p.working,true,'working');p.finish();run(.2);eq(p.action,'happy','finish');run(3);eq(p.action,'idle','rest');p.work('code');p.finish(false);eq(p.action,'cry','failed');run(5);eq(p.poke(0,.6),'pat','head');eq(p.poke(0,-.3),'tickle','tummy');eq(p.poke(.7,-.1),'highfive','paw');p.play('sleep',{secs:0});run(30);eq(p.action,'sleep','until told');p.stop();run(60);eq(p.action,'idle','stop');p.setLevel(.7);run(1);p.destroy();
for(const a of require(process.argv[3]).actions)if(a!=='stop'&&!ZolaiPet3.actions.includes(a))throw new Error('no action '+a);
console.log('ok: ',ZolaiPet3.actions.length,'actions,',ZolaiPet3.pets.length,'pets,',frames,'frames,',draws,'draws');
