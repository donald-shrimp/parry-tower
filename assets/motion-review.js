/* Review overlays and comparison stage. Never loaded by gameplay. */
(function(root,S,M){
 'use strict';
 const {W,HEIGHT,Y,pt,add,sub,between,len}=M;
 const {mix,clamp}=S;
 const {prepare,draw,shadow,ribbon,line}=root.MotionPaint;
 function circle(c,p,r,color,fill=false){
  c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.lineWidth=1;
  if(fill){c.fillStyle=color;c.fill();}else{c.strokeStyle=color;c.stroke();}
 }
 function cross(c,p,r,color){
  line(c,[pt(p.x-r,p.y),pt(p.x+r,p.y)],color);
  line(c,[pt(p.x,p.y-r),pt(p.x,p.y+r)],color);
 }
 function backdrop(){
  const a=document.createElement('canvas');a.width=W;a.height=HEIGHT;
  const c=a.getContext('2d'),sky=c.createLinearGradient(0,0,0,Y);
  sky.addColorStop(0,'#0d1525');sky.addColorStop(.8,'#36445b');sky.addColorStop(1,'#253144');
  c.fillStyle=sky;c.fillRect(0,0,W,HEIGHT);
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
  for(let i=-1;i<10;i++){
   const x=i*69+12,h=39+(i*311%83);
   rect(x,Y-h,55,h,'#233044');
   for(let j=0;j<3;j++)rect(x+8+j*13,Y-h-6,7,10,'#233044');
   for(let j=0;j<3;j++)rect(x+11+j*14,Y-h+13,4,11,'#354257');
  }
  for(const x of [26,200,374,548]){
   rect(x-11,0,22,Y,'#182135');rect(x-9,0,3,Y,'#222d43');
   for(let j=0;j<10;j++)rect(x-11,j*32,22,2,'#111b2c');
   for(const y of [74,80,254,270,275,285])rect(x-17,y,34,5,'#101a2b');
   rect(x-13,82,26,2,'#50444a');
   for(let j=0;j<87;j+=3){
    const y=80-Math.round(Math.sqrt(1-((j-87)/87)**2)*73);
    for(const a of [x+j,x+171-j]){
     rect(a,0,3,y,'#121b2e');rect(a,y,3,3,'#293145');
    }
   }
  }
  rect(0,Y,W,HEIGHT-Y,'#131d2e');rect(0,Y,W,2,'#737381');rect(0,Y+8,W,2,'#30394a');
  for(let i=0;i<W;i+=51)rect(i,Y+2,2,6,'#040d1c');
  for(let i=0;i<W;i+=71)rect(i+19,Y+10,2,19,'#0c1524');
  return a;
 }
 const background=backdrop();
 function impact(c,q,s,flags){
  const age=q.age-s.delay;
  const just=q.kind==='just',t=q.age/135,at=q.anchor;
  if(t<1){
   c.save();c.globalAlpha=1-t;
   for(let i=0;i<10;i++){
    const a=i*2.4,r=(15+i%4*9)*Math.sqrt(t);
    const p=k=>add(at,pt(k*Math.cos(a),k*Math.sin(a)+16*t*t));
    line(c,[p(r*.57),p(r+3)],i%2?'#fff5ca':'#ffa851',1.6);
   }
   c.restore();
  }
  if(age>=0&&age<160&&q.kind!=='miss'){
   const u=age/160;c.save();c.globalAlpha=.85*(1-u);
   circle(c,at,8+u*(just?55:24),just?'#b8f6ff':'#ffdea3');
   if(just){
    circle(c,at,5+u*39,'#eefcff');
    if(flags.flash&&age<48){
     const r=34*(1-age/48);
     line(c,[pt(at.x-r,at.y),pt(at.x,at.y-4),pt(at.x+2*r,at.y),pt(at.x,at.y+4)],'#fffde0',1,true);
    }
   }
   c.restore();
  }
  if(t<1&&q.enemy.layers&&q.enemy.feet.length){
   const foot=q.enemy.layers.lobe?pt(q.enemy.feet[0].x,Y):q.enemy.feet[0];
   for(let i=0;i<7;i++)circle(c,add(foot,pt((i-4)*10*t,-(i%3+1)*5*Math.sin(t*3))),2*(1-t),'#bfb6a782',true);
  }
 }
 const probe=document.createElement('canvas');probe.width=W;probe.height=HEIGHT;
 const pc=probe.getContext('2d',{willReadFrequently:true});
 function bounds(q,which){
  pc.clearRect(0,0,W,HEIGHT);pc.imageSmoothingEnabled=false;draw(pc,q,false,which);
  const pixels=pc.getImageData(0,0,W,HEIGHT).data;
  let x=W,y=HEIGHT,r=0,b=0;
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]>40){
   const j=i>>2; x=Math.min(x,j%W);r=Math.max(r,j%W);y=Math.min(y,Math.floor(j/W));b=Math.max(b,Math.floor(j/W));
  }
  return [x,y,r-x+1,b-y+1];
 }
 function overlay(c,q,flags,history){
  for(const name of ['hero','enemy']){
   const a=q[name],color=name==='hero'?'#7df0ff':'#ffc874';
   if(flags.bounds){c.strokeStyle=color;c.lineWidth=1;c.strokeRect(...bounds(q,name));}
   if(flags.path)line(c,history.map(r=>r[name].arms[a.active]?.tip||r[name].tip),color,1.6);
   if(flags.bones)line(c,[a.head,a.waist],color,1.5);
   for(const arm of a.arms){
    const pts=[arm.start,arm.elbow,arm.hand].filter(Boolean);
    if(flags.bones)line(c,[a.waist,...pts],color,1.4);
    if(flags.joints)for(const p of pts)circle(c,p,2.4,'#fff',true);
   }
   if(flags.bones){line(c,[a.grip,a.tip],color);for(const p of a.feet)line(c,[a.waist,p],color);}
   if(flags.pivots)for(const p of a.layers?Object.values(a.layers).map(l=>l.at):[a.waist,...a.arms.map(r=>r.start),a.grip])cross(c,p,5,'#ff7ca1');
   if(flags.grip)for(const p of a.grips)circle(c,p,5,'#a1ff80');
   if(flags.feet)for(const p of a.feet)line(c,[pt(p.x-8,p.y),pt(p.x+8,p.y)],'#abff84',3);
   if(flags.mass){
    const p=between(a.waist,a.head,.24);
    circle(c,p,5,'#fff');cross(c,p,7,'#fff');c.setLineDash([3,3]);line(c,[p,pt(p.x,Y)],'#fff9');c.setLineDash([]);
   }
  }
  if(flags.contact){circle(c,q.hero.contact,7,'#59faff');cross(c,q.enemy.tip,9,'#ff916d');}
 }
 function render(c,s,t,v,mode,flags){
  prepare(s.enemy);
  const A=mode==='A',fx=flags.fx;
  const at=time=>A?root.MotionBaseline(s,time):M.sample(s,time,v,mode,fx);
  const q=at(t);
  c.save();c.scale(c.canvas.width/W,c.canvas.height/HEIGHT);c.imageSmoothingEnabled=false;
  const r=q.age-s.delay;
  if(fx&&!A&&flags.shake&&r>=0&&r<78&&q.until>160){
   const d=(1-r/78)*(q.kind==='just'?3:1.4);c.translate(d*Math.sin(r*.37),d*Math.cos(r*.28));
  }
  c.drawImage(background,0,0);
  if(!A||!fx){shadow(c,q.hero);shadow(c,q.enemy);}
  if(flags.onion){
   const marks=s.hits.flatMap((_,i)=>S.marks(s,v,i,mode)).sort((a,b)=>a.t-b.t);
   c.save();c.globalAlpha=.18;
   for(const k of [marks.filter(m=>m.t<t-1).at(-1),marks.find(m=>m.t>t+1)])if(k)draw(c,at(k.t),false);
   c.restore();
  }
  if(fx&&!A){
   c.save();
   if(mode==='B')c.globalAlpha=.42;
   if(!q.enemy.layers.lobe&&!q.enemy.layers.tail&&(q.until<165||q.age<70||q.phase==='弾き返し'))ribbon(c,M.trace(s,t,v,mode,true),'enemy',mode==='D',mode==='B');
   if(q.counter>0&&q.counter<.53)ribbon(c,M.trace(s,t,v,mode,true),'hero',mode==='D');
   c.restore();
  }
  const aura=fx&&!A&&s.enemy.rare&&{e:s.enemy,now:t+4000,x:q.enemy.waist.x,y:Y,scale:1,
   height:s.enemy.kind==='slime'?122:155,width:59};
  if(aura)ParryCombatArt.rareAura(c,aura);
  draw(c,q,fx);
  if(aura)ParryCombatArt.rareAura(c,aura,true);
  if(fx&&!A){
   impact(c,q,s,flags);
   if(q.counter>0&&q.counter<1)ParryCombatArt.counterSlash(c,{
    kind:q.kind,phase:.3+q.counter*.84,origin:q.hero.waist,target:between(q.enemy.waist,q.enemy.head,.58),scale:.68
   });
  }
  overlay(c,q,flags,flags.path?Array.from({length:18},(_,i)=>at(t-8*(17-i))):[]);
  c.restore();
  return q;
 }
 Object.assign(root.MotionPaint,{render,bounds});
})(globalThis,MotionScore,MotionPoses);
