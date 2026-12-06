'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const UI=require('../assets/pixel-ui');
const {SKILLS,SYNERGIES}=require('../assets/skills');
const {RELICS}=require('../assets/relics');
const {EVENTS,ITEMS}=require('../assets/events');
const {ROOMS}=require('../assets/routes');

const assets=path.join(__dirname,'../assets/pixel-ui');

function image(file,width,height,rgba=false){
 const png=fs.readFileSync(path.join(assets,file));
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a',file);
 assert.equal(png.readUInt32BE(16),width,file);
 assert.equal(png.readUInt32BE(20),height,file);
 if(rgba)assert.equal(png[25],6,file+' uses RGBA');
}

test('all game catalogs include crisp PNG icons and the title and eight stages include their backgrounds',()=>{
 const icons={
  skill:SKILLS.map(s=>s.id),relic:RELICS.map(r=>r.id),synergy:SYNERGIES.map(s=>s.a+'-'+s.b),
  route:Object.keys(ROOMS),event:EVENTS.map(e=>e.id),item:ITEMS.map(i=>i.id)
 };
 for(const [category,ids]of Object.entries(icons)){
  assert.deepEqual(fs.readdirSync(path.join(assets,'icons',category)).sort(),ids.map(id=>id+'.png').sort());
  for(const id of ids)image('icons/'+category+'/'+id+'.png',20,20,true);
 }
 const controls=fs.readdirSync(path.join(assets,'icons','ui'));
 assert.equal(controls.length,31);
 for(const file of controls)image('icons/ui/'+file,20,20,true);
 for(const name of ['title',...UI.stages])image('backgrounds/'+name+'.png',320,180);
});

test('background loading is lazy and drawing keeps the platform at the characters’ ground height',()=>{
 const created=[];
 class FakeImage{constructor(){created.push(this);}}
 const backgrounds=UI.createBackdrops(FakeImage),calls=[];
 const ctx={save(){},restore(){},drawImage(...args){calls.push(args);}};
 assert.equal(backgrounds.draw(ctx,4,390,500),false);
 assert.equal(created[0].src,'./assets/pixel-ui/backgrounds/forge.png');
 Object.assign(created[0],{complete:true,naturalWidth:320,naturalHeight:180});
 assert.equal(backgrounds.draw(ctx,4,390,500),true);
 assert.equal(backgrounds.draw(ctx,4,1120,530),true);
 assert.equal(backgrounds.draw(ctx,99,1120,530),false);
 assert.equal(created.length,1);
 assert.equal(ctx.imageSmoothingEnabled,false);
 for(const [,left,y,sw,sh,x,destY,width,height] of calls){
  assert.equal(y,0);assert.equal(x,0);assert.equal(destY,0);assert.equal(sh,180);
  assert.equal(left,Math.floor((320-sw)/2),'crops around the stage center');
  assert.ok(Math.abs(height*141/180-(width===390?400:424))<1,'matches the 80% ground line');
 }
});
