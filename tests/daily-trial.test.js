'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const Daily=require('../assets/daily-trial.js');
const CP=require('../assets/run-checkpoint.js'),P=require('../assets/encounters.js');
const Relics=require('../assets/relics.js'),{SKILLS}=require('../assets/skills.js');
const {makeReturningHarness:makeHarness}=require('./helpers/game-harness.js');
const META='parryTowerPrototype_v1',PERMANENT='parryTowerPermanent_v1',BOOK='parryTowerBestiary_v1';
const DAY='2026-12-07';
const stored=(g,key)=>JSON.parse(g.storage.get(key));
const reload=g=>makeHarness(Object.fromEntries(g.storage));
const startDaily=g=>{g.press('startBtn');g.press('dailyStartBtn');};
function winFight(g){
 g.bloodTest().setEnemyHp(1);
 const attackAt=g.state().attackAt;
 g.clock(g.bloodTest().timingInfo().target);g.parry();g.frame(attackAt+1);
 assert.equal(g.state().mode,'victory',g.state().floor+'F');
 g.frame(g.now+950);
}

test('JST rollover and each four-day rotation are reproducible and never repeat at the boundary',()=>{
 assert.equal(Daily.dayAt(Date.parse('2026-12-07T14:59:59.999Z')),DAY);
 assert.equal(Daily.dayAt(Date.parse('2026-12-07T15:00:00.000Z')),'2026-12-08');
 assert.equal(Daily.config('2026-02-30'),null);
 assert.equal(Daily.validate({...Daily.config(DAY),zones:[0,1,2,3]}),null);
 let previous;
 const finalZones=new Set();
 for(let cycleStart=Date.UTC(2026,0,1),cycle=0;cycle<30;cycle++,cycleStart+=4*86400000){
  const kits=new Set();
  for(let i=0;i<4;i++){
   const day=new Date(cycleStart+i*86400000).toISOString().slice(0,10),course=Daily.config(day);
   assert.deepEqual(Daily.validate(course),course);
   assert.notEqual(course.kitId,previous);
   kits.add(course.kitId);previous=course.kitId;
   assert.ok(course.zones[0]<2&&course.zones[1]>=2&&course.zones[1]<4);
   assert.ok(course.zones.slice(2).every(zone=>zone>=4&&zone<=6));
   assert.notEqual(course.zones[2],course.zones[3]);
   finalZones.add(course.zones[3]);
  }
  assert.deepEqual([...kits].sort(),Daily.KITS.map(k=>k.id).sort());
 }
 assert.deepEqual([...finalZones].sort(),[4,5,6]);
 for(const kit of Daily.KITS){
  assert.ok(kit.skills.every(id=>SKILLS.some(skill=>skill.id===id)));
  assert.ok(Relics.BY_ID[kit.relic]);
 }
});

test('the title picker starts a common build while retaining the equipped skin as a visual choice',()=>{
 const meta=JSON.stringify({life:17,attack:8,ward:14,coins:321,runs:14});
 const permanent=JSON.stringify({unlockedSkins:['chick'],equippedSkin:'chick',regen:5,bossWard:6,choice4:1,revive:1,
  sealSlots:2,sealedSkills:['aegis'],slots:2,unlockedSkills:['blade'],equipped:['blade']});
 const g=makeHarness({[META]:meta,[PERMANENT]:permanent});
 g.press('startBtn');
 assert.equal(g.state().mode,'modeSelect');
 assert.equal(g.el.has('dailyLoadout'),false);
 assert.equal(g.el.get('dailyStarter').hidden,true);
 g.press('dailyStartBtn');
 const run=stored(g,CP.DAILY_KEY).game,kit=Daily.kit(Daily.config(DAY));
 assert.equal(g.el.get('dailyStarter').hidden,false);
 assert.match(g.el.get('dailyStarterItems').innerHTML,/icons\/relic/);
 assert.equal(g.el.get('dailyStarterHeading').textContent,kit.name+'の装備');
 assert.deepEqual(run.daily,Daily.config(DAY));
 assert.equal(run.skin,'chick');assert.equal(run.skinEffects,false);
 assert.deepEqual([run.maxHp,run.baseAtk,run.shield,run.rerolls],[120,37,24,1]);
 assert.deepEqual(run.lv,Object.fromEntries(kit.skills.map(id=>[id,1])));
 assert.deepEqual(run.relics,[kit.relic]);assert.deepEqual(run.sealedSkillIds,[]);
 assert.deepEqual(run.bonuses,{soulGain:0,bossWard:25,regen:0,revive:0,choice4:0,wardCapacity:0,wardInheritance:0,coinGain:0});
 assert.equal(g.storage.get(META),meta);assert.equal(g.storage.get(PERMANENT),permanent);
 assert.equal(g.storage.has(BOOK),false);assert.equal(g.storage.has(CP.KEY),false);
 winFight(g);
 assert.equal(g.el.get('dailyStarter').hidden,true);
});

