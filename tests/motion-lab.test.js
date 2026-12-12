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
    close(distance(M.map(l.weapon,arm.hand),bone.hand),0);
    close(distance(M.map(l[arm.upper],arm.elbow),bone.elbow),0);
    close(distance(M.map(l[arm.fore],arm.hand),bone.hand),0,.001);
    close(distance(M.map(l.body,arm.shoulder),bone.start),0);
   }
   close(distance(enemy.feet[1],rest.enemy.feet[1]),0);
   close(distance(hero.feet[0],rest.hero.feet[0]),0);
   close(distance(M.map(hero.layers.forearm,H.PIVOTS.wrist),hero.layers.weapon.at),0);
   close(distance(M.map(hero.layers.upperArm,H.PIVOTS.elbow),hero.layers.forearm.at),0);
  }
 }
});
test('follow-up has no windup or jumps at contact, release and recovery boundaries',()=>{
 for(const mode of modes)for(const result of results)for(const offset of [0,100,180]){
  const s=S.score({sequence:'rapid',result,bpm:200,offset});
  for(const [i,at] of s.hits.entries()){
   const k=S.keys(s,v,i,mode);
   if(i)assert.ok(k.short);
   for(const time of [at,at-k.swing,at+k.stop,at+k.finish,at+s.delay]){
    const a=M.sample(s,time-.0001,v,mode),b=M.sample(s,time+.0001,v,mode);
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
test('trail uses the actual blade history, including contact and recoil',()=>{
 for(const mode of modes)for(const t of [-26,0,44,214]){
  const s=S.score(),frames=M.trace(s,t,v,mode,true);
  close(frames.at(-1).time,t);close(frames[0].time,t-v.trail);
  for(const f of frames)for(const actor of ['hero','enemy']){
   const p=M.sample(s,f.time,v,mode,true)[actor].layers.weapon;
   close(distance(f[actor].tip,M.map(p,actor==='hero'?H.PIVOTS.tip:E.specs.guardian.grip.tip)),0);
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
 for(const entry of ['index.html','dev.html','art-studio.html'])assert.doesNotMatch(fs.readFileSync(entry,'utf8'),/motion-(lab|poses|score|paint|baseline)/);
 assert.doesNotMatch(fs.readFileSync('motion-lab.html','utf8'),/assets\/game\.js/);
});
