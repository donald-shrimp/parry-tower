/* Screen-aligned pixel effects. Inputs are positions in the caller's canvas space
 * and ages on the existing presentation clock. No animation or RNG state. */
(function(root,factory){
 const fx=factory();
 if(typeof module==='object'&&module.exports)module.exports=fx;
 else root.ParryPixelFX=fx;
})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const clamp=n=>Math.max(0,Math.min(1,n)),round=Math.round;
 // Shadow, midtone, light, highlight. The contact flash stays neutral until judgement.
 const brass=['#6c352c','#c47838','#ffd77c','#fff4ca'];
 const steel=['#263c70','#4277c2','#8eccff','#ecf8ff'];
 const ice=['#1c4978','#2599bc','#74ebf1','#f1ffff'];
 const ruby=['#531b3b','#bd3850','#fc7866','#ffdfab'];
 const violet=['#45336d','#8561be','#cf9dff','#fff1ff'];
 const stone=['#473f50','#847685','#c9af95','#fee1ad'];
 const neutral=['#414459','#797c96','#cfd4e4','#fff7de'];

 // Snap once in backing-store pixels, even on HiDPI and scaled character stages.
 // All callers enter before rotating any individual layer.
 function grid(c,x,y,unit,paint){
  const m=c.getTransform?.(),zoom=m?.a||1;
  const size=Math.max(1,round(unit*zoom));
  c.save();
  c.setTransform(size,0,0,size,round(x*zoom+(m?.e||0)),round(y*(m?.d||1)+(m?.f||0)));
  paint(unit*zoom/size);
  c.restore();
 }
 function block(c,color,x,y,w=1,h=1){
  c.fillStyle=color;c.fillRect(round(x),round(y),w,h);
 }
 // One run per scanline, including shallow diagonals. Never rotate a rasterized sprite.
 function stroke(c,color,x,y,u,v){
  x=round(x);y=round(y);u=round(u);v=round(v);
  const dx=u-x,dy=v-y,n=Math.max(Math.abs(dx),Math.abs(dy));
  c.fillStyle=color;
  if(!dx||!dy){c.fillRect(Math.min(x,u),Math.min(y,v),Math.abs(dx)+1,Math.abs(dy)+1);return;}
  let left=x,row=y,last=x;
  for(let i=1;i<=n;i++){
   const next=round(y+dy*i/n),px=round(x+dx*i/n);
   if(next!==row){c.fillRect(Math.min(left,last),row,Math.abs(last-left)+1,1);row=next;left=px;}
   last=px;
  }
  c.fillRect(Math.min(left,last),row,Math.abs(last-left)+1,1);
 }
 function star(c,p,x,y,r){
  x=round(x);y=round(y);r=round(r);
  if(r<=1){block(c,p[2],x,y);return;}
  stroke(c,p[1],x-r,y,x+r,y);stroke(c,p[1],x,y-r-1,x,y+r+1);
  if(r>3)block(c,p[2],x-1,y-1,3,3);
  stroke(c,p[3],x-r+1,y,x+r-1,y);stroke(c,p[3],x,y-r,x,y+r);
 }
 function shard(c,p,x,y,dx,dy,width){
  const horizontal=Math.abs(dx)>Math.abs(dy),n=Math.max(1,round(horizontal?Math.abs(dx):Math.abs(dy)));
  if(!width){stroke(c,p[2],x,y,x+dx,y+dy);return;}
  // Stack short perpendicular spans, so even a near-horizontal cut has no holes.
  for(let i=0;i<=n;i++){
   const f=i/n,u=round(x+dx*f),v=round(y+dy*f),r=round(width*(1-f));
   if(r){
    if(horizontal)block(c,p[1],u,v-r,1,2*r+1);
    else block(c,p[1],u-r,v,2*r+1,1);
    if(horizontal)block(c,p[2],u,v-r,1,r);
    else block(c,p[2],u-r,v,r,1);
   }
   block(c,p[3],u,v);
  }
 }
 // A broken, faceted arc. Leave the centre clear as the next pose takes over.
 function arc(c,p,r,side,thick){
  let last=0;
  for(let i=0;i<=r;i++){
   const x=round(r-Math.pow(i/r,2.35)*r*.48);
   const w=1+Math.floor(thick*(1-i/r));
   for(const sign of i?[-1,1]:[1]){
    const y=i*sign;
    if(i>0&&i===Math.floor(r*.72)&&r>9)continue;
    block(c,p[1],side*x-(side>0?w-1:0),y,w);
    const span=Math.max(1,last-x);
    block(c,i>r*.78?p[2]:p[3],side*x-(side<0?span-1:0),y,span);
   }
   last=x;
  }
 }
 const sparks=[[.95,-.37],[.47,-.88],[-.39,-.92],[.84,.53],[-.87,.49],[.24,.97],[-.93,-.37],[.07,-1],[.98,.18],[-.45,.9]];
 function clash(c,{x,y,scale=1,kind,age,delay=0,energy=1,clarity=1,flash=true}){
  // A large timing offset can outlast the spark. Show only the settling
  // fragments when the result arrives, never a second impact flash.
  if(kind!=='contact'){
   if(age<delay)return;
   age-=Math.max(0,delay-78);
  }
  const just=kind==='just',parry=kind==='parry',miss=kind==='miss',guard=kind==='guard';
  const p=just?ice:parry?steel:miss?ruby:guard?brass:neutral;
  const duration=just?234:parry?182:miss?169:guard?156:78;
  if(!(age>=0&&age<duration&&clarity>0))return;
  const frame=Math.floor(age/26),t=frame*26/duration;
  const power=just?Math.min(1.24,energy):1;
  grid(c,x,y,2.35*scale,k=>{
   c.globalAlpha*=clarity*(1-clamp((t-.54)/.46));
   const r=Math.max(2,round((just?32:parry?21:guard?10:7)*(.27+.73*t)*k*power));
   if(just||parry){
    arc(c,p,r,1,just?3:2);
    if(just&&frame<5)arc(c,steel,r,-1,1);
   }else if(guard){
    // Brass brackets grip the shield rim without drawing a second shield.
    for(const sign of [-1,1]){
     const y=sign*(r+3);
     stroke(c,p[1],3,sign*2,-2,y);stroke(c,p[2],2,sign*2,-3,y);
     block(c,p[3],-4,y,2,2);
    }
    block(c,p[1],1,-2,2,5);block(c,p[3],0,-2,1,5);
   }
   const count=just?10:parry?7:miss?6:guard?5:3;
   for(let i=0;i<count;i++){
    const [ax,ay]=sparks[i],dx=miss?-Math.abs(ax):ax;
    const reach=(just?40:parry?29:miss?30:guard?24:9)*k*power;
    const d=reach*(.15+.85*Math.sqrt(t))*(1-i%3*.135);
    const px=dx*d,py=ay*d+(miss||guard?12*t*t:0);
    if(miss){
     const length=round(8*(1-t));
     stroke(c,p[1],px,py+1,px+length,py-ay*length);
     block(c,p[1],px,py,3,2);block(c,p[2],px,py,2,1);
    }else{
     const len=reach*(1-t)*(.31-i%3*.05);
     shard(c,i%3===1&&just?brass:p,px,py,dx*len,ay*len,len>4?1:0);
     if(i%2===0&&frame<4)block(c,p[2],px,py,2,2);
    }
   }
   if(frame<3){
    const peak=(just?11:parry?7:guard?5:4)-frame*2;
    if(just&&flash){
     const length=24-frame*6;
     shard(c,ice,0,0,length,-3,3);
     shard(c,ice,0,0,-4,-length,3);
     shard(c,ice,0,0,3,length*.65,2);
    }
    if(miss){
     shard(c,ruby,-4,0,-10,9,2);shard(c,ruby,-4,0,8,-10,2);
     stroke(c,ruby[2],-7,-5,0,5);
    }
    else star(c,p,0,0,peak);
   }
  });
 }
 function slash(c,{kind,phase,origin,target,scale=1,tint},geometry){
  const p=tint?[tint.glow,tint.edge,tint.fill,tint.core]:kind==='just'?ice:steel;
  const angle=Math.atan2(target.y-origin.y,target.x-origin.x)-.35;
  const {tip,size,opacity}=geometry;
  const step=Math.floor((phase-.30)*10);
  grid(c,tip.x,tip.y,2.8*scale,k=>{
   const h=Math.max(5,round(size.height*k/(2.8*scale))),d=size.depth*k/(2.8*scale);
   const slope=-Math.sin(angle),a=c.globalAlpha;
   c.globalAlpha=a*Math.min(1,opacity*1.42);
   // Hand-cut crescent: bright leading edge, cobalt bevel, trailing chips.
   for(let y=-h;y<=h;y++){
    const f=y/h,taper=1-f*f;
    const edge=round(slope*y-1.65*d*f*f);
    const width=Math.max(1,round(d*taper*(step<2?1.06:step<5?.72:.38)));
    block(c,p[0],edge-width-1,y,width+2);
    if(width>1)block(c,p[1],edge-width+1,y,width);
    if(width>2)block(c,p[2],edge-round(width*.56),y,round(width*.56)+1);
    if(Math.abs(f)<.87)block(c,p[3],edge,y);
    if(y%5===0&&width>2)block(c,p[1],edge-width-3-step,y,2,1);
   }
   if(step<3)shard(c,p,0,0,-5,-10,1);
  });
 }
 function ultimate(c,{target,age,scale,width,gripX,clarity}){
  if(age<0||age>=520||clarity<=0)return;
  const t=Math.floor(age/32)*32/520,fall=1-t;
  grid(c,target.x,target.y,2.4*scale,k=>{
   const unit=k/(2.4*scale),left=(gripX-target.x)*unit-10,right=(width-target.x)*unit-4;
   c.globalAlpha*=clarity*(1-clamp((t-.48)/.52));
   // Open a thin notch across the target, then break it into detached glints.
   if(t<.74){
    const breadth=round(5*fall*fall);
    for(const sign of [-1,1]){
     const end=(sign<0?left:right)*(1-t*.36);
     shard(c,ice,0,0,end,-end*.105,breadth);
     if(t<.36)stroke(c,steel[2],end*.55,6*sign-end*.06,end*.86,6*sign-end*.09);
    }
   }
   if(t<.46){
    const h=round(34*fall);
    shard(c,brass,0,0,-h*.33,-h,2);shard(c,brass,0,0,h*.33,h,2);
    star(c,ice,0,0,10-8*t);
   }
   for(let i=0;i<12;i++){
    const dx=(i%2?-1:1)*(10+i*4+28*t),dy=((i*7)%13-6)*(1+3*t);
    star(c,i%3?ice:brass,dx,dy,Math.max(1,(2+i%4)*fall));
   }
  });
 }
 // Scan-convert the actual blade sweep. Reuse its sampled outline for the rim.
 function path(c,points,color,fill){
  const {x,y}=points[0];
  grid(c,x,y,1.8,k=>{
   const xy=points.map(p=>[round((p.x-x)*k/1.8),round((p.y-y)*k/1.8)]);
   if(!fill){
    for(let i=1;i<xy.length;i++)stroke(c,color,...xy[i-1],...xy[i]);
    return;
   }
   let lo=0,hi=0;
   for(const [,v] of xy){lo=Math.min(lo,v);hi=Math.max(hi,v);}
   const ends=[];
   for(let row=lo;row<hi;row++){
    ends.length=0;
    let prev=xy.at(-1);
    for(const next of xy){
     if((prev[1]>row)!==(next[1]>row)){
      ends.push(round(prev[0]+(row-prev[1])*(next[0]-prev[0])/(next[1]-prev[1])));
     }
     prev=next;
    }
    ends.sort((a,b)=>a-b);
    for(let i=1;i<ends.length;i+=2)block(c,color,ends[i-1],row,ends[i]-ends[i-1]+1);
   }
  });
 }
 function dust(c,foot,age){
  if(!foot||!(age>=0&&age<156))return;
  const f=Math.floor(age/26);
  grid(c,foot.x,foot.y,2,k=>{
   c.globalAlpha*=(6-f)/8;
   for(let i=0;i<6;i++){
    const x=(i%2?1:-1)*(3+f*(1+i%3))*k,y=-(i%3+1)*Math.sin(f*.58)*2;
    block(c,stone[1],x,y-1,4,2);block(c,stone[2],x+1,y-2,2);
   }
  });
 }
 function heavy(c,{x,y,height,width,scale,charge,swing,now,front}){
  const power=Math.max(charge,swing);
  if(power<.02)return;
  grid(c,x,y,2.3*scale,k=>{
   const w=round(width*k/(2.3*scale)),tick=Math.floor(now/64);
   c.globalAlpha*=clamp(power*1.45);
   if(!front){
    const r=round(w*(1.5-.4*power));
    for(const s of [-1,1]){
     stroke(c,ruby[1],0,3,s*r,0);stroke(c,ruby[2],s*r,0,s*round(r*.71),-2);
    }
    return;
   }
   // Inward red chevrons are reserved for the heavy attack tell.
   for(const s of [-1,1]){
    const a=s*round(w*(1.62-.45*power)),b=-round(height*.46*k/(2.3*scale));
    for(let i=0;i<2;i++){
     const px=a+i*s*4;
     for(const dy of [-1,1]){
      stroke(c,ruby[0],px,b+1,px+s*4,b+dy*6+1);
      stroke(c,ruby[i?1:2],px,b,px+s*4,b+dy*6);
     }
    }
    block(c,tick%3?ruby[3]:ruby[2],a-1,b-1,2,3);
   }
  });
 }
 // Guardian variants share their blade and cape anchors, but each material
 // has its own silhouette. Use the same stepped clock when seeking backwards.
 const ember=['#951d28','#ed4121','#ff9029','#ffe890'];
 const voidInk=['#100f22','#341956','#7137a3','#c37aff'];
 const cycle=(t,n)=>((t%n)+n)%n;
 function plume(c,p,x,y,h,t,unit,wrap=false){
  // A hooked tongue with a hotter core on its leeward edge.
  const n=round(h*unit);
  for(let j=0;j<n;j+=2){
   const f=j/n,width=(1-f)*(5+Math.sin(t+f*8))*unit;
   // The exposed end on the breastplate tapers into the armour.
   const r=round(wrap?Math.min(width,1+j*.75):width);
   const dx=x+(wrap?-1:1)*unit*f*(5+4*Math.sin(t-f*6));
   block(c,p[0],dx-r,y-j,2*r+1,2);
   if(r)block(c,p[1],dx-r+1,y-j,2*r,2);
   if(r>1)block(c,p[2],dx-r+1,y-j,2*r-2,2);
   if(r>2)block(c,p[3],dx-r+2,y-j,r-1,2);
  }
 }
 function crystal(c,p,x,y,size){
  const r=Math.max(1,round(size));
  for(let j=-2*r;j<=2*r;j++){
   const w=r-Math.floor(Math.abs(j)*.5);
   block(c,p[0],x-w,y+j,2*w+1,1);
   if(w)block(c,p[j<0?2:1],x-w+1,y+j,w,1);
   if(w>1)block(c,p[j<0?1:2],x+1,y+j,w-1,1);
  }
  block(c,p[3],x,y-2*r,1,2*r);
 }
 function eclipse(c,x,y,t,unit){
  // A broken rim of violet light with three slowly orbiting seals.
  const r=round(32*unit);
  for(let j=-r;j<=r;j++){
   const w=round(Math.sqrt(r*r-j*j));
   const inner=round(Math.sqrt(Math.max(0,(r-4*unit)**2-j*j)));
   for(const side of [-1,1]){
    const a=Math.atan2(j,side*w);
    block(c,voidInk[0],x+(side<0?-w:inner),y+j,w-inner+1,1);
    if(Math.sin(5*a-t*.16)>.38)continue;
    const edge=x+side*w;
    block(c,voidInk[1],edge-1,y+j,3,1);
    block(c,voidInk[2],edge,y+j);
    if(Math.sin(3*a+t*.23)>.56)block(c,voidInk[3],edge,y+j);
   }
  }
  for(let i=0;i<3;i++){
   const a=i*Math.PI*2/3+t*.034;
   crystal(c,voidInk,x+38*unit*Math.cos(a),y+38*unit*Math.sin(a),2.3*unit);
  }
 }
 function guardianAura(c,id,actor,now,charge,front=false){
  const fire=id==='forge_master',cold=id==='frost_priest';
  if(!fire&&!cold&&id!=='endking')return;
  const {waist,head,grip,tip}=actor,p=fire?ember:cold?ice:voidInk;
  const tick=Math.floor(now/(fire?72:cold?88:96));
  grid(c,waist.x,waist.y,2,k=>{
   const unit=k/2,dx=(tip.x-grip.x)*unit,dy=(tip.y-grip.y)*unit;
   const x=(grip.x-waist.x)*unit,y=(grip.y-waist.y)*unit;
   // Pull the magic off the edge during the cut. Leave the entire
   // contact area to the combat feedback, even in the held hit pose.
   const raised=tip.y>90&&(tip.x>head.x+38||tip.y<head.y-32);
   const cape=actor.layers.cape.at;
   if(!front){
    if(!fire&&!cold)eclipse(c,(head.x-waist.x+9)*unit,(head.y-waist.y+6)*unit,tick,k);
    if(raised){
     for(let i=0;i<9;i++){
      const u=.28+i*.081,bx=x+dx*u,by=y+dy*u;
      const wave=Math.sin(tick*.58+i*2.1);
      if(cold){
       const life=cycle(tick*2+i*7,29)/29;
       if(life<.42)crystal(c,p,bx,by-(4+life*30)*k,(1+(1.4+charge)*Math.sin(life*7.5))*k);
      }else{
       const h=(9+5*wave+charge*4)*(fire?1:.82);
       plume(c,p,bx,by-4*k,h,tick*.59+i*3,k);
      }
     }
    }
    // Shorter wisps rise behind the torn hem, away from the hands.
    for(let i=0;i<6;i++){
     const wave=Math.sin(tick*.5+i*2.6),bx=(cape.x-waist.x)*unit+(8+i*7)*k;
     const by=(cape.y-waist.y)*unit+(i*3+2)*k;
     if(cold){
      if(i%2)crystal(c,p,bx,by-(12+wave*7)*k,(i===3?2.8:1.8)*k);
     }else plume(c,p,bx,by,14+wave*6+charge*4,tick*.49+i*2,k);
    }
   }else if(raised&&cold){
    // A travelling glint stays on the sword, never out in front of its tip.
    const u=cycle(tick,16)/16;
    star(c,p,x+dx*(.29+.6*u),y+dy*(.29+.6*u),k*4*Math.sin(Math.PI*u));
   }
   // Carry a few smaller accents around the breastplate and planted boot.
   // Track the leading foot independently as the body leans into the cut.
   if(front){
    const foot=actor.feet[0];
    const chestX=((head.x-waist.x)*.55-15)*unit,chestY=(head.y-waist.y)*.46*unit;
    const bootX=(foot.x-waist.x+5)*unit,bootY=(foot.y-waist.y-4)*unit;
    const wave=Math.sin(tick*.58);
    // The low drawings put the hilt across the chest. Keep it unobscured.
    if(actor.layers.weapon){
     if(cold)star(c,p,chestX,chestY,(3+wave)*k);
     else plume(c,p,chestX,chestY+4*k,15+wave*2,tick*.55,k*.78,true);
    }
    if(cold)crystal(c,p,bootX,bootY-(9+2*wave)*k,2*k);
    else plume(c,p,bootX,bootY,14-wave*3,tick*.63,k*.83);
    for(let i=0;i<9;i++){
     const age=cycle(tick+i*7,19)/19;
     const u=i/9,drift=(cold?1-age:age);
     const bx=bootX+(chestX-bootX)*u*u+(age*7-8+i%3*3)*k;
     const by=bootY+(chestY-bootY)*u-drift*12*k;
     block(c,p[age<.6?3:2],bx,by,1,age<.35?2:1);
    }
   }
   for(let i=front?1:0;i<18;i+=2){
    const age=cycle(tick+i*11,23)/23;
    const bx=(13+i*37%51+age*12+3*Math.sin(i+age*6))*k;
    const by=(8+i*7%19-(cold?1-age:age)*66)*k;
    const light=Math.sin(age*Math.PI);
    if(cold&&i%3===0)star(c,p,bx,by,light*3.4*k);
    else if(light>.22){
     if(light>.65)block(c,p[1],bx,by+1,1,2);
     block(c,p[light>.76?3:2],bx,by);
    }
   }
  });
 }
 function rare(c,{now,x,y,width,height,scale},front){
  const f=Math.floor(now/84);
  grid(c,x,y,2*scale,k=>{
   const w=width*k/2,h=height*k/2;
   if(!front){
    c.globalAlpha*=.76;
    for(const s of [-1,1])stroke(c,brass[1],0,2,w*s,0);
   }
   for(let i=front?1:0;i<14;i+=2){
    const phase=(f+i*7)%18;
    if(phase<0||phase>9)continue;
    const dx=(i%4<2?-1:1)*(.69+i%3*.21)*w;
    star(c,i%3?brass:ice,dx,-h*(.15+i*.17%1)-phase*.48,[1,1,2,3,4,3,2,2,1,1][phase]);
   }
  });
 }
 function elite(c,{now,x,y,width,height,scale},front){
  const tick=Math.floor(now/80);
  grid(c,x,y,2.4*scale,k=>{
   const w=width*k/2.4,h=height*k/2.4;
   if(!front){
    c.globalAlpha*=.76;
    for(let i=0;i<6;i++){
     const s=i%2?1:-1,b=s*w*(.5+Math.floor(i/2)*.26);
     const top=round(h*(.34+i%3*.14+.08*Math.sin(tick*.65+i)));
     for(let j=0;j<top;j+=2){
      const dx=b+s*(Math.sin(j*.28+tick*.32+i)*2+j*.1);
      const r=round((1-j/top)*w*.24);
      block(c,'#931b3b',dx-r,-j,2*r+1,2);
      if(r)block(c,'#230f25',dx-r+1,-j,2*r-1,2);
     }
    }
   }else{
    for(let i=0;i<9;i++){
     const t=((tick+i*7)%29+29)%29/29;
     const px=(i%2?1:-1)*w*(.66+.33*Math.sin(i+t*4));
     block(c,ruby[1],px,-t*h,1,2);block(c,ruby[2],px,-t*h);
    }
   }
  });
 }
 function combo(c,{x,y,now,scale},tier){
  const p=[null,steel,violet,brass][tier],tick=Math.floor(now/72);
  grid(c,x,y,2*scale,k=>{
   const w=(17+tier*3)*k;
   for(const s of [-1,1]){
    stroke(c,p[1],s*w,0,s*w*.68,2);
    stroke(c,p[2],s*w,0,s*w*.76,-1);
   }
   for(let i=0;i<4+tier*3;i++){
    const f=((tick+i*9)%25+25)%25;
    const dx=(i%2?1:-1)*(.57+i%4*.17)*w+Math.sin(i+f*.3)*2;
    if(f<16)block(c,p[1],dx,1-f*2,1,3);
    if(f>3&&f<10&&i%3===0)star(c,p,dx,-f*2,2);
    else block(c,p[f<16?2:1],dx,-f*2);
   }
  });
 }
 function bolt(c,a,now){
  const tick=Math.floor(now/85);
  grid(c,a.footX,a.footY,2*a.scale,k=>{
   for(const s of [-1,1]){
    let px=17*s,py=-3;
    for(let j=1;j<8;j++){
     const dx=round((18+Math.sin(tick*4+j*2.4+s)*7)*s*k),dy=py-round((j%2?11:3)*k);
     stroke(c,ice[1],px+s,py,dx+s,dy);stroke(c,ice[3],px,py,dx,dy);
     if(j===3)stroke(c,ice[2],dx,dy,dx+s*8,dy-5);
     px=dx;py=dy;
    }
   }
  });
 }
 function frost(c,a){
  grid(c,a.shieldX,a.shieldY,2*a.scale,k=>{
   const angle=a.shieldAngle-.08,cos=Math.cos(angle)*k,sin=Math.sin(angle)*k;
   const corners=[[5,-18],[14,-9],[14,9],[5,19],[-2,9],[-2,-9]];
   const p=corners.map(([x,y])=>[round(x*cos-y*sin),round(y*cos+x*sin)]);
   const center=[round(6*cos),round(6*sin)];
   for(let i=0;i<6;i++){
    stroke(c,ice[1],...p[i],...center);stroke(c,ice[i<3?3:2],...p[i],...p[(i+1)%6]);
   }
   star(c,ice,...center,3);
  });
 }
 function charged(c,a,now){
  const {grip,tip,scale}=a;
  grid(c,grip.x,grip.y,2*scale,k=>{
   const dx=(tip.x-grip.x)*k/(2*scale),dy=(tip.y-grip.y)*k/(2*scale),f=Math.floor(now/42);
   stroke(c,ice[1],dx*.16,dy*.16+1,dx,dy+1);
   stroke(c,ice[3],dx*.16,dy*.16,dx,dy);
   for(let i=0;i<3;i++){
    const t=.2+((f+i*5)%15)/18;
    star(c,ice,dx*t,dy*t,i?1:3);
   }
  });
 }
 function phase(c,x,y,scale,time,progress){
  const tick=Math.floor(time/55);
  grid(c,x,y,2.5*scale,k=>{
   const r=round((15+progress*39)*k);
   c.globalAlpha*=.8;
   for(const s of [-1,1])arc(c,violet,r,s,1);
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6+tick*.035;
    star(c,violet,Math.cos(a)*r*1.2,Math.sin(a)*r*1.2,i%3?1:3);
   }
  });
 }
 function fortitude(c,a,now){
  grid(c,a.footX,a.footY,2.1*a.scale,k=>{
   const tick=Math.floor(now/110);
   for(const side of [-1,1]){
    const x=side*round(29*k);
    for(let i=0;i<4;i++){
     const y=-6-5*i;
     stroke(c,brass[(tick+i)%4===0?3:1],x,y,x-side*3,y-2);
    }
    star(c,brass,x,-24,tick%6<2?3:2);
   }
  });
 }
 function debris(c,particles,scale){
  if(!particles.length)return;
  const alpha=c.globalAlpha;
  grid(c,0,0,Math.max(1,scale*2),k=>{
   const unit=k/Math.max(1,scale*2);
   for(const p of particles){
    const life=clamp(p.life/p.max);
    if(life<.18)continue;
    const x=round(p.x*unit),y=round(p.y*unit);
    c.globalAlpha=alpha*(life>.62?.84:life>.38?.56:.28);
    if(p.size>3.4&&life>.66){
     block(c,p.color,x-1,y,3,1);block(c,p.color,x,y-1,1,3);block(c,'#fff6d9',x,y);
    }else block(c,p.color,x,y,p.size>3?2:1,1);
   }
  });
 }
 return Object.freeze({fortitude,debris,clash,slash,ultimate,path,dust,heavy,guardianAura,rare,elite,combo,bolt,frost,charged,phase});
});
