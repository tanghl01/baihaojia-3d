import {test,expect} from '@playwright/test';
import {Matrix4,PerspectiveCamera,Vector3} from 'three';
import {sampleCamera} from '../src/photoCamera.js';
import {check,supportArea,surfaces} from '../src/layout.js';

test('同一格的摆件互相碰撞，不同层可占用相同的平面投影',()=>{
  const room={w:390,d:320,h:255,doorX:290,doorW:85};
  const shelf={id:'shelf',kind:'kallax',name:'搁架',w:76.5,d:39,h:146.5,x:100,z:65,angle:90};
  const levels=surfaces(shelf);
  const lower=levels.find(level=>level.key==='cell-0--1');
  const upper=levels.find(level=>level.key==='cell-1--1');
  const base=supportArea(shelf,lower);
  const a={id:'duck',name:'小黄鸭',w:9,d:10,h:8,x:base.x,z:base.z,angle:0,supportId:shelf.id,surface:lower.key};
  const b={...a,id:'cat',name:'猫咪摆件',h:18,surface:upper.key};
  expect(check(a,room,[shelf,a,b])).toEqual([]);
  expect(check(a,room,[shelf,a,{...b,surface:lower.key}])).toContain('与猫咪摆件重叠');
  expect(check({...b,h:40},room,[shelf,a])).toContain('超过隔层净高');
});

