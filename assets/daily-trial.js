/* The date, course, starter build and gameplay draws for the daily trial. */
(function(root){
 'use strict';
 const VERSION=2, FLOORS=40, RESULT_KEY='parryTowerDailyResults_v1', FIRST_V2_DAY='2026-12-09';
 const DAY_MS=86400000, JST_MS=9*60*60*1000, EPOCH=Date.UTC(2026,0,1)/DAY_MS;
 const START=Object.freeze({lifeBonus:55,initialShield:24,baseAtk:37,bossWard:25});
 const KITS=Object.freeze([
  Object.freeze({id:'thunder',name:'雷',skills:Object.freeze(['thunder','overcharge']),relic:'conduit_stone'}),
  Object.freeze({id:'blood',name:'吸血',skills:Object.freeze(['blood','bloodlust']),relic:'pilgrim_bell'}),
  Object.freeze({id:'ember',name:'炎上',skills:Object.freeze(['ember','execute']),relic:'ember_vial'}),
  Object.freeze({id:'ward',name:'障壁',skills:Object.freeze(['aegis','wardcraft']),relic:'unbroken_sigil'})
 ]);
 const V2_KITS=Object.freeze([...KITS,
  Object.freeze({id:'spacing',name:'溜めと追撃',skills:Object.freeze(['spacing_read','follow_blade']),relic:'stardust_whetstone',earlyZone:0}),
  Object.freeze({id:'beat',name:'拍の継ぎ目',skills:Object.freeze(['steady_beat','clear_strike']),relic:'serene_crystal'}),
  Object.freeze({id:'forms',name:'技の幅',skills:Object.freeze(['many_forms','first_lessons']),relic:'stardust_whetstone'}),
  Object.freeze({id:'forge',name:'熾火の鍛造',skills:Object.freeze(['forge_fire','quench']),relic:'ember_vial'}),
  Object.freeze({id:'trade',name:'塔貨の投資',skills:Object.freeze(['golden_blade','trade_momentum']),relic:'stardust_whetstone'})
 ]);
 const kitsFor=version=>version===2?V2_KITS:KITS;
 const expanded=daily=>daily?.version===2;
 const resultKey=daily=>expanded(daily)?'parryTowerDailyResults_v2':RESULT_KEY;
 const dayAt=(now=Date.now())=>new Date(now+JST_MS).toISOString().slice(0,10);
 function dayNumber(day){
  const time=typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)?Date.parse(day):NaN;
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===day?time/DAY_MS:null;
 }
 function seeded(seed){
  let state=2166136261;
  for(const ch of seed)state=Math.imul(state^ch.charCodeAt(0),16777619);
  return ()=>{
   state=(state+0x6D2B79F5)|0;
   let word=Math.imul(state^(state>>>15),state|1);
   word^=word+Math.imul(word^(word>>>7),word|61);
   return ((word^(word>>>14))>>>0)/4294967296;
  };
 }
 function shuffle(list,rng){
  const order=[...list];
  for(let i=order.length-1;i>0;i--){
   const j=Math.floor(rng()*(i+1));
   [order[i],order[j]]=[order[j],order[i]];
  }
  return order;
 }
 const kitOrder=(version,cycle)=>shuffle(kitsFor(version),seeded('daily:'+version+':kits:'+cycle));
 function config(day,version=day>=FIRST_V2_DAY?VERSION:1){
  const dayIndex=dayNumber(day);
  if(dayIndex===null||![1,2].includes(version)||(version===2&&day<FIRST_V2_DAY))return null;
  const first=dayNumber(FIRST_V2_DAY),kits=kitsFor(version);
  const elapsed=dayIndex-(version===2?first:EPOCH),cycle=Math.floor(elapsed/kits.length);
  const order=kitOrder(version,cycle);
  // The swap leaves the last entry intact, so each cycle can be generated independently.
  const last=version===2&&cycle===0
   ?config(new Date((first-1)*DAY_MS).toISOString().slice(0,10),1).kitId
   :kitOrder(version,cycle-1).at(-1).id;
  if(order[0].id===last)[order[0],order[1]]=[order[1],order[0]];
  const kit=order[elapsed-cycle*kits.length];
  const rng=seeded('daily:'+version+':zones:'+day);
  const early=Math.floor(rng()*2),middle=2+Math.floor(rng()*2);
  const late=shuffle([4,5,6],rng).slice(0,2);
  return {version,day,kitId:kit.id,zones:[kit.earlyZone??early,middle,...late]};
 }
 function validate(raw){
  if(![1,2].includes(raw?.version))return null;
  const expected=config(raw.day,raw.version);
  return expected&&raw.kitId===expected.kitId&&Array.isArray(raw.zones)&&
   raw.zones.length===expected.zones.length&&raw.zones.every((zone,i)=>zone===expected.zones[i])?expected:null;
 }
 const kit=daily=>kitsFor(daily.version).find(item=>item.id===daily.kitId);
 const rng=(daily,floor,source)=>seeded('daily:'+daily.version+':'+daily.day+':'+floor+':'+source);
 function courseFloor(daily,floor){
  return daily.zones[Math.floor((floor-1)/10)]*10+(floor-1)%10+1;
 }
 function result(run,cleared){
  return {floors:cleared?FLOORS:run.floor-1,just:run.perfects,
   strikes:run.parries+run.guards+run.misses,combo:run.peakCombo};
 }
 function isResult(r){
  return !!r&&[r.floors,r.just,r.strikes,r.combo].every(n=>Number.isSafeInteger(n)&&n>=0)&&
   r.floors<=FLOORS&&r.just<=r.strikes;
 }
 const rate=r=>r.strikes?r.just/r.strikes:0;
 function readResults(raw,version=1){
  if(!raw||raw.version!==version||!raw.days||typeof raw.days!=='object')return {};
  return Object.fromEntries(Object.entries(raw.days).filter(([day,r])=>dayNumber(day)!==null&&isResult(r)));
 }
 function saveResult(raw,day,current,version=1){
  const days=readResults(raw,version),previous=days[day];
  const improved=!previous||current.floors>previous.floors||
   (current.floors===previous.floors&&rate(current)>rate(previous));
  if(improved)days[day]=current;
  const recent=Object.keys(days).sort().slice(-30);
  return {improved,best:days[day],data:{version,days:Object.fromEntries(recent.map(key=>[key,days[key]]))}};
 }
 const api=Object.freeze({FLOORS,RESULT_KEY,FIRST_V2_DAY,START,KITS,V2_KITS,expanded,resultKey,dayAt,config,validate,kit,rng,courseFloor,result,rate,readResults,saveResult});
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.ParryDailyTrial=api;
})(typeof window!=='undefined'?window:undefined);
