'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const S=require('../assets/motion-score'),M=require('../assets/motion-poses');
const E=require('../assets/character-enemy-puppet'),H=require('../assets/character-hero-puppet');
const {makeHarness}=require('./helpers/game-harness');
const modes=['B','C','D'],results=['just','parry','guard','miss'],v=S.defaults;
const distance=(a,b)=>M.len(M.sub(a,b));
function close(a,b,epsilon=1e-6){assert.ok(Math.abs(a-b)<epsilon,`${a} vs ${b}`);}

test('actual guardian judgement, target and hit grid agree with lab scenarios',()=>{
 for(const elite of [false,true])for(const tempo of [0,6])for(const result of results){
  const g=makeHarness({},true);
  const offset=elite?70:0;
  g.dev().launch(5,'guardian:'+(elite?'elite':'normal'),true,'normal',false,tempo,'onehalf',offset);
  const s=S.score({sequence:'chart',elite,tempo,result,offset}),start=g.state().attackAt;
  for(const [i,hit] of s.hits.entries()){
   const at=g.state().attackAt,timing=g.bloodTest().timingInfo();
   close(at-start,hit);close(timing.target-at,offset);close(timing.windupLead,1.5*s.beat);
   assert.equal(timing.parryWindow,31);
   assert.equal(timing.windup,!S.keys(s,v,i,'C').short);
   if(result==='guard'){g.clock(at-150);g.hold();}
   if(['parry','just'].includes(result)){g.clock(at+s.input);g.parry();}
   for(const mode of modes){
    const q=M.sample(s,hit,v,mode);
    assert.equal(q.kind,s.delay?'contact':result);
    close(distance(q.enemy.tip,q.hero.contact),0);
    assert.equal(M.sample(s,hit+s.delay+.001,v,mode).kind,result);
   }
   g.frame(at+s.delay+.01);
   if(result==='guard')g.release();
   assert.equal(g.state().lastStrikeKind,result);
  }
 }
});

const bossCharts={
 ironwarden:[2,1,2],dirgekeeper:[3,1.5,1.5],timewarden:[1,2,1]
};
const charts={...bossCharts,rogue:[1.5,1.5,2],duelist:[2,1.5,1.5],slime:[4,4,4],
 wraith:[3,2,2],sentinel:[3,2,3],cantor:[3,1.5,2.5],clockwork:[2,1,3],
 knight:[2,2,3],ember_slime:[4,2,2],molten_sentinel:[3,2,1.5],
 golden_tone:[3,3,2],gem_slime:[4,4,3]};
