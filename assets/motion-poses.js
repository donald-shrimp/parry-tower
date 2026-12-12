/* World-space pose samples. Source coordinates always refer to the studio PNGs. */
(function(root,factory){
 if(typeof module==='object'){
  require('./character-enemy-data');
  module.exports=factory(require('./motion-score'),require('./character-enemy-puppet'),require('./character-hero-puppet'));
 }else root.MotionPoses=factory(root.MotionScore,root.ParryEnemyPuppet,root.ParryHeroPuppet);
})(globalThis,function(S,E,H){
 'use strict';
 const {mix,clamp,smooth,track}=S;
 const pt=(x,y)=>({x,y}),add=(a,b)=>pt(a.x+b.x,a.y+b.y),sub=(a,b)=>pt(a.x-b.x,a.y-b.y);
 const mul=(a,s)=>pt(a.x*s,a.y*s),between=(a,b,t)=>add(a,mul(sub(b,a),t));
 const rot=({x,y},a)=>pt(x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a));
 const len=p=>Math.hypot(p.x,p.y),dir=p=>Math.atan2(p.y,p.x);
 const part=(at,pivot,angle=0,scale=1)=>({at,pivot,angle,scale});
 const map=(p,xy)=>add(p.at,rot(mul(sub(pt(...xy),pt(...p.pivot)),p.scale),p.angle));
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
  // B blocks a high triangle then a compressed low guard. C leads the hilt in an arc.
  const key=mode==='B';
  const [x,h]=mode==='D'?track(progress,[[-.05,1,-31],[.19,-5,-30],[.46,-15,-27],[.64,-19,-14],[.83,-7,2],[1,.2,7],[1.12,1,12]]):key?track(progress,[[-.05,6,-28],[.21,-8,-29],[.52,-16,-20],[.80,-7,1],[1,.2,7],[1.12,1,12]])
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
 function sample(s,t,v,mode,fx=false){
  const c=S.channels(s,t,v,mode),lag=S.channels(s,t-64,v,mode);
  const hero=heroPose(c.hero,lag.hero,v,mode,c.follow);
  const anchor=heroPose([3,3,-.04,-.13,0,0],lag.hero,v,mode).contact;
  const r=c.age-s.delay;
  const vibrate=fx&&r>0&&r<95?.012*Math.sin(r*.48)*Math.sin(Math.PI*r/95):0;
  const enemy=guardianPose(c.body,lag.body,v,mode,anchor,c.paint,vibrate);
  return {...c,hero,enemy,anchor};
 }
 function trace(s,t,v,mode,fx=false){
  const segments=16;
  return Array.from({length:segments+1},(_,i)=>{
   const time=t-v.trail*(segments-i)/segments,q=sample(s,time,v,mode,fx);
   return {time,enemy:{tip:q.enemy.tip,hand:q.enemy.grip},hero:{tip:q.hero.tip,hand:q.hero.grip}};
  });
 }
 return {sample,trace,pt,add,sub,rot,len,dir,map,part,between,W,HEIGHT,Y,X,heroScale};
});
