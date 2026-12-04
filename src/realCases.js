import {PerspectiveCamera,Raycaster,Plane,Vector2,Vector3} from 'three';

const product=(sku,name,variant,w,d,h,cents,usage,link,extra={})=>({
  id:'ikea-'+sku,sku:sku.replace(/^(\d{3})(\d{3})(\d{2})$/,'$1.$2.$3'),
  name,variant,w,d,h,cents,usage,kind:'decor',color:'#c4a78e',platform:'宜家中国',
  source:link||'https://www.ikea.cn/cn/zh/p/'+sku+'/',basis:'官网展示价',date:'2026-12-04',
  image:'products/'+sku+'.png',note:'照片取自同款商品页。',...extra
});
export const realProducts=[
  product('80637737','FRÖVÄXT 微笑花瓶','黄色石瓷',7,7,14,2999,'other'),
  product('70607302','BLODBJÖRK 圆肚花瓶','浅粉色',18,18,25,9999,'other',
    'https://www.ikea.cn/cn/zh/p/blodbjoerk-bu-lu-bi-yue-hua-ping-qian-fen-se-70607302/'),
  product('20508074','TÄRNABY 玻璃台灯','米黄，可调光',15,15,25,14900,'lighting',
    'https://www.ikea.cn/cn/zh/p/taernaby-ta-nuo-bi-tai-deng-mi-huang-se-20508074/',
    {note:'按 15 cm 底座外廓试摆，灯泡另购。'}),
  product('60532604','TJABBIG 棉绳篮','自然色',15,15,13,2499,'storage',
    'https://www.ikea.cn/cn/zh/p/tjabbig-xia-bi-ge-lan-kuang-zi-ran-se-60532604/'),
  product('10457409','LUSTIGKURRE 编织篮','水葫芦与海草',32,33,32,12900,'storage',
    'https://www.ikea.cn/cn/en/p/lustigkurre-basket-natural-water-seagrass-10457409/'),
  product('70625594','HÖKGÖK 玻璃杯蜡烛','橙色，小柑橘与丁香',5,5,5,799,'other',
    'https://www.ikea.cn/cn/zh/p/hoekgoek-he-ge-qia-xiang-wei-zhu-he-bo-li-bei-xiao-gan-ju-he-ding-xiang-cheng-se-70625594/'),
  product('00540664','BLÅHAJ 幼鲨抱枕','蓝灰色毛绒玩具 · 55 cm',55,17,16,4999,'other',
    'https://www.ikea.cn/cn/zh/p/blahaj-soft-toy-baby-shark-00540664/',
    {form:'plush-shark',softContact:true,note:'官网标注长度 55 cm。深、高按包装规格暂估。三维外观依据商品图重建。'}),
  product('10617785','FEJKA 波斯菊盆栽','白色仿真花',24,24,29,2499,'other',
    'https://www.ikea.cn/cn/en/p/fejka-artificial-potted-plant-in-outdoor-cosmos-white-10617785/',
    {note:'官网标注盆径 9 cm、株高 29 cm。冠幅以 24 cm 包装直径暂估。'}),
  product('80603073','SANDLÖPARE 猎豹幼崽','米黄色毛绒玩具 · 24 cm',24,20,10,4999,'other',
    'https://www.ikea.cn/cn/zh/p/sandloepare-soft-toy-cheetah-cub-beige-80603073/',
    {softContact:true,photoWidth:17,note:'官网商品尺寸长度 24 cm。深、高按包装规格暂估。'}),
  product('40525143','VARMBLIXT 橙玻璃环灯','橙色玻璃 · 桌面横放',30,30,11,29900,'lighting',
    'https://www.ikea.cn/cn/zh/p/varmblixt-wang-bu-li-led-tai-deng-bi-deng-cheng-se-bo-li-yuan-xing-40525143/',
    {form:'glass-ring',lit:true,basis:'官网优惠展示价',note:'官网标称直径 30 cm、高 11 cm。可开关的三维外观根据同款图重建。'}),
  product('00537671','RÄFFELBJÖRK 珍珠母花瓶','珍珠母色 · 波纹玻璃',22,10,20,19900,'other',
    'https://www.ikea.cn/cn/zh/p/raeffelbjoerk-la-fu-bi-yue-hua-ping-zhen-zhu-mu-se-00537671/'),
  product('20600751','GLADELIG 反应釉碗','灰色 · 石瓷',14,14,6,1499,'other',
    'https://www.ikea.cn/cn/en/p/gladelig-bowl-grey-20600751/',
    {photoWidth:14,note:'官方标称直径 14 cm，碗高以 6 cm 包装高度估计。'})
];

