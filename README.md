# 摆好家 · 实景家居试摆

把收藏的商品和家里已有的物品摆进实拍房间，在下单前核对尺寸、承托面和预算。项目支持实景、三维和俯视三个视图，默认可以离线试摆和导出效果图。

![阅读角、湖景餐桌和复古会客角的实景试摆](real-case-previews/curated.jpg)

## 安装与启动

需要 Node.js 22.12 或更新版本，以及支持 WebGL 2 的浏览器。

### Windows

安装 Node.js 后，在 PowerShell 运行：

```powershell
git clone https://github.com/tanghl01/baihaojia-3d.git
cd baihaojia-3d
npm ci
npm run dev
```

### Linux

安装 Node.js 后，在终端运行：

```bash
git clone https://github.com/tanghl01/baihaojia-3d.git
cd baihaojia-3d
npm ci
npm run dev
```

打开 [本机工作台](http://127.0.0.1:4175/) 后，从「房间照片」导入自己的空间，或进入 [搭配案例](http://127.0.0.1:4175/?page=gallery) 打开现成布局。启动工作台的终端需要保持运行。

## 三个使用场景

| 场景 | 主案例 | 其他案例 |
| --- | --- | --- |
| 已有物品重新布置 | [复古会客角](http://127.0.0.1:4175/?case=classic) 调整桌面的摆件位置，保留花器并避开物品重叠。 | 客厅茶几 |
| 购买前试摆 | [日光阅读角](http://127.0.0.1:4175/?case=sunroom) 对比 30 cm 环灯和 15 cm 台灯。案例将木墩设为 28 × 26 cm，试出哪款能放下。 | 卧室床头、玄关收纳 |
| 预算内改造 | [湖景餐桌](http://127.0.0.1:4175/?case=dining) 保留已有花瓶和碗，再按预算和承托面尺寸挑选可以放下的装饰品。 | 窗边书桌 |

三组主案例支持近景与全景切换。两个取景来自同一次实拍全景，切换时保留摆放坐标。玻璃环灯可以开关，照片原有光线保留。卧室也有床面近景，软体摆件示例使用接触阴影和局部床单变形模拟。

## 试摆自己的房间

1. 上传房间照片并填写实测尺寸。在照片里按后左、后右、前右、前左点选一个量过的地面矩形。已有带贴图的房间扫描时，也可以导入 GLB 后用实测宽度对齐。
2. 在「添加商品试摆」粘贴商品链接或者上传商品图。收藏里已收录的货号可以带出商品资料，其他商品可以手动填写宽、深、高和参考价。上传的单品图支持透明背景或简单纯色去底。
3. 在照片上点放或拖动商品，指定地面、桌面、柜顶和受支持的隔层，也可输入离地高度。检查出界、重叠、隔层净高和门前预留区，查看预算后导出 PNG。

方案保存在浏览器本地存储，照片和导入的模型保存在 IndexedDB。案例和自己的房间独立保存。商品卡上的价格是有出处的展示或记录价，以实际结算为准，价格未知的商品不参与预算推荐。

## 可选的 AI 精修

默认的照片试摆、几何检查和本地导出在浏览器里运行。启用「AI 精修」时，在仓库根目录创建 `.env.local`，填入以下配置后重启开发服务器。

```dotenv
GEMINI_API_KEY=在这里填写自己的密钥
GEMINI_IMAGE_MODEL=gemini-nano-banana-2.1
```

密钥由服务端读取。点击「生成精修图」时才会将原房间照片、当前试摆图以及可用的选中商品图发给 Gemini。生成图可以与当前布局对照并单独下载。尺寸、碰撞与预算以工作台数据为准。

本地 Vite 开发和预览均挂载 `/api/image-refinement`。静态构建提供完整的本地试摆功能，部署精修功能时需要同源后端。默认模型为 Nano Banana 2.1，也可切换到 `gemini-3-pro-image`。[Gemini 图片编辑文档](https://ai.google.dev/gemini-api/docs/image-generation)

## 构建网页

Windows 和 Linux 都可在仓库目录执行：

```bash
npm run build
npx vite preview --host 127.0.0.1 --port 4176
```

构建结果位于 `dist/`。本机预览访问 [4176 端口](http://127.0.0.1:4176/)。将 `dist/` 放到静态站点可提供照片导入、试摆、几何核对与本地导出。启用 AI 精修时，同时部署同源的图片接口。

| 路径 | 内容 |
| --- | --- |
| `src/app.js` | 工作台、案例交互和本地数据 |
| `src/layout.js` | 厘米尺寸、承托关系、重叠和开门预留 |
| `src/photoCamera.js`、`src/scene.js` | 地面四点校准、Three.js 渲染与实景合成 |
| `src/catalog.js`、`src/realCases.js` | 商品规格、价格来源、实拍案例和取景配置 |
| `src/imageRefine.js`、`server/imageRefinement.js` | 精修弹窗、图片服务接口和密钥隔离 |
| `public/assets/`、`real-case-previews/` | 演示资产与导出的效果图 |

## 测量和素材说明

- 实拍案例的房间与承托面尺寸为人工估计。个人试摆应填写实测尺寸。当前尺寸检查以矩形房间、一个前侧门洞和物品外廓为基础。
- 单张商品照片保留原拍摄角度。需要查看其他面时，可以导入获得授权的 GLB。玻璃环灯、毛绒幼鲨是按商品资料建立的近似模型。原照内的家具作为背景保留，扫描内的家具需要在外部拆分后才能独立移动。
- 台灯、展架等产品的尺寸及参考价出处可在各商品卡查看。部分软体外廓、盆栽冠幅和历史参考价在商品记录中标注了估算依据。真实结算价与库存随平台变化。
- 主题变量来自 [Karakeep 固定版本源码](https://github.com/karakeep-app/karakeep/blob/9a10b1b00679930ba337aa46c68501bebfafa3c3/tooling/tailwind/globals.css)，上游许可证见 [vendor/KARAKEEP-LICENSE](vendor/KARAKEEP-LICENSE)。
- 室内全景来自 Poly Haven 的 [Small Empty Room 1](https://polyhaven.com/a/small_empty_room_1)、[Reading Room](https://polyhaven.com/a/reading_room)、[Hotel Room](https://polyhaven.com/a/hotel_room)、[Poly Haven Studio](https://polyhaven.com/a/poly_haven_studio)、[Studio Country Hall](https://polyhaven.com/a/studio_country_hall)、[Cayley Interior](https://polyhaven.com/a/cayley_interior) 和 [Combination Room](https://polyhaven.com/a/combination_room)。木地板和多件三维摆件也来自 [Poly Haven CC0 资产](https://polyhaven.com/license)。双人床来自 [tevy CC0 模型](https://tevy.dev/models/double-bed)。
- 商品图供试摆演示，对应原商品页链接记录在 `src/realCases.js`。产品名称、照片和商标属于各自权利方，适用其各自的权利与使用条款。

### 可以独立接入的模型和工具

- [SAM 2](https://github.com/facebookresearch/sam2) 可辅助前景抠图和遮挡蒙版。
- [Depth Anything 3](https://github.com/ByteDance-Seed/Depth-Anything-3) 可提供深度估计，结合实测尺寸校准比例。
- [Hunyuan3D 2.1](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1) 可生成单件物品候选网格。多视角实拍扫描可用 [Meshroom](https://github.com/alicevision/Meshroom) 或 [COLMAP](https://github.com/colmap/colmap) 处理后导入。