test('roster selection follows each production score, including the 1.5 beat boundary',()=>{
 assert.deepEqual(S.ids,['guardian',...Object.keys(charts)]);
 assert.throws(()=>S.score({id:'unknown'}));
 for(const [id,gaps] of Object.entries(charts))for(const result of results){
  const g=makeHarness({},true);
  const s=S.score({id,result,sequence:'chart'});
  g.dev().launch(5,id+(s.enemy.rare?':rare':':normal'),true,'normal',false,0,'onehalf',0);
  const start=g.state().attackAt;
  assert.equal(s.enemy.id,id);
  assert.equal(g.state().enemy,id);
  for(const [i,hit] of s.hits.entries()){
   const at=g.state().attackAt;
   close(at-start,hit);
   const key=S.keys(s,v,i,'B');
   assert.equal(key.short,!g.bloodTest().timingInfo().windup);
   if(i)close(hit-s.hits[i-1],s.beat*gaps[i-1]);
   if(result==='guard'){g.clock(at-150);g.hold();}
   if(['just','parry'].includes(result)){g.clock(at+s.input);g.parry();}
   const q=M.sample(s,hit,v,'B');
   close(distance(q.hero.contact,q.enemy.tip),0);
   g.frame(at+s.delay+.01);
   if(result==='guard')g.release();
   assert.equal(g.state().lastStrikeKind,result);
  }
 }
 for(let bpm=72;bpm<=200;bpm++){
  const s=S.score({id:'dirgekeeper',bpm,sequence:'chart'});
  for(const i of [2,3]){
   assert.ok(S.keys(s,v,i,'B').short);
   assert.ok(!S.timing(s,s.hits[i]-10).windup);
  }
 }
});
test('the same painted forearm connects elbow, fist and tip without reversing the elbow bend',()=>{
 for(const id of ['rogue','duelist','wraith','sentinel','cantor','clockwork','golden_tone'])for(const result of results){
  const s=S.score({id,result,sequence:'chart'}),g=E.specs[id];
  for(let t=s.start;t<s.end;t+=4){
   const e=M.sample(s,t,v,'B').enemy;
   for(const [i,a] of g.arms.entries()){
    const bone=e.arms[i],upper=e.layers[a.upper],fore=e.layers[a.fore];
    close(distance(M.map(upper,a.elbow),fore.at),0);
    close(distance(M.map(fore,a.hand),e.grips[i]),0);
    close(distance(M.map(e.layers.lance||fore,a.tip),bone.tip),0);
    const x=M.dir(M.sub(bone.start,bone.elbow)),y=M.dir(M.sub(bone.hand,bone.elbow));
    const angle=Math.atan2(Math.sin(x-y),Math.cos(x-y))*(i?-1:1);
    assert.ok(angle>.35&&angle<Math.PI-.05,id+' elbow '+i+' at '+t);
   }
  }
 }
});
test('a diving claw and a palm thrust stay airborne with cloth attached to the body',()=>{
 for(const id of ['wraith','cantor']){
  const s=S.score({id,sequence:'chart'}),g=E.specs[id],at=t=>M.sample(s,t,v,'B').enemy;
  const high=at(-155),hit=at(0);
  assert.ok(high.waist.x-hit.waist.x>120);
  if(id==='wraith')assert.ok(hit.tip.y-high.tip.y>110);
  else{
   // The palm now starts at face height. The body still slides horizontally,
   // and the last drawing carries the hand forward into the shield.
   assert.ok(Math.abs(hit.waist.y-high.waist.y)<12);
   const drive=at(-10);
   assert.ok(drive.tip.x-hit.tip.x>Math.abs(hit.tip.y-drive.tip.y));
  }
  for(const t of [-155,-60,-33,-12,0,59,120,320]){
   const q=at(t);
   assert.deepEqual(q.feet,[]);
   for(const key of ['tail','cape','backArm','offhand']){
    if(g.parts[key])close(distance(M.map(q.layers.body,g.parts[key].pivot),q.layers[key].at),0);
   }
  }
 }
});
test('golden tone dives palm first, keeping the long sleeve outside the chest',()=>{
 const g=E.specs.golden_tone;
 for(const sequence of ['chart','rapid']){
  const s=S.score({id:'golden_tone',sequence}),at=t=>M.sample(s,t,v,'B').enemy;
  assert.ok(at(0).tip.y-at(-155).tip.y>100);
  assert.ok(at(-155).waist.x-at(0).waist.x>120);
  for(let i=0;i<s.hits.length;i++)for(const {t} of S.marks(s,v,i,'B')){
   const e=at(t),{start,elbow,hand}=e.arms[0];
   assert.deepEqual(e.feet,[]);
   assert.ok(hand.x<elbow.x&&elbow.x<start.x&&elbow.y>start.y);
   for(const key of ['tail','backArm']){
    close(distance(M.map(e.layers.body,g.parts[key].pivot),e.layers[key].at),0);
   }
  }
 }
});
test('gem slime compresses below the crystals and drives the whole pool into the hit',()=>{
 const s=S.score({id:'gem_slime'}),g=E.specs.gem_slime,b=M.fighters.gem_slime;
 const at=(t,tune=v)=>M.sample(s,t,tune,'B').enemy;
 const rest=at(s.start),high=at(-155),hit=at(0);
 const regular=S.score({id:'slime'});
 for(const t of [s.start,-155]){
  const other=M.sample(regular,t,v,'B').enemy;
  assert.ok(Math.abs(at(t).waist.x-other.waist.x)<10,'stay close to the regular slime at rest and at full draw');
 }
 assert.ok(high.waist.x-rest.waist.x>70,'retain the visible pullback');
 assert.ok(high.waist.x-hit.waist.x>155,'drive the entire body through the approach');
 assert.ok(high.layers.base.sy<.7&&at(-10).layers.base.sy>1);
 assert.ok(high.grip.y-high.tip.y>50);
 for(const tune of [v,{...v,step:32,transfer:125},{...v,step:0,transfer:50}]){
  for(let t=s.start;t<s.end;t+=4){
   const e=at(t,tune),{base,body,lobe}=e.layers;
   for(const foot of e.feet)close(foot.y,M.Y);
   for(const x of [740,1280]){
    close(distance(M.map(body,[x,b.split]),M.map(base,[x,b.split])),0);
   }
   close(distance(e.head,M.map(body,[1280,80])),Math.hypot(1280-g.face[0],80-g.face[1])*b.scale);
   close(distance(M.map(body,g.lobe.pivot),lobe.at),0);
   assert.ok(M.map(body,[g.width,0]).x<M.W);
  }
  assert.ok(at(-.01,tune).tip.x-at(0,tune).tip.x>12);
 }
});
test('cantor folds the palm towards the hood without crossing the chest or resetting mid-lift',()=>{
 const s=S.score({id:'cantor',sequence:'chart'});
 for(const i of [0,2]){
  const {hit,short,lift,swing,hold}=S.keys(s,v,i,'B');
  const arm=t=>M.sample(s,t,v,'B').enemy;
  if(!short){
   let reach=Infinity;
   for(let t=hit-lift;t<=hit-swing-hold;t+=2){
    const {start,hand}=arm(t).arms[0];
    assert.ok(start.x-hand.x<=reach+1e-6);
    reach=start.x-hand.x;
   }
  }
  for(const {name,t} of S.marks(s,v,i,'B')){
   if(!['最大溜め','踏み込み','追撃','中割り','反動'].includes(name))continue;
   const e=arm(t),{start,elbow,hand}=e.arms[0];
   assert.ok(hand.x<elbow.x && elbow.x<start.x && elbow.y>start.y,name);
   assert.ok(M.map(e.layers.weapon,[383,683]).x<start.x,name+' cuff');
   if(name!=='中割り')assert.ok(hand.y<start.y,name+' palm');
  }
 }
});
test('sentinel lifts its shield and clears the floor through the rising cut and recovery',()=>{
 for(const result of results){
  const s=S.score({id:'sentinel',result,slide:false});
  const at=t=>M.sample(s,t,v,'B').enemy;
  assert.ok(at(-33).tip.y-at(0).tip.y>45);
  for(let t=-160;t<500;t+=2){
   const q=at(t);
   assert.ok(q.tip.y<=M.Y-7);
   assert.ok(M.map(q.layers.guard,[221,967]).y<=M.Y-3);
   close(distance(q.feet[1],at(-160).feet[1]),0);
  }
 }
});
test('piston slides inside its housing, including the one-beat third attack',()=>{
 const s=S.score({id:'clockwork',sequence:'chart'});
 close(s.hits[2]-s.hits[1],s.beat);
 const at=t=>M.sample(s,t,v,'B').enemy;
 for(const hit of s.hits){
  const ready=at(hit-95),contact=at(hit);
  assert.ok(ready.waist.x-contact.waist.x>70);
  assert.ok(Math.abs(ready.layers.gear.angle-contact.layers.gear.angle)>1);
  let previous=Infinity;
  for(const dt of [-95,-55,-33,-12,0]){
   const e=at(hit+dt),shaft=e.layers.lance;
   close(shaft.angle,e.layers.weapon.angle);
   const pull=M.sub(shaft.at,e.grip),axis=M.sub(e.tip,shaft.at);
   close(pull.x*axis.y-pull.y*axis.x,0);
   assert.ok(M.len(pull)<=previous+1e-6);
   previous=M.len(pull);
  }
  close(previous,0);
 }
});
test('alternating blades pass through one shared guard and never draw a trail across hands',()=>{
 const s=S.score({id:'duelist',sequence:'rapid',bpm:200});
 for(const [i,h] of s.hits.entries()){
  const k=S.keys(s,v,i,'B'),at=t=>M.sample(s,t+h,v,'B').enemy;
  for(const t of [-33,-12,0,k.recoil])assert.equal(at(t).active,i%2);
  if(i===2)continue;
  const before=at(k.finish-.001),after=at(k.finish+.001);
  for(let arm=0;arm<2;arm++)close(distance(before.arms[arm].tip,after.arms[arm].tip),0,.01);
  for(const f of M.trace(s,h+k.finish+10,v,'B')){
   const blade=M.sample(s,f.time,v,'B').enemy.arms[(i+1)%2];
   close(distance(f.enemy.tip,blade.tip),0);close(distance(f.enemy.hand,blade.hand),0);
  }
 }
});
test('slime covers the gap with its body and bunches up against the shield',()=>{
 const s=S.score({id:'slime'}),g=E.specs.slime,at=t=>M.sample(s,t,v,'B').enemy;
 const loaded=at(-150),hit=at(0);
 assert.ok(loaded.layers.body.sy<.65&&at(-12).layers.body.sy<.9&&hit.layers.body.sy>1.15);
 assert.ok(hit.layers.lobe.sx<.6);
 // The centre travels at least as far as the leading edge. The final
 // drawing must not bridge a stationary body to the shield with a long tip.
 const travel=loaded.waist.x-hit.waist.x;
 assert.ok(travel>180&&travel>=loaded.tip.x-hit.tip.x);
 assert.ok(hit.head.x-hit.tip.x<45);
 for(const fps of [30,60,120]){
  let previous=hit.waist.x;
  for(let n=1;n*1000/fps<v.swing;n++){
   const x=at(-n*1000/fps).waist.x;
   assert.ok(x>previous);
   previous=x;
  }
 }
 for(let t=s.start;t<s.end;t+=5){
  const e=at(t);
  for(const foot of e.feet)close(foot.y,M.Y);
  close(distance(M.map(e.layers.body,g.lobe.pivot),e.layers.lobe.at),0);
  close(distance(e.tip,M.map(e.layers.lobe,g.lobe.tip)),0);
 }
});
test('knight matches the hero in height and closes the distance without stretching the rear leg',()=>{
 const s=S.score({id:'knight',sequence:'rapid'}),at=t=>M.sample(s,t,S.adopted,'B');
 const {hero,enemy}=at(s.start);
 close(enemy.waist.x,342);
 assert.ok(Math.abs(enemy.head.y-hero.head.y)<5);
 for(const [i,hit] of s.hits.entries()){
  const {swing}=S.keys(s,S.adopted,i,'B');
  const ready=at(hit-swing).enemy,impact=at(hit);
  close(ready.feet[1].x-impact.enemy.feet[1].x,i?28:54);
  close(distance(impact.enemy.tip,impact.hero.contact),0);
  assert.ok(impact.enemy.feet[0].x<impact.enemy.waist.x);
  assert.ok(impact.enemy.restHip.x-impact.enemy.waist.x<=S.adopted.step);
 }
});
test('knight step keeps production timing, holds the load and lands without a backward snap',()=>{
 const v=S.adopted;
 for(const bpm of [112,180])for(const result of results){
  const base=S.score({id:'knight',bpm,result,sequence:'rapid'});
  const s=S.score({id:'knight',bpm,result,sequence:'rapid',knightStep:true});
  const at=t=>M.sample(s,t,v,'B');
  assert.equal(S.live({enemy:s.enemy,beat:s.beat,attackAt:0,now:-1}).style,base.style);
  assert.deepEqual(s.hits,base.hits);
  assert.equal(s.delay,base.delay);
  for(const [i,hit] of s.hits.entries()){
   const {swing,hold,short}=S.keys(s,v,i,'B'),impact=at(hit);
   assert.equal(short,i>0);
   close(distance(impact.enemy.tip,impact.hero.contact),0);
   if(!short)close(distance(at(hit-swing-hold).enemy.tip,at(hit-swing).enemy.tip),0);
   let prev=at(hit-swing).enemy;
   for(let dt=-swing+1;dt<=0;dt++){
    const e=at(hit+dt).enemy;
    assert.ok(e.waist.x<=prev.waist.x+1e-6);
    if(dt>=-swing*.09)close(distance(e.feet[0],impact.enemy.feet[0]),0);
    prev=e;
   }
  }
 }
});
test('knight step spreads the cut, guard return and follow-up over readable frames',()=>{
 function peak(knightStep,start,end){
  const s=S.score({id:'knight',bpm:112,result:'guard',sequence:'rapid',knightStep});
  const tip=t=>M.sample(s,t,S.adopted,'B').enemy.tip;
  let max=0;
  for(let t=start+1000/60;t<=end;t++)max=Math.max(max,distance(tip(t),tip(t-1000/60)));
  return max;
 }
 for(const [start,end] of [[-135,0],[33,390],[400,535]]){
  assert.ok(peak(true,start,end)<peak(false,start,end)*.65);
 }
});
test('knight clears the helm with a rigid grip and keeps the near shield on the arm',()=>{
 const k=require('../assets/character-knight-puppet').PIVOTS;
 for(const knightStep of [false,true])for(const result of results){
  const s=S.score({id:'knight',sequence:'rapid',bpm:180,result,knightStep});
  const at=t=>M.sample(s,t,v,'B').enemy;
  const ready=at(-155),pass=at(knightStep?-45:-33),hit=at(0);
  // Check clearance relative to the knight's height, independent of camera scale.
  const height=M.Y-ready.head.y;
  assert.ok(ready.tip.x>ready.head.x+height && pass.tip.y<pass.head.y-.8*height);
  assert.ok(hit.tip.y-pass.tip.y>1.3*height);
  assert.ok(ready.arms[1].hand.y<hit.arms[1].hand.y-.2*height);
  for(let t=s.start;t<s.end;t+=4){
   const e=at(t),[far,near]=e.arms,l=e.layers;
   close(distance(M.map(l.swordUpper,k.swordElbow),l.weapon.at),0);
   close(distance(M.map(l.weapon,k.grip),far.hand),0);
   close(distance(M.map(l.weapon,k.tip),e.tip),0);
   close(distance(M.map(l.body,k.shieldShoulder),near.start),0);
   close(distance(M.map(l.shieldUpper,k.shieldElbow),M.map(l.shieldFore,k.shieldElbow)),0);
   close(distance(M.map(l.shieldFore,k.shieldHand),M.map(l.shield,k.shieldHand)),0);
   close(distance(M.map(l.body,l.plumeTail.pivot),l.plumeTail.at),0);
   close(distance(e.feet[1],e.restFeet[1]),0);
   const a=M.sub(far.start,far.elbow),b=M.sub(far.hand,far.elbow);
   assert.ok(a.x*b.y-a.y*b.x>0);
  }
 }
});
test('ember slime springs off the floor, hangs once and lands with the whole body',()=>{
 const s=S.score({id:'ember_slime'}),k=S.keys(s,v,0,'B'),at=t=>M.sample(s,t,v,'B').enemy;
 const high=at(-k.swing-k.hold),hit=at(0);
 assert.ok(at(-k.lift).layers.body.sy<.6);
 assert.ok(high.footLift>70 && high.waist.x-hit.waist.x>180);
 close(high.footLift,at(-k.swing).footLift);
 let last=0;
 for(let t=-k.lift;t<-k.swing-k.hold;t+=4){
  const e=at(t);
  if(last>0)assert.ok(e.footLift>last);
  last=e.footLift;
 }
 for(const dt of [-55,-33,-12,0]){
  const e=at(dt);
  assert.ok(e.footLift<last);
  last=e.footLift;
 }
 for(const t of [-k.lift,0,k.finish])close(at(t).feet[0].y,M.Y);
 assert.ok(hit.layers.body.sy>1.15 && hit.layers.lobe.sx<.6);
 for(let t=s.start;t<s.end;t+=4){
  const e=at(t);
  for(const foot of e.feet)close(foot.y+e.footLift,M.Y);
  close(distance(M.map(e.layers.body,E.specs.slime.lobe.pivot),e.grip),0);
 }
});
test('both sentinels share the entire cut and recoil but keep their own fourth beat',()=>{
 const score=(id,opts)=>S.score({id,...opts});
 for(const sequence of ['single','rapid'])for(const result of results){
  const a=score('sentinel',{sequence,result}),b=score('molten_sentinel',{sequence,result});
  for(let t=a.start;t<a.end;t+=16){
   assert.deepEqual(M.sample(a,t,v,'B').enemy,M.sample(b,t,v,'B').enemy);
  }
 }
 const iron=score('sentinel',{sequence:'chart'}),molten=score('molten_sentinel',{sequence:'chart'});
 assert.equal(S.keys(iron,v,3,'B').short,false);
 assert.equal(S.keys(molten,v,3,'B').short,true);
});
test('molten sentinel raises the shield and shortens the last windup without flipping the arm',()=>{
 const s=S.score({id:'molten_sentinel',sequence:'chart'}),hit=s.hits[3];
 const at=t=>M.sample(s,t,v,'B').enemy;
 assert.ok(S.keys(s,v,3,'B').short);
 assert.ok(at(-155).layers.guard.angle>at(-900).layers.guard.angle+.4);
 assert.ok(at(hit-95).tip.y>at(-95).tip.y+70);
 assert.ok(at(hit-33).tip.y>at(hit).tip.y+40);
 for(let t=s.start;t<s.end;t+=4){
  const e=at(t),a=e.arms[0],b=M.sub(a.start,a.elbow),c=M.sub(a.hand,a.elbow);
  assert.ok(b.x*c.y-b.y*c.x<0);
  close(distance(M.map(e.layers.upper,E.specs.sentinel.arms[0].elbow),e.layers.weapon.at),0);
  assert.ok(e.tip.y<=M.Y-7 && M.map(e.layers.guard,[221,967]).y<=M.Y-3);
 }
});
test('each new attack keeps a passing pose and reverses its strike after the shield hold',()=>{
 for(const id of Object.keys(charts).filter(id=>!bossCharts[id]))for(const result of ['just','parry']){
  for(const sequence of ['single','chart','rapid'])for(const bpm of [86,200]){
   const s=S.score({id,sequence,bpm,result});
   for(const [i,h] of s.hits.entries()){
    const k=S.keys(s,v,i,'B'),at=t=>M.sample(s,h+t,v,'B').enemy;
    const pass=at(-k.swing*.33);
    assert.ok(distance(pass.tip,at(-k.swing*.13).tip)>10);
    for(const progress of [.12,.35,.65,.88]){
     const a=at(-k.swing*progress),b=at(k.stop+progress*(k.recoil-k.stop));
     for(const key of ['tip','grip','waist','head'])close(distance(a[key],b[key]),0);
    }
    for(const extreme of [1,2]){
     const tune=Object.fromEntries(Object.entries(S.schema).map(([key,data])=>[key,data[extreme]]));
     const q=M.sample(s,h,tune,'B');
     close(distance(q.enemy.tip,q.hero.contact),0);
    }
   }
  }
 }
});
test('three readable attacks descend, rise and thrust into the same shield',()=>{
 for(const id of Object.keys(bossCharts)){
  const s=S.score({id}),at=t=>M.sample(s,t,v,'B').enemy;
  const hit=at(0),hold=at(-120),pass=at(-33),drive=at(-12);
  const localArms=e=>e.arms.map(a=>[a.start,a.elbow,a.hand].map(p=>M.sub(p,e.waist)));
  const held=localArms(hold),later=localArms(at(-99));
  for(let i=0;i<2;i++)for(let j=0;j<3;j++)close(distance(held[i][j],later[i][j]),0);
  assert.deepEqual(hit.arms,at(32).arms);
  assert.ok(drive.layers.readyBody&&hit.layers.impactBody);
  assert.ok(distance(drive.tip,hit.tip)>15);
  if(id==='ironwarden')assert.ok(hit.tip.y-hold.tip.y>130);
  if(id==='dirgekeeper')assert.ok(hold.tip.y-hit.tip.y>40&&drive.tip.y>hit.tip.y);
  if(id==='timewarden'){
   assert.ok(hold.tip.x>pass.tip.x&&pass.tip.x>drive.tip.x&&drive.tip.x>hit.tip.x);
   assert.ok(hold.tip.x-hit.tip.x>50&&Math.abs(hold.tip.y-hit.tip.y)<20);
  }
 }
});
test('new B poses at 30, 60 and 120 Hz keep the contact grid and suppress early results',()=>{
 for(const id of Object.keys(charts)){
  const scenarios=results.map(result=>S.score({id,sequence:'chart',result,bpm:180,offset:100}));
  const s=scenarios[0];
  for(const fps of [30,60,120]){
   const seen=[];
   for(let n=0;s.start+n*1000/fps<s.end;n++){
    const t=s.start+n*1000/fps,q=M.sample(s,t,v,'B',true);
    if(q.i>seen.length){seen.push(q.last);assert.ok(q.age<1000/fps+1e-6);}
    if(q.age<80){
     for(const scenario of scenarios){
      const frame=M.sample(scenario,t,v,'B',true);
      assert.equal(frame.kind,'contact');
      assert.deepEqual(frame.enemy,q.enemy);
     }
    }
   }
   assert.deepEqual(seen,s.hits);
  }
 }
});
test('horizontal travel translates the entire figure without changing the hit or the other actors',()=>{
 for(const id of S.ids)for(const result of results){
  const options={id,result,sequence:'chart'},on=S.score(options),off=S.score({...options,slide:false});
  const distances={dirgekeeper:[55,33],timewarden:[72,45],rogue:[92,55],slime:[109,74],
   knight:[54,28],wraith:[74,40],sentinel:[42,28],cantor:[84,44],clockwork:[71,42],ember_slime:[116,69],molten_sentinel:[42,28],
   golden_tone:[81,46],gem_slime:[70,48]}[id]||[0,0];
  assert.deepEqual(on.hits,off.hits);
  const back=M.sample(off,off.start,v,'B').enemy.feet[1];
  for(const [index,hit] of on.hits.entries()){
   const k=S.keys(on,v,index,'B'),added=distances[Number(k.short)];
   let last=added;
   for(const dt of [-95,-55,-33,-12,-.01,0,32,55,k.recoil,230]){
    const a=M.sample(on,hit+dt,v,'B'),b=M.sample(off,hit+dt,v,'B');
    assert.equal(a.kind,b.kind);
    assert.deepEqual(a.hero,b.hero);
    if(!added)assert.deepEqual(a.enemy,b.enemy);
    const dx=a.enemy.waist.x-b.enemy.waist.x;
    if(back&&on.enemy.kind!=='slime')close(distance(b.enemy.feet[1],back),0);
    const points=e=>[e.tip,e.head,e.grip,...e.feet];
    const before=points(b.enemy);
    for(const [i,p] of points(a.enemy).entries()){
     close(p.x-before[i].x,dx);close(p.y,before[i].y);
    }
    if(dt===-95)close(dx,added);
    if(dt<=0){assert.ok(dx<=last+1e-6&&dx>=0);last=dx;}
    if(dt===0||dt===32)close(dx,0);
    if(dt===0)close(distance(a.enemy.tip,a.hero.contact),0);
    if(dt===k.recoil&&k.reverse)close(dx,added);
   }
  }
 }
});
test('shortening the step preserves shield clearance and a long step leaves room for the cape',()=>{
 for(const id of ['slime','dirgekeeper','timewarden','rogue']){
  const s=S.score({id,slide:false,sequence:'chart'});
  for(const hip of [50,100,135])for(const hit of s.hits){
   const tune={...v,hip,lean:hip,step:0,transfer:50};
   const before=M.sample(s,hit-.01,tune,'B'),impact=M.sample(s,hit,tune,'B');
   assert.ok(before.enemy.tip.x-before.anchor.x>6);
   close(distance(impact.enemy.tip,impact.hero.contact),0);
  }
 }
 const s=S.score({id:'timewarden'}),tune={...v,step:32,transfer:125};
 const back=t=>M.sample(s,-95,t,'B').enemy.waist.x;
 close(back(tune),back(v),1);
});
test('stage motion carries a held drawing horizontally between keys and back without drifting',()=>{
 for(const id of ['dirgekeeper','timewarden','rogue','slime']){
  const s=S.score({id,sequence:'chart'}),at=t=>M.sample(s,t,v,'B');
  const rest=id==='slime'?50:0;
  close(at(s.start).offsetX,rest);
  const k=S.keys(s,v,0,'B');
  close(at(-k.swing-k.hold).offsetX,at(-k.swing).offsetX);
  for(const hit of s.hits){
   const a=at(hit-17),b=at(hit-5);
   assert.deepEqual(a.body,b.body);
   const dx=b.offsetX-a.offsetX;
   assert.ok(dx<-4);
   const points=e=>[e.waist,e.head,e.tip,...e.feet,...e.arms.flatMap(x=>[x.start,x.elbow,x.hand])];
   const before=points(a.enemy);
   for(const [i,p] of points(b.enemy).entries()){
    close(p.x-before[i].x,dx);close(p.y,before[i].y);
   }
   if(id==='rogue')close(a.enemy.layers.cape.at.x+dx,b.enemy.layers.cape.at.x);
   else if(id==='slime')close(a.enemy.layers.lobe.at.x+dx,b.enemy.layers.lobe.at.x);
   else close(a.enemy.hem,b.enemy.hem);
   close(at(hit).offsetX,0);close(at(hit+33).offsetX,0);
  }
  close(at(s.end).offsetX,rest);
 }
});
test('new B poses preserve painted grips, grounded feet and mirrored recoil at different tempos',()=>{
 for(const [id,art] of Object.entries(M.bosses))for(const result of ['just','parry']){
  for(const bpm of [86,136,200]){
   const s=S.score({id,result,bpm,sequence:'chart',elite:true,offset:55});
   const actor=t=>M.sample(s,t,v,'B').enemy;
   for(const [i,hit] of s.hits.entries()){
    const k=S.keys(s,v,i,'B');
    if(!k.reverse){
     assert.ok(k.stop<s.delay);
     const pending=M.sample(s,hit+s.delay-.1,v,'B');
     assert.equal(pending.kind,'contact');
     close(distance(pending.enemy.tip,pending.anchor),0);
     continue;
    }
    for(let j=0;j<=40;j++){
     const f=j/40,a=actor(hit-f*k.swing),b=actor(hit+k.stop+f*(k.recoil-k.stop));
     const layer=a.layers.readyBody||a.layers.impactBody;
     for(let n=0;n<2;n++){
      close(distance(M.map(layer,(a.layers.readyBody?art.ready:art.strike)[n]),a.arms[n].hand),0);
      close(distance(a.arms[n].hand,b.arms[n].hand),0);
     }
     close(distance(a.tip,b.tip),0);close(a.feet[1].y,M.Y);
     for(let n=0;n<2;n++)close(distance(a.feet[n],b.feet[n]),0);
     assert.ok(a.tip.y>0&&a.tip.y<M.Y);
     if(k.short)assert.equal(a.footLift,0);
    }
   }
  }
 }
});

