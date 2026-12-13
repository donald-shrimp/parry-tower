
'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const Daily=require('../assets/daily-trial.js');
const CP=require('../assets/run-checkpoint.js');
const {SKILLS,LEGACY_DAILY_SKILLS}=require('../assets/skills.js');
const {makeHarness}=require('./helpers/game-harness.js');
const returningPlayer={parryTowerPrototype_v1:'{"runs":1}'};

const dayAfter=(day,index)=>new Date(Date.parse(day)+index*86400000).toISOString().slice(0,10);
const kitDay=id=>Array.from({length:9},(_,i)=>dayAfter(Daily.FIRST_V2_DAY,i)).find(day=>Daily.config(day).kitId===id);
const openFor=(g,day)=>{
 g.date(day+'T03:00:00Z');
 g.press('startBtn');
};
const start=(id,day=kitDay(id))=>{
 const g=makeHarness(returningPlayer);
 openFor(g,day);
 g.press('dailyStartBtn');
 return g;
};
const saved=g=>JSON.parse(g.storage.get(CP.DAILY_KEY));
const hits=g=>Array.from(g.bloodTest().hits(),h=>[h.label,h.dealt]);

test('v2 rotates nine curated kits and hides their gear until combat',()=>{
 let previous=Daily.config(dayAfter(Daily.FIRST_V2_DAY,-1)).kitId;
 for(let cycle=0;cycle<15;cycle++){
  const kits=new Set();
  for(let i=0;i<9;i++){
   const day=dayAfter(Daily.FIRST_V2_DAY,9*cycle+i),daily=Daily.config(day);
   assert.equal(daily.version,2);
   assert.deepEqual(Daily.validate(daily),daily);
   assert.notEqual(daily.kitId,previous);
   previous=daily.kitId;kits.add(previous);
   if(previous==='spacing')assert.equal(daily.zones[0],0);
  }
  assert.deepEqual(kits,new Set(Daily.V2_KITS.map(kit=>kit.id)));
 }
 for(const kit of Daily.V2_KITS){
  const g=makeHarness(returningPlayer),day=kitDay(kit.id);
  openFor(g,day);
  assert.equal(g.el.get('dailyStarter').hidden,true);
  assert.equal(g.el.has('dailyLoadout'),false);
  g.press('dailyStartBtn');
  assert.equal(g.el.get('dailyStarter').hidden,false);
  const run=saved(g).game;
  assert.deepEqual(run.lv,Object.fromEntries(kit.skills.map(id=>[id,1])));
  assert.deepEqual(run.relics,[kit.relic]);
  assert.equal(g.el.get('dailyStarterHeading').textContent,kit.name+'の装備');
 }
});

test('main and daily v2 share the expanded draft while daily v1 keeps its original pool',()=>{
 const old=start(null,dayAfter(Daily.FIRST_V2_DAY,-1)),modern=start('trade');
 assert.deepEqual([...old.bloodTest().availableSkillIds()],LEGACY_DAILY_SKILLS.map(s=>s.id));
 const main=makeHarness(returningPlayer);main.startMain();
 assert.deepEqual([...main.bloodTest().availableSkillIds()],SKILLS.map(s=>s.id));
 assert.equal(old.bloodTest().gainSkill('quench'),false);
 assert.deepEqual([...modern.bloodTest().availableSkillIds()],SKILLS.map(s=>s.id));
 assert.equal(modern.bloodTest().gainSkill('early_earnings'),true);
 const oldSave=saved(old);
 old.press('pauseBtn');old.press('suspendBtn');
 openFor(old,Daily.FIRST_V2_DAY);old.press('dailyResumeBtn');
 assert.deepEqual(saved(old).game.daily,oldSave.game.daily);
 assert.equal(saved(old).game.trialSkills,undefined);
 modern.storage.set(Daily.RESULT_KEY,JSON.stringify({version:1,days:{[Daily.FIRST_V2_DAY]:{floors:9,just:4,strikes:5,combo:5}}}));
 const source=modern.storage.get(Daily.RESULT_KEY),day=kitDay('trade');
 modern.bloodTest().setHp(1);modern.bloodTest().incoming(9999);
 const v2Key=Daily.resultKey(Daily.config(day));
 assert.equal(JSON.parse(modern.storage.get(v2Key)).version,2);
 assert.equal(JSON.parse(modern.storage.get(v2Key)).days[day].floors,0);
 assert.equal(modern.storage.get(Daily.RESULT_KEY),source);
});

