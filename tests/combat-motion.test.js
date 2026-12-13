'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {makeReturningHarness:makeHarness}=require('./helpers/game-harness');
const E=require('../assets/encounters'),S=require('../assets/motion-score'),M=require('../assets/motion-poses');
const shared={frost_wraith:'wraith',silver_duelist:'duelist',star_cantor:'cantor',
 orbital_clockwork:'clockwork',void_knight:'knight',last_assassin:'rogue',
 forge_master:'guardian',frost_priest:'guardian',star_warden:'timewarden',endking:'guardian'};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
function contact(q){
 close(M.len(M.sub(q.enemy.tip,q.hero.contact)),0);
 close(M.len(M.sub(q.hero.contact,M.shieldAnchor(S.adopted))),0);
}
test('game and Dev use the approved slime-motion.json preset and shared modules',()=>{
 assert.deepEqual(S.adopted,{load:57,hold:100,swing:135,hip:100,lean:100,step:21,transfer:100,
  stop:33,kick:100,recover:420,trail:38,curve:150,cloth:100});
 for(const file of ['index.html','dev.html']){
  const html=fs.readFileSync(file,'utf8');
  let prev=-1;
  for(const name of ['motion-score','motion-poses','motion-paint','combat-motion','game']){
   const pos=html.indexOf('assets/'+name+'.js?');
   assert.ok(pos>prev,file+' '+name);prev=pos;
  }
 }
});

test('all 26 live opponents use their own chart, palette identity and correct rig',()=>{
 assert.equal(E.all.length,26);
 for(const def of E.all)for(const rhythm of [def.rhythm,def.phaseRhythm].filter(Boolean)){
  const beat=60000/149;
  let attackAt=10000,previous=null;
  for(let index=0;index<rhythm.length+1;index++){
   const enemy={...def,rhythm,index},span=previous?attackAt-previous.at:4*beat;
   const live=now=>S.live({now,enemy,beat,attackAt,span,opening:!previous,previous});
   const s=live(attackAt-60),id=shared[enemy.id]||enemy.id;
   assert.equal(s.enemy,enemy);assert.equal(s.motionId,id);
   assert.equal(!!s.style.greatsword,id==='guardian');
   assert.equal(!!s.style.highGuard,id==='guardian');
   assert.equal(!!s.style.knightStep,id==='knight');
   assert.equal(S.keys(s,S.adopted,s.hits.length-1,'B').short,span<=beat*1.5+1e-7);
   const pending=live(attackAt+60);
   close(pending.hits[1]-attackAt,beat*rhythm[index%rhythm.length]);
   for(const delta of [0,20,60]){
    const q=M.sample(live(attackAt+delta),attackAt+delta,S.adopted,'B',true);
    assert.equal(q.kind,'contact');assert.equal(q.counter,0);contact(q);
    if(id==='duelist')assert.equal(q.lead,index%2);
   }
   previous={at:attackAt,index,gap:index?span:Infinity,kind:'just',delay:60};
   attackAt=pending.hits[1];
  }
 }
});

test('live links use the score interval even when audio clock drift straddles 1.5 beats',()=>{
 const beat=60000/137,at=10000;
 for(const def of E.all)for(const beats of [1,1.5,2]){
  const enemy={...def,index:1},span=beat*beats;
  const previous={at,index:0,kind:'just',gap:Infinity,delay:0};
  for(const age of [140,span-155]){
   const now=at+age;
   const samples=[0,-.09,.08].map(drift=>{
    const attackAt=at+span+drift;
    const s=S.live({enemy,now,beat,span,previous,attackAt,opening:false});
    const q=M.sample(s,now,S.adopted,'B');
    close(q.until,attackAt-now);
    close(q.age,age);
    assert.equal(S.keys(s,S.adopted,1,'B').short,beats<=1.5,def.id);
    assert.equal(q.windup,beats>1.5);
    close(S.keys(s,S.adopted,0,'B').finish,Math.min(S.adopted.stop+S.adopted.recover,span*(beats<=1.5?.62:.68)));
    return q;
   });
   if(beats===1.5)for(const q of samples.slice(1)){
    assert.equal(q.phase,samples[0].phase);
    for(const part of ['waist','tip'])close(M.len(M.sub(q.enemy[part],samples[0].enemy[part])),0);
   }
  }
 }
});

