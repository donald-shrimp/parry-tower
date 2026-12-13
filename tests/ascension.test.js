'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {makeReturningHarness:makeHarness}=require('./helpers/game-harness.js');
const P=require('../assets/encounters.js'),CP=require('../assets/run-checkpoint.js');
const Oaths=require('../assets/ascension.js'),PR=require('../assets/progression.js');
const META='parryTowerPrototype_v1',PERMANENT='parryTowerPermanent_v1',BOOK='parryTowerBestiary_v1';
const boss='endking:elite';
const legacyBook=floor=>JSON.stringify({defeated:{[boss]:{wins:1,firstFloor:floor}}});
const reload=g=>makeHarness(Object.fromEntries(g.storage));
const read=(g,key)=>JSON.parse(g.storage.get(key));

function selectAscension(g){
 assert.equal(g.el.get('oathPicker').hidden,false);
 assert.equal(g.el.get('oathUp').disabled,false);
 g.press('oathUp');
 assert.equal(g.el.get('oathLevel').textContent,'誓約 1');
 assert.equal(g.el.get('mainStartBtn').disabled,false);
}
function parry(g){
 const impact=g.state().attackAt,target=g.bloodTest().timingInfo().target;
 g.clock(target);g.parry();g.frame(Math.max(impact,target)+1);
}
function defeatKing(g){
 const d=g.bloodTest();
 d.jumpFloor(80);
 d.setEnemyHp(Math.floor(g.state().enemyMaxHp*.5)+1);
 parry(g);
 assert.equal(g.state().mode,'phase');
 g.frame(g.now+1501);
 const count=g.state();g.frame(count.phaseCountStartAt+4*count.beat*1000+1);
 assert.equal(g.state().bossPhase,2);
 d.setEnemyHp(1);parry(g);
 assert.equal(g.state().mode,'victory');
}

test('ASC1 unlocks for legacy 80F victories, and requires a defeat record or clear flag',()=>{
 for(const [seed,locked] of [
  [{},true],
  [{[META]:'{"bestFloor":80}',[BOOK]:JSON.stringify({seen:{[boss]:{encounters:3,firstFloor:80}}})},true],
  [{[BOOK]:legacyBook(160)},true],
  [{[BOOK]:legacyBook(80)},false],
  [{[PERMANENT]:'{"towerCleared":true}'},false]
 ]){
  const g=makeHarness(seed);
  g.press('startBtn');
  assert.equal(g.el.get('oathPicker').hidden,locked);
  assert.equal(g.el.get('oathUp').disabled,locked);
  assert.equal(g.el.get('oathLevel').textContent,'通常');
  assert.equal(g.el.get('oathDown').disabled,true);
  assert.equal(g.el.get('oathRules').hidden,true);
  g.press('oathUp');
  if(locked){
   assert.equal(g.el.get('oathLevel').textContent,'通常');
   assert.equal(g.el.get('oathRules').hidden,true);
   g.press('mainStartBtn');
   assert.equal(read(g,CP.KEY).game.ascension,undefined);
   continue;
  }
  assert.equal(g.el.get('oathLevel').textContent,'誓約 1');
  assert.equal(g.el.get('oathUp').disabled,true);
  assert.match(g.el.get('oathRules').innerHTML,/7階目に精鋭/);
  assert.equal(g.el.get('mainStartBtn').disabled,false);
  g.press('oathDown');
  assert.equal(g.el.get('oathLevel').textContent,'通常');
  assert.equal(g.el.get('mainStartBtn').disabled,false);
 }
});

test('later oaths keep earlier effects, and existing ascension clears migrate to a level per skin',()=>{
 const catalog=[...Oaths.activeRules(1),{title:'Test oath',effects:['testModifier']}];
 assert.deepEqual(Oaths.effects(0,catalog),{});
 assert.deepEqual(Oaths.effects(1,catalog),{eliteSeventh:true});
 assert.deepEqual(Oaths.effects(2,catalog),{eliteSeventh:true,testModifier:true});
 assert.deepEqual(Oaths.activeRules(2,catalog),catalog);
 assert.deepEqual(PR.normalize({ascensionClears:['chick','chick','unknown']}).ascensionClears,{chick:1});
 assert.deepEqual(PR.normalize({ascensionClears:{chick:3,normal:0,fundoshi:1.5,unknown:4}}).ascensionClears,{chick:3});
});

