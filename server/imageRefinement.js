const defaultModel='gemini-nano-banana-2.1';
const models=new Set([defaultModel,'gemini-3-pro-image','gemini-3.1-flash-image']);
const imageTypes=new Set(['image/jpeg','image/png','image/webp']);
const maxBytes=10*1024*1024;

class RequestError extends Error {
  constructor(status,message){super(message);this.status=status;}
}

function respond(res,status,value) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(value));
}

function readJson(req) {
  return new Promise((resolve,reject)=>{
    let size=0;
    const chunks=[];
    req.on('data',chunk=>{
      size+=chunk.length;
      if(size<=maxBytes)chunks.push(chunk);
      else reject(new RequestError(413,'照片太大。请用分辨率更低的图片试摆。'));
    });
    req.on('error',reject);
    req.on('end',()=>{
      if(size>maxBytes)return;
      try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));}
      catch{reject(new RequestError(400,'无法读取精修所需的图片。'));}
    });
  });
}

function imagePart(value) {
  if(!imageTypes.has(value?.mimeType)||typeof value.data!=='string'||
      value.data.length>4000000||!/^[A-Za-z0-9+/]+={0,2}$/.test(value.data)) {
    throw new RequestError(400,'图片格式或大小不合适。');
  }
  return {type:'image',mime_type:value.mimeType,data:value.data};
}

const directions=`Edit the placement preview in image 2 into a realistic interior photograph.
Image 1 is the original unmodified room photo, and determines the exact framing, room geometry, furniture, and direction and color of light.
Image 2 is the current placement preview, and fixes the identity, size, count, orientation and location of each added object, including contact points.
An optional image 3 shows the selected product for shape and material reference only. Do not insert a second copy.
Whole frame must match image 1. Preserve the architecture, existing furniture, outlets, background and source camera.
Improve only the integration of the added objects: match local reflections, soft contact shadows and occlusion, material grain, and for soft items, subtle compression on the support.
Keep real product shape and color. No visual redesign, new accessories, lighting fixtures, text, frames, or split-screen.
Return a single photograph with the original composition and crop.`;

export function imageRefinement(settings={}) {
  const key=settings.GEMINI_API_KEY?.trim();
  const requested=settings.GEMINI_IMAGE_MODEL?.trim();
  const model=models.has(requested)?requested:defaultModel;
  let pending=false;
  const middleware=async (req,res,next)=>{
    if(req.url!=='/api/image-refinement')return next();
    if(req.method==='GET')return respond(res,200,{enabled:Boolean(key),model});
    if(req.method!=='POST')return respond(res,405,{error:'此入口只接收精修请求。'});
    const origin=req.headers.origin;
    const ownOrigin=origin===`http://${req.headers.host}`||origin===`https://${req.headers.host}`;
    if(!ownOrigin||!req.headers['content-type']?.startsWith('application/json')) {
      return respond(res,403,{error:'请从当前网页发起精修。'});
    }
    if(!key)return respond(res,503,{error:'网页尚未连接图片模型。'});
    if(pending)return respond(res,429,{error:'已有一张图片在生成，请等它完成。'});
    pending=true;
    try{
      const request=await readJson(req);
      const original=imagePart(request?.original), preview=imagePart(request?.preview);
      const input=[{type:'text',text:directions},original,preview];
      if(request.reference)input.push(imagePart(request.reference));
      const ratios={'1:1':1,'3:2':1.5,'2:3':2/3,'4:3':4/3,'3:4':.75,'16:9':16/9,'9:16':9/16};
      const aspect=Number(request.aspect)||1.5;
      const nearest=Object.entries(ratios).reduce((best,entry)=>
        Math.abs(Math.log(aspect/entry[1]))<Math.abs(Math.log(aspect/best[1]))?entry:best)[0];
      const remote=await fetch('https://generativelanguage.googleapis.com/v1beta/interactions',{
        method:'POST',
        headers:{'content-type':'application/json','x-goog-api-key':key,'Api-Revision':'2026-05-20'},
        body:JSON.stringify({model,input,store:false,response_format:{type:'image',aspect_ratio:nearest,image_size:'1K'}}),
        signal:AbortSignal.timeout(90000)
      });
      if(!remote.ok)return respond(res,502,{error:`图片服务暂不可用（${remote.status}）。布局仍可继续编辑。`});
      const data=await remote.json();
      const output=data.steps?.filter(step=>step.type==='model_output').flatMap(step=>step.content??[])
        .filter(block=>block.type==='image'&&imageTypes.has(block.mime_type)&&block.data).at(-1);
      if(!output)return respond(res,502,{error:'模型未返回图片。可换一张照片再试。'});
      respond(res,200,{image:{mimeType:output.mime_type,data:output.data},model});
    }catch(error){
      if(error instanceof RequestError)respond(res,error.status,{error:error.message});
      else respond(res,502,{error:'图片服务连接中断或超时。布局仍可继续编辑。'});
    }finally{pending=false;}
  };
  return {name:'local-image-refinement',
    configureServer(server){server.middlewares.use(middleware);},
    configurePreviewServer(server){server.middlewares.use(middleware);}
  };
}