test('fatal damage clears camera shake before the first regular or daily result frame',()=>{
 for(const daily of [false,true]){
  const g=makeHarness();
  if(daily){g.press('startBtn');g.press('dailyStartBtn');}else g.startMain();
  const run=g.bloodTest();
  run.incoming(1);
  assert.ok(run.shake()>0);
  run.setHp(1);run.incoming(9999);
  assert.equal(g.state().mode,daily?'dailyResult':'gameover');
  assert.equal(run.shake(),0);
  for(const dt of [16,33,100,1000]){
   g.frame(g.now+dt);assert.equal(run.shake(),0);
  }
 }
});

test('key pose preparation tints only the original forge layers once, never the shared guardian',async()=>{
 const g=makeHarness({},true,'keyposes'),ctx=g.el.get('gameCanvas').getContext('2d');
 const filters=[];
 Object.defineProperty(ctx,'filter',{get:()=>'none',set:value=>filters.push(value)});
 for(const id of ['guardian','forge_master','guardian','frost_priest']){
  const e=E.byId[id];
  await g.readyArt(e);
  filters.length=0;
  g.dev().launch(5,id+':normal',true,'normal',true,0,'onehalf',0);
  await g.readyArt(e);
  g.frame(g.now+16);
  assert.equal(g.motion().s.enemy.id,id);
  const tint='hue-rotate(-30deg) saturate(145%)';
  assert.equal(filters.includes(tint),id==='forge_master',id);
  filters.length=0;
  g.frame(g.state().attackAt);
  assert.ok(!filters.includes(tint));
 }
});

test('forge colour survives without Canvas filters and preserves transparency',async()=>{
 const g=makeHarness({},true,'keyposes'),ctx=g.el.get('gameCanvas').getContext('2d');
 await g.readyArt(E.byId.forge_master);
 g.dev().launch(5,'forge_master:normal',true,'normal',true,0,'onehalf',0);
 await g.readyArt(E.byId.forge_master);
 delete ctx.filter;
 const samples=[];
 ctx.getImageData=()=>({data:new Uint8ClampedArray([225,170,55,190])});
 ctx.putImageData=image=>samples.push([...image.data]);
 g.frame(g.now+16);
 assert.ok(samples.length>0);
 for(const [r,g,b,a] of samples){
  assert.ok(r>225&&g<150&&b<90);
  assert.equal(a,190);
 }
});

test('gameplay paints both elemental layers and the matching blade trail only for guardian variants',()=>{
 const calls=[],window={ParryCombatArt:{eliteAura(){},rareAura(){}},
  ParryPixelFX:{guardianAura(ctx,id,actor,now,charge,front){calls.push([id,front,actor,charge]);}}};
 const ctx={save(){},restore(){},scale(){},translate(){}};
 const paint={prepare(){},shadow(){},dust(){},draw(){calls.push('actor')},
  ribbon(ctx,frames,who,smear,keyed,id){calls.push(['trail',id,keyed]);}};
 require('node:vm').runInNewContext(fs.readFileSync('assets/combat-motion.js','utf8'),{
  window,MotionScore:S,MotionPoses:M,MotionPaint:paint,ParryHeroPuppet:{skinReady:()=>true}
 });
 const camera=window.ParryCombatMotion;
 for(const id of ['guardian','forge_master','frost_priest','endking','star_warden','knight','void_knight']){
  calls.length=0;
  const enemy=E.byId[id],frame=camera.frame({enemy,now:1950,width:360,height:500,beat:500,attackAt:2000,span:2000,opening:true});
  camera.enemy(ctx,frame,false);
  const a=frame.q.enemy;
  if(enemy.sprite==='guardian')assert.deepEqual(calls,[[id,false,a,1],['trail',id,true],'actor',[id,true,a,1]]);
  else assert.deepEqual(calls,[['trail',null,enemy.kind!=='knight'],'actor']);
 }
});

for(const options of [{id:'guardian',greatsword:true,highGuard:true},{id:'knight',knightStep:true},{id:'void_knight',knightStep:true}])
test(options.id+' live motion matches the approved lab poses through the full phrase and finishing blow',()=>{
 const lab=S.score({...options,sequence:'chart',offset:70}),v=S.adopted;
 const hits=lab.hits.map(t=>t+12345);
 lab.hits=hits; // Use the same absolute clock for the idle breathing cycle.
 for(const fps of [30,60,120])for(let j=0;j<fps*(hits.at(-1)-hits[0]+1100)/1000;j++){
  const now=12345-610+1000*j/fps;
  const index=hits.filter(at=>at+lab.delay<=now).length;
  const gap=i=>i?hits[i]-hits[i-1]:Infinity;
  const previous=index?{at:hits[index-1],index:index-1,kind:'just',delay:lab.delay,gap:gap(index-1)}:null;
  const i=Math.min(index,3);
  const live=S.live({enemy:{...lab.enemy,index:i},beat:lab.beat,attackAt:hits[i],
   span:gap(i),opening:i===0,previous,now});
  const a=M.sample(live,now,v,'B'),b=M.sample(lab,now,v,'B');
  assert.equal(a.kind,b.kind);close(a.counter,b.counter);
  for(const actor of ['enemy','hero'])for(const key of ['tip','waist']){
   close(M.len(M.sub(a[actor][key],b[actor][key])),0);
  }
 }
});