const baseRoom={w:550,d:575,h:255,doorX:0,doorW:75};
export const realCases=[
  {id:'sunroom',name:'日光阅读角',story:'浅木、白色波斯菊和橙玻璃灯，打开灯就能看材质变化。',task:'购买前试摆',
   mode:'try',source:'studio_country_hall',pitch:15,fov:54,tint:'#f5e5d7',environment:'sunroom',windowSide:1,
   detail:{yaw:2.09,pitch:22.53,fov:42},defaultDetail:true,
   exercise:{action:'对比两款灯',copy:'试试把 30 cm 环灯和 15 cm 玻璃台灯放到 28 × 26 cm 的木墩上。',
     support:'stump',options:['ikea-40525143','ikea-20508074']},
   surfaces:[['oak','原木边几',538,548,69,54,47,'desk',{showOnPhoto:true,model:'modern_coffee_table_01'}],
     ['stump','木墩台面',716,557,28,26,33]],
   placements:[['40525143',497,550,'oak'],['10617785',609,541,'oak']]},
  {id:'dining',name:'湖景餐桌',story:'深木餐桌搭配珍珠母玻璃、反应釉和小蜡烛。',task:'低预算改造',
   mode:'budget',budget:800,goal:'other',source:'cayley_interior',pitch:16,fov:50,tint:'#f0e1cd',environment:'dining',windowSide:1,
   detail:{yaw:3.86,pitch:14.43,fov:41},defaultDetail:true,
   exercise:{action:'试做 8 元改造',copy:'家里已有花瓶和釉碗，看看花 8 元能补哪一件装饰。',
     options:['ikea-70625594','ikea-80637737','ikea-20508074']},
   surfaces:[['dining-table','原有餐桌',565,484,185,115,75]],
   placements:[['00537671',659,443,'dining-table',0,true],['20600751',430,521,'dining-table',0,true],['70625594',545,529,'dining-table']]},
  {id:'classic',name:'复古会客角',story:'浅粉圆肚花瓶和琥珀杯蜡，搭在原有的石面圆桌上。',task:'重新布置',
   mode:'rearrange',source:'combination_room',pitch:22,fov:50,tint:'#eee0b7',environment:'classic',windowSide:-1,
   detail:{yaw:2.71,pitch:26.60,fov:40},defaultDetail:true,
   exercise:{action:'看看两件摆件挤在一起',copy:'这两件你已经有了。先制造一个桌面重叠，再试自动重摆。'},
   surfaces:[['marble','原有石面圆桌',636,552,70,69,52]],
   obstacles:[['antique','原有古董花器',636,554,14,13,50,'marble']],
   placements:[['70607302',531,568,'marble',0,true],['70625594',730,582,'marble',0,true]]},
  {id:'living',name:'客厅茶几',task:'重新布置',mode:'rearrange',source:'reading_room',pitch:24,tint:'#eddfcf',
   mask:true,surfaces:[['coffee','原有茶几',627,686,115,89,47]],
   placements:[['70607302',559,722,'coffee',0,true],['70625594',486,793,'coffee',0,true],['60532604',768,593,'coffee']]},
  {id:'bedroom',name:'卧室床头',task:'购买前试摆',mode:'try',source:'hotel_room',pitch:25,tint:'#e9ddca',bedding:true,
   detail:{pitch:32,yaw:-1,fov:42},
   surfaces:[['nightstand','床头台面',893,409,36,35,56],['bedtop','床面',638,583,124,110,59,'bedSurface']],
   placements:[['20508074',886,409,'nightstand'],['00540664',650,584,'bedtop']]},
  {id:'desk',name:'窗边书桌',task:'低预算改造',mode:'budget',source:'poly_haven_studio',pitch:23,tint:'#e8e5e4',
   budget:8000,surfaces:[['table','原有书桌',786,279,175,56,74]],
   placements:[['80637737',830,273,'table'],['70625594',754,284,'table'],['10617785',914,280,'table']]},
  {id:'entry',name:'玄关收纳',task:'购买前试摆',mode:'try',source:'reading_room',pitch:21,tint:'#efdfca',
   surfaces:[['entrytable','原有玄关矮柜',642,267,79,43,82]],
   placements:[['60532604',665,270,'entrytable'],['10457409',609,642,null]]}
];

function caseCamera(example, view=example) {
  const height=example.eyeHeight??145;
  const camera=new PerspectiveCamera(view.fov??58,1.5,1,4500);
  const turn=(view.yaw??0)*Math.PI/180;
  camera.position.set(275,height,470);
  camera.lookAt(275+Math.sin(turn)*100,height-Math.tan(view.pitch*Math.PI/180)*100,470-Math.cos(turn)*100);
  camera.updateMatrixWorld();
  return camera;
}

export function caseCalibration(example, detail=false) {
  const camera=caseCamera(example,detail?example.detail:example);
  return {matrix:camera.matrixWorld.toArray(),fov:camera.fov,aspect:camera.aspect};
}

export function caseLayout(example) {
  const camera=caseCamera(example);
  const ray=new Raycaster();
  const locate=(u,v,y)=>{
    ray.setFromCamera(new Vector2(u/675-1,1-v/450),camera);
    const p=ray.ray.intersectPlane(new Plane(new Vector3(0,1,0),-y),new Vector3());
    return {x:Math.round(p.x*10)/10,z:Math.round(p.z*10)/10};
  };
  const supports=example.surfaces.map(([id,name,u,v,w,d,h,kind='cabinet',extra])=>({
    id,name,...locate(u,v,h),w,d,h,kind,angle:0,locked:true,owned:true,color:'#a8896c',...extra
  }));
  const obstacles=(example.obstacles??[]).map(([id,name,u,v,w,d,h,supportId])=>({
    id,name,...locate(u,v,supports.find(i=>i.id===supportId).h),w,d,h,supportId,surface:'top',
    kind:'decor',angle:0,locked:true,owned:true,color:'#8c7861'
  }));
  const placements=example.placements.map(([sku,u,v,supportId,height=0,owned=false],index)=>{
    const item=realProducts.find(p=>p.id==='ikea-'+sku);
    const y=supports.find(i=>i.id===supportId)?.h??height;
    return {...item,...locate(u,v,y),id:example.id+'-'+index,productId:item.id,angle:0,owned,y:height,
      showOnPhoto:true,supportId,surface:supportId?'top':null};
  });
  return {room:{...baseRoom},items:[...supports,...obstacles,...placements],calibration:caseCalibration(example)};
}
