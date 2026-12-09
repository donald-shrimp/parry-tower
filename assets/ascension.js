/* Each level adds one oath. Gameplay uses the union of the selected and all earlier oaths. */
(function(root){
 'use strict';
 const LEVELS=Object.freeze([
  Object.freeze({
   title:'精鋭の進軍',
   description:'各エリアの7階目に精鋭が出現',
   effects:Object.freeze(['eliteSeventh'])
  })
 ]);
 const MAX_LEVEL=LEVELS.length;
 const label=level=>level>0?'誓約 '+level:'通常';
 const activeRules=(level,catalog=LEVELS)=>catalog.slice(0,level);
 const effects=(level,catalog=LEVELS)=>Object.fromEntries(activeRules(level,catalog).flatMap(rule=>rule.effects).map(id=>[id,true]));
 const unlockedLevel=(towerCleared,highestClear)=>Math.min(MAX_LEVEL,towerCleared||highestClear>0?highestClear+1:0);
 const api=Object.freeze({MAX_LEVEL,label,activeRules,effects,unlockedLevel});
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.ParryAscension=api;
})(typeof window!=='undefined'?window:undefined);