test('a pre-expansion main save can resume, draw a new skill and carry it into the next fight',()=>{
 const original=makeHarness(returningPlayer);original.startMain();
 const legacy=JSON.parse(original.storage.get(CP.KEY));delete legacy.game.trialSkills;
 const g=makeHarness({[CP.KEY]:JSON.stringify(legacy)});g.press('continueBtn');
 const h=g.bloodTest();
 assert.equal(g.state().mode,'combat');
 assert.equal(h.trialState().openingHits,0);
 for(const skill of SKILLS)if(skill.id!=='forge_fire')h.setSkill(skill.id,skill.max);
 h.setEnemyHp(1);h.strike('just');g.frame(g.now+950);
 if(g.state().mode==='relic')g.press('relicSkipBtn');
 const reward=JSON.parse(g.storage.get(CP.KEY));
 assert.deepEqual(reward.choices,['forge_fire']);

 const resumed=makeHarness(Object.fromEntries(g.storage));resumed.press('continueBtn');
 resumed.clickChoice('rewardCards','forge_fire');resumed.press('rewardConfirmBtn');
 assert.equal(resumed.state().floor,2);
 const run=JSON.parse(resumed.storage.get(CP.KEY)).game;
 assert.equal(run.lv.forge_fire,1);
 assert.ok(run.enemy.burn>0,'the next opponent starts already burning');
});

test('main shop unlocks, equips and seals new skills, and the codex lists their effects',()=>{
 const g=makeHarness({parryTowerPrototype_v1:JSON.stringify({coins:2000,runs:1})});
 g.press('upgradeOpenBtn');g.upgradeTab('skills');
 assert.match(g.el.get('upgradeList').innerHTML,/data-key="spacing_read"/);
 g.upgradeBuy('skill','spacing_read');
 g.upgradeBuy('skill','quench');
 g.upgradeTab('loadout');g.upgradeBuy('slot',0);g.upgradeEquip(0,'spacing_read');
 g.upgradeTab('seal');g.upgradeBuy('extra','sealSlots');g.upgradeBuy('seal','quench');
 g.press('upgradeCloseBtn');g.press('practiceBtn');
 const tabs=g.el.get('codexTabs').querySelectorAll('[data-codex-tab]');
 g.el.get('codexTabs').listeners.click({target:{closest:()=>tabs[1]}});
 assert.match(g.el.get('codexList').innerHTML,/間合い読み/);
 assert.match(g.el.get('codexSummary').textContent,/\/ 36 解放/);
 g.press('codexCloseBtn');

 const re=makeHarness(Object.fromEntries(g.storage));re.startMain();
 const h=re.bloodTest();
 assert.equal(re.state().runSkills.spacing_read,1);
 assert.ok(!h.availableSkillIds().includes('quench'));
 assert.equal(h.gainSkill('quench'),false);
 assert.equal(h.gainSkill('follow_blade'),true);
 h.jumpFloor(10);h.setEnemyHp(20000);
 for(let i=0;i<5;i++)h.strike('parry');
 assert.equal(h.trialState().readReady,true);
 assert.equal(h.trialState().attackBeats,1);
 re.press('pauseBtn');re.press('suspendBtn');

 const resumed=makeHarness(Object.fromEntries(re.storage));resumed.press('continueBtn');
 assert.equal(resumed.state().attackBeat,5);
 assert.equal(resumed.bloodTest().trialState().readReady,true);
 resumed.bloodTest().strike('parry');
 assert.deepEqual(hits(resumed).map(hit=>hit[0]),['反撃','追刃']);
 assert.equal(resumed.bloodTest().trialState().readReady,false);
});

