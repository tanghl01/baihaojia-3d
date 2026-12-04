import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {check} from '../src/layout.js';
import {caseLayout,realCases} from '../src/realCases.js';

test('搭配案例展示真实商品并打开可开关的玻璃环灯',async ({page})=>{
  await page.goto('/?page=gallery');
  await expect(page.getByRole('heading',{name:'搭配案例'})).toBeVisible();
  await expect(page.locator('#gallery-featured section[data-application]')).toHaveCount(3);
  await expect(page.locator('#gallery-featured article')).toHaveCount(7);
  await expect.poll(()=>page.locator('#gallery-featured img').first().evaluate(img=>img.naturalWidth)).toBeGreaterThan(100);
  await page.getByRole('button',{name:'试摆日光阅读角'}).click();
  await expect(page.locator('#stage-title')).toHaveText('日光阅读角');
  await expect(page.locator('#stage-image')).toHaveAttribute('src',/sunroom-detail\.jpg$/);
  await page.locator('#toggle-detail').click();
  await expect(page.locator('#stage-image')).toHaveAttribute('src',/sunroom\.jpg$/);
  await expect(page.locator('#scene canvas')).toHaveAttribute('data-photo-products','2');
  await page.locator('#placed [data-item=sunroom-0]').click();
  const lamp=page.locator('#toggle-lamp');
  await expect(lamp).toHaveAttribute('aria-pressed','true');
  await lamp.click();
  await expect(lamp).toHaveAttribute('aria-pressed','false');
  await expect(lamp).toHaveText('开灯');
});

test('三个使用场景分别演示零采购重摆、买前尺寸对比和预算内添置',async ({page})=>{
  test.setTimeout(65000);
  await page.goto('/?case=classic');
  await page.locator('#task-action').click();
  await expect(page.locator('#verdict')).toContainText('重叠');
  await page.locator('#task-action').click();
  await expect(page.locator('#verdict')).toContainText('已重新摆放');
  await expect(page.locator('#total')).toHaveText('¥0');

  await page.locator('[data-case=sunroom]').click();
  await page.locator('#task-action').click();
  await expect(page.locator('#fit-comparison')).toContainText('超出承托面');
  await expect(page.locator('#fit-comparison')).toContainText('可以放下');
  await page.getByRole('button',{name:'摆到木墩上'}).click();
  await expect(page.locator('#support-select')).toHaveValue('stump:top');

  await page.locator('[data-case=dining]').click();
  await page.locator('#task-action').click();
  await expect(page.locator('#total')).toHaveText('¥0');
  await page.locator('#task-action').click();
  await expect(page.locator('#verdict')).toContainText('只添 1 件');
  await expect(page.locator('#total')).toHaveText('¥7.99');
});

test('图片未配置时不上传，精修返回后另行对比和下载',async ({page})=>{
  test.setTimeout(55000);
  let enabled=false,calls=0;
  const fixture=(await readFile('public/assets/products/80637737.png')).toString('base64');
  await page.route('**/api/image-refinement',async route=>{
    if(route.request().method()==='GET')return route.fulfill({json:{enabled}});
    calls++;
    const request=route.request().postDataJSON();
    expect(request.original.mimeType).toBe('image/jpeg');
    expect(request.preview.mimeType).toBe('image/jpeg');
    expect(request.reference.mimeType).toBe('image/jpeg');
    expect(request.original.data).not.toBe(request.preview.data);
    await route.fulfill({json:{image:{mimeType:'image/png',data:fixture},model:'test'}});
  });
  await page.goto('/?case=sunroom');
  await expect(page.locator('#scene canvas')).toHaveAttribute('data-photo-products','2');
  await page.locator('#placed [data-item=sunroom-0]').click();
  await page.locator('#refine-scene').click();
  await expect(page.locator('#refine-status')).toContainText('尚未配置');
  await expect(page.locator('#refine-generate')).toBeDisabled();
  await page.getByRole('button',{name:'关闭',exact:true}).click();
  enabled=true;
  await page.locator('#refine-scene').click();
  await expect(page.locator('#refine-status')).toContainText('发送给 Google');
  expect(calls).toBe(0);
  await page.locator('#refine-generate').click();
  await expect(page.locator('#refine-comparison')).toBeVisible();
  await expect(page.locator('#refine-download')).toHaveAttribute('download','摆好家-精修效果.png');
  expect(calls).toBe(1);
});

