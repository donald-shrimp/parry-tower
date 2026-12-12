/* Adapter for the production puppets. Preserve authored transforms, including group edits. */
(function(root,S,M,E,H,K,edits){
 'use strict';
 const {clamp,smooth}=S,{pt,add,rot,X,Y}=M;
 function frame(s,t){
  const f=S.timing(s,t),success=['just','parry'].includes(s.result);
  const freeze=f.kind==='just'&&f.age-s.delay<40&&f.until>220;
  const now=freeze?f.last+s.delay:t;
  const age=now-f.last,resolved=age-s.delay;
  const e={...s.enemy,index:f.i},base=ParryCombatArt.profile(e),prepare=1.5*s.beat;
  const swing=prepare*base.swing/base.prepare,noWindup=!f.windup;
  const m={...base,swing,prepare,cuePrepare:prepare,noWindup,
   recovery:noWindup?Math.min(base.recovery,Math.max(80,f.span-swing)):base.recovery};
  const recent=Number.isFinite(f.last),guard=s.result==='guard';
  const input=f.next+s.input<=now?f.next+s.input:f.last+s.input;
  const since=now-input,quick=success?clamp(since/8)*clamp((180-since)/90):0;
  const held=guard&&(f.until<=180||age<200);
  const heldLift=held?clamp((180-f.until)/100)||Number(age<200):0;
  const lift=Math.max(quick,heldLift,success&&resolved>=0?1-smooth((resolved-38)/100):0);
  const pose={lift,heldLift,guardHeld:held,lastImpactAt:f.last,lastStrikeKind:f.kind,
   action:success&&resolved>=0?clamp(1-resolved/240):0,
   hurt:['miss','guard'].includes(f.kind)?clamp(1-resolved/250):0,
   push:age<160?Math.sin(Math.PI*age/160)*(guard?.75:.45):0};
  const data={width:500,height:420,e,m,now:now+4000,pose:{...pose,lastImpactAt:f.last+4000},
   attackAt:(Number.isFinite(f.next)?f.next:f.last+4*s.beat)+4000,
   attackSpan:Number.isFinite(f.span)?f.span:4*s.beat,lastImpactAt:recent?f.last+4000:-99999,
   lastDeflectAt:success&&resolved>=0?f.last+s.delay+4000:-99999,
   lastStrikeKind:['just','parry'].includes(f.kind)?f.kind:'contact'};
  const id=e.sprite||e.id,knight=K.supports(e);
  const {q,l,x,t:clock}=knight?K.sample(data):E.sample(data);
  // The production knight uses a wider stage and a smaller enemy scale.
  // Frame the whole scene at the ordinary enemy camera scale, including
  // the debug points, so neither the sword nor the hero leaves the canvas.
  const scale=knight?l.base:l.enemyScale,zoom=l.enemyScale/scale,hs=l.heroScale/scale;
  const h=H.pose(pose),enemyRoot=pt(X+(x-l.heroX)/scale,Y+(q.float||0)),heroRoot=pt(X+h.slide*hs,Y);
  function points(id,placed,rest,time,u,origin,scale){
   const parts=edits.placements(id,placed,rest,time,u),whole=edits.whole(id);
   return (key,[x,y]=parts[key].pivot)=>{
    const p=parts[key],d=rot(pt((x-p.pivot[0])*u*(p.sx||1),(y-p.pivot[1])*u*(p.sy||1)),p.angle);
    const a=add(p.at,d);
    return add(origin,pt((whole.x*u+a.x*whole.scale)*scale,(whole.y*u+a.y*whole.scale)*scale));
   };
  }
  const spec=knight?M.fighters.knight.rig:E.specs[id],k=spec.keyPose,P=H.PIVOTS;
  const g=knight?points(id,K.placements(q),K.placements(K.pose()),q.editTime,K.SCALE,enemyRoot,zoom)
   :points(id,q.placements,E.pose(spec).placements,q.editTime,E.unit(spec),enemyRoot,1);
  const p=points('hero',H.placements(h),H.placements(H.pose()),h.action?h.phase*240:0,H.SCALE,heroRoot,hs);
  const strike=q.keyFrame==='contact',part=strike?'strikePose':'body',src=strike?k:spec;
  const arms=(spec.arms||[]).map((a,i)=>strike?{start:g(part,k.shoulders[i]),elbow:g(part,k.elbows[i]),hand:g(part,k.wrists[i])}
   :{start:g(a.upper,a.shoulder),elbow:g(a.fore,a.elbow),hand:g(spec.grip?'weapon':a.fore,a.hand)});
  if(knight){
   const a=K.PIVOTS;
   arms.push({start:g('shieldUpper',a.shieldShoulder),elbow:g('shieldFore',a.shieldElbow),hand:g('shield',a.shieldHand)});
  }
  const active=q.active||0,blade=spec.arms?.[active];
  const grip=spec.lobe?g('lobe',spec.lobe.pivot):arms[active].hand;
  const tip=strike?g(part,k.tip):spec.grip?g('weapon',spec.grip.tip)
   :spec.lobe?g('lobe',spec.lobe.tip):spec.lance?g(spec.lance.part,spec.lance.tip):g(blade.fore,blade.tip);
  const soles=M.fighters[id]?.feet||M.bosses[id]?.solesReady||[[150,1037],[960,1037]];
  const enemy={waist:g(part,src.waist),arms,grips:arms.map(a=>a.hand),grip,head:g(part,src.face),tip,
   feet:spec.float?[]:soles.map(xy=>g(spec.lobe?'body':'legs',xy))};
  const hero={waist:p('body',P.waist),head:p('body',[913,319]),tip:p('weapon',P.tip),grip:p('weapon',P.grip),
   grips:[p('weapon',P.grip)],contact:p('shield',P.shieldContact),feet:[p('legs',P.rearFoot),p('legs',P.frontFoot)],
   arms:[{start:p('upperArm',P.shoulder),elbow:p('forearm',P.elbow),hand:p('weapon',P.wrist)},
    {start:p('shield',P.shieldShoulder),hand:p('shield',P.shieldContact)}]};
  const phase=age<s.delay?'判定待ち':age<38?'接触':strike?'打ち込み':clock.rec?'復帰':clock.p?(k?'振り下ろし':'攻撃'):clock.prep?'振りかぶり':'待機';
  function draw(ctx,fx,only){
   ctx.save();ctx.translate(X,Y);ctx.scale(1/scale,1/scale);ctx.translate(-l.heroX,-l.ground);
   if(fx){if(only!=='enemy')K.drawHero(ctx,data);if(only!=='hero')K.drawEnemy(ctx,data);}
   else{
    ctx.save();ctx.translate(l.heroX+h.slide*l.heroScale,l.ground);ctx.scale(l.heroScale,l.heroScale);
    if(only!=='enemy')H.drawCutout(ctx,h);ctx.restore();
    ctx.save();ctx.translate(x,l.ground+(q.float||0)*scale);ctx.scale(l.enemyScale,l.enemyScale);
    if(only!=='hero'){
     if(knight)K.drawCutout(ctx,q);
     else E.drawCutout(ctx,e,{...q,bladeGhost:null,readyBladeGhost:null});
    }
    ctx.restore();
   }
   ctx.restore();
  }
  return {...f,hero,enemy,phase,draw,anchor:enemy.tip};
 }
 root.MotionBaseline=frame;
})(globalThis,MotionScore,MotionPoses,ParryEnemyPuppet,ParryHeroPuppet,ParryKnightPuppet,ParryArtEdits);
