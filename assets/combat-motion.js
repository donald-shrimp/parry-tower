/* Draw the adopted key poses on the gameplay canvas. No timer or input state. */
(function(root,S,M,art,H){
 'use strict';
 const tune=S.adopted,contact=M.shieldAnchor(tune);
 // Rightmost extent of the silhouette, weapon and heavy tell in pose coordinates.
 // Reserve it for the entire encounter so a windup never moves the camera.
 const rightEdge={knight:472,duelist:465,ironwarden:495,clockwork:540,
  guardian:560,timewarden:560,gem_slime:566};
 // Keep one zoom on phones. Leave a little more room for the time
 // warden's retreat without following the moving character.
 const mobileCenter={knight:252,duelist:252,timewarden:266};
 function layout(width,height,enemy){
  const ground=height*.80,limit=(ground-8)/M.Y,rig=enemy.sprite||enemy.id;
  const mobile=(root.innerWidth??width)<=760;
  const scale=Math.min(mobile?width/432:(width-10)/M.W,limit);
  let center;
  if(mobile){
   center=mobileCenter[rig]??259;
  }else{
   const right=enemy.kind==='slime'&&!enemy.rare?(enemy.elite?554:526):rightEdge[rig]??526;
   const room=Math.max(0,(width/2-4)/scale-(right-M.W/2));
   center=M.W/2-Math.min(36,room);
  }
  const x=width/2-center*scale,y=ground-scale*M.Y;
  const world=p=>({x:x+p.x*scale,y:y+p.y*scale});
  return {x,y,scale,ground,world,heroX:x+M.X*scale,heroScale:M.heroScale*scale};
 }
 function clash(width,height,enemy){
  const l=layout(width,height,enemy);
  return {...l.world(contact),scale:l.heroScale};
 }
 function frame(data){
  const {now,width,height,skin,enemy}=data;
  const s=S.live(data);
  if(!s||!H.skinReady(skin))return null;
  art.prepare(enemy,skin);
  const q=M.sample(s,now,tune,'B',true),l=layout(width,height,enemy);
  const target=M.between(q.enemy.waist,q.enemy.head,.58);
  return {s,q,l,target,now,skin};
 }
 // Both actors may leave a trail on the same frame during a deflection.
 function trail(frame){
  return frame.trail??=M.trace(frame.s,frame.now,tune,'B',true);
 }
 function begin(ctx,l){
  ctx.save();ctx.translate(l.x,l.y);ctx.scale(l.scale,l.scale);ctx.imageSmoothingEnabled=false;
 }
 function enemy(ctx,frame,heavy,drawHeavy){
  const {s,q,l,now}=frame,e=s.enemy,a=q.enemy;
  const height=e.kind==='slime'?112:e.boss?151:140,width=height*(e.kind==='slime'?.57:.32);
  const aura={e,now,x:a.waist.x,y:M.Y,height,width,scale:1};
  const k=q.i<s.hits.length?S.keys(s,tune,q.i,'B'):null;
  const charge=!k||k.short?0:S.smooth((k.cue-q.until)/(k.cue-k.swing));
  const swing=k?S.clamp(1-q.until/k.swing):0;
  const element=e.sprite==='guardian'?e.id:null;
  function glow(front){
   if(element)root.ParryPixelFX.guardianAura(ctx,element,a,now,charge,front);
   if(k&&heavy&&q.until>=0)drawHeavy(a.waist.x,M.Y,M.Y,width,height,1,charge,swing,now,front);
   root.ParryCombatArt.eliteAura(ctx,aura,front);
   root.ParryCombatArt.rareAura(ctx,aura,front);
  }
  begin(ctx,l);
  art.shadow(ctx,a);glow(false);
  art.dust(ctx,s,q,tune,'B');
  if(!a.layers.lobe&&!a.layers.tail&&((k&&q.until<k.swing+tune.trail)||q.age<70||q.phase==='弾き返し')){
   ctx.save();ctx.globalAlpha*=.42;
   art.ribbon(ctx,trail(frame),'enemy',false,!s.style.knightStep,element);
   ctx.restore();
  }
  art.draw(ctx,q,true,'enemy');glow(true);ctx.restore();
 }
 function anchors(frame,pose){
  const {q,l}=frame,h=q.hero,shield=h.layers.shield;
  // Respect a held guard or a whiff away from the authored contact and counter.
  if(pose.lift>0&&q.until>0&&q.age>160&&!(q.counter>0&&q.counter<1)){
   shield.angle=Math.min(shield.angle,S.mix(.48,-.13,pose.lift));
   h.contact=M.map(shield,H.PIVOTS.shieldContact);
   h.arms[1].hand=h.contact;
  }
  const p=l.world(h.contact);
  return {illustrated:true,layout:l,footX:l.heroX,footY:l.ground,scale:l.heroScale,
   grip:l.world(h.grip),tip:l.world(h.tip),shieldX:p.x,shieldY:p.y,shieldAngle:shield.angle};
 }
 function hero(ctx,frame,tint,wave){
  const {q,l,now,skin,target}=frame;
  begin(ctx,l);
  art.shadow(ctx,q.hero);
  if(skin==='spacetime'){
   ctx.save();ctx.translate(M.X,M.Y);ctx.scale(M.heroScale,M.heroScale);
   H.drawClocks(ctx,now);ctx.restore();
  }
  if(q.counter>0&&q.counter<.53)art.ribbon(ctx,trail(frame),'hero',false);
  art.draw(ctx,q,true,'hero');
  if(skin==='chick'){
   const p=q.hero.layers.body;
   ctx.save();ctx.translate(p.at.x,p.at.y);ctx.rotate(p.angle);ctx.scale(p.scale,p.scale);ctx.translate(-p.pivot[0],-p.pivot[1]);
   H.drawChick(ctx,{action:q.counter,phase:q.counter});ctx.restore();
  }
  if(wave&&q.counter>0&&q.counter<1)root.ParryCombatArt.counterSlash(ctx,{
   kind:q.kind,phase:.3+q.counter*.84,origin:q.hero.waist,target,scale:.68,tint
  });
  ctx.restore();
 }
 root.ParryCombatMotion=Object.freeze({frame,clash,enemy,anchors,hero});
})(window,MotionScore,MotionPoses,MotionPaint,ParryHeroPuppet);
