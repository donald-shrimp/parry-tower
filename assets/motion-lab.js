/* Transport and inspection only. No game loop or save writer is loaded. */
(function(S,paint){
 'use strict';
 const $=id=>document.getElementById(id);
 const modes={A:'旧版',B:'キーポーズ','B+':'大上段','B改':'頭上待機',C:'骨格・IK',D:'ハイブリッド'};
 const panels={},tabs={},flags={},tune={...S.adopted};
 const opponent=$('enemy');
 const variants=ParryEncounters.bosses.filter(e=>e.sprite==='guardian').map(e=>e.id);
 const knightVariants=ParryEncounters.all.filter(e=>e.sprite==='knight').map(e=>e.id);
 const opponents=['guardian',...variants,...S.ids.filter(id=>id!=='guardian').flatMap(id=>id==='knight'?[id,...knightVariants]:[id])];
 for(const id of opponents)opponent.add(new Option(S.score({id}).enemy.name,id));
 const params=new URLSearchParams(location.search),requested=params.get('enemy');
 const compareReady=requested==='guardian'&&params.get('compare')==='ready';
 const compareStep=(requested==='knight'||knightVariants.includes(requested))&&params.get('compare')==='step';
 if(compareReady)$('sequence').value='chart';
 if(opponents.includes(requested))opponent.value=requested;
 const preferences=ParryPlayerSettings;
 let prefs=preferences.normalize();
 try{
  prefs=preferences.normalize(JSON.parse(localStorage.getItem(preferences.KEY)));
  const legacy=localStorage.getItem('parryTowerAudioOffset_v05');
  const offset=localStorage.getItem('parryTowerInputOffset_v1')??(legacy===null?null:Number(legacy)-100);
  if(offset!==null&&Number.isFinite(+offset))$('offset').value=Math.max(-180,Math.min(180,+offset));
 }catch{}
 let ready=false,mode=compareReady||compareStep?'compare':'B+',s,greatsword,revised,t=compareStep?-1040:-760,keys=[],index=0;
 let audio,playing=false,origin=0,base=0,raf=0,nodes=[],selectedHit=null;
 const speed=()=>parseFloat($('speed').value);
 const button=(parent,label,action)=>{
  const el=document.createElement('button');el.textContent=label;el.onclick=action;$(parent).append(el);return el;
 };
 const groups={compare:['B+','B改'],pair:['B','B+'],all:['A','B','C','D']};
 const scoreFor=key=>key==='B改'||key==='compare'?revised:key==='B+'||key==='pair'?greatsword:s;
 const poseMode=key=>groups[key]||key==='B+'||key==='B改'?'B':key;
 for(const [key,label] of Object.entries({compare:'待機比較',pair:'B / B+',all:'4方式',...modes})){
  const option=tabs[key]=button('modes',groups[key]?label:key,()=>{
   mode=key;
   $('slideOption').hidden=mode==='A'||!s.style.slide;
   for(const b of $('modes').children)b.setAttribute('aria-pressed',b===option);
   $('stage').classList.toggle('single',!groups[mode]);
   for(const [k,p] of Object.entries(panels)){
    const visible=groups[mode]?groups[mode].includes(k):mode===k;
    p.fig.hidden=tabs[k].hidden||!visible;
   }
   setMarks();render();
  });
  option.title=label;option.setAttribute('aria-pressed',key===mode);
  if(groups[key])continue;
  const fig=document.createElement('figure');
  fig.innerHTML='<canvas width="574" height="322"></canvas><figcaption><b>'+key+'</b><strong>'+label+'</strong><span></span></figcaption>';
  fig.hidden=key!==mode;
  $('stage').append(fig);
  const canvas=fig.querySelector('canvas');canvas.setAttribute('aria-label',label);
  panels[key]={fig,ctx:canvas.getContext('2d'),caption:fig.querySelector('span'),cost:0};
 }
 $('stage').classList.add('single');
 function checks(parent,items){
  for(const [id,label,initial=false] of items){
   const wrap=document.createElement('label'),box=document.createElement('input');
   box.type='checkbox';box.id=id;flags[id]=box.checked=initial;
   box.onchange=()=>{flags[id]=box.checked;render();};
   wrap.append(box,label);$(parent).append(wrap);
  }
 }
 checks('effects',[['fx','全エフェクト',true],['element','属性演出',true],['shake','画面揺れ',prefs.shake],['flash','フラッシュ',prefs.flash]]);
 checks('debug',[['bones','骨格'],['joints','関節'],['pivots','回転中心'],['mass','重心'],['path','武器の軌道'],
  ['grip','握り位置'],['feet','足の接地'],['contact','盾との接触'],['bounds','外接矩形'],['onion','前後の姿勢'],
  ['phase','フェーズ',true],['remain','着弾との差',true],['cost','描画負荷']]);
 const sliders={};
 for(const [id,[,min,max,step,label]] of Object.entries(S.schema)){
  const value=tune[id];
  const wrap=document.createElement('label'),slider=document.createElement('input'),out=document.createElement('output');
  Object.assign(slider,{type:'range',value,min,max,step});
  slider.oninput=()=>{tune[id]=+slider.value;out.value=slider.value;setMarks();render();};
  wrap.append(label,out,slider);$('sliders').append(wrap);out.value=value;
  sliders[id]={slider,out};
 }
 function apply(values){
  Object.assign(tune,values);
  for(const [k,{slider,out}] of Object.entries(sliders))slider.value=out.value=tune[k];
  setMarks();render();
 }
 $('reset').onclick=()=>{apply(S.adopted);$('feedback').textContent='初期値に戻しました';};
 $('save').onclick=()=>{
  const a=document.createElement('a'),data={format:'parry-tower.motion/1',values:tune};
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  a.download=s.enemy.id+'-motion.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
 };
 $('load').onclick=()=>$('file').click();
 $('file').onchange=async()=>{
  const file=$('file').files[0];if(!file)return;
  try{apply(S.read(JSON.parse(await file.text())));$('feedback').textContent='読込完了　'+file.name;}
  catch(err){$('feedback').textContent='読込失敗　'+err.message;}
  $('file').value='';
 };
 function configure(){
  const options={id:opponent.value,slide:$('slide').checked,sequence:$('sequence').value,result:$('result').value,elite:$('elite').checked,space:+$('space').value};
  for(const k of ['bpm','tempo','offset']){
   const el=$(k);el.value=Math.max(+el.min,Math.min(+el.max,Math.round(+el.value)));
   options[k]=+el.value;
  }
  s=S.score(options);
  greatsword=s.motionId==='guardian'?S.score({...options,greatsword:true}):null;
  revised=greatsword?S.score({...options,greatsword:true,highGuard:true})
   :s.motionId==='knight'?S.score({...options,knightStep:true}):null;
  $('bpmOut').value=s.effective+' BPM';
  $('seek').min=s.start;$('seek').max=s.end;
  $('ticks').replaceChildren();
  for(const hit of s.hits){
   const tick=document.createElement('i');tick.style.left=(hit-s.start)/(s.end-s.start)*100+'%';$('ticks').append(tick);
  }
  selectedHit=null;t=Math.max(s.start,Math.min(s.end,t));index=nearest();setMarks();restart();
 }
 function nearest(){
  return s.hits.reduce((n,h,i)=>Math.abs(h-t)<Math.abs(s.hits[n]-t)?i:n,0);
 }
 function setMarks(){
  keys=S.marks(scoreFor(mode),tune,index,poseMode(mode));
  $('keys').replaceChildren();
  if(s.hits.length>1)for(const [i,h] of s.hits.entries())button('keys',(i+1)+'撃',()=>seek(h));
  button('keys','待機',()=>seek(s.start));
  for(const k of keys){
   k.button=button('keys',k.name,()=>seek(k.t,index));k.button.title=Math.round(k.t-s.hits[index])+' ms';
  }
 }
 function render(){
  if(!ready)return;
  const current=selectedHit??nearest();
  if(index!==current){index=current;setMarks();}
  const f=S.timing(s,t),delta=t-s.hits[index];
  const diff=(delta>0?'+':'')+Math.round(delta)+' ms';
  $('time').value=flags.remain?diff:'';
  $('seek').value=t;
  const active=keys.filter(k=>k.t<=t).at(-1);
  for(const k of keys)k.button.classList.toggle('active',k===active);
  for(const [key,p] of Object.entries(panels)){
   if(p.fig.hidden)continue;
   const start=performance.now();
   const q=paint.render(p.ctx,scoreFor(key),t,tune,poseMode(key),flags);
   p.cost=p.cost*.86+(performance.now()-start)*.14;
   p.caption.textContent=[flags.phase&&q.phase,flags.cost&&p.cost.toFixed(2)+' ms'].filter(Boolean).join('　');
  }
  $('status').textContent=(index+1)+' / '+s.hits.length+' 撃　'+(flags.remain&&f.until<Infinity?'次の着弾まで '+Math.ceil(f.until)+' ms　':'')+
   (f.i?f.i+'撃目　'+(f.age<s.delay?'判定待ち':'確定　'+$('result').selectedOptions[0].text):'予告は 1.5 拍前')+
   (mode==='A'?'　旧版の調整値を使用':'');
 }
 function cancel(){
  cancelAnimationFrame(raf);
  for(const n of nodes)n.stop();
  nodes=[];
 }
 function schedule(){
  if(!$('click').checked)return;
  for(const [i,hit] of s.hits.entries()){
   const k=S.keys(s,tune,i,'D');
   for(const [time,hz] of [[hit,880],...(k.short?[]:[[hit-k.cue,330]])]){
    if(time<base)continue;
    const at=origin+(time-base)/1000/speed(),osc=audio.createOscillator(),gain=audio.createGain();
    osc.frequency.value=hz;gain.gain.setValueAtTime(.08,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.07);
    osc.connect(gain).connect(audio.destination);osc.start(at);osc.stop(at+.08);nodes.push(osc);
   }
  }
 }
 function tick(){
  if(!playing)return;
  t=base+(audio.currentTime-origin)*1000*speed();
  if(t>=s.end){
   if(!$('loop').checked){seek(s.end);return;}
   t=s.start+(t-s.start)%(s.end-s.start);restart();return;
  }
  render();raf=requestAnimationFrame(tick);
 }
 function restart(){
  cancel();render();
  if(playing){base=t;origin=audio.currentTime;schedule();raf=requestAnimationFrame(tick);}
 }
 function seek(value,hit=null){
  selectedHit=hit;
  playing=false;$('play').textContent='▶ 再生';t=Math.max(s.start,Math.min(s.end,value));restart();
 }
 $('play').onclick=async()=>{
  if(!ready)return;
  if(playing){seek(t);return;}
  audio??=new AudioContext();
  const ticket=loading;
  await audio.resume();
  if(ticket!==loading||!ready)return;
  if(t>=s.end)t=s.start;
  selectedHit=null;playing=true;$('play').textContent='Ⅱ 停止';restart();
 };
 $('prev').onclick=()=>seek(t-1000/60);
 $('next').onclick=()=>seek(t+1000/60);
 $('hit').onclick=()=>seek(s.hits[index]);
 $('seek').oninput=()=>seek(+$('seek').value);
 for(const id of ['sequence','bpm','result','offset','tempo','elite','space'])$(id).onchange=configure;
 $('slide').onchange=()=>{s.slide=$('slide').checked;if(revised)revised.slide=s.slide;render();};
 $('speed').onchange=$('click').onchange=restart;
 document.addEventListener('keydown',e=>{
  if(!ready||e.target.matches('input,select,summary')||e.altKey||e.ctrlKey||e.metaKey)return;
  const id={Space:'play',ArrowLeft:'prev',ArrowRight:'next'}[e.code];
  if(id){e.preventDefault();$(id).click();}
 });
 let loading=0,manualTempo=false;
 $('bpm').addEventListener('input',()=>{manualTempo=true;});
 async function selectEnemy(){
  const ticket=++loading;
  cancel();playing=false;ready=false;
  $('play').disabled=true;$('play').textContent='▶ 再生';
  if(!manualTempo)$('bpm').value=S.score({id:opponent.value}).effective;
  const full=opponent.value==='guardian',variant=variants.includes(opponent.value);
  $('element').parentElement.hidden=!variant;
  $('tuneTitle').textContent=variant?'モーション調整　B+・B改':full?'モーション調整　B・B+・B改・C・D':'モーション調整　B';
  const sharedKnight=knightVariants.includes(opponent.value),knight=opponent.value==='knight'||sharedKnight;
  groups.compare=knight?['B','B改']:['B+','B改'];
  tabs.compare.title=tabs.compare.textContent=knight?'新旧比較':'待機比較';
  const label=knight?'踏み込み斬り':modes['B改'];
  tabs['B改'].title=label;
  panels['B改'].fig.querySelector('strong').textContent=label;
  panels['B改'].ctx.canvas.setAttribute('aria-label',label);
  if(knight)$('tuneTitle').textContent='モーション調整　B・B改';
  tabs.compare.hidden=tabs['B改'].hidden=!full&&!variant&&!knight;
  tabs['B+'].hidden=!full&&!variant;
  tabs.pair.hidden=tabs.C.hidden=tabs.D.hidden=!full;
  tabs.A.hidden=tabs.all.hidden=variant||sharedKnight;
  tabs.B.hidden=variant;
  if(variant||knight&&mode!=='compare')mode='B改';
  if(full&&mode==='B')mode='B+';
  tabs.all.textContent=full?'4方式':'A / B 比較';
  if(tabs[mode].hidden)mode='B';
  configure();
  tabs[mode].click();
  $('status').textContent='採用済みの原画を読み込み中…';
  try{
   const [,h,e]=await Promise.all([ParryArtEdits.ready,ParryHeroPuppet.preload(),(ParryKnightPuppet.supports(s.enemy)?ParryKnightPuppet:ParryEnemyPuppet).preload(s.enemy)]);
   if(ticket!==loading)return;
   if(!h||!e)throw Error('画像の読み込みに失敗しました');
   ready=true;render();$('play').disabled=false;
  }catch(err){
   if(ticket===loading){$('status').textContent=err.message;console.error(err);}
  }
 }
 opponent.onchange=selectEnemy;
 selectEnemy();
})(MotionScore,MotionPaint);