test('a strong strike arms spacing, a resumed short strike uses it and follows the final counter',()=>{
 let g=start('spacing');
 const day=kitDay('spacing');
 g.bloodTest().jumpFloor(10);
 g.bloodTest().setBaseAttack(100);
 g.bloodTest().setEnemyHp(20000);
 for(let i=0;i<5;i++)g.bloodTest().strike('parry');
 assert.equal(g.bloodTest().trialState().readReady,true);
 assert.equal(g.bloodTest().trialState().attackBeats,1);
 assert.match(g.el.get('combatBuffs').innerHTML,/次の反撃 \+50%/);

 g.press('pauseBtn');g.press('suspendBtn');
 g=makeHarness(Object.fromEntries(g.storage));
 openFor(g,day);g.press('dailyResumeBtn');
 assert.equal(g.state().attackBeat,5);
 assert.equal(g.bloodTest().timingInfo().windup,false);
 assert.equal(g.bloodTest().trialState().readReady,true);

 g.bloodTest().strike('parry');
 assert.deepEqual(hits(g),[['反撃',161],['追刃',43]]);
 assert.equal(g.bloodTest().trialState().readReady,false);
 assert.equal(g.bloodTest().trialState().attackBeats,3);
 g.bloodTest().strike('just');
 assert.equal(g.bloodTest().trialState().readReady,true);
 g.bloodTest().strike('guard');
 assert.equal(g.bloodTest().trialState().readReady,false);
});

test('beat skills fire on recovery and the first three-parry resonance only once',()=>{
 const g=start('beat');
 g.bloodTest().setEnemyHp(10000);
 const baseShield=g.state().shield;
 g.bloodTest().strike('parry');
 g.bloodTest().strike('just');
 assert.equal(g.state().shield,baseShield+4);
 assert.equal(hits(g).at(-1)[0],'澄み打ち');
 g.bloodTest().strike('just');
 assert.equal(g.state().shield,baseShield+12);
 assert.equal(g.bloodTest().trialState().beatWardUsed,true);
 g.bloodTest().strike('guard');
 const afterGuard=g.state().shield;
 g.bloodTest().resetHits();
 g.bloodTest().strike('just');
 assert.equal(g.state().shield,afterGuard);
 assert.deepEqual(hits(g).map(hit=>hit[0]),['反撃']);
});

test('early earnings counts the winning parry and is awarded only once',()=>{
 const g=start('trade');
 assert.equal(g.bloodTest().gainSkill('early_earnings'),true);
 g.bloodTest().setEnemyHp(10000);g.bloodTest().strike('parry');
 g.bloodTest().setEnemyHp(1);g.bloodTest().strike('just');
 assert.equal(g.state().mode,'victory');
 assert.equal(g.state().towerCoins,9);
 const resumed=makeHarness(Object.fromEntries(g.storage));
 openFor(resumed,kitDay('trade'));resumed.press('dailyResumeBtn');
 assert.equal(resumed.state().mode,'reward');
 assert.equal(resumed.state().towerCoins,9);
});

test('lessons counts new pickups and resets by ten-floor blocks, and forms grants first-parry ward',()=>{
 const g=start('forms'),h=g.bloodTest();
 h.setHp(80);
 assert.equal(h.gainSkill('stability'),true);
 assert.equal(g.state().hp,85);
 h.gainSkill('stability');assert.equal(g.state().hp,85);
 h.gainSkill('blade');assert.equal(g.state().hp,90);
 h.gainSkill('rune');h.gainSkill('focus');assert.equal(g.state().hp,90);
 assert.equal(h.trialState().lessonUses,2);
 h.setEnemyHp(10000);
 h.strike('parry');
 assert.equal(g.state().shield,32);
 const [label,dealt]=hits(g)[0];
 assert.equal(label,'反撃');
 assert.equal(dealt,Math.round(37*1.25*1.012*1.3*1.15));
 h.strike('parry');assert.equal(g.state().shield,32);
 h.jumpFloor(11);h.gainSkill('frost');assert.equal(g.state().hp,95);
 assert.equal(h.trialState().lessonUses,1);
});

