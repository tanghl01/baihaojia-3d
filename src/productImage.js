export async function prepareProductImage(file, removeBackground=true) {
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024) {
    throw Error('商品图请使用 12 MB 以内的 PNG、JPEG 或 WebP。');
  }
  const source=await createImageBitmap(file);
  const scale=Math.min(1,900/Math.max(source.width,source.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(source.width*scale));
  canvas.height=Math.max(1,Math.round(source.height*scale));
  const context=canvas.getContext('2d',{willReadFrequently:true});
  context.drawImage(source,0,0,canvas.width,canvas.height);source.close();
  const {width:w,height:h}=canvas;
  const image=context.getImageData(0,0,w,h);
  const {data}=image;
  if(removeBackground&&!data.some((value,index)=>index%4===3&&value<32)) {
    const edges=[0,w-1,(h-1)*w,w*h-1];
    const corners=edges.map(i=>Array.from(data.subarray(i*4,i*4+3)));
    const queue=new Uint32Array(w*h), used=new Uint8Array(w*h);
    let head=0,tail=0;
    function offer(index) {
      if (used[index])return;
      used[index]=1;
      const start=index*4;
      const near=corners.some(color=>Math.hypot(data[start]-color[0],data[start+1]-color[1],data[start+2]-color[2])<41);
      if(near)queue[tail++]=index;
    }
    for(let x=0;x<w;x++){offer(x);offer((h-1)*w+x);}
    for(let y=0;y<h;y++){offer(y*w);offer(y*w+w-1);}
    while(head<tail) {
      const index=queue[head++],x=index%w;
      data[index*4+3]=0;
      if(x>0)offer(index-1);
      if(x<w-1)offer(index+1);
      if(index>=w)offer(index-w);
      if(index+w<w*h)offer(index+w);
    }
    context.putImageData(image,0,0);
  }
  let left=w,top=h,right=0,bottom=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>40) {
    left=Math.min(x,left);top=Math.min(y,top);right=Math.max(x,right);bottom=Math.max(y,bottom);
  }
  if(right<=left||bottom<=top) throw Error('没有保留到商品主体。可关闭去背景，或改用透明背景 PNG。');
  const cropped=document.createElement('canvas');
  cropped.width=right-left+1;cropped.height=bottom-top+1;
  cropped.getContext('2d').drawImage(canvas,left,top,cropped.width,cropped.height,0,0,cropped.width,cropped.height);
  return new Promise((resolve,reject)=>cropped.toBlob(
    blob=>blob?resolve(blob):reject(Error('浏览器无法处理这张商品图。')),'image/png'));
}

export function knownProduct(url, products) {
  const host=url.hostname.replace(/^www\./,'');
  const path=url.pathname.replace(/\/$/,'');
  if(host==='ikea.cn'&&/^\/cn\/(zh|en)\/p\//.test(path)) {
    const sku=path.match(/(?:^|[-/])(\d{8})$/)?.[1];
    if(sku)return products.find(item=>item.id==='ikea-'+sku);
  }
  return products.find(item=>[item.source,item.listing].filter(Boolean).some(link=>{
    const candidate=new URL(link);
    return candidate.hostname.replace(/^www\./,'')===host&&candidate.pathname.replace(/\/$/,'')===path
      && candidate.search===url.search;
  }));
}
