'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const fx=require('../assets/pixel-fx');
const {EXTRAS}=require('../assets/progression');
const window={ParryPixelFX:fx};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/combat-art'),'utf8'),{window});
const art=window.ParryCombatArt;

// A scaled stage under screen shake. Only whole backing pixels are allowed.
function draw(paint,zoom=1.625){
 const calls=[],stack=[];
 const original={a:zoom,d:zoom,e:3.21,f:-.7};
 let matrix=original;
 const ctx={
  globalAlpha:.8,fillStyle:'#000',
  getTransform(){return matrix},
  setTransform(a,b,c,d,e,f){
   assert.ok([a,d,e,f].every(Number.isInteger)&&a===d&&a>=1);
   assert.equal(b,0);assert.equal(c,0);
   matrix={a,d,e,f};
  },
  save(){stack.push([this.globalAlpha,this.fillStyle,matrix])},
  restore(){[this.globalAlpha,this.fillStyle,matrix]=stack.pop()},
  fillRect(x,y,w,h){
   assert.ok([x,y,w,h].every(Number.isInteger)&&w>0&&h>0);
   assert.ok(this.globalAlpha>=0&&this.globalAlpha<=.8);
   assert.match(this.fillStyle,/^#[a-f\d]{6}$/i);
   calls.push([this.fillStyle,this.globalAlpha,x*matrix.a+matrix.e,y*matrix.d+matrix.f,w*matrix.a,h*matrix.d]);
  }
 };
 paint(ctx);
 assert.equal(stack.length,0);
 assert.equal(matrix,original);
 assert.equal(ctx.globalAlpha,.8);
 assert.equal(ctx.fillStyle,'#000');
 return calls;
}
const point={x:128.3,y:84.2,scale:.68};
const impact=(kind,age,options)=>draw(c=>fx.clash(c,{...point,kind,age,...options}));

test('contact is neutral and each result has a distinct stepped silhouette without relying on color',()=>{
 const shapes=new Set();
 for(const [kind,end] of Object.entries({contact:78,miss:169,guard:156,parry:182,just:234})){
  const a=impact(kind,26);
  assert.ok(a.length>0);
  shapes.add(JSON.stringify(a.map(r=>r.slice(2))));
  assert.deepEqual(impact(kind,49),a);
  assert.notDeepEqual(impact(kind,52),a);
  assert.deepEqual(impact(kind,-1),[]);
  assert.deepEqual(impact(kind,end),[]);
  assert.deepEqual(impact(kind,0,{clarity:0}),[]);
 }
 assert.equal(shapes.size,5);
 assert.ok(impact('just',0,{flash:false}).length<impact('just',0).length);
});

test('late results keep their settling fragments without replaying the initial flash',()=>{
 for(const kind of ['just','parry','miss','guard']){
  assert.deepEqual(impact(kind,179,{delay:180}),[]);
  assert.deepEqual(impact(kind,180,{delay:180}),impact(kind,78));
  assert.deepEqual(impact(kind,42,{delay:31}),impact(kind,42));
 }
});

test('counter palette options use the same on-target picture and never paint a failed counter',()=>{
 const data={kind:'just',phase:.52,origin:point,target:{x:265,y:94},scale:.68};
 for(const kind of ['contact','guard','miss']){
  assert.deepEqual(draw(c=>art.counterSlash(c,{...data,kind})),[]);
 }
 const shape=draw(c=>art.counterSlash(c,data)).map(r=>r.slice(1));
 for(const tint of EXTRAS.find(x=>x.id==='slashTint').choices){
  const calls=draw(c=>{
   const {tip}=art.counterSlash(c,{...data,tint});
   assert.equal(tip.x,data.target.x);assert.equal(tip.y,data.target.y);
  });
  assert.deepEqual(calls.map(r=>r.slice(1)),shape);
  assert.deepEqual(new Set(calls.map(r=>r[0])),new Set([tint.glow,tint.edge,tint.fill,tint.core]));
 }
});

test('guardian auras follow the shared pose without covering the shield or using frame state',()=>{
 const S=require('../assets/motion-score'),M=require('../assets/motion-poses');
 const variants=['forge_master','frost_priest','endking'];
 for(const id of variants)for(const highGuard of [false,true]){
  const s=S.score({id,sequence:'chart',greatsword:true,highGuard});
  assert.equal(s.enemy.id,id);
  assert.equal(s.motionId,'guardian');
  assert.ok(s.style.greatsword);
  for(let i=1;i<s.hits.length;i++)assert.ok(Math.abs(s.hits[i]-s.hits[i-1]-s.enemy.rhythm[i-1]*s.beat)<1e-6);
  const at=t=>M.sample(s,t,S.adopted,'B',true);
  for(const zoom of [.47,1,2.18]){
   const frame=(t,q=at(t))=>draw(c=>{
    fx.guardianAura(c,id,q.enemy,t,1);
    fx.guardianAura(c,id,q.enemy,t,0,true);
   },zoom);
   const idle=frame(-840);
   assert.ok(idle.length);
   assert.notDeepEqual(idle,frame(-710,at(-840)));
   const actor=at(-840).enemy;
   const front=draw(c=>fx.guardianAura(c,id,actor,-840,0,true),zoom);
   const near=(x,y,r)=>front.some(([, ,px,py])=>Math.hypot((px-3.21)/zoom-x,(py+.7)/zoom-y)<r);
   assert.ok(near(actor.waist.x-20,actor.waist.y-20,16),id+' chest');
   assert.ok(near(actor.feet[0].x,actor.feet[0].y-14,15),id+' leading boot');
   for(const hit of s.hits){
    const q=at(hit);
    assert.ok(M.len(M.sub(q.enemy.tip,q.hero.contact))<1e-6);
    const calls=frame(hit,q);
    assert.ok(calls.length&&calls.every(([, ,x])=>x>(q.hero.contact.x+24)*zoom+3.21));
   }
   assert.deepEqual(frame(-840),idle);
  }
 }
 assert.deepEqual(draw(c=>fx.guardianAura(c,'guardian',null,0,1)),[]);
});

test('aura layers respect rank and combo thresholds',()=>{
 for(const key of ['rare','elite']){
  const paint=art[key+'Aura'];
  assert.deepEqual(draw(c=>paint(c,{e:{}})),[]);
  const run=front=>draw(c=>paint(c,{...point,now:350,e:{[key]:true}},front));
  assert.ok(run(false).length&&run(true).length);
  assert.notDeepEqual(run(false),run(true));
 }
 assert.deepEqual(draw(c=>art.comboAura(c,{combo:9})),[]);
 for(const [combo,tier] of [[10,1],[25,2],[50,3]]){
  assert.ok(draw(c=>assert.equal(art.comboAura(c,{...point,combo}).tier,tier)).length);
 }
});

test('sweeps, skill and enemy effects stay aligned to the pixel grid at phone and desktop scales',()=>{
 const a={footX:110,footY:150,shieldX:145,shieldY:105,shieldAngle:.52,grip:point,tip:{x:82,y:40},scale:.73};
 const ult={target:point,age:52,scale:a.scale,width:320,gripX:90,clarity:1};
 const heavy={...point,height:120,width:42,charge:.81,swing:0,now:555};
 for(const zoom of [.47,2.18]){
  for(const paint of [
   c=>fx.path(c,[point,a.tip,{x:94,y:38}],'#ffc064',true),
   c=>fx.path(c,[point,a.tip],'#fffada',false),
   c=>fx.bolt(c,a,310),c=>fx.fortitude(c,a,310),c=>fx.charged(c,a,310),c=>fx.frost(c,a),
   c=>fx.heavy(c,heavy),c=>fx.heavy(c,{...heavy,front:true}),c=>fx.phase(c,55,135,.55,200,.4),
   c=>fx.dust(c,point,100),c=>fx.ultimate(c,ult),
   c=>fx.debris(c,[{...point,life:800,max:1000,size:4,color:'#fffaaa'}],.72)
  ])assert.ok(draw(paint,zoom).length);
 }
 assert.deepEqual(draw(c=>fx.ultimate(c,{...ult,age:520})),[]);
 assert.deepEqual(draw(c=>fx.ultimate(c,{...ult,clarity:0})),[]);
 assert.deepEqual(draw(c=>fx.dust(c,point,156)),[]);
});