test('forge ignition persists through reload and quench consumes only after existing protection',()=>{
 let g=start('forge'),h=g.bloodTest();
 assert.equal(h.relicInfo().burn,24);
 h.setEnemyAttack(325);h.setMaxHp(215);h.setHp(215);
 h.setShield(400);h.setBurn(455);h.setSkill('quench',4);
 h.incoming(325,'MISS');
 assert.equal(g.state().hp,215);
 assert.equal(h.relicInfo().burn,455);
 h.setShield(0);h.strike('miss');
 assert.equal(g.state().hp,20);
 assert.equal(h.relicInfo().burn,195);
 g.press('pauseBtn');g.press('suspendBtn');
 g=makeHarness(Object.fromEntries(g.storage));
 openFor(g,kitDay('forge'));g.press('dailyResumeBtn');
 assert.equal(g.bloodTest().relicInfo().burn,195);
 assert.equal(g.state().hp,20);
});

test('merchant confirms payment once, previews upgraded gold and grants the next ward once',()=>{
 const g=start('trade'),h=g.bloodTest();
 h.jumpFloor(4);h.setTowerCoins(62);g.routeSelect('merchant');
 assert.match(g.el.get('roomActions').innerHTML,/黄金の刃 \+15% → \+5%/);
 g.roomChoose('buy:training');
 assert.match(g.el.get('roomActions').innerHTML,/黄金の刃 \+15% → \+6%/);
 assert.equal(g.state().towerCoins,62);
 assert.equal(h.trialState().tradeReady,false);
 g.roomChoose('back');
 assert.equal(g.state().towerCoins,62);
 g.roomChoose('buy:training');g.roomChoose('target:golden_blade');
 assert.equal(g.state().towerCoins,28);
 assert.equal(g.state().runSkills.golden_blade,2);
 assert.equal(h.trialState().tradeReady,true);
 g.roomChoose('buy:reroll');assert.equal(g.state().towerCoins,16);
 g.roomChoose('continue');assert.equal(g.state().floor,5);
 h.setEnemyHp(10000);
 h.strike('parry');
 assert.equal(g.state().shield,40);
 assert.equal(h.trialState().tradeReady,false);
 assert.equal(hits(g)[0][1],Math.round(37*1.012*1.3*1.06));
 h.strike('parry');assert.equal(g.state().shield,40);
});


test('all eleven added skills accept exactly two merchant limit breaks in v2',()=>{
 for(const skill of SKILLS.filter(skill=>skill.addedInDailyV2)){
  const g=start('trade'),h=g.bloodTest();
  h.setSkill(skill.id,skill.max);
  assert.equal(h.gainSkill(skill.id),false);
  for(let count=1;count<=3;count++){
   h.jumpFloor(14);h.setTowerCoins(150);g.routeSelect('merchant');
   g.roomChoose('buy:breakthrough');g.roomChoose('target:'+skill.id);
   assert.equal(g.state().runSkills[skill.id],skill.max+Math.min(count,2),skill.id);
   assert.equal(g.state().skillBreaks[skill.id],Math.min(count,2));
   assert.equal(g.state().towerCoins,count<=2?90:150);
   assert.equal(h.gainSkill(skill.id),false);
  }
 }
});


test('the expanded trial completes 40 floors and retries the same versioned loadout',()=>{
 const day=kitDay('trade'),g=start('trade');
 for(let floor=1;floor<=40;floor++){
  assert.equal(g.state().floor,floor);
  if(g.state().mode==='route'){
   g.routeSelect('rest');g.roomChoose('rest:heal');g.roomChoose('continue');
  }else{
   g.bloodTest().setEnemyHp(1);g.bloodTest().strike('just');
   assert.equal(g.state().mode,'victory');
   g.frame(g.now+950);
   if(g.state().mode==='relic')g.press('relicSkipBtn');
   if(floor<40)g.press('healBtn');
  }
 }
 assert.equal(g.state().mode,'dailyResult');
 const daily=Daily.config(day),result=JSON.parse(g.storage.get(Daily.resultKey(daily)));
 assert.equal(result.version,2);assert.equal(result.days[day].floors,40);
 assert.equal(g.storage.has(CP.DAILY_KEY),false);
 assert.equal(g.storage.has(Daily.RESULT_KEY),false);
 g.press('dailyRetryBtn');
 assert.deepEqual(saved(g).game.daily,daily);
});