test('三维试摆、挡门与边界检查、保存使用真实规格和价格',async ({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#scene canvas')).toBeVisible();
  await expect(page.locator('#verdict')).toContainText('门前预留区');
  await page.locator('[data-mode=rearrange]').click();
  await page.locator('#task-action').click();
  await expect(page.locator('#verdict')).toHaveText('已重新摆放 1 件已有家具');
  await page.locator('.sidebar [data-nav=catalog]').click();
  await page.locator('#platform').selectOption('京东');
  await expect(page.locator('#catalog article')).toHaveCount(1);
  await expect(page.locator('#catalog')).toContainText('67.9 × 25 × 62.4 cm');
  await expect(page.locator('#catalog')).toContainText('京东指南参考价');
  await page.locator('#catalog [data-product="jd-10076509077263"]').click();
  await expect(page.locator('#selection')).toContainText('MUJI 折叠铁制鞋架');
  await expect(page.locator('#total')).toContainText('298');
  await page.locator('#rotate').click();
  await expect.poll(async ()=>page.evaluate(()=>JSON.parse(localStorage['baihaojia-3d-v1']).items.find(i=>i.productId==='jd-10076509077263').angle)).toBe(90);
  await page.locator('#position-x').fill('1');
  await page.locator('#position-x').press('Tab');
  await expect(page.locator('#verdict')).toContainText('超出房间边界');
  await page.locator('#save').click();
  await page.reload();
  await expect(page.locator('#verdict')).toContainText('超出房间边界');
  await expect(page.locator('#total')).toContainText('298');
  expect(errors).toEqual([]);
});

test('小摆件与承托家具共享平面位置，移桌和旋转时一起移动',async ({page})=>{
  await page.goto('/');
  await expect(page.locator('#scene canvas[data-textured="8"]')).toBeVisible();
  await page.locator('#placed [data-item=desk]').click();
  await page.locator('#add-decor').click();
  await page.locator('dialog select[name=asset]').selectOption('rubber_duck_toy');
  await page.locator('#form-dialog button.primary').click();
  await expect(page.locator('#support-select')).toHaveValue('desk:top');
  await expect(page.locator('#position-y')).toHaveValue('75');
  const getItems=()=>page.evaluate(()=>JSON.parse(localStorage['baihaojia-3d-v1']).items);
  const before=await getItems();
  const added=before.at(-1);
  expect(added.supportId).toBe('desk');
  await expect(page.locator('#verdict')).not.toContainText('重叠');
  await page.locator('#placed [data-item=desk]').click();
  await page.locator('#position-x').fill('288');
  await page.locator('#position-x').press('Tab');
  await expect.poll(async()=> (await getItems()).at(-1).x).toBe(added.x+8);
  await page.locator('#rotate').click();
  await expect.poll(async()=> (await getItems()).at(-1).angle).toBe(90);
  await page.locator('#placed [data-item="'+added.id+'"]').click();
  await page.locator('#support-select').selectOption('');
  await page.locator('#position-y').fill('242');
  await page.locator('#position-y').press('Tab');
  await expect(page.locator('#verdict')).not.toBeEmpty();
  const problems=await page.evaluate(async id=>{
    const {check}=await import('/src/layout.js');
    const state=JSON.parse(localStorage['baihaojia-3d-v1']);
    return check(state.items.find(i=>i.id===id),state.room,state.items);
  },added.id);
  expect(problems).not.toContain('超过房间高度');
  await page.locator('#position-y').fill('253');
  await page.locator('#position-y').press('Tab');
  await page.locator('[data-view=plan]').click();
  await expect(page.locator('#plan [data-item="'+added.id+'"]')).toHaveAttribute('data-bad','true');
  await page.locator('#add-decor').click();
  await page.locator('dialog select[name=asset]').selectOption('custom');
  for(const [key,value] of Object.entries({name:'手作陶瓷星星',w:'6',d:'3',h:'7'})) {
    await page.locator('dialog [name='+key+']').fill(value);
  }
  await page.locator('dialog select[name=support]').selectOption('desk:top');
  await page.locator('#form-dialog button.primary').click();
  await expect(page.locator('#selection')).toContainText('手作陶瓷星星');
  await expect(page.locator('#position-y')).toHaveValue('75');
});

test('自己的照片可校准透视并恢复，同时可导入单文件三维模型',async ({page})=>{
  test.setTimeout(60000);
  await page.goto('/');
  await page.locator('.sidebar [data-nav=photo]').click();
  await page.locator('#photo-input').setInputFiles('public/assets/sample-room.jpg');
  await page.locator('#open-photo-stage').click();
  await expect(page.locator('#stage-image')).toBeVisible();
  await page.locator('#calibrate-photo').click();
  const {matrix,fov,aspect}=sampleCamera();
  const camera=new PerspectiveCamera(fov,aspect,1,4500);
  camera.matrixWorld.fromArray(matrix);
  camera.matrixWorldInverse.copy(new Matrix4().fromArray(matrix).invert());
  const image=page.locator('#stage-image');
  const box=await image.boundingBox();
  for(const [x,z] of [[120,20],[260,20],[260,120],[120,120]]){
    const p=new Vector3(x,0,z).project(camera);
    await page.mouse.click(box.x+(p.x+1)*box.width/2,box.y+(1-p.y)*box.height/2);
  }
  for(const [key,value] of Object.entries({w:'140',d:'100',x:'120',z:'20'}))await page.locator('dialog [name='+key+']').fill(value);
  await page.locator('#form-dialog button.primary').click();
  await expect(page.locator('#scene canvas')).toBeVisible();
  await expect(page.locator('#stage-hint')).toContainText('实拍背景');
  await page.reload();
  await page.locator('.sidebar [data-nav=photo]').click();
  await page.locator('#open-photo-stage').click();
  await expect(page.locator('#scene canvas')).toBeVisible();
  await page.locator('.sidebar [data-nav=photo]').click();
  await page.locator('#room-scan-input').setInputFiles('public/assets/double-bed.glb');
  await expect(page.getByRole('heading',{name:'校准三维扫描'})).toBeVisible({timeout:12000});
  await page.locator('#form-dialog button.primary').click();
  await expect(page.locator('#stage-title')).toHaveText('房间扫描试摆',{timeout:12000});
  await page.reload();
  await expect(page.locator('#stage-title')).toHaveText('房间扫描试摆',{timeout:12000});
  await page.locator('#placed [data-item=sample-duck]').click();
  const fileChooser=page.waitForEvent('filechooser');
  await page.locator('#import-item-model').click();
  await (await fileChooser).setFiles('public/assets/double-bed.glb');
  await expect(page.locator('#selection')).toContainText('已导入模型',{timeout:12000});
});

test('实际预算约束下选择商品，并支持俯视拖动',async ({page})=>{
  await page.goto('/');
  await page.locator('[data-mode=rearrange]').click();
  await page.locator('#task-action').click();
  await page.locator('[data-mode=budget]').click();
  await page.locator('#goal').selectOption('lighting');
  await page.locator('#budget').fill('70');
  await page.locator('#budget').press('Tab');
  await page.locator('#task-action').click();
  await expect(page.locator('#verdict')).toContainText('没有同时满足预算');
  await page.locator('#budget').fill('80');
  await page.locator('#budget').press('Tab');
  await page.locator('#task-action').click();
  await expect(page.locator('#total')).toContainText('79.99');
  await expect(page.locator('#verdict')).toContainText('TÅGARP');
  await page.locator('[data-view=plan]').click();
  const hit=page.locator('#plan-inner button').filter({hasText:'木色书桌'});
  const area=await hit.boundingBox();
  const start=await page.evaluate(()=>JSON.parse(localStorage['baihaojia-3d-v1']).items.find(i=>i.id==='desk').z);
  await page.mouse.move(area.x+area.width/2,area.y+area.height/2);
  await page.mouse.down();await page.mouse.move(area.x+area.width/2,area.y+area.height/2+19,{steps:5});await page.mouse.up();
  await expect.poll(async()=>page.evaluate(()=>JSON.parse(localStorage['baihaojia-3d-v1']).items.find(i=>i.id==='desk').z)).toBeGreaterThan(start);
});

test('照片保存在浏览器，能建立实测房间与自带商品',async ({page})=>{
  await page.setViewportSize({width:390,height:950});
  await page.goto('/');
  await page.locator('.sidebar [data-nav=photo]').click();
  await page.locator('#photo-input').setInputFiles({name:'room.png',mimeType:'image/png',
    buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=','base64')});
  await expect(page.locator('#photos img')).toBeVisible();
  await page.locator('#photo-room').click();
  await page.locator('[name=w]').fill('330');
  await page.locator('[name=doorX]').fill('30');
  await page.locator('#form-dialog button.primary').click();
  await expect(page.locator('#scene-label')).toContainText('我的房间 · 330 × 320');
  await expect(page.locator('#placed')).toContainText('可先');
  await page.locator('.sidebar [data-nav=photo]').click();
  await page.locator('#photos img').click();
  for(const [key,value] of Object.entries({name:'照片里的床',w:'150',d:'200',h:'55'}))
    await page.locator('dialog [name='+key+']').fill(value);
  await page.locator('#form-dialog button.primary').click();
  await expect(page.locator('.photo-pin')).toHaveText('照片里的床');
  await page.locator('.sidebar [data-nav=catalog]').click();
  await page.locator('#import').click();
  for(const [key,value] of Object.entries({link:'https://item.taobao.com/item.htm?id=123',name:'测试用边几',sku:'白色',w:'45',d:'45',h:'50',price:'129.50'}))
    await page.locator('dialog [name='+key+']').fill(value);
  await page.locator('#form-dialog button.primary').click();
  await expect(page.locator('#catalog')).toContainText('测试用边几');
  await expect(page.locator('#catalog')).toContainText('用户核对价');
  await page.reload();
  await page.locator('.sidebar [data-nav=photo]').click();
  await expect(page.locator('#photos img')).toBeVisible();
  await expect(page.locator('.photo-pin')).toHaveText('照片里的床');
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  expect(overflow).toBe(false);
});
