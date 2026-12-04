export const catalog = [
  {
    id: "ikea-20351884", platform: "宜家中国", sku: "203.518.84",
    name: "KALLAX 卡莱克", variant: "白色搁架单元 · 2 × 4 格",
    w: 76.5, d: 39, h: 146.5, cents: 39900, kind: "kallax", color: "#eee9df",
    usage: "storage", basis: "官网展示价", date: "2026-12-04",
    source: "https://www.ikea.cn/cn/en/p/20351884/",
    note: "尺寸取商品规格。按厂家要求固定，底架另售。"
  },
  {
    id: "jd-10076509077263", platform: "京东", sku: "10076509077263",
    name: "MUJI 折叠铁制鞋架", variant: "铁制烤漆 · 玄关收纳",
    w: 67.9, d: 25, h: 62.4, cents: 29800, kind: "shoe", color: "#b5aa9a",
    usage: "storage", basis: "京东指南参考价", date: "2026-12-04",
    source: "https://dir.jd.com/guide/jd-geo-guide-muji-zhi-wu-jia-v1",
    listing: "https://item.jd.com/10076509077263.html",
    note: "尺寸与参考价取自京东消费决策中心，结算价需重新核对。"
  },
  {
    id: "ikea-20464046", platform: "宜家中国", sku: "204.640.46",
    name: "TÅGARP 特佳普", variant: "黑色／白色 · 上照落地灯",
    w: 24, d: 24, h: 180, base: 21, cents: 7999, kind: "lamp", color: "#30363a",
    usage: "lighting", basis: "官网展示价", date: "2026-12-04",
    source: "https://www.ikea.cn/cn/en/p/tagarp-floor-uplighter-black-white-20464046/",
    note: "底座直径 21 cm，按 24 cm 灯罩外廓校验；灯泡另购。"
  },
  {
    id: "muji-83993481", platform: "无印良品中国", sku: "83993481",
    name: "MUJI 折叠铁制储物架", variant: "窄款 · 铁制框架",
    w: 33, d: 17.5, h: 91.3, cents: 32800, kind: "narrow", color: "#c8bda8",
    usage: "storage", basis: "2025 官方目录价", date: "2026-12-04",
    source: "https://www.muji.com.cn/cn/net/contents/catalog/pdf/20240708.pdf#page=60",
    note: "来自官方历史目录，当前销售价格和库存需核对。"
  }
];

export const demoRoom = { w: 390, d: 320, h: 255, doorX: 290, doorW: 85 };
export const decor = [
  {model:'rubber_duck_toy',name:'小黄鸭',w:9,d:10,h:8,color:'#f2bf37'},
  {model:'concrete_cat_statue',name:'猫咪摆件',w:13,d:11,h:18,color:'#d0c6b4'},
  {model:'ceramic_vase_02',name:'陶瓷花瓶',w:14,d:14,h:24,color:'#be947a'},
  {model:'potted_plant_01',name:'盆栽绿植',w:24,d:23,h:38,color:'#608358'},
  {model:'desk_lamp_arm_01',name:'金属台灯',w:20,d:20,h:41,color:'#d1b078'},
  {model:'book_encyclopedia_set_01',name:'装饰书套装',w:25,d:17,h:12,color:'#8c7969'},
  {model:'wicker_basket_01',name:'藤编收纳篮',w:34,d:30,h:26,color:'#ad8358'},
  {model:'bronze_whale_statue',name:'青铜鲸鱼',w:24,d:10,h:13,color:'#878079'},
  {model:'wooden_bookshelf_worn',name:'复古木书架',w:62,d:33,h:142,color:'#885941'}
];
export const demoItems = [
  { id: "bed", name: "双人床", kind: "bed", w: 150, d: 200, h: 96, x: 85, z: 126, angle: 0, owned: true, color: "#879785" },
  { id: "desk", name: "木色书桌", kind: "desk", w: 110, d: 55, h: 75, x: 280, z: 38, angle: 0, owned: true, color: "#a97951" },
  { id: "chair", name: "办公椅", kind: "chair", w: 48, d: 48, h: 83, x: 280, z: 102, angle: 0, owned: true, color: "#73838b" },
  { id: "cabinet", name: "低柜", kind: "cabinet", w: 80, d: 38, h: 68, x: 320, z: 285, angle: 0, owned: true, color: "#b88b63" },
  {...decor[0],id:'sample-duck',kind:'decor',x:281,z:57,angle:0,owned:true,supportId:'desk',surface:'top',showOnPhoto:true},
  {...decor[1],id:'sample-cat',kind:'decor',x:316,z:31,angle:0,owned:true,supportId:'desk',surface:'top',showOnPhoto:true},
  {...decor[2],id:'sample-vase',kind:'decor',x:240,z:29,angle:0,owned:true,supportId:'desk',surface:'top',showOnPhoto:true},
  {...decor[3],id:'sample-plant',kind:'decor',x:350,z:75,angle:0,owned:true,showOnPhoto:true}
];