test('shared presentation until settlement, distinct body reactions with all effects off',()=>{
 for(const mode of modes){
  const samples=results.map(result=>S.score({result,offset:120}));
  for(const time of [-1,0,80]){
   const frames=samples.map(s=>M.sample(s,time,v,mode));
   for(const f of frames){assert.equal(f.kind,'contact');assert.deepEqual(f.hero,frames[0].hero);assert.deepEqual(f.enemy,frames[0].enemy);}
  }
  const poses=results.map(result=>M.sample(S.score({result}),150,v,mode));
  assert.equal(new Set(poses.map(q=>q.hero.waist.x)).size,4);
  assert.equal(new Set(poses.map(q=>q.enemy.tip.y)).size,4);
 }
 assert.equal(new Set(modes.map(m=>M.sample(S.score(),-48,v,m).enemy.tip.x)).size,3);
});
test('render sampling at 30/60/120 Hz never moves the score or leaks frame history',()=>{
 for(const bpm of [90,136,200])for(const space of [-12,0,12])for(const mode of modes){
  const s=S.score({sequence:'rapid',bpm,space}),expected=s.hits.map((_,i)=>i*60000/(bpm+space));
  const reference=M.sample(s,0,v,mode);
  for(const fps of [30,60,120]){
   const seen=[];
   for(let n=0;n/fps*1000<s.end-s.start;n++){
    const t=s.start+n*1000/fps,q=M.sample(s,t,v,mode);
    if(q.i>seen.length){seen.push(q.last);assert.ok(q.age<1000/fps+1e-6);}
   }
   assert.deepEqual(seen,expected);
   assert.deepEqual(M.sample(s,0,v,mode),reference);
  }
 }
});
test('rigid blade, shoulder seams, forearm lengths and planted back foot over fast links',()=>{
 const g=E.specs.guardian;
 for(const mode of modes)for(const result of results)for(const offset of [0,180]){
  const s=S.score({sequence:'rapid',bpm:200,result,offset});
  const rest=M.sample(s,s.start,v,mode);
  for(let t=-470;t<1120;t+=5){
   const {hero,enemy}=M.sample(s,t,v,mode);
   for(const [i,bone] of enemy.arms.entries()){
    const arm=g.arms[i],l=enemy.layers;
    if(l.impactBody){
     const p=l.impactBody;
     close(distance(M.map(p,g.keyPose.shoulders[i]),bone.start),0);
     close(distance(M.map(p,g.keyPose.elbows[i]),bone.elbow),0);
     close(distance(M.map(p,[[989,539],[878,539]][i]),bone.hand),0);
    }else{
     const fist=mode==='B'?[[580,205],[429,223]][i]:arm.hand;
     close(distance(M.map(l.weapon,fist),bone.hand),0);
     close(distance(M.map(l[arm.upper],arm.elbow),bone.elbow),0);
     close(distance(M.map(l[arm.fore],fist),bone.hand),0,.001);
     close(distance(M.map(l[arm.upper],arm.shoulder),bone.start),0);
     if(!enemy.high||i===0)close(distance(M.map(l.body,arm.shoulder),bone.start),0);
    }
    if(mode==='B'){
     const u=M.sub(bone.start,bone.elbow),w=M.sub(bone.hand,bone.elbow);
     const angle=Math.acos((u.x*w.x+u.y*w.y)/M.len(u)/M.len(w))*180/Math.PI;
     assert.ok(angle>60&&angle<150,'folded or straight elbow at '+t);
     assert.ok(distance(bone.start,enemy.waist)<48&&bone.start.y<enemy.waist.y-18);
    }
   }
   close(distance(enemy.feet[1],rest.enemy.feet[1]),0);
   close(distance(hero.feet[0],rest.hero.feet[0]),0);
   close(distance(M.map(hero.layers.forearm,H.PIVOTS.wrist),hero.layers.weapon.at),0);
   close(distance(M.map(hero.layers.upperArm,H.PIVOTS.elbow),hero.layers.forearm.at),0);
  }
 }
});
test('follow-up stays continuous at boundaries except for the deliberate B impact cut',()=>{
 for(const mode of modes)for(const result of results)for(const offset of [0,100,180]){
  const s=S.score({sequence:'rapid',result,bpm:200,offset});
  for(const [i,at] of s.hits.entries()){
   const k=S.keys(s,v,i,mode);
   if(i)assert.ok(k.short);
   for(const time of [at,at-k.swing,at+k.stop,at+k.finish,at+s.delay]){
    const a=M.sample(s,time-.0001,v,mode),b=M.sample(s,time+.0001,v,mode);
    if(mode==='B'&&(time===at||k.reverse&&time===at+k.stop)){
     const [strike,brace]=time===at?[a,b]:[b,a];
     close(distance(brace.enemy.tip,brace.anchor),0);
     assert.ok(strike.enemy.tip.y<brace.anchor.y-20);
     assert.ok(distance(strike.enemy.waist,brace.enemy.waist)<3);
     assert.ok(distance(strike.enemy.grip,brace.enemy.grip)<10);
     close(distance(a.hero.contact,b.hero.contact),0,.01);
     continue;
    }
    for(const actor of ['hero','enemy'])for(const p of ['waist','grip','tip'])assert.ok(distance(a[actor][p],b[actor][p])<.02,mode+' '+result+' '+time+' '+p);
   }
  }
 }
});
test('B holds the loaded, upright and shield-push poses on the audio timeline',()=>{
 const s=S.score(),at=t=>M.sample(s,t,v,'B');
 for(const [a,b] of [[-210,-110],[-37,-22],[0,32],[85,171]]){
  at(a).body.forEach((x,i)=>close(x,at(b).body[i]));
  close(distance(at(a).enemy.tip,at(b).enemy.tip),0);
 }
 assert.deepEqual(at(52).hero.waist,at(105).hero.waist);
 assert.ok(at(52).hero.contact.x>at(0).hero.contact.x);
 assert.equal(at(50).phase,'弾き返し');
 assert.ok(at(50).enemy.tip.y<40);
});
test('B starts the blade with the shield and crosses the front within two frames of the push',()=>{
 for(const result of ['just','parry'])for(const offset of [0,70,180])for(const bpm of [90,200]){
  const s=S.score({sequence:'rapid',result,offset,bpm});
  for(const tune of [v,{...v,stop:0,recover:620},{...v,stop:65,recover:300}]){
   for(const [i,hit] of s.hits.entries()){
    const k=S.keys(s,tune,i,'B'),at=t=>M.sample(s,hit+t,tune,'B');
    const marks=S.marks(s,tune,i,'B'),strike=marks.find(m=>m.name==='反撃');
    assert.ok(marks.every((m,j)=>!j||m.t>=marks[j-1].t));
    if(!k.reverse){
     assert.ok(!strike);
     assert.equal(at(k.stop+50).counter,0);
     continue;
    }
    const held=at(k.stop),dt=strike.t-hit-k.stop;
    const push=at(k.stop+dt/3),pass=at(k.stop+dt*2/3),cut=at(k.stop+dt);
    assert.ok(dt>0&&dt<=50.00001);
    assert.equal(held.counter,0);
    close(distance(held.hero.tip,at(0).hero.tip),0);
    assert.ok(push.hero.contact.y<held.hero.contact.y-10);
    assert.ok(push.hero.tip.y<held.hero.tip.y-25);
    assert.ok(pass.hero.tip.x>push.hero.tip.x+50);
    assert.ok(pass.hero.tip.y<pass.hero.head.y);
    assert.ok(cut.hero.tip.x>cut.hero.contact.x+10);
    assert.ok(cut.counter>0&&cut.counter<1);
    assert.equal(cut.phase,'反撃');
   }
  }
 }
 for(const result of ['guard','miss']){
  const s=S.score({result});
  assert.ok(!S.marks(s,v,0,'B').some(m=>m.name==='反撃'));
  for(let t=0;t<450;t+=4)assert.equal(M.sample(s,t,v,'B').counter,0);
 }
});
test('B exposes only authored drawings, lands on the beat and skips the windup step on links',()=>{
 for(const curve of [80,150,230]){
  const s=S.score({sequence:'rapid'}),tune={...v,curve};
  for(const [i,hit] of s.hits.entries()){
   const k=S.keys(s,tune,i,'B'),drawings=new Set();
   for(let j=0;j<240;j++){
    const q=M.sample(s,hit-k.swing*(1-j/240),tune,'B');
    drawings.add(JSON.stringify(q.enemy.arms));
    if(i){
     assert.ok(q.enemy.high||q.enemy.layers.impactBody);
     assert.equal(q.enemy.footLift,0);
     assert.equal(q.body[5],1);
    }
    assert.ok(q.enemy.tip.y<q.anchor.y-20);
   }
   assert.equal(drawings.size,i?3:4);
   close(distance(M.sample(s,hit,tune,'B').enemy.tip,M.sample(s,hit,tune,'B').hero.contact),0);
  }
 }
});
test('B chart 3 to 4 keeps the raised grip until a brief upright drawing, then strikes',()=>{
 for(const result of results){
  const s=S.score({sequence:'chart',result}),hit=s.hits[3];
  const at=dt=>M.sample(s,hit+dt,v,'B').enemy;
  const link=at(-95),passing=at(-33);
  assert.ok(link.high&&passing.high);
  assert.ok(link.tip.x>passing.tip.x+50);
  assert.deepEqual(passing.arms,M.sample(s,-33,v,'B').enemy.arms);
  for(let dt=-160;dt<-52.25;dt++)assert.deepEqual(at(dt).arms,link.arms);
  for(let dt=-52;dt<=-19;dt++)assert.deepEqual(at(dt).arms,passing.arms);
  assert.ok(at(-18).layers.impactBody);
  assert.ok(at(-18).tip.y<at(0).tip.y-60);
  if(result==='just'||result==='parry'){
   // Returning from the third parry must not flash the rotated impact art.
   for(let dt=-220;dt<-160;dt++)assert.ok(at(dt).high);
  }
 }
});
test('B retraces its own full cut or short follow-up after a confirmed parry',()=>{
 for(const result of ['parry','just'])for(const sequence of ['rapid','chart']){
  for(const [bpm,offset] of [[136,0],[200,90],[218,180]]){
   const s=S.score({result,sequence,bpm,offset});
   for(const [i,hit] of s.hits.entries()){
    const k=S.keys(s,v,i,'B');
    if(!k.reverse){assert.ok(k.stop<s.delay);continue;}
    assert.ok(k.stop>=s.delay);
    assert.ok(k.recoil-k.stop<k.swing);
    if(!i&&bpm===136)close(k.swing/(k.recoil-k.stop),result==='just'?2:1.6);
    for(let j=0;j<=40;j++){
     const f=j/40;
     const before=M.sample(s,hit-f*k.swing,v,'B').enemy;
     const after=M.sample(s,hit+k.stop+f*(k.recoil-k.stop),v,'B').enemy;
     for(const key of ['waist','head','tip','grip'])close(distance(before[key],after[key]),0);
     for(const n of [0,1]){
      close(distance(before.feet[n],after.feet[n]),0);
      close(distance(before.arms[n].hand,after.arms[n].hand),0);
     }
    }
   }
  }
 }
 for(const result of ['guard','miss'])assert.equal(S.keys(S.score({result}),v,0,'B').reverse,false);
});
test('guardian B+ sweeps from front guard through two high drawings, including the short fourth beat',()=>{
 for(const curve of [80,150,230]){
  const tune={...v,curve},s=S.score({sequence:'chart',greatsword:true});
  const at=t=>M.sample(s,t,tune,'B').enemy;
  assert.ok(at(s.start).tip.x<at(s.start).waist.x-90);
  for(const [i,hit] of s.hits.entries()){
   const marks=Object.fromEntries(S.marks(s,tune,i,'B').map(m=>[m.name,at(m.t)]));
   const upright=marks['大上段'],diagonal=marks['中割り'],drive=marks['打ち込み'];
   assert.equal(!!marks['踏み込み'],i!==3);
   if(i===3){
    assert.ok(!marks['最大溜め']);
    for(const k of ['追撃','大上段','中割り','打ち込み'])assert.deepEqual(marks[k].feet,marks['接触'].feet);
   }else{
    const high=marks['最大溜め'];
    assert.ok(high.tip.x>high.waist.x+140);
    assert.ok(marks['踏み込み'].feet[0].y<M.Y-5);
    close(distance(high.tip,marks['攻撃開始'].tip),0);
   }
   assert.ok(upright.high&&diagonal.layers.crossArm&&drive.layers.guardBlade);
   assert.ok(upright.tip.x>diagonal.tip.x+95);
   assert.ok(upright.tip.y+30<diagonal.tip.y&&diagonal.tip.y+45<drive.tip.y);
   assert.ok(drive.tip.y+45<at(hit).tip.y);
   assert.ok(at(hit-.01).tip.x>at(hit).tip.x+6);
  }
 }
});
test('guardian high guard keeps B’s ready silhouette without replaying a cut on recovery',()=>{
 const tune=S.adopted;
 for(const bpm of [90,136,200])for(const result of results){
  const options={bpm,result,greatsword:true,sequence:'chart'};
  const original=S.score(options),s=S.score({...options,highGuard:true});
  const b=S.score({...options,greatsword:false});
  const at=(score,t)=>M.sample(score,t,tune,'B');
  const first=S.keys(s,tune,0,'B');
  const oldLift=S.keys(b,tune,0,'B').lift;
  for(const [t,oldT] of [[s.start,s.start],[-first.cue,-first.cue],[-first.lift,-oldLift]]){
   const pose=at(s,t).enemy,old=at(b,oldT).enemy;
   assert.ok(pose.tip.x>pose.waist.x+130);
   close(distance(M.sub(pose.tip,pose.waist),M.sub(old.tip,old.waist)),0);
  }
  assert.deepEqual(s.hits,original.hits);
  for(const [i,hit] of s.hits.entries()){
   const k=S.keys(s,tune,i,'B');
   for(const dt of [-k.swing-k.hold,-k.swing,-90,-60,-38,-12,0,k.stop]){
    const a=at(s,hit+dt),prior=at(original,hit+dt);
    assert.deepEqual(a.hero,prior.hero);
    for(const key of ['tip','waist','grip'])close(distance(a.enemy[key],prior.enemy[key]),0);
   }
   const next=s.hits[i+1]??s.end;
   for(let t=hit+k.finish;t<next-tune.swing;t+=10){
    const e=at(s,t).enemy;
    assert.ok(e.tip.x>e.waist.x,'blade points forward before the cut');
   }
   if(k.reverse)for(let t=hit+k.recoil;t<hit+k.finish;t+=5){
    const e=at(s,t).enemy;
    assert.ok(e.tip.x>e.waist.x,'false second cut after deflection');
   }
  }
 }
});
test('guardian B+ keeps both grips on the drawing and the rear boot planted through recovery',()=>{
 for(const result of results)for(const bpm of [90,200]){
  const s=S.score({sequence:'chart',greatsword:true,result,bpm,offset:55});
  const rear=M.sample(s,s.start,v,'B').enemy.feet[1];
  for(let t=s.start;t<s.end;t+=5){
   const e=M.sample(s,t,v,'B').enemy,l=e.layers,blade=l.impactBody||l.guardBlade||l.weapon;
   close(distance(e.feet[1],rear),0);
   assert.ok(e.tip.x>0&&e.tip.x<M.W&&e.tip.y>0&&e.tip.y<M.Y);
   const grip=l.weapon?[[580,205],[429,223]]:[[989,539],[878,539]];
   close(distance(M.map(blade,l.weapon?E.specs.guardian.grip.tip:[33,528]),e.tip),0);
   if(l.crossArm)close(distance(M.map(l.crossArm,[580,205]),e.grip),0);
   for(const [i,{start,elbow,hand}] of e.arms.entries()){
    close(distance(M.map(blade,grip[i]),hand),0);
    const a=M.sub(start,elbow),b=M.sub(hand,elbow);
    const angle=Math.acos((a.x*b.x+a.y*b.y)/M.len(a)/M.len(b))*180/Math.PI;
    assert.ok(angle>60&&angle<150,'B+ elbow '+angle+' at '+t);
   }
  }
 }
});
test('B+ preserves the hero, judgement and scheduled impact while reversing both passes',()=>{
 for(const result of results)for(const bpm of [72,136,200])for(const offset of [0,65,180]){
  const options={sequence:'chart',result,bpm,offset};
  const old=S.score(options),s=S.score({...options,greatsword:true});
  assert.deepEqual(s.hits,old.hits);
  assert.equal(s.delay,old.delay);
  for(const [i,hit] of s.hits.entries()){
   const k=S.keys(s,v,i,'B'),at=dt=>M.sample(s,hit+dt,v,'B');
   close(distance(at(0).enemy.tip,at(0).hero.contact),0);
   for(const dt of [-111,0,32,52,83,176,310]){
    const q=at(dt),prior=M.sample(old,hit+dt,v,'B');
    assert.deepEqual(q.hero,prior.hero);
    assert.equal(q.kind,prior.kind);
    assert.equal(q.counter,prior.counter);
   }
   if(k.reverse)for(let j=0;j<=32;j++){
    const f=j/32,a=at(-k.swing*f).enemy,b=at(k.stop+(k.recoil-k.stop)*f).enemy;
    for(const p of ['tip','waist','grip'])close(distance(a[p],b[p]),0);
    for(let n=0;n<2;n++)close(distance(a.feet[n],b.feet[n]),0);
   }
  }
 }
});
test('trail uses the actual blade history, including contact and recoil',()=>{
 for(const mode of modes)for(const t of [-26,0,44,214]){
  const s=S.score(),frames=M.trace(s,t,v,mode,true);
  close(frames.at(-1).time,t);close(frames[0].time,t-v.trail);
  for(const f of frames)for(const actor of ['hero','enemy']){
   const l=M.sample(s,f.time,v,mode,true)[actor].layers;
   const tip=actor==='hero'?H.PIVOTS.tip:l.impactBody?[33,528]:E.specs.guardian.grip.tip;
   close(distance(f[actor].tip,M.map(l.impactBody||l.weapon,tip)),0);
  }
 }
});
test('tuning bounds preserve contact and studio files cannot be imported as a lab preset',()=>{
 const data={format:'parry-tower.motion/1',values:v};
 assert.deepEqual(S.read(JSON.parse(JSON.stringify(data))),v);
 assert.deepEqual(S.read(require('../assets/motion-preset.json')),v);
 assert.throws(()=>S.read(require('../assets/character-art/studio-project.json')));
 assert.throws(()=>S.read({...data,values:{...v,step:999}}));
 for(const lean of [50,130])for(const hip of [50,135])for(const step of [0,32])for(const mode of modes){
  const q=M.sample(S.score(),0,{...v,lean,hip,step},mode);
  close(distance(q.hero.contact,q.enemy.tip),0);
 }
 for(const entry of ['index.html','dev.html','art-studio.html'])assert.doesNotMatch(fs.readFileSync(entry,'utf8'),/motion-(lab|review|baseline)/);
 assert.doesNotMatch(fs.readFileSync('motion-lab.html','utf8'),/assets\/game\.js/);
});
