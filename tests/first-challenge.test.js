'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {makeHarness}=require('./helpers/game-harness');
const CP=require('../assets/run-checkpoint'),Daily=require('../assets/daily-trial');
const META='parryTowerPrototype_v1',OFFSET='parryTowerInputOffset_v1';
const date='2026-12-13';
function choose(g,daily){
 g.date(date+'T05:00:00Z');g.press('startBtn');
 assert.equal(g.state().mode,'modeSelect');
 g.press(daily?'dailyStartBtn':'mainStartBtn');
}
function learn(g){
 const d=g.bloodTest();
 assert.equal(g.state().mode,'settings');
 assert.equal(g.el.get('settingsCover').dataset.tutorial,'true');
 g.press('calibrationStart');
 const targets=d.calibrationInfo().targets;
 for(const at of targets.slice(4)){g.frame(at+20);g.press('calibrationStart');}
 g.frame(targets.at(-1)+400);g.press('calibrationApply');
 assert.equal(g.storage.get(OFFSET),'20');
 assert.equal(d.tutorialInfo().active,true);
 assert.equal(g.state().enemy,'slime');
 g.clock(g.state().attackAt-400);g.hold();
 for(let i=0;i<3;i++)g.frame(g.state().attackAt+150);
 g.release();g.frame(g.now+600);
 assert.equal(g.el.get('tutorialTimingCover').hidden,false);
 g.press('tutorialPractice');g.clock(d.timingInfo().target);g.parry();g.frame(g.now+1);
 assert.equal(d.tutorialInfo().step,2);
}
test('first main challenge teaches calibration, guard and parry within the actual first floor',()=>{
 const g=makeHarness({[META]:'{"runs":0}'});
 choose(g,false);learn(g);
 assert.equal(g.state().practice,false);
 assert.equal(g.storage.has(CP.DAILY_KEY),false);
 g.press('tutorialNext');g.bloodTest().setEnemyHp(1);
 g.clock(g.bloodTest().timingInfo().target);g.parry();g.frame(g.now+1);g.frame(g.now+1000);
 assert.equal(g.state().mode,'reward');g.press('healBtn');assert.equal(g.state().floor,2);
});
test('first daily challenge trains outside the scored course and starts with clean daily stats',()=>{
 const g=makeHarness();choose(g,true);learn(g);
 assert.equal(g.state().practice,true);
 assert.equal(g.el.get('practiceTools').hidden,true);
 assert.equal(g.el.get('zoneLabel').textContent,'本日の試練・練習');
 for(const key of [META,CP.KEY,CP.DAILY_KEY,'parryTowerBestiary_v1'])assert.equal(g.storage.has(key),false,key);
 g.press('tutorialNext');
 const run=JSON.parse(g.storage.get(CP.DAILY_KEY)).game;
 assert.deepEqual(run.daily,Daily.config(date));
 assert.equal(run.floor,1);assert.equal(run.tutorial,false);assert.equal(run.practice,false);
 for(const key of ['guards','parries','perfects','misses','combo','towerCoins','charge'])assert.equal(run[key],0,key);
 assert.equal(g.el.get('dailyStarter').hidden,false);
 assert.equal(g.storage.has(CP.KEY),false);
 g.bloodTest().incoming(99999);assert.equal(g.state().mode,'dailyResult');
 const reload=makeHarness(Object.fromEntries(g.storage));choose(reload,false);
 assert.equal(reload.bloodTest().tutorialInfo().active,false);
});
test('returning players start directly, and resumes never replace a saved challenge with a tutorial',()=>{
 for(const daily of [false,true]){
  const g=makeHarness({[META]:'{"runs":1}'});choose(g,daily);
  assert.equal(g.state().mode,'combat');assert.equal(g.bloodTest().tutorialInfo().active,false);
  const key=CP.keyFor(daily),saved=g.storage.get(key);
  const fresh=makeHarness({[key]:saved});choose(fresh,daily);
  assert.equal(fresh.state().mode,'confirm');fresh.press('newRunConfirm');fresh.press('settingsCloseBtn');
  assert.equal(fresh.storage.get(key),saved);assert.equal(fresh.state().mode,'modeSelect');
  fresh.press(daily?'dailyResumeBtn':'mainResumeBtn');
  assert.equal(fresh.state().mode,'combat');assert.equal(fresh.bloodTest().tutorialInfo().active,false);
 }
});
test('daily guide respects saved zero calibration, protected saves, skip and JST rollover',()=>{
 const g=makeHarness({[META]:'{"runs":1}'});choose(g,true);
 const existing=g.storage.get(CP.DAILY_KEY);
 for(const rollover of [false,true]){
  const h=makeHarness({[OFFSET]:'0',[CP.DAILY_KEY]:existing,[CP.KEY]:'untouched'});
  choose(h,true);h.press('newRunConfirm');
  assert.equal(h.bloodTest().tutorialInfo().active,true);
  assert.equal(h.storage.get(CP.DAILY_KEY),existing);
  if(rollover)h.date(date+'T15:01:00Z');
  h.press('tutorialSkip');
  assert.equal(h.storage.get(CP.KEY),'untouched');
  assert.equal(h.state().mode,rollover?'modeSelect':'combat');
  if(rollover)assert.equal(h.storage.get(CP.DAILY_KEY),existing);
  else assert.equal(h.el.get('dailyStarter').hidden,false);
 }
});
