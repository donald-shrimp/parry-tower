/* Shared pose timing. The lab simulates a phrase, gameplay supplies its live clock. */
(function(root,factory){
 const api=typeof module==='object'?factory(require('./encounters'),require('./combat-math')):factory(root.ParryEncounters,root.ParryCombatMath);
 if(typeof module==='object')module.exports=api;
 else root.MotionScore=api;
})(globalThis,function(encounters,math){
 'use strict';
 // default, minimum, maximum, step, label
 const schema={
  load:[42,20,65,1,'予備動作 (%)'],hold:[100,15,210,5,'最大溜め (ms)'],swing:[95,60,170,5,'振り抜き (ms)'],
  hip:[100,50,135,5,'腰の回転 (%)'],lean:[100,50,130,5,'胴の傾き (%)'],step:[21,0,32,1,'踏み込み (px)'],
  transfer:[100,50,125,5,'重心移動 (%)'],stop:[33,0,65,1,'接触保持 (ms)'],kick:[100,40,135,5,'反動 (%)'],
  recover:[420,300,620,10,'復帰 (ms)'],trail:[38,10,90,2,'残像 (ms)'],curve:[150,80,230,5,'加速曲線 (%)'],cloth:[100,0,150,5,'外套の遅れ (%)']
 };
 const defaults=Object.freeze(Object.fromEntries(Object.entries(schema).map(([k,[v]])=>[k,v])));
 // Adopted slime-motion.json. Keep the original comparison preset available.
 const adopted=Object.freeze({...defaults,load:57,swing:135});
 function read(data){
  if(data?.format!=='parry-tower.motion/1')throw Error('研究所用 JSON を選んでください');
  const next={};
  for(const [k,[,lo,hi]] of Object.entries(schema)){
   const n=data.values?.[k];
   if(!Number.isFinite(n)||n<lo||n>hi)throw Error('範囲外の項目　'+k);
   next[k]=n;
  }
  return next;
 }
 const clamp=x=>Math.min(1,Math.max(0,x));
 const smooth=x=>clamp(x)**2*(3-2*clamp(x));
 const mix=(x,y,t)=>x+(y-x)*t;
 function score({id='guardian',greatsword=false,highGuard=false,knightStep=false,slide=true,bpm,elite=false,space=0,tempo=0,sequence='single',result='just',offset=0}={}){
  const enemy=encounters.all.find(e=>e.id===id);
  const motionId=['guardian','knight'].includes(enemy?.sprite)?enemy.sprite:id;
  if(!enemy||!Object.hasOwn(styles,motionId))throw Error('Unknown motion: '+id);
  // Match game.encounterBpm until a reviewer sets an explicit comparison tempo.
  bpm??=enemy.boss?136:enemy.kind==='rogue'?124:112;
  const effective=bpm+(elite?6:0)+space-math.tempoReduction(tempo),beat=60000/effective;
  const hits=[0];
  for(let i=1;i<=(sequence==='chart'?3:sequence==='rapid'?2:0);i++)
   hits.push(hits.at(-1)+beat*(sequence==='rapid'?1:encounters.attackPhrase(enemy,i).beats));
  // Simulated inputs, using the default unskilled windows. No result before settlement.
  const input=offset+(result==='parry'?-20:0);
  const delay=Math.max(0,['just','parry'].includes(result)?input:offset+31);
  let style=styles[motionId];
  if(greatsword&&motionId==='guardian')style=highGuard?highGuardStyle:greatswordStyle;
  if(knightStep&&motionId==='knight')style=knightStepStyle;
  return {enemy:{...enemy,elite},motionId,style,slide,effective,beat,hits,start:-1.5*beat-300,end:hits.at(-1)+920,delay,result,input};
 }
 // Only the most recent impact and the next scheduled attack are needed.
 // Keep the actual enemy for its art and rhythm, even on a shared rig.
 function live({enemy,beat,attackAt,span,opening,previous,now}){
  const motionId=Object.hasOwn(styles,enemy.id)?enemy.id:enemy.sprite;
  if(!Object.hasOwn(styles,motionId))return null;
  const style=motionId==='guardian'?highGuardStyle:motionId==='knight'?knightStepStyle:styles[motionId];
  const current={enemy,motionId,style,slide:true,beat,firstIndex:enemy.index||0,
   firstGap:opening?Infinity:span,hits:[attackAt],result:'contact',delay:0};
  if(previous&&previous.at===attackAt){
   // A finishing blow has no next attack.
   current.result=previous.kind;current.delay=previous.delay;
  }else if(now>=attackAt){
   // The corrected input window is still open. Hold a neutral contact,
   // without guessing which reaction will eventually be selected.
   current.hits.push(attackAt+enemy.rhythm[current.firstIndex%enemy.rhythm.length]*beat);
   current.delay=now-attackAt;
  }else if(previous){
   current.hits.unshift(previous.at);
   current.secondGap=span;
   current.firstGap=previous.gap;current.firstIndex=previous.index;
   current.result=previous.kind;current.delay=previous.delay;
  }
  return current;
 }
 // Subtracting two accumulated hit times can put a 1.5 beat gap just above the cue.
 const isLink=(gap,beat)=>gap<=1.5*beat+1e-7;
 // The previous hit is fixed, but the next hit tracks the audio clock.
 // Use the authored interval for poses and recovery, not the drifting
 // difference between two clock readings at the 1.5-beat boundary.
 function gapAt(s,i){
  if(i===0)return s.firstGap??Infinity;
  if(i===1&&s.secondGap!=null)return s.secondGap;
  return (s.hits[i]??Infinity)-s.hits[i-1];
 }
 function timing(s,t){
  let i=0;
  while(i<s.hits.length&&s.hits[i]<=t)i++;
  const last=s.hits[i-1]??-Infinity,next=s.hits[i]??Infinity;
  const age=t-last,until=next-t,span=i?gapAt(s,i):4*s.beat;
  return {i,last,next,age,until,span,windup:!isLink(span,s.beat),kind:i&&age>=s.delay?s.result:'contact'};
 }
 function keys(s,v,index,mode){
  const hit=s.hits[index],gap=gapAt(s,index),short=isLink(gap,s.beat);
  const cue=1.5*s.beat;
  const swing=Math.min(v.swing*({B:1,C:1.24,D:1}[mode]||1),cue*.46,gap*.36);
  const hold=short?0:Math.min(v.hold*(mode==='B'?s.style.hold:1),cue*.29);
  const lift=cue-(cue-swing-hold)*v.load/100;
  const nextGap=gapAt(s,index+1);
  const budget=isLink(nextGap,s.beat)?.62:.68;
  const stop=Math.max(v.stop,Math.min(s.delay,nextGap*budget-130));
  const finish=Math.min(stop+v.recover,nextGap*budget);
  const reverse=mode==='B'&&stop>=s.delay&&['just','parry'].includes(s.result);
  const rate=(s.result==='just'?2:1.6)*Math.sqrt(v.kick/100)*(s.style.knightStep?.76:1);
  // Reserve enough frames to read the mirrored arc on a one-beat chain.
  const rewindBudget=(finish-stop)*(s.style.knightStep?.56:.36);
  const recoil=reverse?stop+Math.min(swing/Math.max(1.2,rate),rewindBudget):mix(stop,finish,.29);
  return {hit,short,cue,lift,hold,swing,stop,finish,recoil,reverse};
 }
 // Keep the sword within two 60 Hz frames of the shield push, even on a long recovery.
 const counterStrike=duration=>Math.min(50,duration*.32);
 function marks(s,v,index,mode){
  const {hit,short,cue,lift,hold,swing,stop,finish,recoil,reverse}=keys(s,v,index,mode);
  if(mode==='A'){
   const cut=cue*360/980;
   return [...(short?[]:[['予備動作',-cue],['振りかぶり',-cut]]),['中割り',-cut*.24],['打ち込み',-cut*.21],
    ['接触',0],['反動',110],['復帰',Math.min(350,(s.hits[index+1]-hit)*.55||350)]].map(([name,dt])=>({name,t:hit+dt}));
  }
  const atFrame=f=>-swing*(1-f**(150/v.curve));
  const passing=mode==='B'&&s.style.knightStep?[
   ...(short?[]:[['踏み込み',atFrame(.31)]]),['頭上',atFrame(short?.4:.6)],['中割り',atFrame(.76)],['打ち込み',atFrame(.92)]
  ]:mode==='B'&&s.style.greatsword?[
   ...(short?[]:[['踏み込み',atFrame(.31)]]),['大上段',atFrame(.51)],['中割り',atFrame(.72)],['打ち込み',atFrame(.91)]
  ]:mode==='B'?[...(short?[]:[['踏み込み',atFrame(.42)]]),
   ['中割り',atFrame(.68)],['打ち込み',atFrame(.9)]]:[['中割り',-swing*.32]];
  return [...(short?[]:[['予備動作',-cue],['振りかぶり',-lift],['最大溜め',-swing-hold]]),
   [short?'追撃':'攻撃開始',-swing],
   ...passing,['接触',0],
   ...(reverse?[['弾き返し',mix(stop,recoil,-atFrame(.68)/swing)],['反動',recoil]]:[['振り抜き',stop+1],['反動',recoil]]),
   ...(['just','parry'].includes(s.result)&&stop>=s.delay?[['反撃',reverse?stop+counterStrike(finish-stop):mix(stop,finish,.51)]]:[]),
   ['復帰',mix(recoil,finish,.56)]
  ].map(([name,dt])=>({name,t:hit+dt})).sort((a,b)=>a.t-b.t);
 }
 // Interpolate channels, never time on the gameplay clock.
 function track(x,rows,ease=smooth){
  let i=1;
  while(i<rows.length-1&&x>rows[i][0])i++;
  const a=rows[i-1],b=rows[i],u=ease((x-a[0])/(b[0]-a[0]));
  return a.slice(1).map((v,j)=>mix(v,b[j+1],u));
 }
 // B holds each drawing, then moves for only the tail of its interval.
 // Sample time stays continuous at the score boundaries, even when seeking backwards.
 function heldTime(x,keys,tail=.22){
  for(let i=1;i<keys.length;i++){
   const a=keys[i-1],b=keys[i];
   if(x<=b)return mix(a,b,clamp(1-(b-x)/((b-a)*tail)));
  }
  return keys.at(-1);
 }
 const high=[-.47,-3,.10,.11,0,0,0],highB=[-.66,-5,.13,.16,0,0,0],link=[.48,3,.02,-.02,.53,1,0];
 // Keep the hands raised through the link. The short cut skips the step
 // and goes straight through the same upright drawing as the full cut.
 const linkB=[.48,3,.04,.04,.38,1,0],uprightB=[.81,4,-.115,-.165,.38,1,0];
 // Each row is an exposure. Travel, hip height, pelvis and chest turn,
 // blade progress, step fraction, foot lift. Times are normalized.
 // A short phrase borrows only the last two drawings and keeps both feet down.
 const sentinelStyle={slide:{full:42,short:28},hold:1.74,high:[-.52,11,.05,.13,0,0,0],link:[.16,3,.01,.02,.34,1,0],land:.56,
   step:[.08,4,.01,.04,.34,.52,.88],pass:[.55,-7,-.05,-.1,.57,1,0],drive:[.86,-4,-.09,-.16,.79,1,0]};
 // B+ keeps the rear boot planted. The fifth channel selects a drawing:
 // overhead, cocked, upright, diagonal, front guard, then the painted hit.
 const greatswordStyle={
  greatsword:true,hold:1.65,high:[-.54,-6,.14,.22,0,0,0],
  link:[.13,1,.04,.06,.2,1,0],step:[.04,-3,-.055,-.09,.2,.52,1],
  pass:[.51,-1,-.11,-.15,.38,1,0],diagonal:[.76,2,-.12,-.18,.55,1,0],
  drive:[.93,5,-.095,-.13,.80,1,0]
 };
 // The original B guard uses the unrotated ready drawing.
 // B+ selects the bent-arm passing drawing at .12, so keep the blade at 0
 // until the cut. Retain the B+ planted feet, apex and release timing.
 const highGuardStyle={...greatswordStyle,highGuard:true,liftStroke:0};
 const styles={
  guardian:{hold:1.35,high:highB,link:linkB,land:.56,pass:uprightB,
   step:[.18,0,-.04,-.09,.08,.58,.96],drive:[.95,4,-.06,-.09,.68,1,0]},
  ironwarden:{hold:1,high:[-.42,-5,.08,.16,0,0,0],link:[.33,2,.04,.07,.34,1,0],land:.52,
   step:[.12,0,.06,.13,.16,.55,.92],pass:[.64,4,-.03,-.065,.38,1,0],drive:[.89,6,-.09,-.17,.49,1,0]},
  dirgekeeper:{slide:{full:55,short:33},hold:1.85,high:[-.54,8,.015,-.01,0,0,0],link:[.08,8,.01,.005,.34,1,0],land:.61,
   step:[.06,9,.015,-.005,.34,.4,.46],pass:[.31,7,.025,.04,.38,1,0],drive:[.55,4,.055,.09,.49,1,0]},
  timewarden:{slide:{full:72,short:45,stepReserve:1.5},hold:1.55,high:[-.52,8,.015,-.19,0,0,0],link:[-.15,7,.01,-.19,.34,1,0],land:.57,
   step:[-.32,9,-.04,-.17,.16,.65,.8],pass:[.09,8,-.065,-.17,.38,1,0],drive:[.48,7,-.08,-.15,.49,1,0]},
  rogue:{slide:{full:92,short:55},hold:1.65,high:[-.36,14,.035,-.08,0,0,0],link:[.09,10,.01,-.12,.34,1,0],land:.53,
   step:[.12,13,-.05,-.16,.34,.48,.68],pass:[.42,10,-.07,-.21,.57,1,0],drive:[.78,7,-.08,-.17,.79,1,0]},
  duelist:{hold:1.2,high:[-.38,-6,.08,.12,0,0,0],link:[.18,2,.02,.01,.34,1,0],land:.54,
   step:[.04,-4,.02,.04,.34,.5,.86],pass:[.52,1,-.06,-.11,.57,1,0],drive:[.82,4,-.08,-.14,.79,1,0]},
  slime:{slide:{rest:50,full:109,short:74},hold:1.8,high:[-.34,17,0,0,0,0,0],link:[.04,12,0,0,.34,0,0],land:.51,
   step:[-.12,8,0,0,.34,0,0],pass:[.32,-8,0,0,.57,0,0],drive:[.68,-2,0,0,.79,0,0]},
  wraith:{slide:{full:74,short:40},hold:1.75,high:[-.44,-31,.04,.18,0,0,0],link:[.07,-17,.01,.04,.34,0,0],land:.51,
   step:[.04,-23,.02,.06,.34,0,0],pass:[.38,-13,-.03,-.14,.57,0,0],drive:[.79,-4,-.06,-.2,.79,0,0]},
  sentinel:sentinelStyle,
  cantor:{slide:{full:84,short:44},liftStroke:.07,hold:1.95,high:[-.4,-4,.02,.13,0,0,0],link:[.1,-4,0,.03,.34,0,0],land:.59,
   step:[.09,-6,.02,.05,.34,0,0],pass:[.48,0,-.02,-.11,.57,0,0],drive:[.8,4,-.07,-.18,.79,0,0]},
  clockwork:{slide:{full:71,short:42},hold:1.32,high:[-.37,6,.03,.085,0,0,0],link:[.08,5,.01,-.04,.34,1,0],land:.55,
   step:[.04,3,0,-.045,.34,.55,.75],pass:[.43,4,-.04,-.11,.57,1,0],drive:[.78,5,-.08,-.13,.79,1,0]},
  // Close the gap with the whole figure so the smaller knight can plant both feet.
  knight:{slide:{rest:54,full:54,short:28},hold:1.46,high:[-.53,6,.06,.13,0,0,0],link:[.28,-5,.02,.06,.34,1,0],land:.53,
   step:[.08,-6,.01,.05,.34,.52,1],pass:[.58,-5,-.07,-.08,.57,1,0],drive:[.86,3,-.08,-.14,.79,1,0]},
  ember_slime:{jump:true,slide:{rest:38,full:116,short:69},hold:1.15,high:[-.21,-73,0,0,0,0,0],link:[.04,-47,0,0,.34,0,0],land:.5,
   step:[.16,-66,0,0,.34,0,0],pass:[.48,-43,0,0,.57,0,0],drive:[.62,-15,0,0,.79,0,0]},
  molten_sentinel:sentinelStyle,
  golden_tone:{slide:{full:81,short:46},hold:1.62,liftStroke:.075,land:.54,
   high:[-.38,-28,.04,.11,0,0,0],link:[.12,-12,.01,.03,.34,0,0],
   step:[.06,-20,.015,.03,.34,0,0],pass:[.51,-8,-.05,-.12,.57,0,0],drive:[.82,0,-.08,-.17,.79,0,0]},
  // The crystal rig already starts farther back than the regular slime.
  // Keep a similar windup distance without adding that reach a second time.
  gem_slime:{slide:{rest:12,full:70,short:48,stepReserve:1},hold:1.83,land:.50,
   high:[-.26,15,0,0,0,0,0],link:[.06,8,0,0,.34,0,0],
   step:[.08,5,0,0,.34,0,0],pass:[.41,-6,0,0,.57,0,0],drive:[.62,-9,0,0,.79,0,0]}
 };
 const contact=[1,6,-.085,-.14,1,1,0];
 // Lab knight: keep the exposures at either end, then drive the hips
 // before the shoulder. The short attack starts on the planted foot.
 const knightStepStyle={
  knightStep:true,slide:{...styles.knight.slide,plant:true},hold:1.32,
  high:[-.47,7,.07,.14,0,0,0],link:[.16,-3,.01,.03,.36,1,0]
 };
 function knightCut(frame,short,style){
  const start=short?style.link:style.high;
  const push=smooth(frame*1.34),land=smooth((frame-.36)/.64);
  const turn=smooth(frame*1.13);
  return [mix(start[0],1,push),mix(start[1],-4,push)+10*land,
   mix(start[2],contact[2],push),mix(start[3],contact[3],turn),
   mix(start[4],1,frame*(.67+.33*frame)),
   short?1:smooth(frame/.72),short||frame>=.72?0:Math.sin(Math.PI*frame/.72)];
 }
 // Exposure times are relative to the scheduled strike. The curve moves
 // the cuts in time without ever synthesizing a pose between the drawings.
 function keyCut(x,short,v,style){
  // Keep mirrored samples on the same side of a cut despite beat rounding.
  const frame=clamp(x)**(v.curve/150)+1e-10;
  if(style.knightStep)return knightCut(clamp(frame),short,style);
  if(style.greatsword){
   if(frame<(short?.33:.21))return short?style.link:style.high;
   if(!short&&frame<.42)return style.step;
   if(frame<.62)return style.pass;
   if(frame<.82)return style.diagonal;
   return style.drive;
  }
  if(short){
   if(frame<.45)return style.link;
  }else{
   if(frame<.29)return style.high;
   if(frame<style.land)return style.step;
  }
  if(frame<.81)return style.pass;
  return style.drive;
 }
 function cut(x,short,mode,v,style){
  if(x>=1)return contact;
  if(mode==='B')return keyCut(x,short,v,style);
  const start=short?link:high;
  const speed=x**(v.curve/100*(mode==='D'?1.16:.86));
  const drive=[smooth(x*1.55),smooth(x*1.28),smooth(x*1.65),smooth(x*1.24),smooth(speed),smooth(x*1.38)];
  const pose=drive.map((r,j)=>mix(start[j],contact[j],r));
  pose.push(short?0:Math.sin(Math.PI*drive[5]));
  return pose;
 }
 // Horizontal stage position is sampled on the clock, independent of the
 // held drawings. Ease back, then spend more of the swing moving so the
 // lunge is visible even at 30 Hz. Retrace that path on a deflection.
 function stageOffset(profile,f,prev,next,v){
  // Leave room for the trailing cape when a longer step also pushes the
  // loaded pose back. The warden travels ~1.5 px per extra px of step.
  const extra=Math.max(0,v.step*v.transfer/100-defaults.step);
  const full=profile.full-(profile.stepReserve||0)*extra;
  const distance=k=>k.short?profile.short:full;
  const approach=(k,u)=>distance(k)*(1-(profile.plant?smooth(u/.9):clamp(u)**1.65));
  const {until,age,span}=f;
  const rest=profile.rest||0;
  let target=rest;
  if(next){
   if(until<=next.swing)return approach(next,1-until/next.swing);
   target=next.short?profile.short:mix(rest,full,smooth((next.cue-until)/(next.cue-next.swing-next.hold)));
  }
  if(!prev)return target;
  const finish=next?Math.min(prev.finish,span-next.swing):prev.finish;
  if(age>=finish)return target;
  if(age<=prev.stop)return 0;
  // A blocked or unconfirmed strike stays braced through follow-through.
  if(!prev.reverse)return target*smooth((age-prev.recoil)/(finish-prev.recoil));
  if(age<prev.recoil)return approach(prev,1-(age-prev.stop)/(prev.recoil-prev.stop));
  return mix(distance(prev),target,smooth((age-prev.recoil)/(finish-prev.recoil)));
 }
 // Shield, passing drawing and horizontal cut share one forward step.
 // Only the release and recovery stretch to fill the remaining phrase.
 function heroCounter(ms,duration,force,brace,restShield){
  const strike=counterStrike(duration),through=Math.min(96,duration*.55);
  const push=[5+force*6,-3*force,.08*force];
  const poses=[
   [0,...brace],
   [strike/3,...push,-.16-.66*force,.34,0],
   [strike*2/3,...push,-.13-.52*force,.54,.4],
   [strike,...push,.04,.76,1],
   [through,8+force*4,6,.16*force,.48,1,1],
   [mix(through,duration,.38),6,6,.10,.47,.77,.7],
   [mix(through,duration,.6),3,5,.04,.42,.32,.3],
   [mix(through,duration,.8),1,2,0,.45,.1,0],
   [duration,0,0,0,restShield,0,0]
  ];
  const u=heldTime(ms,poses.map(row=>row[0]));
  const hero=track(u,poses);
  const follow=smooth((u-through)/(duration-through));
  const counter=clamp((ms-strike*.84)/Math.min(155,duration-strike));
  return {hero,follow,counter};
 }
 function channels(s,t,v,mode){
  const f=timing(s,t),{i,age,kind,until}=f;
  const prev=i&&keys(s,v,i-1,mode),next=i<s.hits.length&&keys(s,v,i,mode);
  const B=mode==='B',D=mode==='D';
  // Pelvis travel, compression, hip, spine, blade progress, front step, foot lift.
  const followUp=B?s.style.link:link;
  const rest=[0,0,0,0,B?.13:.095,0,0];
  const breath=Math.sin(B?Math.floor(t/100)*.4:t*(D?.005:.006))*smooth((prev?age-prev.finish:200)/160);
  let body=[0,breath*1.4,0,.018*breath,rest[4]+.009*breath,0,0];
  const greatsword=B&&s.style.greatsword;
  const highGuard=greatsword&&s.style.highGuard,knightStep=B&&s.style.knightStep;
  if(greatsword){
   rest[4]=highGuard?0:.75;
   body[4]=rest[4]+breath*.006;
  }
  const jump=B&&s.style.jump;
  if(jump)body[1]=0;
  const restShield=B?.48:D?.35:.38;
  let follow=0,counter=0,hero=[0,breath*.9,0,restShield,0,0],phase='待機',paint=0;
  const brace=[3,3,-.04,-.13,0,0],raised=B?s.style.high:high;
  if(prev&&age<prev.finish){
   const elapsed=clamp((age-prev.stop)/(prev.finish-prev.stop));
   // If calibration consumes the reaction budget, go directly to the link pose.
   const neutral=s.delay>prev.stop;
   const just=!neutral&&kind==='just',deflect=just||(!neutral&&kind==='parry'),guard=!neutral&&kind==='guard';
   const cadence=clamp((prev.finish-prev.stop)/320);
   const force=(just?1:deflect?.62:guard?.18:0)*v.kick/100*(.6+cadence*.4);
   // Recovery passes through a different, low elbow guard. Chain directly into a short cut.
   const chain=next?.short,back=chain?followUp:rest;
   const u=B?heldTime(elapsed,[0,.26,.52,.79,1]):elapsed;
   const bounce=deflect?1-(D?.55:.45)*force:guard?.975:1.065;
   if(neutral)body=track(knightStep?elapsed:u,[[0,...contact],[1,...back]]);
   else if(prev.reverse){
    // Reuse the exact cut. A follow-up rewinds to its planted stance.
    const rewind=clamp((age-prev.stop)/(prev.recoil-prev.stop));
    // Adding a late offset to a fractional beat can overshoot the end of
    // contact by a fraction of a nanosecond. Keep that sample at the shield.
    if(greatsword&&age<=prev.stop+1e-7)body=contact;
    else if(rewind<1)body=cut(1-rewind,prev.short,mode,v,s.style);
    else{
     const settle=clamp((age-prev.recoil)/(prev.finish-prev.recoil));
     const start=prev.short?followUp:raised;
     if(knightStep){
      const release=smooth((settle-(just?.18:.06))/.82);
      body=start.map((x,j)=>mix(x,back[j],release));
      body[1]-=Math.sin(settle*Math.PI)*force*3;
      if(!chain&&prev.short)body[6]=Math.sin(release*Math.PI)*.6;
     }else if(greatsword){
      // After the mirrored cut, hold the weight behind the planted heel.
      // Stay high for a linked attack instead of dropping into front guard.
      const peak=chain?followUp:start;
      const release=heldTime(settle,[0,.16,.39,.56,.72,.86,1],.25);
      // Returning to the overhead guard must not replay the descending cut.
      const lower=chain?[.2,.2,.2]:highGuard?[0,0,0]:[.38,.55,.79];
      body=track(release,[[0,...start],
       [.16,peak[0]-.18*force,peak[1]-5*force,peak[2],peak[3]+.11*force,peak[4],peak[5],0],
       [.39,...peak],[.56,.03,2,.01,-.12,lower[0],chain?1:.45,chain?0:.65],
       [.72,.18,9,-.04,-.1,lower[1],chain?1:0,0],[.86,.09,5,0,-.04,lower[2],chain?1:0,0],[1,...back]]);
     }else{
      const pause=just?.27:0;
      const r=heldTime(clamp((settle-pause)/(1-pause)),[0,.13,.57,.82,1],.28);
      body=track(r,[[0,...start],[.57,.05,5,.04,.03,chain?followUp[4]:.18,chain?1:0,0],[1,...back]]);
      // Fall back under gravity after the mirrored hit. A short link
      // remains airborne, ready to dive again.
      if(jump)body[1]=mix(start[1],back[1],clamp((settle-pause)/((1-pause)*.57))**2);
     }
    }
   }else if(knightStep){
    // Let the blade clear the shield in one arc, then settle the stance.
    body=track(elapsed,[[0,...contact],[.17,guard?.92:1.08,guard?8:11,-.10,-.15,guard?.96:1,1,0],
     [.75,chain?.23:.08,1,0,.03,chain?.38:.22,chain?1:.35,chain?0:.7],[1,...back]]);
   }else if(greatsword){
    const recoverHigh=chain||highGuard;
    const settle=heldTime(elapsed,[0,.16,.37,.6,.81,1],.32);
    body=track(settle,[[0,...contact],
     [.16,guard?.98:1.22,guard?9:14,-.12,guard?-.14:-.23,guard?1.012:1.05,1,0],
     [.37,guard?.72:1.15,guard?7:12,-.09,-.14,guard?.91:1.03,1,0],
     [.6,.46,8,-.07,-.1,recoverHigh?.55:.84,1,0],[.81,.12,4,0,-.05,recoverHigh?.38:.76,chain?1:.5,chain?0:.5],[1,...back]]);
   }else body=track(u,[[0,...contact],[.095,1.11,8,-.10,-.16,guard?1.008:1.025,1,0],
    [.29,.94-force*1.28,guard?11:6-force*11,-.07+force*.22,-.16+force*.37,bounce,1,0],
    [.56,chain?.34:.42,3,.045,-.05,chain?.56:.61,1,0],
    [.79,chain?.39:.07,chain?4:6,.04,.045,chain?.50:.24,chain?1:.48,chain?0:1],[1,...back]]);
   if(D)paint=smooth((body[4]-.86)/.14);
   if(prev.reverse&&deflect){
    ({hero,follow,counter}=heroCounter(age-prev.stop,prev.finish-prev.stop,force,brace,restShield));
   }else if(deflect){
    follow=smooth((u-.63)/.37);
    counter=clamp((u-.49)/.39);
    hero=track(u,[[0,...brace],[D?.20:.17,5+force*(D?9:6),-3*force,.08*force,-.16-.52*force,D?-.13:-.07,0],
     [.29,1,D?7:4,D?-.18:-.13,.02,.04,0],[.51,7+force*6,2,.16*force,.46,.76,1],
     [.63,10,7,.18,.55,1,1],[.81,3,5,.04,.42,.41,.3],[1,0,0,0,restShield,0,0]]);
   }else{
    hero=neutral?track(u,[[0,...brace],[1,0,0,0,restShield,0,0]])
     :track(u,[[0,...brace],[.26,guard?-6:-14,guard?9:5,guard?-.13:-.32,guard?-.05:.58,guard?0:-.16,0],
       [.52,guard?-4:-8,9,-.09,guard?.04:.67,.08,0],[1,0,0,0,restShield,0,0]]);
   }
   if(age<s.delay)phase='判定待ち';
   else if(age<=prev.stop)phase='接触';
   else if(prev.reverse)phase=age<prev.recoil&&counter===0?'弾き返し':counter<1?'反撃':'復帰';
   else phase=u<.14?'振り抜き':elapsed<.38?'反動':deflect&&u<.68?'反撃':'復帰';
  }else if(next?.short){
   body=followUp;phase='追撃構え';
  }
  if(next&&until<=next.cue){
   const {cue,lift,hold,swing,short}=next;
   if(!short){
    let load;
    if(knightStep){
     // Dip behind the shield, then draw the sword back in one direction.
     load=track(-until,[[-cue,...rest],[-lift,-.16,11,.015,-.065,.075,0,0],[-swing-hold,...raised]]);
    }else if(greatsword&&!highGuard){
     // Draw the blade in front of the helm before it goes behind the head.
     const coil=-mix(cue,lift,.52),apex=-swing-hold;
     const rows=[[-cue,...rest],[coil,.17,11,-.035,-.08,.86,0,0],
      [-lift,-.08,8,-.04,-.08,.55,0,0],
      [mix(-lift,apex,.34),-.33,1,-.06,-.1,.38,0,0],
      [mix(-lift,apex,.66),-.48,-4,.035,.05,.2,0,0],[apex,...raised]];
     load=track(heldTime(-until,rows.map(r=>r[0]),.3),rows);
    }else{
     const time=B?heldTime(-until,[-cue,-mix(cue,lift,.4),-lift,-mix(lift,swing+hold,.47),-swing-hold,-swing],.27):-until;
     // The cantor draws the palm straight from rest (.13) to the raised key (0).
     const liftStroke=B && s.style.liftStroke != null ? s.style.liftStroke : .19;
     load=track(time,[[-cue,...rest],[-lift,-.26,10,.064,-.044,liftStroke,0,0],[-swing-hold,...raised],[-swing,...raised]]);
    }
    if(jump){
     // Keep the squash and the apex on held drawings. Move the whole
     // silhouette through the ascent so it never stops halfway up.
     const rise=clamp((lift-until)/(lift-swing-hold));
     load[1]=raised[1]*(1-(1-clamp((rise-.38)/.62))**2);
    }
    // In a fast score the next cue may already be active when a late input settles.
    const blendStart=B&&prev?Math.max(0,(prev.reverse?prev.recoil:prev.stop)-(f.span-cue)):0;
    const w=smooth((cue-until-blendStart)/Math.max(1,Math.min(130,cue-lift-blendStart)));
    body=body.map((x,j)=>mix(x,load[j],w));
    if(D)paint=smooth((body[4]-.86)/.14);
    phase=until>lift?'予備動作':until>swing+hold?'振りかぶり':'最大溜め';
   }
   if(until<=swing){
    const x=1-until/swing;
    body=cut(x,short,mode,v,s.style);
    if(D)paint=smooth((body[4]-.86)/.14);
    phase=short?'追撃':x>.5?'中割り':'攻撃開始';
   }
   const raiseTime=1-until/Math.min(short?next.swing:B?104:D?185:215,s.beat*.42);
   const raise=smooth(B?heldTime(raiseTime,[0,.43,.78,1]):raiseTime);
   hero=hero.map((h,j)=>mix(h,brace[j],raise));
   if(!short){
    const coil=Math.sin(Math.PI*raise);
    hero[0]-=coil*(D?4:2);
    hero[1]+=coil*(B?5:3);
    hero[2]-=coil*(D?.09:.04);
    hero[4]-=coil*(D?.09:.04);
   }
  }
  const offsetX=B&&s.slide&&s.style.slide?stageOffset(s.style.slide,f,prev,next,v):0;
  const recovering=prev&&age<prev.finish&&(!next||until>next.swing);
  const lead=((s.firstIndex||0)+(recovering?i-1:i))%2;
  return {body,hero,phase,paint,follow,counter,offsetX,lead,knightStep,...f};
 }
 return {ids:Object.keys(styles),score,live,adopted,timing,keys,marks,channels,defaults,read,schema,clamp,smooth,mix,track};
});