test('actual game loop preserves hit times and judgement with corrected input',async()=>{
 const enemy=E.byId.guardian;
 for(const offset of [0,70]){
  const games=['adopted','keyposes'].map(mode=>makeHarness({},true,mode));
  for(const g of games){
   await g.readyArt(enemy);
   g.dev().launch(5,'guardian:elite',true,'normal',false,6,'onehalf',offset);
   await g.readyArt(enemy);g.bloodTest().setEnemyHp(100000);
  }
  for(const kind of ['guard','miss','parry','just']){
   for(const g of games){
    const at=g.state().attackAt;
    if(kind==='guard'){g.clock(at-180);g.hold();}
    const tap=['just','parry'].includes(kind),input=at+offset-(kind==='parry'?20:0);
    if(tap&&input<=at){g.clock(input);g.parry();}
    g.frame(at);
    if(g.motion()){
     contact(g.motion().q);
     if(offset)assert.equal(g.motion().q.kind,'contact');
    }
    if(tap&&input>at){g.clock(input);g.parry();}
    g.frame(at+offset+86);
    if(kind==='guard')g.release();
    assert.equal(g.state().lastStrikeKind,kind);
   }
   const [old,keyed]=games;
   assert.equal(keyed.motion().q.kind,kind);
   assert.equal(keyed.motion().q.counter>0,['just','parry'].includes(kind));
   for(const field of ['attackAt','lastStrikeKind','combo','hp','enemyHp'])assert.equal(keyed.state()[field],old.state()[field]);
  }
 }
});

test('mobile opponents share one zoom while desktop scale, planted feet and shield contact stay stable',()=>{
 const window={};
 require('node:vm').runInNewContext(fs.readFileSync('assets/combat-motion.js','utf8'),{
  window,MotionScore:S,MotionPoses:M,MotionPaint:{prepare(){}},ParryHeroPuppet:{skinReady:()=>true}
 });
 const camera=window.ParryCombatMotion;
 for(const [viewport,width,height] of [[320,292,384],[390,362,468],[760,732,384],[900,680,441],[1280,1126,575]]){
  window.innerWidth=viewport;
  const base=Math.min((width-10)/M.W,(height*.8-8)/M.Y);
  const mobile=viewport<=760;
  let sharedScale;
  for(const enemy of E.all){
   const sample=now=>camera.frame({enemy,now,width,height,beat:500,attackAt:2000,span:2000,opening:true});
   const {l,q}=sample(2000),spark=camera.clash(width,height,enemy);
   if(mobile){
    sharedScale??=l.scale;
    close(l.scale,sharedScale);
    if(viewport<=390)assert.ok(l.scale>base*1.30&&l.scale<base*1.40);
   }else close(l.scale,base);
   const center=M.between(q.hero.waist,q.enemy.waist,.5);
   if(!mobile||enemy.id==='knight')assert.ok(l.world(center).x>width/2+(center.x-M.W/2)*base,enemy.id);
   if(mobile&&enemy.id==='gem_slime'){
    // 70% of the loaded gem slime's painted area lies within 19 units
    // of the waist towards the trailing edge, including its raised lobe.
    const back=sample(1800).q.enemy.waist;
    assert.ok(l.world({x:back.x+19,y:back.y}).x<=width);
   }
   close(l.world(q.enemy.tip).x,spark.x);close(l.world(q.hero.contact).y,spark.y);
   close(l.world({x:M.X,y:M.Y}).y,height*.8);
   for(const t of [200,1450,1800,1870,1910,1960,1980,1990,2000]){
    const frame=sample(t);
    close(frame.l.x,l.x);close(frame.l.scale,l.scale);
    const {hero,enemy:foe}=frame.q;
    // A blade or trailing cloth may leave the phone frame. Keep the tell and the hero visible.
    const points=mobile?[hero.grip,hero.contact,foe.waist,foe.head]:[hero.tip,foe.tip];
    for(const point of points){
     const p=l.world(point);
     assert.ok(p.x>0&&p.x<width&&p.y>0&&p.y<height,enemy.id+' '+viewport+' '+t+' '+JSON.stringify(p));
    }
   }
  }
 }
});
