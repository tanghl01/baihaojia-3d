const endpoint='/api/image-refinement';

async function asImage(blob) {
  const source=await createImageBitmap(blob);
  const scale=Math.min(1,1450/Math.max(source.width,source.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(source.width*scale));
  canvas.height=Math.max(1,Math.round(source.height*scale));
  const context=canvas.getContext('2d');
  context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(source,0,0,canvas.width,canvas.height);
  source.close();
  const data=canvas.toDataURL('image/jpeg',.91).split(',')[1];
  return {mimeType:'image/jpeg',data};
}

export function imageRefineDialog({capture,selectedImage}) {
  const dialog=document.getElementById('refine-dialog');
  const status=document.getElementById('refine-status');
  const start=document.getElementById('refine-generate');
  const result=document.getElementById('refine-result');
  const save=document.getElementById('refine-download');
  const draft=document.getElementById('refine-draft');
  let abort, source, draftUrl;

  function reset() {
    abort?.abort();
    abort=new AbortController();
    if(draftUrl)URL.revokeObjectURL(draftUrl);
    draftUrl=null;source=null;
    result.removeAttribute('src');draft.removeAttribute('src');
    document.getElementById('refine-comparison').hidden=true;
    save.hidden=true;save.removeAttribute('href');
    start.disabled=true;start.textContent='生成精修图';
  }

  dialog.addEventListener('close',()=>{if(!dialog.open)reset();});
  start.addEventListener('click',async ()=>{
    if(!source)return;
    const running=abort;
    start.disabled=true;start.textContent='正在精修…';
    status.textContent='正在调整光线、接触阴影和材质。';
    try{
      const [original,preview,reference]=await Promise.all([
        asImage(source.original),asImage(source.preview),source.reference?asImage(source.reference):null
      ]);
      const response=await fetch(endpoint,{
        method:'POST',signal:running.signal,
        headers:{'content-type':'application/json'},
        body:JSON.stringify({original,preview,reference,aspect:source.aspect})
      });
      const payload=await response.json();
      if(!response.ok)throw Error(payload.error||'暂时无法生成精修图。');
      const {mimeType,data}=payload.image??{};
      if(!['image/jpeg','image/png','image/webp'].includes(mimeType)||typeof data!=='string')throw Error('服务未返回可预览的图片。');
      if(running.signal.aborted)return;
      result.src=`data:${mimeType};base64,${data}`;
      draft.src=draftUrl;
      save.href=result.src;
      save.download='摆好家-精修效果.'+mimeType.split('/')[1];
      save.hidden=false;
      document.getElementById('refine-comparison').hidden=false;
      status.textContent='已生成精修效果。尺寸、位置和预算以试摆工作台的数据为准。';
    }catch(error){
      if(!running.signal.aborted)status.textContent=error.message;
    }finally{
      if(!running.signal.aborted){start.disabled=false;start.textContent='重新生成';}
    }
  });
  return async ()=>{
    if(dialog.open)return;
    reset();
    const opening=abort;
    status.textContent='正在检查图片模型连接。';
    dialog.showModal();
    try {
      const response=await fetch(endpoint,{signal:opening.signal});
      const config=await response.json();
      if(!response.ok||!config.enabled)throw Error('图片模型尚未配置。你仍可在工作台直接导出效果图。');
      const reference=selectedImage();
      const [images,product]=await Promise.all([
        capture(),reference?fetch(reference,{signal:opening.signal}).then(r=>r.ok?r.blob():null).catch(()=>null):null
      ]);
      if(opening.signal.aborted)return;
      source={...images,reference:product};
      draftUrl=URL.createObjectURL(source.preview);
      status.textContent='点击生成后，原房间照片、当前试摆图和选中商品图会发送给 Google 图片模型。';
      start.disabled=false;
    }catch(error){
      if(opening.signal.aborted)return;
      status.textContent=error instanceof SyntaxError?'图片模型尚未配置。你仍可在工作台直接导出效果图。':error.message;
    }
  };
}