test('main and daily can both be suspended and a daily resumed after the JST date changes',()=>{
 const g=makeHarness();
 g.startMain();g.bloodTest().jumpFloor(2);g.press('pauseBtn');g.press('suspendBtn');
 const main=g.storage.get(CP.KEY);
 startDaily(g);g.bloodTest().jumpFloor(17);g.press('pauseBtn');g.press('suspendBtn');
 const daily=g.storage.get(CP.DAILY_KEY);
 assert.equal(g.storage.get(CP.KEY),main);
 const next=reload(g);next.date('2026-12-07T15:00:00Z');next.press('startBtn');
 assert.match(next.el.get('dailyDate').textContent,/2026\.12\.08/);
 assert.match(next.el.get('dailyResumeBtn').textContent,/2026-12-07 \/ 17F/);
 next.press('dailyStartBtn');
 assert.equal(next.state().mode,'confirm');
 assert.equal(next.storage.get(CP.DAILY_KEY),daily);
 next.press('newRunCancel');next.press('dailyResumeBtn');
 assert.equal(next.state().floor,17);
 assert.deepEqual(stored(next,CP.DAILY_KEY).game.daily,Daily.config(DAY));
 next.press('pauseBtn');next.press('suspendBtn');next.press('continueBtn');
 assert.equal(next.state().floor,2);assert.equal(stored(next,CP.KEY).game.daily,undefined);
 assert.deepEqual(stored(next,CP.DAILY_KEY).game.daily,Daily.config(DAY));
});

test('daily gameplay draws survive unrelated FX, route choices, and checkpoint reloads',()=>{
 const rest=makeHarness(),fight=makeHarness();
 rest.random(.01);fight.random(.98);startDaily(rest);startDaily(fight);
 rest.bloodTest().jumpFloor(4);rest.routeSelect('rest');rest.roomChoose('rest:heal');rest.roomChoose('continue');
 fight.bloodTest().jumpFloor(4);fight.routeSelect('trial');winFight(fight);
 if(fight.state().mode==='relic')fight.press('relicSkipBtn');
 fight.press('healBtn');
 assert.equal(rest.state().floor,5);assert.equal(fight.state().floor,5);
 assert.equal(rest.state().encounterKey,fight.state().encounterKey);
 assert.equal(rest.state().encounterElite,false);
 winFight(rest);assert.equal(rest.state().mode,'reward');
 rest.press('rerollBtn');const draft=rest.el.get('rewardCards').innerHTML;
 const resumed=reload(rest);resumed.press('startBtn');resumed.press('dailyResumeBtn');
 assert.equal(resumed.state().mode,'reward');
 assert.equal(resumed.el.get('rewardCards').innerHTML,draft);
 assert.equal(stored(resumed,CP.DAILY_KEY).game.rewardDraw,1);
});

