/* Pixel assets share the same relative URLs in the player, Dev, and file://. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.ParryPixelUI=api;
})(typeof window==='undefined'?globalThis:window,function(){
 'use strict';
 const base='./assets/pixel-ui/';
 const stages=['crypt','barracks','chapel','clock','forge','frost','astral','void'];
 const groundRow=141;

 function icon(kind,id){
  return '<img class="pixel-icon" src="'+base+'icons/'+kind+'/'+id+'.png" width="20" height="20" alt="">';
 }
 const ui=id=>icon('ui',id);
 // Skill pair names in the original catalog start with an emoji.
 const synergy=pair=>icon('synergy',pair.a+'-'+pair.b)+pair.name.slice(pair.name.indexOf(' ')+1);

 function createBackdrops(ImageType){
  const images=new Map();
  function load(index){
   if(!ImageType||!stages[index])return null;
   if(!images.has(index)){
    const image=new ImageType();
    image.src=base+'backgrounds/'+stages[index]+'.png';
    images.set(index,image);
   }
   return images.get(index);
  }
  function draw(ctx,index,width,height){
   const image=load(index);
   if(!image?.complete||!image.naturalWidth)return false;
   // Keep the platform aligned to the character renderer's 80% ground
   // and crop the sides on taller screens, keeping the stage's center visible.
   const scale=height*.8/groundRow;
   const sourceWidth=Math.min(image.naturalWidth,Math.round(width/scale));
   const left=Math.floor((image.naturalWidth-sourceWidth)/2);
   ctx.save();
   ctx.imageSmoothingEnabled=false;
   ctx.drawImage(image,left,0,sourceWidth,image.naturalHeight,0,0,width,Math.ceil(image.naturalHeight*scale));
   ctx.restore();
   return true;
  }
  return {load,draw};
 }
 return {icon,ui,synergy,createBackdrops,stages};
});
