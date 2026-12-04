import {createIcons, House, Bookmark, SunMoon, LayoutGrid, ShoppingBag, Image, Images, DoorOpen,
  Pencil, Camera, Move, Armchair, Wallet, Focus, Plus, Upload, Search, LampFloor, ShelvingUnit,
  Package, RotateCw, Trash2} from 'lucide';
import './theme.js';
import './style.css';
import {catalog,demoRoom,demoItems,decor} from './catalog.js';
import {createScene} from './scene.js';
import {check,clearance,descendants,elevation,footprint,suggestedPosition,addedCost,supportArea,surfaces,transformItem} from './layout.js';
import {assetPath,modelFor,openGlb} from './models.js';
import {calibratePhoto,sampleCamera} from './photoCamera.js';
import {realCases,realProducts,caseCalibration,caseLayout} from './realCases.js';
import {knownProduct,prepareProductImage} from './productImage.js';
import {imageRefineDialog} from './imageRefine.js';

const $=id=>document.getElementById(id);
const all=s=>[...document.querySelectorAll(s)];
const money=c=>c==null?'价格待核对':new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY',maximumFractionDigits:2,minimumFractionDigits:c%100?2:0}).format(c/100);
const dimensions=i=>[i.w,i.d,i.h].join(' × ')+' cm';
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID();
const storageKey="baihaojia-3d-v1";
let saved={};
try{saved=JSON.parse(localStorage.getItem(storageKey)||'{}');}catch{}
const state={
  room:{...demoRoom,...saved.room}, items:saved.items??structuredClone(demoItems),
  added:saved.added??[], sample:saved.sample??true,
  mode:'try', selected:null, nav:'room', view:saved.sample===false?'3d':'photo', budget:saved.budget??50000, goal:saved.goal??'storage',
  calibrations:saved.calibrations??{}
};
let stagingText='',thumbnails=[],activePhoto=0,scene,noticeTimer;
let calibrationDraft=null,roomScan=null,modelTarget=null;
const roomModels=new Map();
const photoProducts=new Map();
let activeCase=null, personalRoom=null, beforeCase=false, pointing=false, detailCase=false;
let exerciseStarted=false;
const applicationCases=[
  {mode:'rearrange',title:'已有物品重新布置',description:'把现有物件挪到合适的位置，看看能省下哪些新购。'},
  {mode:'try',title:'购买前试摆',description:'把商品放到床头、柜顶或隔层，先核对尺寸再决定。'},
  {mode:'budget',title:'低预算改造',description:'留下能继续用的物件，优先补一件符合预算的装饰。'}
];
const demoPhoto={url:assetPath('sample-room.jpg'),calibration:sampleCamera(),width:1350,height:900};
const assets=()=>[...catalog,...realProducts,...state.added];
const productPhoto=p=>photoProducts.get(p.productId??p.id)??(p.image?assetPath(p.image):'');
const iconSet={House,Bookmark,SunMoon,LayoutGrid,ShoppingBag,Image,Images,DoorOpen,Pencil,Camera,Move,Armchair,Wallet,Focus,Plus,Upload,Search,LampFloor,ShelvingUnit,Package,RotateCw,Trash2};
const icons=()=>createIcons({icons:iconSet});
const currentItem=()=>state.items.find(i=>i.id===state.selected);
const openRefine=imageRefineDialog({
  selectedImage:()=>{const item=currentItem();return item?productPhoto(item):null;},
  capture:async()=>{
    const photograph=$('stage-image');
    await photograph.decode();
    const mask=$('stage-occlusion');
    if(!mask.hidden)await mask.decode();
    const [original,preview]=await Promise.all([
      fetch(photograph.src).then(response=>response.blob()),
      scene.snapshot(photograph,mask.hidden?null:mask)
    ]);
    return {original,preview,aspect:photograph.naturalWidth/photograph.naturalHeight};
  }
});
const setPressed=(selector,key,value)=>all(selector).forEach(b=>b.setAttribute('aria-pressed',b.dataset[key]===value));
function notice(message){
  $('notice').textContent=message;$('notice').hidden=false;
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,4300);
}
function save(quiet=false){
  const {room,items,sample,budget,goal}=personalRoom??state;
  const {added,calibrations}=state;
  try{
    localStorage.setItem(storageKey,JSON.stringify({room,items,added,sample,budget,goal,calibrations}));
    if(!quiet)notice(activeCase?'当前是案例试摆，可以导出效果图。自己的房间方案已保留。':'方案已保存在当前浏览器');
  }catch{notice('当前浏览器无法保存方案');}
}
async function storedAsset(key, value) {
  const db=await photoStorage();
  try {
    return await new Promise((resolve,reject)=>{
      const reading=value===undefined;
      const tx=db.transaction('photos',reading?'readonly':'readwrite');
      const store=tx.objectStore('photos');
      const request=reading ? store.get(key) : value===null ? store.delete(key) : store.put(value,key);
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=tx.onerror=()=>reject(tx.error);
    });
  } finally {db.close();}
}
function photoStorage(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('baihaojia-room-photos',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('photos');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function persistPhotos(){
  try{
    const db=await photoStorage(), tx=db.transaction('photos','readwrite');
    tx.oncomplete=()=>db.close();
    tx.onabort=tx.onerror=()=>{db.close();notice('照片可继续预览，浏览器未保存成功。');};
    tx.objectStore('photos').put(thumbnails.map(({id,blob})=>({id,blob})),'active');
  }catch{notice('照片可继续预览，浏览器未保存成功。');}
}
async function restorePhotos(){
  try{
    const db=await photoStorage(),tx=db.transaction('photos'),request=tx.objectStore('photos').get('active');
    tx.oncomplete=()=>db.close();
    request.onsuccess=()=>{
      if(thumbnails.length||!Array.isArray(request.result))return;
      thumbnails=request.result.map(entry=>{
        const blob=entry.blob??entry;
        return {id:entry.id??uid(),blob,url:URL.createObjectURL(blob)};
      });
      if(state.nav==='photo')renderPhotos();
    };
  }catch{}
}
function openPage(name){
  if(name==='photo'&&activeCase)switchCase('mine',false);
  state.nav=name;
  for(const page of ['room','gallery','catalog','photo'])$(page+'-page').hidden=page!==name;
  setPressed('.sidebar [data-nav]','nav',name);
  if(name==='catalog')renderCatalog();
  if(name==='gallery')renderGallery();
  if(name==='photo')renderPhotos();
  if(name==='room')requestAnimationFrame(()=>{scene?.resize();renderRoom();});
  icons();
}
function renderCases() {
  $('real-cases').innerHTML=`<button data-case="mine" aria-pressed="${!activeCase}"><span class="case-label">我的方案</span></button>`
    +realCases.map(example=>`<button data-case="${example.id}" aria-pressed="${activeCase?.id===example.id}">
      <img src="${assetPath('cases/'+example.id+(example.story?'-cover':'')+'.jpg')}" alt="">
      <span class="case-label">${example.name}<small>${example.task}</small></span></button>`).join('');
}
function renderGallery() {
  const card=example=>{
    const picks=example.placements.map(([sku])=>realProducts.find(p=>p.id==='ikea-'+sku));
    const cover=example.story?'cases/'+example.id+'-cover.jpg':'cases/'+example.id+'.jpg';
    return `<article class="gallery-card">
      <button class="gallery-cover" type="button" data-gallery-case="${example.id}" aria-label="试摆${safe(example.name)}">
        <img src="${assetPath(cover)}" alt="${safe(example.name)}" loading="lazy">
      </button>
      <div class="gallery-card-body">
        <h2>${safe(example.name)}</h2>
        <p>${safe(example.story??example.task)}</p>
        <div class="gallery-items">
          ${picks.map(p=>`<a href="${safe(p.source)}" target="_blank" rel="noopener noreferrer" title="${safe(p.name)}">
              <img src="${assetPath(p.image)}" alt="${safe(p.name)}">
            </a>`).join('')}
        </div>
        <button type="button" data-gallery-case="${example.id}">打开试摆</button>
      </div>
    </article>`;
  };
  $('gallery-featured').innerHTML=applicationCases.map(({mode,title,description})=>
    `<section data-application="${mode}"><header><h2>${title}</h2><p>${description}</p></header>
      <div class="gallery-grid">${realCases.filter(example=>example.mode===mode).map(card).join('')}</div></section>`).join('');
}
function switchCase(id, open=true) {
  const example=realCases.find(c=>c.id===id);
  if(example?.id===activeCase?.id) {
    if(open)openPage('room');
    return;
  }
  pointing=false;beforeCase=false;detailCase=Boolean(example?.defaultDetail);exerciseStarted=false;calibrationDraft=null;
  if(!personalRoom) {
    personalRoom=Object.fromEntries(['room','items','sample','view','mode','budget','goal','selected'].map(key=>[key,state[key]]));
    scene?.setScan(null);
  }
  if(example) {
    const {items,room,calibration}=caseLayout(example);
    const file='cases/'+example.id;
    activeCase={...example,photo:{url:assetPath(file+'.jpg'),calibration,
      mask:example.mask?assetPath(file+'-mask.png'):null}};
    Object.assign(state,{items,room,sample:false,view:'photo',mode:example.mode,selected:null,
      budget:example.budget??50000,goal:example.goal??'storage'});
  }else{
    Object.assign(state,personalRoom);
    activeCase=null;personalRoom=null;
  }
  stagingText='';
  scene?.setupRoom(state.room);
  if(!activeCase&&roomScan)scene?.setScan(roomScan.mesh,roomScan.options);
  const url=new URL(location.href);
  if(example){url.searchParams.delete('page');url.searchParams.set('case',example.id);}
  else url.searchParams.delete('case');
  history.replaceState(null,'',url);
  renderCases();
  if(open)openPage('room');
}
function setMode(mode){
  state.mode=mode;
  exerciseStarted=false;
  stagingText='';
  renderRoom();
}
function renderCatalog(){
  const providers=[...new Set(assets().map(i=>i.platform))];
  const selectedSource=$('platform').value;
  $('platform').replaceChildren(new Option('全部来源',''),...providers.map(p=>new Option(p,p)));
  if(providers.includes(selectedSource))$('platform').value=selectedSource;
  const search=$('query').value.trim().toLowerCase();
  const chosen=assets().filter(p=>(!selectedSource||p.platform===selectedSource)
    && (!search||[p.name,p.sku,p.variant,p.platform].some(v=>v.toLowerCase().includes(search))));
  $('catalog-count').textContent=assets().length;
  $('catalog').innerHTML=chosen.map(productCard).join('')||'<p>没有符合条件的商品。</p>';
  const featured=activeCase?.story?
    [...new Set(activeCase.placements.map(([sku])=>sku))].map(sku=>realProducts.find(p=>p.id==='ikea-'+sku)):activeCase?.bedding?
    ['ikea-00540664','ikea-80603073','ikea-20508074','ikea-60532604'].map(id=>realProducts.find(p=>p.id===id)):
    activeCase?realProducts:realProducts.slice(0,4);
  $('quick-catalog').innerHTML=featured.map(productCard).join('');
  icons();
}
function productCard(p){
  const art=p.kind==='lamp'?'lamp-floor':['kallax','shoe','narrow'].includes(p.kind)?'shelving-unit':'package';
  const placed=state.items.some(i=>i.productId===p.id);
  const picture=productPhoto(p);
  return `<article class="card product"><div class="art">${picture?`<img src="${safe(picture)}" alt="${safe(p.name)} 商品图">`:`<i data-lucide="${art}" aria-hidden="true"></i>`}</div>
    <div class="product-body"><h3>${safe(p.name)}</h3><p class="small">${safe(p.variant)}</p>
    <div class="tags"><span class="tag">${safe(p.platform)}</span><span class="tag">${safe(p.basis)}</span></div>
    <p>${dimensions(p)}</p><p class="small">${safe(p.sku)} · ${safe(p.date)}</p>
    <div class="product-actions"><strong>${money(p.cents)}</strong><button data-product="${safe(p.id)}">${placed?'查看摆放':'试摆'}</button></div>
    <div class="row">${p.source?`<a href="${safe(p.source)}" target="_blank" rel="noopener noreferrer">规格与价格来源</a>`:''}
    ${p.listing?`<a href="${safe(p.listing)}" target="_blank" rel="noopener noreferrer">商品页</a>`:''}</div></div></article>`;
}
function renderRoom(){
  $('room-size').textContent=`${state.room.w} × ${state.room.d} cm`;
  $('scene-label').textContent=activeCase?`${activeCase.name} · 实拍房间 · 案例布局尺寸为估计值`:
    `${state.sample?'示例卧室':'我的房间'} · ${state.room.w} × ${state.room.d} cm · 按比例示意`;
  setPressed('[data-mode]','mode',state.mode);
  const labels={
    try:['挑一个商品试摆','选择收藏商品，移动到合适位置，核对空间。','选商品'],
    rearrange:['用现有家具重新布置','调整可移动家具的位置，保留锁定物品。','整理有冲突的家具'],
    budget:['在预算内补齐所需','从收藏商品里选能摆下的补充项。','试摆预算内商品']
  };
  const [title,copy,action]=labels[state.mode];
  const exercise=activeCase?.mode===state.mode?activeCase.exercise:null;
  $('task-title').textContent=title;$('task-copy').textContent=exercise?.copy??copy;
  $('task-action').textContent=exercise&&!exerciseStarted?exercise.action:action;
  renderFitComparison(exercise);
  $('budget-panel').hidden=state.mode!=='budget';
  $('budget').value=state.budget/100;$('goal').value=state.goal;
  renderSelection();
  $('placed').innerHTML=state.items.map(i=>`<button data-item="${safe(i.id)}" aria-pressed="${i.id===state.selected}"><span class="swatch" style="background:${i.color}"></span>${safe(i.name)}${i.locked?' · 已锁定':''}${i.owned?'':' · '+money(i.cents)}</button>`).join('')||'<p class="small">可先把已有家具加进房间。</p>';
  renderStatus();
  renderView();
  renderCatalog();
}
function renderSelection(){
  const i=currentItem();
  if(!i){$('selection').innerHTML='<p class="small">点选一件家具，调整位置和方向。</p>';return;}
  const base=elevation(i,state.items);
  const blocked=descendants(i.id,state.items);
  const supports=state.items.filter(p=>p.id!==i.id&&!blocked.has(p.id)).flatMap(p=>surfaces(p).map(s=>
    `<option value="${safe(p.id)}:${s.key}" ${p.id===i.supportId&&s.key===i.surface?'selected':''}>${safe(p.name)} · ${s.label}</option>`));
  $('selection').innerHTML=`<h3>${safe(i.name)}</h3><p class="small">${dimensions(i)} · ${i.owned?(i.kind==='decor'?'自选摆件':'已有家具'):money(i.cents)}</p>
  <div class="positions"><label>离左墙（中心 cm）<input id="position-x" type="number" step="any" value="${i.x}" ${i.locked?'disabled':''}></label>
  <label>离后墙（中心 cm）<input id="position-z" type="number" step="any" value="${i.z}" ${i.locked?'disabled':''}></label>
  <label>摆放位置<select id="support-select" ${i.locked?'disabled':''}><option value="">地面／自定高度</option>${supports.join('')}</select></label>
  <label>底部离地（cm）<input id="position-y" type="number" min="0" max="${state.room.h}" step="any" value="${base}" ${i.locked||i.supportId?'disabled':''}></label></div>
  <div class="row"><button id="rotate" ${i.locked?'disabled':''}><i data-lucide="rotate-cw"></i> 旋转</button>
  ${i.owned?`<button id="lock">${i.locked?'解锁':'锁定'}</button><button id="edit-item">尺寸</button>`:''}
  <button id="remove" aria-label="移出场景"><i data-lucide="trash-2"></i></button></div>
  <div class="model-controls"><button id="import-item-model">使用物品 GLB</button><span class="small">${roomModels.has(i.id)?'已导入模型':i.form?'依据商品图重建的三维模型':productPhoto(i)?'商品原图 · 实景视角':modelFor(i)?'开源外观模型':'按尺寸建模'}</span>
  ${i.form==='glass-ring'?`<button id="toggle-lamp" aria-pressed="${Boolean(i.lit)}">${i.lit?'关灯':'开灯'}</button>`:''}
  ${!i.locked&&state.view==='photo'?`<button id="point-place">在照片上点放</button>`:''}
  ${i.owned&&(thumbnails.length||roomScan)?`<label class="row"><input id="overlay-model" type="checkbox" ${i.showOnPhoto?'checked':''}> 在实景中叠加此模型</label>`:''}</div>
  ${i.source?`<p class="small" style="margin-top:8px">${safe(i.note)} <a href="${safe(i.source)}" target="_blank" rel="noopener noreferrer">来源</a></p>`:''}`;
}
function renderStatus(){
  const status=$('verdict');
  const checked=state.items.flatMap(i=>check(i,state.room,state.items).map(reason=>({item:i,reason})));
  const structural=checked.filter(x=>!x.reason.endsWith('重叠'));
  const overlap=checked.filter(x=>x.reason.endsWith('重叠'));
  const conflict=[...structural,...overlap].map(({item,reason})=>item.name+'：'+reason);
  const allCost=addedCost(state.items);
  const exceeds=state.mode==='budget'&&allCost>state.budget;
  status.textContent=conflict[0]||(exceeds?'超过预算 '+money(allCost-state.budget):stagingText)||'已检查边界、占地和门前预留区';
  status.dataset.error=Boolean(conflict.length||exceeds);
  $('total').textContent=money(allCost);
  $('cost-note').textContent=state.items.some(i=>!i.owned&&i.cents==null)?'合计仅含已核对价格的商品。':
    state.mode==='budget'?`预算 ${money(state.budget)}。运费、安装与配件另核对。`:'运费、安装与另购配件以来源页为准';
}
function renderView(){
  const plan=state.view==='plan'||!scene;
  const photo=!plan&&state.view==='photo';
  const upload=thumbnails[activePhoto];
  const examplePhoto=detailCase&&activeCase?.detail?
    {...activeCase.photo,url:assetPath('cases/'+activeCase.id+'-detail.jpg'),calibration:caseCalibration(activeCase,true)}:activeCase?.photo;
  const source=examplePhoto??(upload ? {...upload,calibration:state.calibrations[upload.id]} : state.sample ? demoPhoto : null);
  const usePhoto=photo&&source;
  const compositing=Boolean(usePhoto&&source.calibration&&!calibrationDraft);
  $('plan').hidden=!plan;
  $('stage-photo').hidden=!usePhoto;
  $('scene').dataset.calibrating=Boolean(calibrationDraft);
  $('scene').dataset.pointing=pointing;
  const occlusion=$('stage-occlusion');
  occlusion.hidden=!(usePhoto&&source.mask&&!beforeCase&&compositing);
  if(!occlusion.hidden&&occlusion.getAttribute('src')!==source.mask)occlusion.src=source.mask;
  if(usePhoto) {
    const image=$('stage-image');
    if(image.getAttribute('src')!==source.url) image.src=source.url;
    const aspect=source.calibration?.aspect || (image.naturalWidth/image.naturalHeight) || 1.5;
    fitStageImage(aspect);
    $('stage-points').innerHTML=(calibrationDraft?.points??[]).map(([x,y],i)=>
      `<span class="calibration-point" style="left:${x*100}%;top:${y*100}%">${i+1}</span>`).join('');
  }
  if(scene){
    $('scene').querySelector('canvas').hidden=plan||Boolean(photo&&(!compositing||beforeCase));
    scene.configureBackground(usePhoto?{calibration:compositing?source.calibration:null,aspect:source.calibration?.aspect,
      showExisting:!upload&&!activeCase,tint:activeCase?.tint,bedding:activeCase?.bedding,background:source.url,
      environment:activeCase?.environment,windowSide:activeCase?.windowSide}:null);
    scene.sync(state.items,state.selected);
  }
  setPressed('[data-view]','view',plan?'plan':state.view);
  $('stage-title').textContent=plan?'房间俯视':photo?(activeCase?.name??(upload?'我的照片试摆':'示例实拍试摆')):!activeCase&&roomScan?'房间扫描试摆':'房间试摆';
  $('stage-hint').textContent=plan?'俯视为地面投影，物品高度和承托面见右侧':
    pointing?'点照片中物品底部应落下的位置':
    calibrationDraft?`在照片中点选地面矩形：${['后左','后右','前右','前左'][calibrationDraft.points.length]??'完成'}`:
    photo?(activeCase?(beforeCase?'原始房间照片':'原房间保留 · 可以拖动试摆商品'):(compositing?(upload?'实拍背景 · 拖动物品调整位置':'实拍空房 · 示例尺寸 · 拖动物品试摆'):'添加照片并校准地面后开始试摆')):
    '拖动物品摆放，拖动空白旋转视角';
  $('calibrate-photo').hidden=!photo||Boolean(activeCase);
  $('calibrate-photo').textContent=calibrationDraft?'取消校准':upload?(source.calibration?'重新校准':'校准照片'):'添加自己的照片';
  $('reset-view').hidden=plan||photo;
  $('toggle-before').hidden=!photo||!compositing||!activeCase;
  $('toggle-before').textContent=beforeCase?'查看摆放后':'查看摆放前';
  $('toggle-detail').hidden=!photo||!activeCase?.detail;
  $('toggle-detail').textContent=detailCase?'查看全景':activeCase?.bedding?'床面近景':'看摆件近景';
  $('download-scene').hidden=!scene||plan||Boolean(photo&&!compositing);
  $('refine-scene').hidden=!compositing||beforeCase;
  if(plan)renderPlan();
}
function fitStageImage(aspect) {
  const frame=$('stage-frame'),host=$('scene');
  const width=Math.min(host.clientWidth,host.clientHeight*aspect);
  frame.style.width=width+'px';
  frame.style.height=width/aspect+'px';
  const occlusion=$('stage-occlusion');
  Object.assign(occlusion.style,{width:width+'px',height:width/aspect+'px',
    left:(host.clientWidth-width)/2+'px',top:(host.clientHeight-width/aspect)/2+'px'});
}
function beginPhotoCalibration(){
  const photo=thumbnails[activePhoto];
  if(!photo){openPage('photo');$('photo-input').click();return;}
  if(calibrationDraft){calibrationDraft=null;renderView();return;}
  calibrationDraft={id:photo.id,points:[]};renderView();
}
$('stage-image').addEventListener('load',()=>{
  if(state.view==='photo')renderView();
});
$('stage-image').addEventListener('click',e=>{
  if(!calibrationDraft||calibrationDraft.points.length===4)return;
  const image=e.currentTarget,rect=image.getBoundingClientRect();
  calibrationDraft.points.push([(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height]);
  renderView();
  if(calibrationDraft.points.length!==4)return;
  const draft=calibrationDraft;
  const aspect=image.naturalWidth/image.naturalHeight;
  dialog('地面矩形的实测位置',
    `<p class="small">例如沿两面墙的方向，在地上量出一个 100 × 100 cm 的矩形。起点是刚才点选的后左角。</p>
    <div class="fields">${field('矩形宽（cm）','w',100)}${field('矩形深（cm）','d',100)}
    ${field('起点距左墙（cm）','x',0,{min:0})}${field('起点距后墙（cm）','z',0,{min:0})}</div>`,fd=>{
      const patch=Object.fromEntries(['x','z','w','d'].map(k=>[k,+fd.get(k)]));
      if(patch.x+patch.w>state.room.w||patch.z+patch.d>state.room.d)throw Error('地面矩形必须位于已填写的房间范围内。');
      state.calibrations[draft.id]=calibratePhoto(draft.points,patch,aspect);
      calibrationDraft=null;
      save(true);renderView();
    });
  $('form-dialog').addEventListener('close',()=>{
    if(calibrationDraft===draft){calibrationDraft=null;renderView();}
  },{once:true});
});
function renderPlan(){
  const host=$('plan'),{w,d}=state.room;
  const scale=Math.min((host.clientWidth-42)/w,(host.clientHeight-38)/d);
  if(scale<=0)return;
  const place=(x,z,w,d)=>'left:'+x*scale+'px;top:'+z*scale+'px;width:'+w*scale+'px;height:'+d*scale+'px';
  const door=clearance(state.room);
  host.innerHTML=`<div id="plan-inner" style="width:${w*scale+4}px;height:${d*scale+4}px" data-scale="${scale}">
  <div class="door" title="开门预留" style="${place(door.x-door.w/2,door.z-door.d/2,door.w,door.d)}"></div>
  ${[...state.items].sort((a,b)=>elevation(a,state.items)-elevation(b,state.items)).map(i=>{
    const f=footprint(i);
    return `<button class="floor-item" data-item="${safe(i.id)}" aria-pressed="${state.selected===i.id}" data-bad="${check(i,state.room,state.items).length>0}" style="${place(i.x-f.w/2,i.z-f.d/2,f.w,f.d)};background:${i.color}" title="${safe(i.name)} · 离地 ${elevation(i,state.items)} cm">${safe(i.name)}</button>`;
  }).join('')}</div>`;
}
function renderPhotos(){
  const p=thumbnails[activePhoto];
  $('photos').innerHTML=p?`<div class="photo-frame"><img src="${p.url}" alt="房间实景照片">
    ${state.items.filter(i=>i.photo?.id===p.id).map(i=>`<span class="photo-pin" style="left:${i.photo.x}%;top:${i.photo.y}%">${safe(i.name)}</span>`).join('')}</div>`:
    '<div class="photo-empty"><i data-lucide="camera"></i><h2>添加你的房间实景</h2><p class="small">最多三张。照片保存在这个浏览器。</p></div>';
  $('photo-list').innerHTML=thumbnails.map((x,i)=>`<button data-photo="${i}" aria-label="照片 ${i+1}" aria-pressed="${i===activePhoto}"><img src="${x.url}" alt=""></button>`).join('')+(p?'<button id="remove-photo" aria-label="移除当前照片"><i data-lucide="trash-2"></i></button>':'');
  $('open-photo-stage').disabled=!p;
  $('scan-status').textContent=roomScan?`${roomScan.file.name} · 标定宽度 ${roomScan.options.width} cm`:'';
  $('edit-room-scan').hidden=!roomScan;
  $('remove-room-scan').hidden=!roomScan;
  icons();
}
function selectItem(id){
  state.selected=id;
  if(pointing){pointing=false;renderView();}
  renderSelection();renderStatus();icons();
  setPressed('[data-item]','item',id);
  scene?.sync(state.items,state.selected);
}
function moveItem(id,x,z,done){
  if(done){renderRoom();save(true);return;}
  if(!Number.isFinite(x)||!Number.isFinite(z))return;
  if(state.items.some(i=>i.id===id&&!i.locked))state.items=transformItem(state.items,id,{x,z});
  stagingText='';
  if($('position-x'))$('position-x').value=x;
  if($('position-z'))$('position-z').value=z;
  scene?.sync(state.items,state.selected);
  renderStatus();
}
function updateItem(fields){
  state.items=transformItem(state.items,state.selected,fields);
  stagingText='';
  save(true);renderRoom();
}
function buildItem(product){
  const {w,d}=state.room;
  return {...product,id:uid(),productId:product.id,owned:false,x:Math.max(product.w/2,w-product.w/2-12),z:d*.51,angle:0};
}
function fitOnCaseSurface(product) {
  const item=state.items.find(i=>i.productId===product.id)??buildItem(product);
  if(!state.items.some(i=>i.id===activeCase.exercise.support))return {item,checked:['案例台面已移除']};
  const placement=supportFields(item,activeCase.exercise.support+':top');
  const checked=check({...item,...placement},state.room,state.items);
  return {item,placement,checked};
}
function renderFitComparison(exercise) {
  const panel=$('fit-comparison');
  panel.hidden=!(exerciseStarted&&exercise?.support);
  if(panel.hidden){panel.replaceChildren();return;}
  const support=state.items.find(i=>i.id===exercise.support);
  if(!support){panel.textContent='用于对比的台面已移除。切换案例可恢复。';return;}
  panel.innerHTML=`<p class="small">${safe(support.name)}可用尺寸 ${support.w} × ${support.d} cm</p>`
    +exercise.options.map(id=>{
      const product=assets().find(p=>p.id===id);
      const {checked}=fitOnCaseSurface(product);
      const result=checked.length?checked[0]:'可以放下';
      return `<article><strong>${safe(product.name)}</strong>
        <span>${product.w} × ${product.d} cm · ${safe(result)}</span>
        ${checked.length?'':`<button data-fit-product="${safe(id)}">摆到木墩上</button>`}</article>`;
    }).join('');
}
function startExercise(){
  exerciseStarted=true;beforeCase=false;
  if(state.mode==='rearrange'){
    const first=state.items.find(i=>i.id===activeCase.id+'-0');
    const second=state.items.find(i=>i.id===activeCase.id+'-1');
    if(first&&second)state.items=transformItem(state.items,second.id,{x:first.x,z:first.z});
  }
  if(state.mode==='budget'){
    state.items=state.items.filter(i=>i.owned);
    state.budget=activeCase.budget;state.goal=activeCase.goal;
    stagingText='现有花瓶和碗继续用，新增预算 '+money(state.budget);
  }
  state.selected=null;state.view='photo';renderRoom();
}
function placeFitProduct(id) {
  if(!exerciseStarted||!activeCase?.exercise?.support)return;
  const item=assets().find(p=>p.id===id);
  if(!item)return;
  const fit=fitOnCaseSurface(item);
  if(fit.checked.length){notice(fit.checked[0]);return;}
  if(state.items.some(i=>i.id===fit.item.id))state.items=transformItem(state.items,fit.item.id,fit.placement);
  else state.items=[...state.items,{...fit.item,...fit.placement}];
  state.selected=fit.item.id;
  stagingText='已放到木墩上，台面尺寸检查通过';
  renderRoom();
}
function trial(id){
  const p=assets().find(i=>i.id===id);
  if(!p)return;
  const existing=state.items.find(i=>i.productId===id);
  beforeCase=false;
  if(existing){state.selected=existing.id;openPage('room');return;}
  const item=buildItem(p);
  const anchor=currentItem();
  const suggestedSupport=p.softContact&&state.items.find(i=>i.kind==='bedSurface');
  const support=anchor?.owned&&anchor.kind!=='decor'?anchor:suggestedSupport||state.items.find(i=>i.locked&&i.owned);
  const elevated=p.kind==='decor'&&support?supportFields(item,support.id+':top'):null;
  const found=elevated&&!check(elevated,state.room,state.items).length?elevated:suggestedPosition(item,state.room,state.items);
  state.items=[...state.items,found??item];
  state.selected=item.id;state.mode='try';stagingText='';
  if(thumbnails[activePhoto]||activeCase)state.view='photo';
  save(true);openPage('room');
  notice(found?'已放入三维房间，可继续移动或旋转。':'暂无合适的位置，已标明冲突供试摆。');
}
function runTask(){
  if(activeCase?.mode===state.mode&&activeCase.exercise&&!exerciseStarted){startExercise();return;}
  if(state.mode==='try'){openPage('catalog');return;}
  if(state.mode==='rearrange'){
    let count=0;
    for(const item of state.items.filter(i=>i.owned&&!i.locked)){
      if(!check(item,state.room,state.items).length)continue;
      const next=item.supportId?supportFields(item,item.supportId+':'+item.surface):suggestedPosition(item,state.room,state.items);
      if(next&&!check(next,state.room,state.items).length){
        state.items=transformItem(state.items,item.id,next);
        count++;
      }
    }
    stagingText=count?`已重新摆放 ${count} 件已有${activeCase?'物品':'家具'}`:'当前没有需要自动挪动的已有物品';
  }else{
    const remaining=state.budget-addedCost(state.items);
    const caseOptions=exerciseStarted&&activeCase?.mode===state.mode?activeCase.exercise?.options:null;
    let found=null;
    if(state.goal!=='space'){
      const choices=caseOptions?assets().filter(p=>caseOptions.includes(p.id)):activeCase?realProducts:catalog.concat(state.added,realProducts);
      for(const p of choices.filter(p=>p.usage===state.goal&&p.cents!=null&&p.cents<=remaining&&!state.items.some(i=>i.productId===p.id)).sort((a,b)=>a.cents-b.cents)){
        const item=buildItem(p);
        const support=p.kind==='decor'&&state.items.find(i=>i.locked&&i.owned);
        const elevated=support?supportFields(item,support.id+':top'):null;
        found=elevated&&!check(elevated,state.room,state.items).length?elevated:suggestedPosition(item,state.room,state.items);
        if(found)break;
      }
    }
    if(found){
      state.items=[...state.items,found];state.selected=found.id;
      stagingText=caseOptions?`保留现有物品，只添 1 件 ${found.name}，花费 ${money(found.cents)}`:
        `已试摆 ${found.name}，新增 ${money(found.cents)}`;
    }else stagingText=state.goal==='space'?'留空优先，无需添置':'当前收藏中没有同时满足预算和空间的候选';
  }
  renderRoom();save(true);
}
function field(label,name,value,{type='number',min=1,max=1200,step='any',required=true}={}){
  return `<label>${label}<input name="${name}" type="${type}" value="${safe(value)}" ${type==='number'?`min="${min}" max="${max}" step="${step}"`:'maxlength="220"'} ${required?'required':''}></label>`;
}
function dialog(title,body,onSubmit){
  const form=$('editor-form');
  form.innerHTML=`<h2>${title}</h2>${body}<p id="form-error" class="small" role="alert"></p>
    <div class="form-actions"><button type="button" id="cancel">取消</button><button class="primary">保存</button></div>`;
  $('cancel').onclick=()=>$('form-dialog').close();
  form.onsubmit=async e=>{
    e.preventDefault();
    const fd=new FormData(form);
    const submit=form.querySelector('button.primary');
    submit.disabled=true;
    try{await onSubmit(fd);$('form-dialog').close();}
    catch(err){$('form-error').textContent=err.message;}
    finally{submit.disabled=false;}
  };
  $('form-dialog').showModal();
}
function roomDialog(){
  const r=state.room;
  dialog('房间实测尺寸',`<div class="fields">${field('房间宽（cm）','w',r.w,{min:150,max:800})}${field('房间深（cm）','d',r.d,{min:150,max:800})}${field('净高（cm）','h',r.h,{min:100,max:500})}${field('门宽（cm）','doorW',r.doorW,{min:40,max:150})}${field('门洞左边缘距左墙（cm）','doorX',r.doorX,{min:0,max:800})}</div>
  <p class="small">当前支持矩形房间和前侧墙门洞。示意窗位置固定。</p>
  ${state.sample?'<label class="row"><input type="checkbox" name="empty" checked style="width:auto;min-height:0;margin:0"> 开始我的房间，清空示例家具</label>':''}`,fd=>{
    const next=Object.fromEntries(['w','d','h','doorX','doorW'].map(k=>[k,+fd.get(k)]));
    if(next.doorX+next.doorW>next.w||next.doorW>next.d)throw Error('门洞及预留区域需在房间范围内。');
    state.room=next;
    if(fd.get('empty')){state.items=[];state.selected=null;state.sample=false;state.view='3d';}
    scene?.setupRoom(next);
    if(roomScan)scene?.setScan(roomScan.mesh,roomScan.options);
    save(true);openPage('room');
  });
}
function furnitureDialog(item,photo){
  dialog(item?'物品规格':'添加已有家具',`${field('物品名称','name',item?.name??'',{type:'text'})}
  <div class="fields">${field('宽（cm）','w',item?.w??'')}${field('深（cm）','d',item?.d??'')}${field('高（cm）','h',item?.h??'')}</div>`,fd=>{
    const name=String(fd.get('name')).trim();
    if(!name)throw Error('请填写家具名称。');
    const size={name,w:+fd.get('w'),d:+fd.get('d'),h:+fd.get('h')};
    if(item){updateItem(size);return;}
    const entry={...size,id:uid(),x:state.room.w/2,z:state.room.d/2,angle:0,kind:'cabinet',color:'#b59474',owned:true,photo};
    state.items=[...state.items,suggestedPosition(entry,state.room,state.items)??entry];
    state.selected=entry.id;save(true);renderRoom();
    if(photo){renderPhotos();notice('家具已标记并加入三维房间，可在俯视图核对位置。');}
  });
}
function supportFields(item, value){
  if(!value)return {supportId:null,surface:null,y:0};
  const [supportId,surface]=value.split(':');
  const parent=state.items.find(p=>p.id===supportId);
  const level=parent&&surfaces(parent).find(level=>level.key===surface);
  if(!level||descendants(item.id,state.items).has(supportId)||item.id===supportId) return {};
  const host=supportArea(parent,level);
  const base={...item,supportId,surface,y:0,x:host.x,z:host.z};
  if(!check(base,state.room,state.items).length)return base;
  const child=footprint(base);
  for(let dz=-Math.max(0,(host.d-child.d)/2);dz<=(host.d-child.d)/2;dz+=2){
    for(let dx=-Math.max(0,(host.w-child.w)/2);dx<=(host.w-child.w)/2;dx+=2){
      const next={...base,x:Math.round((host.x+dx)*100)/100,z:Math.round((host.z+dz)*100)/100};
      if(!check(next,state.room,state.items).length)return next;
    }
  }
  return base;
}
function decorDialog(){
  const parent=currentItem();
  const supportOptions=state.items.flatMap(i=>surfaces(i).map(s=>
    `<option value="${safe(i.id)}:${s.key}" ${i.id===parent?.id&&s.key==='top'?'selected':''}>${safe(i.name)} · ${s.label}</option>`));
  dialog('添加小摆件',`<label>款式<select name="asset">${decor.map(i=>`<option value="${i.model}">${i.name} · ${dimensions(i)}</option>`).join('')}<option value="custom">自带摆件</option></select></label>
    <div id="custom-decor" hidden>
      ${field('摆件名称','name','',{type:'text',required:false})}
      <div class="fields">${[['宽','w'],['深','d'],['高','h']].map(([label,key])=>field(label+'（cm）',key,'',{min:.1,required:false})).join('')}</div>
      <label>物品模型，选填<input type="file" name="model-file" accept=".glb"></label>
    </div>
    <label>放在哪<select name="support"><option value="">地面</option>${supportOptions.join('')}</select></label>
    <p class="small">选用开源模型或填入自带摆件的实测尺寸。添加后可调整离地高度。</p>`,async fd=>{
    const custom=fd.get('asset')==='custom';
    const asset=custom?{name:String(fd.get('name')).trim(),w:+fd.get('w'),d:+fd.get('d'),h:+fd.get('h'),color:'#b79581'}:
      decor.find(i=>i.model===fd.get('asset'));
    if(!asset.name||![asset.w,asset.d,asset.h].every(n=>Number.isFinite(n)&&n>0))throw Error('请填写摆件名称和实测尺寸。');
    const item={...asset,id:uid(),kind:'decor',x:state.room.w/2,z:state.room.d/2,angle:0,owned:true,showOnPhoto:true};
    const file=custom&&fd.get('model-file');
    if(file?.size){
      const mesh=await openGlb(file);
      await storedAsset('model:'+item.id,file);
      roomModels.set(item.id,mesh);scene?.setItemModel(item.id,mesh);
    }
    const value=fd.get('support');
    const placed=value?{...item,...supportFields(item,value)}:suggestedPosition(item,state.room,state.items)??item;
    state.items=[...state.items,placed];state.selected=item.id;
    stagingText='';save(true);renderRoom();
  });
  const select=$('editor-form').elements.asset;
  select.onchange=()=>{
    const fields=$('custom-decor');
    fields.hidden=select.value!=='custom';
    for(const input of fields.querySelectorAll('input'))input.disabled=fields.hidden;
  };
  select.onchange();
}
function scanDialog(file, mesh) {
  const old=roomScan?.options;
  dialog('校准三维扫描',`<p class="small">使用已在建模软件中调成 Y 轴向上的房间模型。旋转后，填写模型左右两端的实测距离。地面不齐时可调地面偏移。</p>
    <div class="fields">${field('模型宽（cm）','width',old?.width??state.room.w)}
    ${field('水平旋转（度）','yaw',old?.yaw??0,{min:-360,max:360})}
    ${field('地面偏移（cm）','height',old?.height??0,{min:-500,max:500})}
    ${field('左右偏移（cm）','x',old?.x??0,{min:-800,max:800})}
    ${field('前后偏移（cm）','z',old?.z??0,{min:-800,max:800})}</div>`,async fd=>{
    const options=Object.fromEntries(['width','yaw','height','x','z'].map(k=>[k,+fd.get(k)]));
    await storedAsset('room-scan',{file,options});
    roomScan={file,options,mesh};state.view='3d';
    scene?.setScan(mesh,options);openPage('room');
  });
}
async function restoreModels(){
  try{
    const entry=await storedAsset('room-scan');
    if(entry&&!roomScan){
      const mesh=await openGlb(entry.file);
      if(!roomScan){
        roomScan={...entry,mesh};
        if(activeCase)personalRoom.view='3d';
        else{state.view='3d';scene?.setScan(mesh,entry.options);}
        if(state.nav==='room')renderView();
        if(state.nav==='photo')renderPhotos();
      }
    }
  }catch{notice('上次保存的房间扫描未能打开。');}
  await Promise.all(state.items.map(async item=>{
    try{
      const file=await storedAsset('model:'+item.id);
      if(!file||roomModels.has(item.id)||!state.items.some(i=>i.id===item.id))return;
      const mesh=await openGlb(file);
      if(roomModels.has(item.id)||!state.items.some(i=>i.id===item.id))return;
      roomModels.set(item.id,mesh);scene?.setItemModel(item.id,mesh);
      if(currentItem()?.id===item.id){renderSelection();icons();}
    }catch{notice('一个已保存的物品模型未能打开。');}
  }));
}
function setProductImage(id,blob) {
  if(photoProducts.has(id))URL.revokeObjectURL(photoProducts.get(id));
  const url=URL.createObjectURL(blob);
  photoProducts.set(id,url);scene?.setProductImage(id,url);
}
async function restoreProductImages() {
  await Promise.all(state.added.filter(p=>p.customImage).map(async p=>{
    try{const blob=await storedAsset('product-image:'+p.id);if(blob&&!photoProducts.has(p.id))setProductImage(p.id,blob);}
    catch{notice('一张商品图未能从浏览器恢复。');}
  }));
  renderCatalog();
  if(state.nav==='room'){renderSelection();icons();}
}
function productDialog(placeNow=false){
  dialog(placeNow?'添加商品并试摆':'添加你收藏的商品',`<div class="fields">${field('商品链接（可选）','link','',{type:'url',required:false})}<label>商品图（可选）<input type="file" name="picture" accept="image/jpeg,image/png,image/webp"></label></div>
  <p id="product-match" class="small" role="status">可粘贴链接或上传清晰的商品图。已收录的链接会带出商品资料。</p>
  <label class="row"><input name="remove-background" type="checkbox" checked style="width:auto;min-height:0;margin:0"> 去除纯色背景</label>
  <img class="import-picture" id="import-picture" alt="待试摆商品预览" hidden>
  <div class="fields">${field('商品名称','name','',{type:'text'})}${field('款式或货号（可选）','sku','',{type:'text',required:false})}</div>
  <div class="fields">${field('商品宽（cm）','w','',{min:.1})}${field('商品深（cm）','d','',{min:.1})}${field('商品高（cm）','h','',{min:.1})}${field('价格（元，可选）','price','',{min:0,max:100000,step:'.01',required:false})}</div>
  <label>用途<select name="usage"><option value="storage">收纳</option><option value="lighting">照明</option><option value="other">其他</option></select></label>
  <p class="small">按商品本体填写尺寸。透明 PNG 或干净的单品图效果较好。</p>`,async fd=>{
    const link=String(fd.get('link')).trim(),file=fd.get('picture');
    const url=link?new URL(link):null;
    if(url&&(!['https:','http:'].includes(url.protocol)||url.username||url.password))throw Error('请填写公开的 HTTP 或 HTTPS 商品链接。');
    if(!url&&!file?.size)throw Error('请贴商品链接或上传一张商品图。');
    const name=String(fd.get('name')).trim(),sku=String(fd.get('sku')).trim();
    if(!name)throw Error('请填写商品名称。');
    const domain=url?.hostname.replace(/^www\./,'')??'';
    const known=url&&knownProduct(url,assets());
    if(known&&!file?.size) {
      if(placeNow)trial(known.id);else notice('已在收藏中，可直接试摆。');
      return;
    }
    const platform=[[/\.jd\.com$|^jd\.com$/,'京东'],[/\.taobao\.com$|^taobao\.com$/,'淘宝'],[/\.tmall\.com$|^tmall\.com$/,'天猫'],[/\.ikea\.cn$|^ikea\.cn$/,'宜家中国']].find(([re])=>re.test(domain))?.[1]??(domain||'自传商品图');
    const id=uid(),cents=fd.get('price')===''?null:Math.round(+fd.get('price')*100);
    if(file?.size){
      const blob=await prepareProductImage(file,fd.has('remove-background'));
      await storedAsset('product-image:'+id,blob);
      setProductImage(id,blob);
    }
    state.added.push({id,platform,sku:sku||'自录',name,variant:sku||(file?.size?'上传商品图':'自录款式'),w:+fd.get('w'),d:+fd.get('d'),h:+fd.get('h'),
      cents,kind:file?.size?'decor':'box',color:'#9bb0c4',usage:String(fd.get('usage')),customImage:Boolean(file?.size),
      basis:cents==null?'价格待核对':'用户核对价',date:new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}),
      source:url?.href,note:'规格及价格由用户确认。'});
    $('query').value='';$('platform').value='';renderCatalog();save(true);
    if(placeNow)trial(id);else notice('商品已加入收藏。');
  });
  const form=$('editor-form'),hint=$('product-match'),preview=$('import-picture');
  let previewUrl=null;
  function showPicture(url) {preview.hidden=!url;if(url)preview.src=url;else preview.removeAttribute('src');}
  function match() {
    let result;
    try{result=knownProduct(new URL(form.elements.link.value),assets());}catch{}
    if(!result){hint.textContent='未匹配已收录资料，可上传商品图并填写规格。';if(!previewUrl)showPicture(null);return;}
    for(const key of ['name','sku','w','d','h','usage'])form.elements[key].value=result[key];
    form.elements.price.value=result.cents==null?'':result.cents/100;
    hint.textContent='已匹配货号 '+result.sku+'，可用已收录的商品资料试摆。';
    if(!previewUrl)showPicture(productPhoto(result));
  }
  form.elements.link.addEventListener('input',match);
  form.elements.picture.addEventListener('change',()=>{
    if(previewUrl)URL.revokeObjectURL(previewUrl);
    const file=form.elements.picture.files[0];
    previewUrl=file?URL.createObjectURL(file):null;
    showPicture(previewUrl);
    if(!file&&form.elements.link.value)match();
  });
  $('form-dialog').addEventListener('close',()=>{if(previewUrl)URL.revokeObjectURL(previewUrl);},{once:true});
}

document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.case)return switchCase(b.dataset.case);
  if(b.dataset.galleryCase)return switchCase(b.dataset.galleryCase);
  if(b.dataset.fitProduct)return placeFitProduct(b.dataset.fitProduct);
  if(b.dataset.nav)return openPage(b.dataset.nav);
  if(b.dataset.mode)return setMode(b.dataset.mode);
  if(b.dataset.product)return trial(b.dataset.product);
  if(b.dataset.item)return selectItem(b.dataset.item);
  if(b.dataset.view){calibrationDraft=null;pointing=false;beforeCase=false;state.view=b.dataset.view;renderView();renderSelection();icons();scene?.resize();return;}
  if(b.dataset.photo!==undefined){calibrationDraft=null;activePhoto=+b.dataset.photo;renderPhotos();return;}
  const selected=currentItem();
  const actions={
    theme:()=>{const html=document.documentElement;html.dataset.theme=html.dataset.theme==='dark'?'light':'dark';scene?.render();},
    save:()=>save(), 'task-action':runTask,'room-edit':roomDialog,'photo-room':roomDialog,
    'reset-view':()=>scene?.reset(),'add-owned':()=>furnitureDialog(),'add-decor':decorDialog,'photo-add-owned':()=>state.sample?roomDialog():furnitureDialog(), 'edit-item':()=>furnitureDialog(selected),
    rotate:()=>selected&&!selected.locked&&updateItem({angle:(selected.angle+90)%360}),
    lock:()=>selected&&updateItem({locked:!selected.locked}),
    remove:()=>{
      if(!selected)return;
      state.items=state.items.filter(i=>i.id!==selected.id).map(i=>i.supportId===selected.id?{...i,supportId:null,surface:null,y:0}:i);
      if(roomModels.delete(selected.id))storedAsset('model:'+selected.id,null).catch(()=>{});
      state.selected=null;stagingText='';renderRoom();save(true);
    },
    import:()=>productDialog(),'room-product':()=>productDialog(true),'photo-pick':()=>$('photo-input').click(),
    'toggle-before':()=>{beforeCase=!beforeCase;pointing=false;renderView();},
    'toggle-detail':()=>{detailCase=!detailCase;pointing=false;renderView();},
    'toggle-lamp':()=>{if(selected?.form==='glass-ring')updateItem({lit:!selected.lit});},
    'refine-scene':openRefine,
    'point-place':()=>{
      if($('scene').querySelector('canvas')?.hidden&&!beforeCase){
        notice('先校准房间照片，再在照片上点放。');return;
      }
      beforeCase=false;pointing=!pointing;renderView();
    },
    'download-scene':async()=>{
      const photo=$('stage-photo').hidden?null:$('stage-image');
      if(photo&&!photo.naturalWidth){notice('照片正在加载。');return;}
      try{
        const mask=$('stage-occlusion');
        const blob=await scene.snapshot(photo,mask.hidden?null:mask);
        if(!blob)throw Error('export failed');
        const link=document.createElement('a'),url=URL.createObjectURL(blob);
        link.href=url;link.download=(activeCase?.name??'我的房间')+(beforeCase?'-原始照片':'-摆放效果')+'.png';
        link.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
      }catch{notice('效果图未能导出，请等照片或商品图加载完成。');}
    },
    'open-photo-stage':()=>{state.view='photo';openPage('room');},
    'calibrate-photo':beginPhotoCalibration,
    'import-room-scan':()=>$('room-scan-input').click(),
    'edit-room-scan':()=>{if(roomScan)scanDialog(roomScan.file,roomScan.mesh);},
    'remove-room-scan':async()=>{
      try{await storedAsset('room-scan',null);roomScan=null;scene?.setScan(null);renderPhotos();}
      catch{notice('浏览器未能删除扫描。');}
    },
    'import-item-model':()=>{modelTarget=selected?.id;if(modelTarget)$('item-model-input').click();},
    'remove-photo':()=>{
      const p=thumbnails.splice(activePhoto,1)[0];
      if(p){URL.revokeObjectURL(p.url);delete state.calibrations[p.id];save(true);}
      calibrationDraft=null;
      activePhoto=Math.max(0,Math.min(activePhoto,thumbnails.length-1));renderPhotos();persistPhotos();
    }
  };
  actions[b.id]?.();
});
$('scene').addEventListener('pointerdown',e=>{
  if(!pointing||!e.target.matches('canvas')||e.button!==0)return;
  const item=currentItem();
  if(!item||item.locked)return;
  e.stopPropagation();
  const position=scene?.positionFromPhoto(e,elevation(item,state.items));
  if(!position)return;
  pointing=false;
  updateItem({x:Math.round(position.x*10)/10,z:Math.round(position.z*10)/10});
},true);
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.id==='budget'){if(t.value!==''&&t.validity.valid)state.budget=Math.round(+t.value*100);stagingText='';renderRoom();save(true);}
  if(t.id==='goal'){state.goal=t.value;stagingText='';renderStatus();save(true);}
  if(t.id==='support-select'&&currentItem()&&!currentItem().locked)updateItem(supportFields(currentItem(),t.value));
  if(t.id==='overlay-model'&&currentItem())updateItem({showOnPhoto:t.checked});
  if(['position-x','position-z','position-y'].includes(t.id)&&currentItem()&&!currentItem().locked){
    if(t.value!==''&&t.validity.valid&&Number.isFinite(+t.value)&&Math.abs(+t.value)<=5000)updateItem({[t.id.slice(-1)]:+t.value});
    else renderRoom();
  }
});
$('query').addEventListener('input',renderCatalog);
$('platform').addEventListener('change',renderCatalog);
$('room-scan-input').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  try{scanDialog(file,await openGlb(file));}catch(error){notice(error.message);}
});
$('item-model-input').addEventListener('change',async e=>{
  const file=e.target.files[0],id=modelTarget;e.target.value='';
  if(!file||!id)return;
  try{
    const mesh=await openGlb(file);
    if(!state.items.some(i=>i.id===id))return;
    await storedAsset('model:'+id,file);
    roomModels.set(id,mesh);scene?.setItemModel(id,mesh);
    if(currentItem()?.id===id){renderSelection();icons();}
    notice('已导入物品外观，尺寸沿用当前规格。');
  }catch(error){notice(error.message);}
});
$('photo-input').addEventListener('change',e=>{
  const files=[...e.target.files];e.target.value='';
  let rejected=false;
  for(const blob of files){
    if(thumbnails.length>=3||blob.size>10*1024*1024||!['image/jpeg','image/png','image/webp'].includes(blob.type)){rejected=true;continue;}
    thumbnails.push({id:uid(),blob,url:URL.createObjectURL(blob)});
  }
  calibrationDraft=null;activePhoto=Math.max(0,thumbnails.length-1);renderPhotos();persistPhotos();
  if(rejected)notice('最多三张，每张不超过 10 MB，支持 JPEG、PNG、WebP。');
});
$('photos').addEventListener('click',e=>{
  const image=e.target.closest('.photo-frame img');
  const p=thumbnails[activePhoto];
  if(!image||!p)return;
  if(state.sample){roomDialog();notice('先确认自己房间的尺寸，再从照片添加家具。');return;}
  const r=image.getBoundingClientRect();
  furnitureDialog(null,{id:p.id,x:100*(e.clientX-r.left)/r.width,y:100*(e.clientY-r.top)/r.height});
});
const plan=$('plan');
let planDrag=null;
plan.addEventListener('pointerdown',e=>{
  const button=e.target.closest('[data-item]');
  if(!button||e.button!==0)return;
  selectItem(button.dataset.item);
  const item=currentItem();
  if(item.locked)return;
  planDrag={id:item.id,pointer:e.pointerId,x:item.x,z:item.z,px:e.clientX,py:e.clientY,scale:+$('plan-inner').dataset.scale};
  plan.setPointerCapture(e.pointerId);
});
plan.addEventListener('pointermove',e=>{
  if(planDrag?.pointer!==e.pointerId)return;
  const p=planDrag;
  moveItem(p.id,Math.round(p.x+(e.clientX-p.px)/p.scale),Math.round(p.z+(e.clientY-p.py)/p.scale),false);
  renderPlan();
});
function endPlan(e){
  if(planDrag?.pointer!==e.pointerId)return;
  planDrag=null;moveItem(null,null,null,true);
}
plan.addEventListener('pointerup',endPlan);plan.addEventListener('pointercancel',endPlan);
plan.addEventListener('lostpointercapture',endPlan);
new ResizeObserver(()=>{
  if($('room-page').hidden)return;
  if(!$('plan').hidden)renderPlan();
  if(!$('stage-photo').hidden)renderView();
}).observe($('scene'));

document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
try{scene=createScene($('scene'),selectItem,moveItem);scene.setupRoom(state.room);scene.resize();}
catch(error){console.warn('Three.js unavailable:',error.message);$('scene-fallback').hidden=false;document.querySelector('[data-view="3d"]').disabled=true;}
renderRoom();
renderCases();
restorePhotos();
restoreModels();
restoreProductImages();
const requestedCase=new URL(location.href).searchParams.get('case');
if(requestedCase&&realCases.some(example=>example.id===requestedCase))switchCase(requestedCase);
else if(new URL(location.href).searchParams.get('page')==='gallery')openPage('gallery');