test('midnight during replacement confirmation keeps the old checkpoint and refreshes the offer',()=>{
 const g=makeHarness();
 startDaily(g);g.press('pauseBtn');g.press('suspendBtn');
 const before=g.storage.get(CP.DAILY_KEY);
 g.press('startBtn');g.press('dailyStartBtn');
 assert.equal(g.state().mode,'confirm');
 g.date('2026-12-07T15:00:00Z');g.press('newRunConfirm');
 assert.equal(g.state().mode,'modeSelect');
 assert.equal(g.storage.get(CP.DAILY_KEY),before);
 assert.match(g.el.get('dailyDate').textContent,/2026\.12\.08/);
});

test('all forty floors can be completed with four bosses, daily music and a separate result',()=>{
 const g=makeHarness({[META]:'{"coins":100,"runs":2}'});
 startDaily(g);
 const course=Daily.config(DAY),bosses=[];
 for(let floor=1;floor<=40;floor++){
  assert.equal(g.state().floor,floor);
  if(g.state().mode==='route'){
   g.routeSelect('rest');g.roomChoose('rest:heal');g.roomChoose('continue');
   continue;
  }
  const canonical=Daily.courseFloor(course,floor),zone=P.zoneForFloor(canonical);
  assert.equal(g.el.get('zoneLabel').textContent,zone.name);
  assert.equal(g.bloodTest().musicTheme(),['crypt','barracks','chapel','clocktower','forge','frost','astral'][P.ZONES.indexOf(zone)]);
  if(g.state().enemy===zone.boss)bosses.push(floor);
  winFight(g);
  if(g.state().mode==='relic')g.press('relicSkipBtn');
  if(floor<40)g.press('healBtn');
 }
 assert.deepEqual(bosses,[10,20,30,40]);
 assert.equal(g.state().mode,'dailyResult');assert.equal(g.state().floor,40);
 assert.equal(g.el.get('dailyResultFloors').textContent,'40 / 40F');
 assert.match(g.el.get('dailyShareText').value,/40F制覇/);
 assert.deepEqual(stored(g,Daily.RESULT_KEY).days[DAY],{floors:40,just:32,strikes:32,combo:32});
 assert.equal(g.storage.has(CP.DAILY_KEY),false);assert.equal(g.storage.has(BOOK),false);
 assert.equal(g.storage.get(META),'{"coins":100,"runs":2}');
 g.press('dailyRetryBtn');assert.equal(g.state().floor,1);
 assert.deepEqual(stored(g,CP.DAILY_KEY).game.daily,course);
});

test('daily defeat records completed floors and gives no main-run credit',()=>{
 const g=makeHarness();
 startDaily(g);g.bloodTest().jumpFloor(10);
 g.bloodTest().setHp(1);g.bloodTest().incoming(9999);
 assert.equal(g.state().mode,'dailyResult');
 assert.equal(g.el.get('dailyResultFloors').textContent,'9 / 40F');
 assert.equal(g.storage.has(CP.DAILY_KEY),false);
 assert.equal(g.storage.has(META),false);
 assert.equal(g.el.get('dailyRetryBtn').disabled,true);
 g.frame(g.now+1000);
 assert.equal(g.el.get('dailyRetryBtn').disabled,false);
});

test('personal best favors progress, then JUST rate, including a run with no impacts',()=>{
 const save=Daily.saveResult(null,DAY,{floors:20,just:10,strikes:20,combo:15});
 assert.equal(Daily.saveResult(save.data,DAY,{floors:19,just:50,strikes:50,combo:50}).improved,false);
 assert.equal(Daily.saveResult(save.data,DAY,{floors:20,just:6,strikes:10,combo:10}).improved,true);
 assert.equal(Daily.saveResult(save.data,DAY,{floors:20,just:0,strikes:0,combo:0}).improved,false);
 assert.equal(Daily.saveResult(save.data,DAY,{floors:21,just:3,strikes:10,combo:4}).improved,true);
});
