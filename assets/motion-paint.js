(function(root,S,M,E,H){
 'use strict';
 const {W,HEIGHT,Y,pt,add,sub,between,len}=M;
 const {mix,clamp}=S;
 // Split the two originals at the belt. Use the contact drawing for
 // both boots: the low ready blade hides part of the priest's knee.
 const belts={
  ironwarden:{
   ready:[[0,620],[572,620],[668,651],[800,603],[965,735],[1120,836],[1445,935]],
   hit:[[0,598],[570,598],[570,642],[625,642],[625,598],[725,612],[810,652],[918,596],[1060,710],[1220,818],[1445,902]]},
  dirgekeeper:{
   ready:[[0,985],[730,645],[746,722],[805,722],[814,642],[953,618],[1050,555],[1445,804]],
   hit:[[0,568],[699,568],[699,635],[764,635],[764,564],[958,561],[1050,521],[1445,810]]},
  timewarden:{
   ready:[[0,581],[639,581],[639,633],[695,633],[735,594],[1060,646],[1060,573],[1445,780]],
   hit:[[0,580],[622,580],[622,635],[679,635],[697,580],[1020,580],[1062,536],[1445,745]]}
 };
 function plates(model){
  const {ready,hit}=belts[model.id],strike=model.parts.strikePose.source;
  function clip(image,belt,edge){
   const out=document.createElement('canvas');
   out.width=image.width;out.height=image.height;
   const c=out.getContext('2d');
   c.beginPath();c.moveTo(0,edge);
   for(const [x,y] of belt)c.lineTo(x,y);
   c.lineTo(out.width,edge);c.closePath();c.clip();c.drawImage(image,0,0);
   return {image:out,crop:[0,0]};
  }
  model.parts.readyBody=clip(model.source,ready,0);
  model.parts.impactBody=clip(strike,hit,0);
  model.parts.legs=clip(strike,hit.map(([x,y])=>[x,Math.max(x<690?606:563,y-20)]),strike.height);
 }
 let models,revision;
 // The studio cuts away cloth hidden by a folded arm. Restore only the
 // covered region, sampling the same scarf, leather and trailing folds.
 function lining(model){
  const rogue=model.id==='rogue',body=model.parts.body;
  const fabric=document.createElement('canvas');
  fabric.width=model.width;fabric.height=model.height;
  const c=fabric.getContext('2d');
  const patch=(outline,source,dest)=>{
   c.save();c.beginPath();for(const p of outline)c.lineTo(...p);c.closePath();c.clip();
   c.drawImage(model.source,...source,...dest);c.restore();
  };
  if(rogue){
   patch([[650,305],[770,317],[784,384],[871,399],[975,461],[883,458],[911,525],[813,498],[847,552],[700,512]], [934,401,228,211],[650,305,325,249]);
   patch([[401,393],[568,336],[729,308],[777,396],[712,520],[547,508],[440,443]], [548,444,155,64],[400,305,380,217]);
   patch([[381,408],[452,339],[610,284],[715,312],[550,401],[441,445]], [450,288,163,106],[380,282,340,168]);
   c.beginPath();c.moveTo(0,0);c.lineTo(764,0);c.lineTo(757,351);c.lineTo(719,472);c.lineTo(1445,570);
   c.lineTo(1445,1088);c.lineTo(0,1088);c.closePath();c.clip();
  }else if(model.id==='duelist'){
   patch([[697,355],[832,365],[856,398],[947,435],[1018,425],[956,478],[1054,536],[958,515],[997,575],[866,525],[897,572],[769,492],[701,429]], [987,407,280,268],[691,352,367,235]);
   patch([[548,371],[672,337],[721,447],[692,545],[588,501],[541,438]], [658,456,68,75],[540,335,185,214]);
  }else{
   // Use the same hidden shoulder repairs as the production puppet.
   for(const {source,mask} of E.specs[model.id].repairs||[]){
    const xs=mask.map(p=>p[0]),ys=mask.map(p=>p[1]);
    const x=Math.min(...xs),y=Math.min(...ys);
    patch(mask,source,[x,y,Math.max(...xs)-x,Math.max(...ys)-y]);
   }
   if(model.id==='cantor'){
    patch([[464,247],[603,272],[727,252],[821,345],[835,445],[730,443],[635,386],[525,439]],
     [897,471,112,91],[457,244,385,210]);
   }else if(model.id==='clockwork'){
    patch([[915,314],[1114,288],[1155,318],[1150,424],[1030,493],[927,455]],
     [917,318,217,144],[911,280,253,217]);
   }else if(model.id==='sentinel'){
    patch([[495,300],[594,351],[592,544],[470,589]], [589,383,72,91],[464,291,141,311]);
    patch([[523,532],[720,488],[831,580],[722,586],[602,581],[507,590]],
     [507,488,324,102],[507,488,324,102]);
   }
  }
  c.drawImage(body.image,...body.crop.slice(0,2));
  model.parts.body={image:fabric,crop:[0,0]};
 }
 function prepare(enemy){
  if(revision===ParryArtEdits.revision&&models?.opponent===enemy.id)return;
  models={opponent:enemy.id,hero:H.editModel(),enemy:enemy.id==='knight'?ParryKnightPuppet.editModel():E.editModel(enemy)};
  // The studio masks leave a few outline pixels owned by the torso. Keep those
  // pixels with their moving cloth, and cover the shoulder hole from the same cape.
  function trimLayer(model,outline,key='body',source=false){
   const layer=model.parts[key],c=document.createElement('canvas');
   c.width=layer.image.width;c.height=layer.image.height;
   const ctx=c.getContext('2d');ctx.save();ctx.translate(-layer.crop[0],-layer.crop[1]);
   ctx.beginPath();for(const [x,y] of outline)ctx.lineTo(x,y);ctx.closePath();ctx.clip();
   if(model.id==='hero'){
    const cape=model.parts.cape;
    ctx.drawImage(cape.image,260-cape.crop[0],466-cape.crop[1],280,165,604,358,233,148);
   }
   if(source)ctx.drawImage(model.source,0,0);
   else ctx.drawImage(layer.image,...layer.crop.slice(0,2));
   ctx.restore();
   model.parts[key]={...layer,image:c};
  }
  trimLayer(models.hero,[[682,135],[1070,135],[1070,660],[680,660],[602,510],[602,344],[682,330]]);
  revision=ParryArtEdits.revision;
  if(enemy.id==='knight'){
   // The old shield rim crosses the waist cut. Keep it off both the
   // stationary leg and the moving torso. Recover the rust-coloured
   // pixels on the crossguard that the plume's colour mask took out.
   const knight=models.enemy;
   trimLayer(knight,[[397,214],[615,217],[684,323],[724,350],[718,407],[756,476],
    [876,581],[858,630],[445,630],[522,530],[451,491],[424,357]]);
   trimLayer(knight,[[380,620],[1445,620],[1445,1088],[0,1088],[0,864],[336,835]],'legs');
   trimLayer(knight,[[777,313],[806,287],[833,280],[850,248],[873,246],[849,209],[866,185],
    [895,185],[906,215],[1445,0],[1445,163],[956,282],[987,311],[965,349],[939,338],
    [919,301],[897,327],[905,439],[873,480],[799,478],[800,416],[842,337],[793,339]],'weapon',true);
   return;
  }
  if(enemy.id==='gem_slime'){
   const model=models.enemy,split=M.fighters.gem_slime.split;
   // Keep the sliver of cheek at the root from rotating with the raised lobe.
   trimLayer(model,[[0,0],[710,0],[710,620],[653,682],[635,model.height],[0,model.height]],'lobe');
   model.parts.base=model.parts.body;
   trimLayer(model,[[0,0],[model.width,0],[model.width,split+3],[0,split+3]]);
   trimLayer(model,[[0,split],[model.width,split],[model.width,model.height],[0,model.height]],'base');
   model.order=['lobe','base','body'];
   return;
  }
  if(belts[enemy.id])return plates(models.enemy);
  if(M.fighters[models.enemy.id]){
   // Reveal the sleeve concealed behind the dagger. The studio's foreground
   // mask owns most of these pixels when the arm is folded.
   const model=models.enemy;
   if(model.id==='clockwork'){
    // The sliding shaft disappears into the cylinder.
    model.order=['legs','offhand','body','gear','upper','lance','weapon'];
   }
   if(model.id==='sentinel'){
    // Drop the one-pixel traces of the shield left outside its studio mask.
    const legs=model.parts.legs;
    const c=document.createElement('canvas');c.width=legs.image.width;c.height=legs.image.height;
    const ctx=c.getContext('2d');ctx.translate(-legs.crop[0],-legs.crop[1]);
    ctx.beginPath();
    for(const [x,y] of [[549,547],[1445,547],[1445,1088],[0,1088],[0,996],[456,889],[500,786]])ctx.lineTo(x,y);
    ctx.closePath();ctx.clip();
    // Continue the front greave underneath the raised shield.
    ctx.drawImage(model.source,524,696,63,130,456,669,110,206);
    ctx.drawImage(legs.image,...legs.crop.slice(0,2));
    model.parts.legs={...legs,image:c};
    // Join the waist strip to the existing floating end of the sash.
    const sash=model.parts.cape,cloth=document.createElement('canvas');
    cloth.width=model.width;cloth.height=model.height;
    const ink=cloth.getContext('2d');ink.drawImage(sash.image,...sash.crop.slice(0,2));
    ink.beginPath();
    for(const [x,y] of [[787,544],[935,613],[1065,675],[1151,702],[1104,733],[982,690],[885,631]])ink.lineTo(x,y);
    ink.closePath();ink.clip();ink.drawImage(model.source,0,0);
    model.parts.cape={image:cloth,crop:[0,0]};
    trimLayer(model,[[383,78],[611,78],[719,233],[827,282],[854,550],[863,560],[390,560]]);
   }
   if(!E.specs[model.id].lobe)lining(model);
   if(model.id==='rogue'){
    const c=document.createElement('canvas');c.width=280;c.height=160;
    const ctx=c.getContext('2d');ctx.translate(-605,-240);
    ctx.beginPath();
    for(const [x,y] of [[628,303],[668,259],[795,252],[865,284],[869,344],[758,379],[661,365]])ctx.lineTo(x,y);
    ctx.closePath();ctx.clip();ctx.drawImage(model.source,0,0);
    model.parts.upper={image:c,crop:[605,240]};
   }
   return;
  }
  trimLayer(models.enemy,[[400,255],[591,255],[580,402],[688,479],[679,611],[380,622],[352,447],[400,390]]);
  const strike=models.enemy.parts.strikePose;
  models.enemy.parts.impactBody=strike;
  // Separate the grip from the chest for B+'s forward guard. Use the
  // untouched strike drawing at contact, down to the tip of the sword.
  models.enemy.parts.guardBlade=strike;
  trimLayer(models.enemy,[[0,465],[783,495],[791,457],[804,439],[832,445],[845,466],[849,503],[902,503],
   [930,519],[949,519],[962,498],[1005,496],[1020,518],[1070,519],[1120,546],
   [1070,572],[1020,567],[997,578],[953,574],[948,561],[909,559],[898,584],[858,578],
   [844,562],[846,638],[780,638],[780,569],[0,569]],'guardBlade');
  models.enemy.parts.breastplate=strike;
  trimLayer(models.enemy,[[610,110],[1120,110],[1120,480],[1012,526],[963,529],[935,513],
   [857,512],[798,491],[682,504],[610,435]],'breastplate');
  const parts=models.enemy.parts;
  parts.crossBody=parts.breastplate;
  trimLayer(models.enemy,[[605,110],[1120,110],[1120,422],[1082,464],[1040,460],[981,482],[941,524],[640,550]],'crossBody');
  // The lowered sword hides the belt in the strike drawing. Continue the
  // cuirass underneath the raised hands using its overhead projection.
  for(const key of ['breastplate','crossBody']){
   const layer=parts[key],ink=layer.image.getContext('2d');
   ink.save();ink.translate(-layer.crop[0],-layer.crop[1]);
   ink.globalCompositeOperation='destination-over';
   if(key==='crossBody'){
    const arm=parts.upper0;
    ink.drawImage(arm.image,915,353,161,159);
   }
   ink.drawImage(models.enemy.source,416,474,161,154,797,454,188,175);
   ink.restore();
  }
  parts.crossArm=parts.fore0;
  const c=document.createElement('canvas');c.width=strike.image.width;c.height=strike.image.height;
  const ctx=c.getContext('2d');
  ctx.translate(-strike.crop[0],-strike.crop[1]);
  ctx.beginPath();
  for(const [x,y] of [[632,110],[1030,110],[1012,353],[954,415],[945,498],[910,505],[866,492],[819,454],[735,420],[652,400]])ctx.lineTo(x,y);
  ctx.closePath();ctx.clip();ctx.drawImage(strike.image,...strike.crop.slice(0,2));
  models.enemy.parts.strikePose={...strike,image:c};
 }
 function line(c,points,color,width=1,fill=false){
  c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));
  if(fill){c.fillStyle=color;c.fill();}
  else{c.strokeStyle=color;c.lineWidth=width;c.stroke();}
 }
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
 function place(c,layer,p){
  c.save();c.translate(p.at.x,p.at.y);c.rotate(p.angle);c.scale(p.scale*(p.sx??1),p.scale*(p.sy??1));
  c.drawImage(layer.image,layer.crop[0]-p.pivot[0],layer.crop[1]-p.pivot[1]);c.restore();
 }
 // Two bands meet at a shared knee line. Only the leading boot leaves its anchor.
 function legs(c,model,q){
  const layer=model.parts.legs,u=q.scale,hip=q.restHip;
  const pivot=q.legPivot||(model.id==='hero'?H.PIVOTS.waist:E.specs.guardian.waist);
  const base=add(hip,pt((layer.crop[0]-pivot[0])*u,(layer.crop[1]-pivot[1])*u));
  const bend=sub(q.waist,hip),knee=hip.y+(Y-hip.y)*.48;
  const mid=pt(bend.x*.65+(model.id==='hero'?1:-1)*Math.max(0,bend.y)*.52,bend.y*.48);
  function band(top,bottom,a,b,left,right){
   const dx=(b.x-a.x)/(bottom-top),dy=(b.y-a.y)/(bottom-top);
   c.save();c.transform(1,0,dx,1+dy,a.x-dx*top,a.y-dy*top);
   c.beginPath();c.rect(left,top-.6,right-left,bottom-top+1.2);c.clip();
   c.drawImage(layer.image,base.x,base.y,layer.image.width*u,layer.image.height*u);c.restore();
  }
  band(hip.y-(q.legPivot?8:2),knee,bend,mid,0,W);
  for(let i=0;i<2;i++){
   const foot=sub(q.feet[i],q.restFeet[i]),left=i===0?0:hip.x;
   if(i===0&&model.id==='guardian'&&!q.soles)foot.y+=8;
   if(q.soles)foot.y+=Y-base.y-(q.soles[i][1]-layer.crop[1])*u;
   const right=i===0?hip.x:W;
   if(q.soles){
    const ankle=Y-14;
    band(knee,ankle,mid,foot,left,right);
    band(ankle,Y+3,foot,foot,left,right);
   }else band(knee,Y,mid,foot,left,right);
  }
 }
 function character(c,which,q){
  const model=models[which],layers=q.layers;
  if(M.fighters[model.id]){
   for(const id of model.order){
    if(id==='legs')legs(c,model,q);
    else place(c,model.parts[id],layers[id]);
   }
   return;
  }
  if(q.legPivot){
   legs(c,model,q);
   const id=layers.readyBody?'readyBody':'impactBody',p=layers[id];
   const image=model.parts[id].image,split=1090;
   c.save();c.translate(p.at.x,p.at.y);c.rotate(p.angle);c.scale(p.scale,p.scale);
   c.translate(-p.pivot[0],-p.pivot[1]);
   c.drawImage(image,0,0,split,image.height,0,0,split,image.height);
   // Shear only the trailing cloth, keeping its leading edge sewn to the body.
   c.translate(split,0);c.transform(1,q.hem/((image.width-split)*p.scale),0,1,0,0);
   c.drawImage(image,split,0,image.width-split,image.height,0,0,image.width-split,image.height);
   c.restore();return;
  }
  const order=layers.crossArm?['cape','legs','crossBody','crossArm','guardBlade']
   :layers.guardBlade?['cape','legs','breastplate','guardBlade']
   :q.high?['cape','legs','upper1','body','fore1','upper0','fore0','weapon']
   :layers.impactBody?['cape','legs','impactBody']
   :layers.strikePose?['cape','legs','body','strikePose','upper1','fore1','upper0','fore0','weapon']:model.order;
  for(const id of order){
   if(id==='legs')legs(c,model,q);
   else if(layers[id])place(c,model.parts[id],layers[id]);
  }
 }
 function draw(c,q,fx,only){
  if(q.draw)return q.draw(c,fx,only);
  for(const name of ['hero','enemy'])if(!only||only===name)character(c,name,q[name]);
 }
 function shadow(c,a){
  const planted=a.feet.length===2;
  const p=planted?between(...a.feet,.5):a.waist;
  const radius=planted?len(sub(...a.feet))*.59:34;
  const lift=a.layers?.lobe?a.footLift:0;
  c.fillStyle='#04091a99';c.beginPath();c.ellipse(p.x,Y+1,radius*(1-lift/200),4,0,0,7);c.fill();
 }
 // Join successive *drawn* keys along the change in blade direction.
 // This arc only paints the smear. No intermediate limbs are rendered.
 function slash(c,a,b,u){
  const left=sub(a.tip,a.hand),right=sub(b.tip,b.hand),angle=M.dir(left);
  const delta=M.dir(right)-angle,turn=Math.atan2(Math.sin(delta),Math.cos(delta));
  const rim=[],inner=[],glint=[];
  for(let i=0;i<=16;i++){
   const t=i/16,h=between(a.hand,b.hand,t);
   const r=mix(len(left),len(right),t),ray=M.rot(pt(r,0),angle+t*turn);
   const tip=add(h,ray),width=(.055+.12*Math.abs(turn))*Math.sin(Math.PI*t)+.02*t;
   rim.push(tip);inner.push(between(tip,h,width));
   glint.push(between(tip,h,.036*Math.sin(Math.PI*t)));
  }
  c.save();c.globalAlpha*=u;
  line(c,[...rim,...inner.reverse()],'#ffc064',1,true);
  line(c,glint,'#ffe19e',2);
  line(c,rim,'#fffada',1.3);c.restore();
 }
 function ribbon(c,frames,which,smear,keyed=false){
  const f=frames.map(r=>r[which]),ink=which==='enemy'?'#ffc773':'#91ddff';
  for(let i=1;i<f.length;i++){
   const a=f[i-1],b=f[i],d=len(sub(a.tip,b.tip));
   if(d<1)continue;
   const u=i/(f.length-1),prev=(i-1)/(f.length-1);
   if(keyed){if(d>8)slash(c,a,b,u);continue;}
   c.save();c.globalAlpha*=Math.min(.62,d/22)*u;
   const edge=r=>1-(smear?.49:.27)*Math.sin(r*Math.PI*.62);
   line(c,[between(a.hand,a.tip,edge(prev)),a.tip,b.tip,between(b.hand,b.tip,edge(u))],ink,1,true);
   line(c,[a.tip,b.tip],'#fff6cc',smear?2:1);
   if(smear)line(c,[between(a.hand,a.tip,.93-prev*.15),between(b.hand,b.tip,.93-u*.15)],'#fff5e7',1.6);
   c.restore();
  }
 }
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
 root.MotionPaint={render,bounds};
})(globalThis,MotionScore,MotionPoses,ParryEnemyPuppet,ParryHeroPuppet);
