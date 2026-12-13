/* World-space pose samples. Source coordinates always refer to the studio PNGs. */
(function(root,factory){
 if(typeof module==='object'){
  require('./character-enemy-data');
  module.exports=factory(require('./motion-score'),require('./character-enemy-puppet'),require('./character-hero-puppet'),require('./character-knight-puppet'));
 }else root.MotionPoses=factory(root.MotionScore,root.ParryEnemyPuppet,root.ParryHeroPuppet,root.ParryKnightPuppet);
})(globalThis,function(S,E,H,K){
 'use strict';
 const {mix,clamp,smooth,track}=S;
 const pt=(x,y)=>({x,y}),add=(a,b)=>pt(a.x+b.x,a.y+b.y),sub=(a,b)=>pt(a.x-b.x,a.y-b.y);
 const mul=(a,s)=>pt(a.x*s,a.y*s),between=(a,b,t)=>add(a,mul(sub(b,a),t));
 const rot=({x,y},a)=>pt(x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a));
 const len=p=>Math.hypot(p.x,p.y),dir=p=>Math.atan2(p.y,p.x);
 const part=(at,pivot,angle=0,scale=1)=>({at,pivot,angle,scale});
 const map=(p,xy)=>add(p.at,rot(mul(pt((xy[0]-p.pivot[0])*(p.sx??1),(xy[1]-p.pivot[1])*(p.sy??1)),p.scale),p.angle));
 const W=574,Y=293,HEIGHT=322,X=130,heroScale=.77;
 const spec=E.specs.guardian,U=E.unit(spec),P=H.PIVOTS,hu=H.SCALE*heroScale;
 const arms=spec.arms.map(a=>E.armGeometry(spec,a));
 const mid=between(arms[0].hand,arms[1].hand,.5),blade=sub(E.local(spec,spec.grip.tip),mid);
 const neutralHero=part(pt(X,Y),H.ORIGIN,0,hu);
 const restHip=map(neutralHero,P.waist);
 const heroUpper=len(mul(sub(pt(...P.elbow),pt(...P.shoulder)),hu));
 const heroFore=len(mul(sub(pt(...P.wrist),pt(...P.elbow)),hu));
 const polar=(r,a)=>rot(pt(r,0),a);

 function heroPose(ch,lag,v,mode,follow=0){
  const [dx,dy,lean,shield,cut,step]=ch;
  const waist=add(restHip,pt(dx*v.transfer/100,dy));
  const body=part(waist,P.waist,lean*v.lean/100,hu);
  const shoulder=map(body,P.shoulder),far=map(body,P.shieldShoulder);
  const shieldPart=part(far,P.shieldShoulder,shield,hu);
  // Extend through the apex and let the blade overtake the elbow on the return.
  const [arc,radius,turn]=track(cut,[[-.16,-2.77,15,-.39],[0,-2.30,15.87,0],
   [.32,-1.36,22,mode==='B'?.42:.71],[.76,-.19,28.71,mode==='D'?2.78:2.48],[1,.53,26,3.19]]);
  const wrist=add(shoulder,polar(radius,arc+body.angle));
  const solved=E.twoBone(shoulder,wrist,heroUpper,heroFore,-1);
  const upperArm=part(shoulder,P.shoulder,solved.upper-dir(sub(pt(...P.elbow),pt(...P.shoulder))),hu);
  const forearm=part(solved.elbow,P.elbow,solved.fore-dir(sub(pt(...P.wrist),pt(...P.elbow))),hu);
  const bladeTurn=follow>0?mix(3.19,2*Math.PI,follow):turn;
  const weapon=part(wrist,P.wrist,bladeTurn+body.angle,hu);
  const cape=part(waist,P.waist,body.angle+(lag[2]-lean+(lag[0]-dx)*.009)*v.cloth/100,hu);
  const layers={body,cape,shield:shieldPart,weapon,upperArm,forearm};
  const feet=[map(neutralHero,P.rearFoot),add(map(neutralHero,P.frontFoot),pt(step*5,-Math.sin(step*Math.PI)*3))];
  const grip=map(weapon,P.grip),tip=map(weapon,P.tip),contact=map(shieldPart,P.shieldContact);
  return {layers,waist,restHip,feet,restFeet:[map(neutralHero,P.rearFoot),map(neutralHero,P.frontFoot)],
   grip,tip,contact,arms:[{start:shoulder,elbow:solved.elbow,hand:wrist},{start:far,hand:contact}],grips:[grip],
   head:map(body,[913,319]),footLift:0,scale:hu};
 }
 // B uses the two painted projections as indivisible upper bodies. Landmarks
 // follow the pixels on each drawing, including the foreshortened grip.
 const impact=spec.keyPose,edge=[33,528],fists=[[989,539],[878,539]];
 const readyFists=[[580,205],[429,223]];
 // A single authored passing drawing in the ready art's coordinate space.
 // The far shoulder turns behind the cuirass. Only its cuff emerges in front.
 function overhead(torso,layers,angles=[-.86,-.6,-1.02,-1.76,-2.08]){
  const [lift,fold,blade,farFold,farLift]=angles;
  const a=spec.arms;
  const start=map(torso,a[0].shoulder);
  layers.upper0=part(start,a[0].shoulder,torso.angle+lift,U);
  const joint=map(layers.upper0,a[0].elbow);
  layers.fore0=part(joint,a[0].elbow,torso.angle+fold,U);
  const front={start,elbow:joint,hand:map(layers.fore0,readyFists[0])};
  layers.weapon=part(front.hand,readyFists[0],torso.angle+blade,U);
  const hand=map(layers.weapon,readyFists[1]);
  const fore=part(hand,readyFists[1],torso.angle+farFold,U);
  const elbow=map(fore,a[1].elbow);
  const upper=part(elbow,a[1].elbow,torso.angle+farLift,U);
  layers.upper1=upper;layers.fore1=fore;
  return [front,{start:map(upper,a[1].shoulder),elbow,hand}];
 }
 // Both gauntlets are painted on the blade. Work outward from the near
 // shoulder, then back from the far fist to the hidden shoulder.
 const winding=[-.28,-.14,-.56,-.10,-.52];
 function guardianKeys(ch,lag,v,contact,vibration,greatsword){
  const [travel,drop,hip,spine,stroke,step,lift]=ch;
  const baseY=Y+E.local(spec,spec.waist).y;
  const raw=mul(sub(pt(...edge),pt(...impact.waist)),U);
  const dy=contact.y-(baseY+6),reach=Math.sqrt(len(raw)**2-dy**2);
  const advance=greatsword?Math.min(24,10+v.step*.55*v.transfer/100):v.step*.65*v.transfer/100;
  const restHip=pt(contact.x+reach+advance,baseY);
  const waist=add(restHip,pt(-advance*travel,drop));
  const lean=(hip*v.hip+spine*v.lean)/100;
  const low=stroke>=.46;
  const guard=greatsword&&low&&stroke<.99;
  // Register the painted tip to the shield at the braced hip height.
  const contactAngle=Math.atan2(-dy,reach)-Math.atan2(-raw.y,-raw.x);
  const bracedLean=(-.085*v.hip-.14*v.lean)/100;
  const diagonal=guard&&stroke<.65;
  const turn=guard?lean*.62-.035:low?Math.min(.59,contactAngle+lean-bracedLean+(1-stroke)*1.13)+vibration:lean;
  const torso=part(waist,low?impact.waist:spec.waist,turn,U);
  const layers=guard?{}:low?{impactBody:torso}:{body:torso,upper1:torso,fore1:torso,upper0:torso,fore0:torso,weapon:torso};
  const high=stroke>=(greatsword?.12:.3)&&!low;
  const drawing=greatsword&&stroke<.29?winding:undefined;
  if(guard){
   // Front guard and the diagonal share a rigid painted grip. The
   // crossing arm pivots at the nearer gauntlet, not the shoulder.
   const turnBlade=track(stroke,[[.55,1.02],[.65,.72],[.75,.57],[.8,.5],[.86,.24],[.99,0]])[0];
   const near=diagonal?[811,514]:fists[0];
   layers.guardBlade=part(map(torso,near),fists[0],turn+turnBlade,U);
   if(diagonal){
    layers.crossBody=torso;
    layers.crossArm=part(layers.guardBlade.at,readyFists[0],turn-.88,U);
   }else layers.breastplate=torso;
  }
  const blade=layers.guardBlade||torso;
  const bones=high?overhead(torso,layers,drawing):spec.arms.map((a,i)=>({
   start:map(torso,low?impact.shoulders[i]:a.shoulder),
   elbow:map(torso,low?impact.elbows[i]:a.elbow),
   hand:map(blade,(low?fists:readyFists)[i])
  }));
  if(diagonal){
   bones[0].elbow=map(layers.crossArm,spec.arms[0].elbow);
   bones[1].start=map(torso,[675,389]);
   bones[1].elbow=map(torso,[701,443]);
  }
  const drag=(lag[2]+lag[3]-hip-spine)*.57+(lag[0]-travel)*.16;
  layers.cape=part(add(waist,pt(low?18:16+lean*21,-20)),[674,498],lean*.34+drag*v.cloth/100,U);
  if(greatsword){
   const pull=clamp((lag[0]-travel)*.75+.5)-.5;
   // The hem flips up on the cut and folds back on recoil. Limit its
   // downward sweep at the floor as the legs compress.
   const sweep=(.29*pull+.01*(lag[1]-drop))*v.cloth/100;
   layers.cape.angle=Math.min(lean*.26+sweep,(8-drop)/100);
   layers.cape.sx=1-.14*pull*v.cloth/100;
  }
  const restFeet=[pt(restHip.x-63,Y),pt(restHip.x+82,Y)];
  const feet=[add(restFeet[0],pt(-step*v.step,-lift*7)),restFeet[1]];
  const soles=greatsword?[[148,997],[958,1037]]:undefined;
  return {layers,waist,restHip,feet,restFeet,soles,arms:bones,high,tip:map(high?layers.weapon:blade,low?edge:spec.grip.tip),
   grip:bones[0].hand,grips:bones.map(a=>a.hand),head:map(torso,low?impact.face:spec.face),scale:U,footLift:lift};
 }
 // Coordinates are measured on each of the two published drawings. In
 // particular, the painted fists are offset from the studio wrist pivots.
 const bosses={
  ironwarden:{solesReady:[[394,1052],[1178,1067]],feet:[[508,1012],[1251,1031]],step:1.05,scale:.176,
   ready:[[480,392],[586,450]],strike:[[696,562],[810,559]],edge:[50,562]},
  dirgekeeper:{solesReady:[[524,1005],[1247,1037]],feet:[[521,1005],[1254,1043]],step:.82,scale:.157,
   ready:[[798,603],[890,593]],strike:[[798,534],[930,531]],edge:[38,539]},
  timewarden:{solesReady:[[480,998],[1220,1025]],feet:[[528,1005],[1222,1031]],step:.98,scale:.16,
   ready:[[807,552],[935,579]],strike:[[771,533],[889,532]],edge:[26,536]}
 };
 function bossPose(id,ch,lag,v,contact,vibration,offsetX){
  const g=E.specs[id],k=g.keyPose,b=bosses[id],u=b.scale;
  const [travel,drop,hip,spine,stroke,step,lift]=ch;
  const baseY=Y-(b.feet[1][1]-k.waist[1])*u;
  const blade=mul(sub(pt(...b.edge),pt(...k.waist)),u);
  const dy=contact.y-baseY-6,reach=Math.sqrt(len(blade)**2-dy**2);
  // Even with the step disabled the resting blade needs room to clear the shield.
  const stride=b.step*v.step*v.transfer/100;
  const advance=id==='dirgekeeper'?Math.max(37,21+stride):(id==='ironwarden'?6:21)+stride;
  // Translate the shared origin so boots, cloth, grips and debug landmarks
  // all receive the same displacement, without changing any local pose.
  const restHip=pt(contact.x+reach+advance+offsetX,baseY);
  const waist=add(restHip,pt(-travel*advance,drop));
  const struck=stroke>=.6;
  let angle=(hip*v.hip+spine*v.lean)/100;
  if(struck){
   const end=Math.atan2(-dy,reach)-Math.atan2(-blade.y,-blade.x);
   const direction=id==='dirgekeeper'?-1:id==='timewarden'?0:1;
   const deviation=angle+(.085*v.hip+.14*v.lean)/100;
   angle=end+Math.max(-.2,Math.min(.22,deviation+direction*(1-stroke)*.7))+vibration;
  }else if(id==='dirgekeeper'){
   // Sink from a low guard, then draw the tip up past the leading knee.
   angle=Math.max(0,angle+track(stroke,[[0,0],[.13,.17],[.19,.055],[.34,0]])[0]);
  }
  const source=struck?k:g,torso=part(waist,source.waist,angle,u);
  const bones=g.arms.map((a,i)=>({
   start:map(torso,struck?k.shoulders[i]:a.shoulder),
   elbow:map(torso,struck?k.elbows[i]:a.elbow),
   hand:map(torso,(struck?b.strike:b.ready)[i])
  }));
  const restFeet=b.feet.map(([x],i)=>pt(restHip.x+(x-k.waist[0])*u-(i?advance*.5:0),Y));
  const feet=[add(restFeet[0],pt(-step*v.step,-lift*7)),restFeet[1]];
  const drag=(lag[0]-travel)*9+(lag[2]+lag[3]-hip-spine)*24;
  return {layers:{[struck?'impactBody':'readyBody']:torso},waist,restHip,feet,restFeet,
   arms:bones,grip:bones[0].hand,grips:bones.map(a=>a.hand),head:map(torso,source.face),
   tip:map(torso,struck?b.edge:g.grip.tip),scale:u,footLift:lift,hem:drag*v.cloth/100,
   soles:b.feet,legPivot:k.waist};
 }
 // A rigid two-grip handle. Constrain its centre, not two independent wrist goals.
 function constrain(goal,starts,offsets){
  let p=goal;
  for(let n=0;n<14;n++){
   let changed=false;
   for(let i=0;i<2;i++){
    const g=arms[i],centre=sub(starts[i],offsets[i]),v=sub(p,centre),r=len(v);
    const safe=Math.min(g.upper+g.fore-.04,Math.max(Math.abs(g.upper-g.fore)+.04,r));
    if(safe!==r){p=add(centre,polar(safe,dir(v)));changed=true;}
   }
   if(!changed)break;
  }
  return p;
 }
 function guardianPose(ch,lag,v,mode,contact,paint,vibration){
  const [travel,drop,hip,spine,progress,step,lift]=ch;
  const lean=hip*v.hip/100+spine*v.lean/100;
  const y=Y+E.local(spec,spec.waist).y+drop;
  const waist=pt(0,y),body=part(waist,spec.waist,lean,U);
  const starts=spec.arms.map(a=>map(body,a.shoulder)),centre=between(...starts,.5);
  const [x,h]=mode==='D'?track(progress,[[-.05,1,-31],[.19,-5,-30],[.46,-15,-27],[.64,-19,-14],[.83,-7,2],[1,.2,7],[1.12,1,12]])
   :track(progress,[[-.05,5,-29],[.26,-8,-31],[.50,-17,-22],[.73,-14,-8],[1,.2,7],[1.12,1,12]]);
  const goal=add(centre,rot(pt(x,h),lean));
  const angleAt=(p)=>-Math.PI-Math.asin(Math.max(-1,Math.min(1,(contact.y-p.y)/len(blade))))-dir(blade);
  // Contact geometry is solved once in the fully braced pose, not aimed at a moving target.
  const endLean=-.085*v.hip/100-.14*v.lean/100;
  const end=part(pt(0,Y+E.local(spec,spec.waist).y+6),spec.waist,endLean,U);
  const endGoal=add(between(...spec.arms.map(a=>map(end,a.shoulder)),.5),rot(pt(.2,7),endLean));
  const endTurn=angleAt(endGoal);
  const reach=-(endGoal.x+rot(blade,endTurn).x);
  const rootX=contact.x+reach+v.step*.65*(1-travel)*v.transfer/100;
  const turn=progress*endTurn+lean*(1-clamp(progress))*.50+vibration;
  const offsets=arms.map(a=>rot(sub(a.hand,mid),turn));
  const handle=constrain(goal,starts,offsets);
  const layers={body,weapon:part(add(handle,offsets[0]),spec.grip.pivot,turn,U)};
  const bones=arms.map((g,i)=>{
   const start=starts[i],hand=add(handle,offsets[i]),a=spec.arms[i];
   const ik=E.twoBone(start,hand,g.upper,g.fore,g.bend);
   layers[a.upper]=part(start,a.shoulder,ik.upper-g.upperAngle,U);
   layers[a.fore]=part(ik.elbow,a.elbow,ik.fore-g.foreAngle,U);
   return {start,elbow:ik.elbow,hand};
  });
  const tip=map(layers.weapon,spec.grip.tip);
  let head=map(body,spec.face);
  if(paint>=.5){
   // A separate helmet and chest from the impact drawing. Keep both gauntlets on the solved blade.
   const k=spec.keyPose;
   const strike=part(waist,k.waist,lean+.17,U*.91);
   layers.strikePose=strike;
   head=map(strike,k.face);
  }
  const lagAngle=(lag[2]+lag[3]-hip-spine)*.55+(lag[0]-travel)*.08;
  const collar=[674,498];
  layers.cape=part(add(map(body,collar),pt(-5,2)),collar,lean*.35+lagAngle*v.cloth/260,U);
  const world=p=>add(p,pt(rootX,0));
  for(const p of Object.values(layers))p.at=world(p.at);
  for(const a of bones)for(const k of ['start','elbow','hand'])a[k]=world(a[k]);
  const restHip=pt(contact.x+reach+v.step*.65*v.transfer/100,Y+E.local(spec,spec.waist).y);
  const restFeet=[add(restHip,pt(-63,Y-restHip.y)),add(restHip,pt(82,Y-restHip.y))];
  const feet=[add(restFeet[0],pt(-step*v.step,-lift*7)),restFeet[1]];
  return {layers,waist:world(waist),restHip,feet,restFeet,arms:bones,tip:world(tip),grip:bones[0].hand,
   grips:bones.map(a=>a.hand),head:world(head),scale:U,footLift:lift};
 }
 // These originals have no dedicated contact drawing. Keep each painted
 // forearm, glove and blade rigid. Angles are offsets from the original PNG.
 const kp=K.PIVOTS;
 const knightRig={origin:K.ORIGIN,waist:kp.waist,face:[520,340],parts:{},
  arms:[{upper:'swordUpper',fore:'weapon',shoulder:kp.swordShoulder,elbow:kp.swordElbow,hand:kp.grip,tip:kp.tip}]};
 const sentinelPose={scale:.152,stance:326,feet:[[479,1009],[1090,1009]],rig:E.specs.sentinel,
   keys:[[0,-1.16,-.87,.36],[.13,0,0,0],[.19,-.52,-.25,.26],[.34,-.32,.06,.29],
    [.57,.51,1.04,.22],[.79,1.22,2.13,.18],[1,1.54,0,.12]]};
 // One continuous sword arc. The time curve already eases the cut;
 // stopping at every arm key would introduce a hitch on the way down.
 const knightStepKeys=[[0,-.50,.30,.19],[.075,-.26,.02,.12],[.13,-.23,-.25,.025],
  [.36,-1.08,-.72,.10],[.57,-1.67,-1.42,-.02],[.79,-2.26,-2.19,-.16],[1,-2.61,0,-.14]];
 const fighters={
  // Match the old knight-to-hero ratio (K.SCALE * .76 / .85) at this camera scale.
  knight:{scale:.124,stance:288,feet:[kp.frontFoot,kp.rearFoot],rig:knightRig,
   // The far arm passes behind the helm. Keep all turns on the same arc.
   keys:[[0,-.5,.23,.21],[.13,0,0,0],[.19,.12,.18,.055],[.34,-.91,-.45,.12],
    [.57,-1.52,-1.34,0],[.79,-2.16,-2.24,-.16],[1,-2.61,0,-.14]]},
  molten_sentinel:sentinelPose,
  rogue:{scale:.142,feet:[[409,998],[1156,1047]],stance:306,shoulder:[668,315],
   // Stroke, sleeve, dagger, free arm. Pull the open hand beneath the thrust.
   keys:[[0,-.23,-.09,.14],[.13,0,0,0],[.19,-.14,.12,.08],[.34,.24,.21,-.32],
    [.57,1.13,.23,-.83],[.79,1.96,-.04,-1.12],[1,2.22,0,-1.24]]},
  duelist:{scale:.15,feet:[[460,1040],[1089,1058]],stance:341,
   // Both swords enter and leave through the same guard. Alternate which
   // shoulder leads, leaving the supporting blade clear of the striking hand.
   keys:[[0,-.48,.92,-.32,-.62],[.13,0,0,0,0],[.19,-.12,.22,.04,-.14],[.34,-.28,.62,-.74,-.92]],
   near:[[.57,.08,.42,-.34,-.48],[.79,.13,-.14,-.18,-.24],[1,-.19,0,-.26,-.12]],
   far:[[.57,-.45,.8,-1.96,-1.67],[.79,-.54,.72,-3.05,-2.23],[1,-.38,.57,2.46-2*Math.PI,0]]},
  golden_tone:{scale:.137,hover:12,stance:322,
   keys:[[0,-.38,.48,-.55],[.13,0,0,0],[.19,-.24,.14,.16],[.34,-.48,.24,-.32],
    [.57,-.52,-.16,-.08],[.79,-.69,-.60,.19],[1,-.78,0,.31]]},
  gem_slime:{scale:.137,split:670,feet:[[665,958],[1350,958]]},
  slime:{scale:.134,feet:[[622,960],[1150,960]]},
  // Stroke, upper arm, forearm, secondary arm or shield. The final
  // forearm angle is solved against the shield at the selected scale.
  wraith:{scale:.14,hover:20,stance:333,
   keys:[[0,.28,1.12,-.54],[.13,0,0,0],[.19,-.32,.22,.08],[.34,.1,.92,-.41],
    [.57,-.12,.63,-.58],[.79,-.55,.14,-.28],[1,-.93,0,.04]]},
  sentinel:sentinelPose,
  cantor:{scale:.135,hover:14,stance:318,
   // Raise the palm outside the hood. The hanging cuff must clear the chest
   // until the elbow opens into the thrust, including the short follow-up.
   keys:[[0,-.66,.63,.045],[.13,0,0,0],[.19,-.36,.22,.03],[.34,-.58,.36,.03],
    [.57,-.52,-.06,0],[.79,-.88,-.91,-.17],[1,-1,0,-.29]]},
  // The last column is piston retraction, relative to the studio travel.
  clockwork:{scale:.145,stance:377,feet:[[688,1018],[1344,1018]],
   keys:[[0,-1.12,-.21,-.27,1.35],[.13,0,0,0,0],[.19,-.48,-.09,-.13,.43],[.34,-.81,-.12,-.19,1],
    [.57,-.52,-.1,.06,.93],[.79,-.31,-.12,.24,.53],[1,-.16,0,.36,0]]}
 };
 function fighterPose(id,c,lag,v,contact,vibration){
  const b=fighters[id],g=b.rig||E.specs[id],u=b.scale;
  const [travel,drop,hip,spine,stroke,step,lift]=c.body;
  // Keep the same sword through impact and its reverse. Change lead only
  // when both hands are back in guard, or the next cut has begun.
  const active=id==='duelist'?c.lead:0;
  const lean=(hip*v.hip+spine*v.lean)/100;
  const base=Y-(g.origin[1]-g.waist[1])*u-(b.hover||0);
  const shoulder=i=>b.shoulder||g.arms[i].shoulder;
  const arm=g.arms[active],joint=shoulder(active);
  const rows=c.knightStep?knightStepKeys:id==='duelist'?b.keys.concat(active?b.far:b.near):b.keys;
  const endUpper=rows.at(-1)[1+2*active];
  // Register the contact drawing at the shield by solving only for the
  // final forearm angle and the waist's horizontal position.
  const endBody=part(pt(0,base+6),g.waist,-(.085*v.hip+.14*v.lean)/100,u);
  const endElbow=map(part(map(endBody,joint),joint,endUpper,u),arm.elbow);
  const ray=mul(sub(pt(...arm.tip),pt(...arm.elbow)),u),dy=contact.y-endElbow.y;
  const reach=Math.sqrt(len(ray)**2-dy**2);
  const endAngle=Math.atan2(-dy,reach)-dir(mul(ray,-1));
  const target=contact.x+reach-endElbow.x;
  const restHip=pt(b.stance+c.offsetX,base);
  // Use one waist position for both guards, even when the next arm has
  // a different reach. Only the last three drawings commit to that arm.
  // The new step commits the pelvis once. Tying the reach to the
  // rotating forearm used to pull it back just before impact.
  const advance=c.knightStep?(travel<0?30*v.transfer/100:b.stance-target)
   :mix(30*v.transfer/100,b.stance-target,smooth((stroke-.34)/.66));
  const waist=pt(restHip.x-travel*advance,base+drop);
  const body=part(waist,g.waist,lean,u),layers={body};
  const ease=c.knightStep?clamp:smooth;
  const angles=track(stroke,rows,ease);
  angles[2*active+1]+=ease((stroke-.79)/.21)*endAngle+vibration;
  // On the return through the low guard, clear the floor with the whole
  // shoulder chain. Keep the blade on its original arc around the elbow.
  if(g.parts.guard){
   const elbow=map(part(map(body,joint),joint,angles[0],u),arm.elbow);
   const tip=map(part(elbow,arm.elbow,angles[1],u),arm.tip);
   waist.y-=Math.max(0,tip.y-(Y-8));
  }
  const bones=g.arms.map((a,i)=>{
   const pivot=shoulder(i),start=map(body,pivot);
   const upper=layers[a.upper]=part(start,pivot,angles[2*i],u);
   const elbow=map(upper,a.elbow),fore=layers[a.fore]=part(elbow,a.elbow,angles[2*i+1],u);
   const hand=map(fore,a.hand);
   if(g.lance){
    const axis=sub(pt(...g.lance.pivot),pt(...g.lance.tip));
    const pull=rot(mul(axis,angles[3]*g.lance.retract*u/len(axis)),fore.angle);
    layers.lance=part(add(hand,pull),g.lance.pivot,fore.angle,u);
   }
   return {start,elbow,hand,tip:map(layers.lance||fore,a.tip)};
  });
  const drag=((lag.body[0]-travel)*.18+(lag.offsetX-c.offsetX)*.002)*v.cloth/100;
  function attach(key,turn){
   const pivot=g.parts[key]?.pivot;
   if(pivot)layers[key]=part(map(body,pivot),pivot,lean+turn,u);
  }
  attach('cape',drag);
  attach('tail',drag*.36);
  attach('backArm',angles[2]);
  attach('offhand',angles[2]);
  if(g.parts.guard){
   attach('guard',angles[2]);
   const shield=layers.guard;
   // Lift the shield with the bracing arm so the lower corner clears the floor.
   shield.at.y-=Math.max(0,map(shield,[221,967]).y-Y+4);
   shield.at.x+=stroke*10;
  }
  if(id==='knight'){
   // Carry all three near-side pieces on one shoulder. The crest stays
   // anchored to the helmet even when the free end trails the turn.
   const shield=part(map(body,kp.shieldShoulder),kp.shieldShoulder,lean+angles[2],u);
   layers.shieldUpper=layers.shieldFore=layers.shield=shield;
   bones.push({start:shield.at,elbow:map(shield,kp.shieldElbow),hand:map(shield,kp.shieldHand)});
   const crest=[586,216];
   layers.plumeTail=part(map(body,crest),crest,lean+drag*.62,u);
  }
  if(g.gear)attach('gear',-angles[3]*1.64);
  const restFeet=(b.feet||[]).map(([x])=>pt(restHip.x+(x-g.waist[0])*u,Y));
  const feet=g.float?[]:[add(restFeet[0],pt(-step*v.step,-lift*8)),restFeet[1]];
  return {waist,restHip,layers,arms:bones,active,head:map(body,g.face),tip:bones[active].tip,
   grip:bones[active].hand,grips:bones.map(a=>a.hand),feet,restFeet,footLift:lift,scale:u,
   soles:b.feet,legPivot:g.waist};
 }
 // Pin the pool to the floor. The face and crystal cluster move as one
 // rigid piece above the join, while the slime below takes up the squash.
 function gemPose(c,v,contact){
  const g=E.specs.gem_slime,b=fighters.gem_slime,u=b.scale;
  const [travel,drop,,,stroke]=c.body,folded=.63;
  const [stretch,turn]=track(stroke,[
   [0,.92,1.24],[.13,1,0],[.19,.78,.19],[.34,.91,1.03],
   [.57,.92,.89],[.79,.76,.65],[1,folded,0],[1.025,.57,0]
  ]);
  const {pivot,tip}=g.lobe;
  const edge=sub(pt(...tip),pt(...pivot));
  const endVector=pt(edge.x*folded*u,edge.y*u);
  const dy=contact.y-(Y+6+(pivot[1]-g.origin[1])*u);
  const reach=Math.sqrt(len(endVector)**2-dy**2);
  const endAngle=Math.atan2(-dy,reach)-dir(mul(endVector,-1));
  const target=contact.x+reach+(g.origin[0]-pivot[0])*u;
  const advance=52+v.step*v.transfer/100;
  const x=target+c.offsetX+(1-travel)*advance;
  const body=part(pt(x,Y+drop),g.origin,0,u);
  const base=part(pt(x,Y),g.origin,0,u);
  base.sy=1-drop/((g.origin[1]-b.split)*u);
  const grip=map(body,pivot);
  const lobe=part(grip,pivot,turn+smooth((stroke-.79)/.21)*endAngle,u);
  lobe.sx=stretch;
  const feet=b.feet.map(p=>map(base,p));
  return {layers:{body,base,lobe},waist:map(base,g.waist),head:map(body,g.face),feet,restFeet:feet,
   grip,grips:[],arms:[],tip:map(lobe,tip),scale:u,footLift:0};
 }
 // Carry the whole mass along the floor. Fold the lobe into the front
 // edge as the body surges, then bunch up vertically against the shield.
 function slimePose(c,v,contact,jumping){
  const g=E.specs.slime,b=fighters.slime,u=b.scale;
  const [travel,drop,,,stroke]=c.body;
  const heightAtHit=1.18,lengthAtHit=.52;
  const width=h=>1+(1-h)*.46,thickness=x=>1+(1-x)*(x<1?.16:.6);
  // Compress on the lift key, rise to the held apex, then dive as a mass.
  const [height,stretch,turn]=track(stroke,jumping?
   [[0,1.02,.46,-.4],[.13,1,.86,0],[.19,.55,.58,.12],[.34,.92,.54,-.55],
    [.57,.83,.58,-.43],[.79,.97,.54,.16],[1,heightAtHit,lengthAtHit,0],[1.025,1.26,.46,0]]:
   [[0,.63,.53,.08],[.13,1,.86,0],[.19,.81,.72,-.09],
   [.34,.83,.51,.13],[.57,.94,.53,.43],[.79,.82,.55,.56],[1,heightAtHit,lengthAtHit,0],[1.025,1.23,.49,0]]);
  const sy=jumping?height:height-(drop-6*travel)*.002,sx=width(sy);
  const {pivot,tip}=g.lobe,vector=sub(pt(...tip),pt(...pivot));
  const dy=contact.y-Y-(pivot[1]-g.origin[1])*u*heightAtHit;
  const edge=pt(vector.x*lengthAtHit,vector.y*thickness(lengthAtHit));
  const radius=len(edge)*u,reach=Math.sqrt(radius**2-dy**2);
  const endAngle=Math.atan2(-dy,reach)-dir(mul(edge,-1));
  const x=contact.x+reach+(g.origin[0]-pivot[0])*u*width(heightAtHit);
  // Preserve clearance for the broad leading edge even at zero step.
  const advance=Math.max(52,38+v.step*v.transfer/100);
  const root=pt(x+c.offsetX+(1-travel)*advance,Y+(jumping?Math.min(0,drop):0));
  const body={...part(root,g.origin,0,u),sx,sy};
  const grip=map(body,pivot);
  const lobe={...part(grip,pivot,turn+smooth((stroke-.79)/.21)*endAngle,u),sx:stretch,sy:thickness(stretch)};
  const feet=b.feet.map(p=>map(body,p));
  return {layers:{body,lobe},waist:map(body,g.waist),head:map(body,g.face),feet,restFeet:feet,
   grip,grips:[],arms:[],tip:map(lobe,tip),scale:u,footLift:Y-root.y};
 }
 function shieldAnchor(v){
  const brace=[3,3,-.04,-.13,0,0];
  return heroPose(brace,brace,v,'B').contact;
 }
 function sample(s,t,v,mode,fx=false){
  const c=S.channels(s,t,v,mode),lag=S.channels(s,t-64,v,mode);
  const hero=heroPose(c.hero,lag.hero,v,mode,c.follow);
  const anchor=shieldAnchor(v);
  const r=c.age-s.delay;
  const vibrate=fx&&r>0&&r<95?.012*Math.sin(r*.48)*Math.sin(Math.PI*r/95):0;
  const id=s.motionId||s.enemy.id;
  const enemy=id==='gem_slime'?gemPose(c,v,anchor)
   :s.enemy.kind==='slime'?slimePose(c,v,anchor,id==='ember_slime')
   :fighters[id]?fighterPose(id,c,lag,v,anchor,vibrate)
   :bosses[id]?bossPose(id,c.body,lag.body,v,anchor,vibrate,c.offsetX)
   :mode==='B'?guardianKeys(c.body,lag.body,v,anchor,vibrate,s.style.greatsword):guardianPose(c.body,lag.body,v,mode,anchor,c.paint,vibrate);
  return {...c,hero,enemy,anchor};
 }
 function trace(s,t,v,mode,fx=false){
  const segments=16;
  const arm=(s.motionId||s.enemy.id)==='duelist'?S.channels(s,t,v,mode).lead:null;
  return Array.from({length:segments+1},(_,i)=>{
   const time=t-v.trail*(segments-i)/segments,q=sample(s,time,v,mode,fx);
   const blade=q.enemy.arms[arm];
   return {time,enemy:{tip:blade?.tip||q.enemy.tip,hand:blade?.hand||q.enemy.grip},hero:{tip:q.hero.tip,hand:q.hero.grip}};
  });
 }
 return {bosses,fighters,shieldAnchor,sample,trace,pt,add,sub,rot,len,dir,map,part,between,W,HEIGHT,Y,X,heroScale};
});