test('卧室的三维鲨鱼和床面接触随位置更新，实拍近景可切换',async ({page})=>{
  test.setTimeout(65000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error'&&message.text().includes('Shader Error'))errors.push(message.text());});
  await page.goto('/?case=bedroom');
  const canvas=page.locator('#scene canvas');
  await expect(canvas).toHaveAttribute('data-solid-products','1');
  await expect(canvas).toHaveAttribute('data-bedding-contacts','1');
  await page.locator('#placed [data-item=bedroom-1]').click();
  await expect(page.locator('#position-y')).toHaveValue('59');
  await page.locator('#toggle-detail').click();
  await expect(page.locator('#stage-image')).toHaveAttribute('src',/bedroom-detail\.jpg$/);
  await expect(canvas).toHaveAttribute('data-bedding-contacts','1');
  await page.locator('#position-x').fill('281');
  await page.locator('#position-x').press('Tab');
  await expect(page.locator('#position-x')).toHaveValue('281');
  await expect(canvas).toHaveAttribute('data-bedding-contacts','1');
  await page.locator('#quick-catalog [data-product="ikea-80603073"]').click();
  await expect(page.locator('#selection')).toContainText('猎豹幼崽');
  await expect(page.locator('#support-select')).toHaveValue('bedtop:top');
  await expect(canvas).toHaveAttribute('data-photo-products','3');
  await expect(canvas).toHaveAttribute('data-bedding-contacts','2');
  await page.locator('#toggle-before').click();
  await expect(canvas).toBeHidden();
  expect(errors).toEqual([]);
});

test('七组实拍商品案例可切换、对比和导出，不覆盖我的方案',async ({page})=>{
  test.setTimeout(65000);
  await page.goto('/');
  await page.locator('#save').click();
  const own=await page.evaluate(()=>localStorage['baihaojia-3d-v1']);
  for(const example of realCases){
    const {room,items}=caseLayout(example);
    expect(items.flatMap(item=>check(item,room,items))).toEqual([]);
    await page.locator('[data-case="'+example.id+'"]').click();
    await expect(page.locator('#stage-title')).toHaveText(example.name);
    await expect(page.locator('#scene canvas')).toHaveAttribute('data-photo-products',String(example.placements.length));
    await expect(page.locator('#verdict')).toHaveAttribute('data-error','false');
  }
  await page.locator('#toggle-before').click();
  await expect(page.locator('#scene canvas')).toBeHidden();
  await page.locator('#toggle-before').click();
  await expect(page.locator('#scene canvas')).toBeVisible();
  const download=page.waitForEvent('download');
  await page.locator('#download-scene').click();
  const file=await download;
  const bytes=await readFile(await file.path());
  expect(bytes.readUInt32BE(16)).toBe(1350);
  expect(bytes.readUInt32BE(20)).toBe(900);
  await page.locator('[data-case=mine]').click();
  await expect(page.locator('#stage-title')).toHaveText('示例实拍试摆');
  expect(await page.evaluate(()=>localStorage['baihaojia-3d-v1'])).toBe(own);
});

test('官网链接能匹配真实款式，本地商品图独立保存并按坐标试摆',async ({page})=>{
  test.setTimeout(65000);
  await page.goto('/');
  await page.locator('#room-product').click();
  await page.locator('[name=link]').fill('https://www.ikea.cn/cn/en/p/80637737/?from=case');
  await expect(page.locator('[name=w]')).toHaveValue('7');
  await expect(page.locator('[name=price]')).toHaveValue('29.99');
  await page.locator('#form-dialog button.primary').click();
  await expect(page.locator('#scene canvas')).toHaveAttribute('data-photo-products','1');
  await page.locator('#room-product').click();
  await page.locator('[name=picture]').setInputFiles('public/assets/products/60532604.png');
  for(const [key,value] of Object.entries({name:'我的编织小篮',w:'15',d:'15',h:'13'})){
    await page.locator('dialog [name='+key+']').fill(value);
  }
  await page.locator('#form-dialog button.primary').click();
  await expect(page.locator('#scene canvas')).toHaveAttribute('data-photo-products','2');
  await expect(page.locator('#selection')).toContainText('我的编织小篮');
  await expect(page.locator('#cost-note')).toContainText('仅含已核对');
  const before=await page.locator('#position-x').inputValue();
  await page.locator('#point-place').click();
  const frame=await page.locator('#scene canvas').boundingBox();
  await page.mouse.click(frame.x+frame.width*.57,frame.y+frame.height*.83);
  const saved=await page.evaluate(()=>JSON.parse(localStorage['baihaojia-3d-v1']));
  const item=saved.items.find(i=>i.name==='我的编织小篮');
  expect(item).toBeDefined();
  expect(item.x).not.toBe(Number(before));
  expect(item.cents).toBeNull();
  await page.reload();
  await expect(page.locator('#scene canvas')).toHaveAttribute('data-photo-products','2');
  await page.locator('.sidebar [data-nav=catalog]').click();
  await expect(page.getByAltText('我的编织小篮 商品图')).toBeVisible();
});