test('ASC1 promotes the ordinary seventh-floor enemy in all eight areas without rolling a rare',()=>{
 for(let floor=7;floor<=77;floor+=10){
  const normal=P.encounterForFloor(floor,()=>.7);
  const elite=P.encounterForFloor(floor,()=>.7,-9999,{eliteSeventh:true});
  assert.equal(normal.elite,false);
  assert.equal(elite.id,normal.id);assert.equal(elite.elite,true);
  assert.equal(P.encounterForFloor(floor,()=>0,-9999,{eliteSeventh:true}).rare,false);
  assert.deepEqual(P.encounterForFloor(floor-1,()=>0,-9999,{eliteSeventh:true}),P.encounterForFloor(floor-1,()=>0));
 }
});

test('the selected ascension applies to play, suspension, reload and retry',()=>{
 const g=makeHarness({[BOOK]:legacyBook(80),[META]:'{"life":8,"attack":4}'});
 g.press('startBtn');selectAscension(g);g.press('mainStartBtn');
 assert.equal(read(g,CP.KEY).game.ascension,1);
 assert.equal(g.state().maxHp,145,'main permanent upgrades still apply');
 const d=g.bloodTest();g.random(.7);d.jumpFloor(7);
 assert.equal(g.state().encounterElite,true);
 assert.equal(g.state().bpm,118);
 assert.match(g.el.get('floorBadge').textContent,/誓約 1/);
 g.press('pauseBtn');assert.match(g.el.get('pauseLocation').textContent,/誓約 1/);
 g.press('suspendBtn');
 const resumed=reload(g);
 assert.match(resumed.el.get('continueBtn').textContent,/誓約 1.*7F/);
 resumed.press('continueBtn');
 assert.equal(resumed.state().floor,7);assert.equal(resumed.state().encounterElite,true);
 resumed.bloodTest().setHp(1);resumed.bloodTest().incoming(99999);
 assert.match(resumed.el.get('deathSummary').textContent,/誓約 1/);
 resumed.frame(resumed.now+1000);resumed.press('retryBtn');
 assert.equal(resumed.state().floor,1);
 assert.equal(read(resumed,CP.KEY).game.ascension,1);
});

test('clearing the normal summit unlocks ASC1 and a subsequent ASC1 victory is recorded for the equipped skin',()=>{
 const normal=makeHarness({[PERMANENT]:'{"unlockedSkins":["chick"],"equippedSkin":"chick"}'});
 normal.startMain();defeatKing(normal);
 assert.equal(read(normal,PERMANENT).towerCleared,true);
 assert.deepEqual(read(normal,PERMANENT).ascensionClears,{});
 const hard=reload(normal);
 hard.press('startBtn');selectAscension(hard);hard.press('mainStartBtn');
 assert.equal(hard.state().mode,'confirm');
 hard.press('newRunCancel');
 assert.equal(hard.el.get('oathLevel').textContent,'誓約 1');
 hard.press('mainStartBtn');hard.press('newRunConfirm');
 defeatKing(hard);
 assert.deepEqual(read(hard,PERMANENT).ascensionClears,{chick:1});
 hard.frame(hard.now+950);hard.press('relicSkipBtn');
 assert.match(hard.el.get('rewardTitle').textContent,/誓約 1/);
 hard.press('healBtn');assert.equal(hard.state().floor,81);
 const completed=reload(hard);
 completed.press('startBtn');
 selectAscension(completed);
 assert.match(completed.el.get('oathStatus').textContent,/制覇済み/);
});

test('choosing ASC1 never changes a daily run, and Dev offers ASC1 without writing saves',()=>{
 const g=makeHarness({[BOOK]:legacyBook(80)});
 g.press('startBtn');selectAscension(g);g.press('dailyStartBtn');
 assert.equal(read(g,CP.DAILY_KEY).game.ascension,undefined);
 assert.equal(g.storage.has(CP.KEY),false);
 const dev=makeHarness({},true,'','');
 dev.press('startBtn');selectAscension(dev);dev.press('mainStartBtn');
 dev.random(.7);dev.bloodTest().jumpFloor(7);
 assert.equal(dev.state().encounterElite,true);
 assert.equal(dev.storage.has(CP.KEY),false);
 assert.equal(dev.storage.has(PERMANENT),false);
});
