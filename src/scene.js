import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clearRoomColor } from './scenePalette.js';
import { check, elevation, footprint } from './layout.js';
import { assetPath, configureModelRenderer, fitFurniture, loadModel, modelFor } from './models.js';
import {createBedContact,createPlushShark} from './softPlacement.js';
import {createGlassRing} from './designObjects.js';

const solidForms={'plush-shark':createPlushShark,'glass-ring':createGlassRing};

function box(parent,w,h,d,x,y,z,color) {
  const geometry=h>1&&w>1&&d>1 ? new RoundedBoxGeometry(w,h,d,1,Math.min(.28,w/6,h/6,d/6)) : new T.BoxGeometry(w,h,d);
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.73}));
  mesh.position.set(x,y,z);
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}
function cylinder(parent,top,bottom,h,y,color) {
  const mesh=new T.Mesh(new T.CylinderGeometry(top,bottom,h,32),new T.MeshStandardMaterial({color,roughness:.65}));
  mesh.position.y=y;mesh.castShadow=true;parent.add(mesh);
}
function furniture(item) {
  const {w,d,h}=item,c=item.color;
  const g=new T.Group();
  const board=(width,height,depth,x,y,z,color=c)=>box(g,width,height,depth,x,y,z,color);
  if(item.kind==='bed') {
    board(w,25,d,0,12.5,0,'#b19778');
    board(w-4,19,d-4,0,34,0,'#e3e0d8');
    board(w,55,6,0,27.5,-d/2+3,'#b19778');
    board(w-6,7,d*.67,0,46,d*.14,c);
    for(const x of [-w/4,w/4]) board(w*.39,9,d*.19,x,47,-d*.33,'#f8f3e9');
  } else if(item.kind==='desk') {
    board(w,5,d,0,h-2.5,0);
    for(const x of [-w/2+6,w/2-6]) for(const z of [-d/2+6,d/2-6]) board(5,h-5,5,x,(h-5)/2,z);
    board(39,24,3,0,h+16,-d*.24,'#34434b');
    board(13,3,10,0,h+1.5,-d*.24,'#34434b');
  } else if(item.kind==='chair') {
    board(w-3,8,d-4,0,h*.53,0);
    board(w-5,h*.43,6,0,h*.785,-d/2+4);
    for(const x of [-w/2+6,w/2-6]) for(const z of [-d/2+6,d/2-6]) board(4,h*.50,4,x,h*.25,z,'#535753');
  } else if(item.kind==='lamp') {
    cylinder(g,(item.base||w)/2,(item.base||w)/2,3,1.5,c);
    cylinder(g,1.15,1.15,h-16,(h-16)/2,c);
    cylinder(g,w/2,4,15,h-7.5,'#f4ebd9');
    cylinder(g,w/2-.7,w/2-.7,.8,h-.4,'#fff7dd');
  } else if(['kallax','shoe','narrow'].includes(item.kind)) {
    const thickness=item.kind==='kallax'?3.3:1.7;
    const shelves=item.kind==='kallax'?5:3;
    const inset=item.kind==='shoe'?4:0;
    for(let i=0;i<shelves;i++) board(w,thickness,d,0,inset+thickness/2+(h-thickness-inset)*i/(shelves-1),0);
    if(item.kind==='kallax'){
      for(const x of [-w/2+thickness/2,0,w/2-thickness/2]) board(thickness,h,d,x,h/2,0);
    }else{
      for(const x of [-w/2+thickness/2,w/2-thickness/2])
        for(const z of [-d/2+thickness/2,d/2-thickness/2]) board(thickness,h,thickness,x,h/2,z,'#575554');
    }
  } else {
    board(w,h,d,0,h/2,0);
    if(item.kind==='cabinet'){
      for(const x of [-w*.24,w*.24]){
        board(w*.46,h*.92,1,x,h*.49,d/2-.4,'#a67c58');
        board(8,1.5,2,x,h*.67,d/2+1,'#ead1b1');
      }
    }
  }
  g.traverse(o=>{if(o.isMesh)o.userData.itemId=item.id;});
  return g;
}

export function createScene(host,onSelect,onMove){
  const scene=new T.Scene();
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  configureModelRenderer(renderer);
  const camera=new T.PerspectiveCamera(33,1,1,4500);
  const photoCamera=new T.PerspectiveCamera(55,1,1,4500);
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.domElement.setAttribute('aria-label','可拖动家具的三维房间');
  host.prepend(renderer.domElement);
  const orbit=new OrbitControls(camera,renderer.domElement);
  orbit.enableDamping=false;orbit.maxPolarAngle=Math.PI*.48;orbit.minDistance=200;orbit.maxDistance=2700;
  const ambient=new T.HemisphereLight('#f3f6ff','#b1a08d',1.1);
  const sun=new T.DirectionalLight('#fff5e9',2.15);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);
  sun.shadow.bias=-.0005;
  sun.shadow.normalBias=.35;
  sun.shadow.radius=3;
  scene.add(ambient,sun,sun.target);
  const structure=new T.Group(), objects=new T.Group(), scan=new T.Group();
  scene.add(structure,objects,scan);
  const shadowFloor=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShadowMaterial({opacity:.24,depthWrite:false}));
  shadowFloor.rotation.x=-Math.PI/2;
  shadowFloor.receiveShadow=true;
  shadowFloor.visible=false;
  scene.add(shadowFloor);
  const ray=new T.Raycaster(), point=new T.Vector2();
  const plane=new T.Plane(new T.Vector3(0,1,0),0);
  const hit=new T.Vector3();
  const meshes=new Map();
  const localModels=new Map();
  const productImages=new Map(), photoLayers=new Map();
  const beddingLayers=new Map();
  const beddingGroup=new T.Group();
  scene.add(beddingGroup);
  const photoObjects=new T.Group();
  scene.add(photoObjects);
  const softShadow=document.createElement('canvas');
  softShadow.width=softShadow.height=64;
  const paint=softShadow.getContext('2d');
  const gradient=paint.createRadialGradient(32,32,1,32,32,30);
  gradient.addColorStop(0,'rgba(23,17,13,.36)');
  gradient.addColorStop(.45,'rgba(23,17,13,.21)');
  gradient.addColorStop(1,'rgba(23,17,13,0)');
  paint.fillStyle=gradient;paint.fillRect(0,0,64,64);
  const shadowTexture=new T.CanvasTexture(softShadow);
  shadowTexture.colorSpace=T.SRGBColorSpace;
  let room, items=[],selected=null, drag=null, outline=null, photo=null, scanState=null, drawing=false;
  const canvas=renderer.domElement;
  const activeCamera=()=>photo?.calibration ? photoCamera : camera;
  const itemVisible=item=>Boolean(photo ? (photo.showExisting||!item.owned||item.showOnPhoto) : (!scanState||!item.owned||item.showOnPhoto));
  const render=()=>{
    if(drawing)return;
    drawing=true;
    requestAnimationFrame(()=>{
      drawing=false;
      if(canvas.hidden||!host.clientWidth||!host.clientHeight)return;
      renderer.setClearColor(clearRoomColor(),photo?0:1);
      renderer.render(scene,activeCamera());
    });
  };
  const hdr=new HDRLoader();
  let defaultEnvironment, bedroomEnvironment, loadingBedroom=false;
  const curatedLights=new Map();
  let beddingPhotoUrl, beddingPhotoTexture;
  function setLighting() {
    if(!room)return;
    const {w,d,h}=room;
    if(photo?.bedding) {
      sun.target.position.set(w*.5,59,d*.6);
      sun.position.copy(sun.target.position).add(new T.Vector3(-198,225,-140));
      ambient.intensity=1.05;
      ambient.color.set('#edf1fc');
      ambient.groundColor.set('#d6c1aa');
      sun.color.set('#fff3e2');sun.intensity=1.68;
      scene.environment=bedroomEnvironment??defaultEnvironment??null;
      scene.environmentIntensity=.5;
      if(!bedroomEnvironment&&!loadingBedroom) {
        loadingBedroom=true;
        hdr.load(assetPath('cases/bedroom-light.hdr'),texture=>{
          texture.mapping=T.EquirectangularReflectionMapping;
          bedroomEnvironment=texture;setLighting();render();
        },undefined,()=>{});
      }
      return;
    }
    if(photo?.environment) {
      const name=photo.environment;
      sun.target.position.set(w*.45,50,d*.46);
      sun.position.copy(sun.target.position).add(new T.Vector3((photo.windowSide??1)*155,225,-56));
      ambient.intensity=1.22;
      ambient.color.set('#f6f4ff');ambient.groundColor.set('#e0c6aa');
      sun.color.set('#fff3e0');sun.intensity=1.77;
      scene.environment=curatedLights.get(name)??defaultEnvironment??null;
      scene.environmentIntensity=.65;
      if(!curatedLights.has(name)){
        curatedLights.set(name,null);
        hdr.load(assetPath('cases/'+name+'-light.hdr'),texture=>{
          texture.mapping=T.EquirectangularReflectionMapping;
          curatedLights.set(name,texture);setLighting();render();
        },undefined,()=>{});
      }
      return;
    }
    sun.position.set(w*.8,h*2,d*.85);
    sun.target.position.set(w/2,0,d/2);
    ambient.intensity=1.1;
    ambient.color.set('#f3f6ff');ambient.groundColor.set('#b1a08d');
    sun.color.set('#fff5e9');sun.intensity=2.15;
    scene.environment=defaultEnvironment??null;
    scene.environmentIntensity=.72;
  }
  hdr.load(assetPath('sample-room.hdr'),texture=>{
    texture.mapping=T.EquirectangularReflectionMapping;
    defaultEnvironment=texture;setLighting();
    render();
  },undefined,()=>{});
  const floorTextures={};
  for (const [slot,name] of [['map','Diffuse'],['normalMap','nor_gl'],['roughnessMap','Rough']]) {
    new T.TextureLoader().load(assetPath(`floor-${name}.jpg`),texture=>{
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      if (slot==='map') texture.colorSpace=T.SRGBColorSpace;
      texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      floorTextures[slot]=texture;
      if(room) applyFloorTextures();
      render();
    },undefined,()=>{});
  }
  let floorMaterial;
  function applyFloorTextures(){
    if(!floorMaterial) return;
    for (const [slot,texture] of Object.entries(floorTextures)) {
      texture.repeat.set(room.w/170,room.d/170);
      floorMaterial[slot]=texture;
    }
    if(floorTextures.map) floorMaterial.color.set('#ffffff');
    floorMaterial.needsUpdate=true;
  }
  const dispose=o=>o.traverse(x=>{if(!x.userData.sharedModel){x.geometry?.dispose();x.material?.dispose();}});
  function clear(group){for(const child of [...group.children]){dispose(child);group.remove(child);}}
  function reset(){
    if(!room)return;
    const span=Math.max(room.w,room.d,room.h);
    if(scanState) {
      orbit.target.set(room.w/2,room.h*.43,room.d*.24);
      camera.position.set(room.w*.54,room.h*.55,room.d*.82);
      orbit.minDistance=20;
      orbit.maxDistance=span*3.8;
      orbit.update();render();
      return;
    }
    orbit.target.set(room.w*.5,room.h*.23,room.d*.53);
    const aspect=host.clientWidth/Math.max(1,host.clientHeight);
    const distance=Math.max(1.12,1.20/Math.max(.65,aspect));
    camera.position.set(room.w*.5+span*.93*distance,room.h*.23+(span*1.02-room.h*.23)*distance,room.d*.5+span*1.25*distance);
    orbit.minDistance=span*.45;
    orbit.maxDistance=span*3.8;
    orbit.update();render();
  }
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    if(photo?.aspect) {
      const width=Math.min(w,h*photo.aspect);
      const height=width/photo.aspect;
      Object.assign(canvas.style,{position:'absolute',left:`${(w-width)/2}px`,top:`${(h-height)/2}px`,width:`${width}px`,height:`${height}px`});
      renderer.setSize(width,height,false);
    } else {
      for(const key of ['position','left','top','width','height']) canvas.style.removeProperty(key);
      renderer.setSize(w,h,false);
    }
    camera.aspect=w/h;camera.updateProjectionMatrix();render();
  }
  new ResizeObserver(resize).observe(host);
  orbit.addEventListener('change',render);
  function setupRoom(next){
    room=next;clear(structure);
    const {w,d,h,doorW,doorX}=room;
    box(structure,w+12,8,d+12,w/2,-5,d/2,'#b9a792');
    const floor=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({color:'#dbccba',roughness:.83,normalScale:new T.Vector2(.7,.7)}));
    floor.rotation.x=-Math.PI/2;floor.position.set(w/2,0,d/2);floor.receiveShadow=true;
    structure.add(floor);floorMaterial=floor.material;
    applyFloorTextures();
    shadowFloor.scale.set(w,d,1);shadowFloor.position.set(w/2,.09,d/2);
    box(structure,5,h,d,0,h/2,d/2,'#e6e3d9');
    const winW=w*.34, winX=w*.48, sill=h*.36, winH=h*.44;
    const first=winX-winW/2,last=winX+winW/2;
    box(structure,first,h,5,first/2,h/2,0,'#eeebe1');
    box(structure,w-last,h,5,(last+w)/2,h/2,0,'#eeebe1');
    box(structure,winW,sill,5,winX,sill/2,0,'#eeebe1');
    box(structure,winW,h-sill-winH,5,winX,(h+sill+winH)/2,0,'#eeebe1');
    box(structure,winW,winH,1,winX,sill+winH/2,0,'#c7dfec');
    box(structure,3,winH,4,winX,sill+winH/2,2,'#faf8f1');
    box(structure,winW,2,5,winX,sill+winH/2,2,'#faf8f1');
    box(structure,winW+8,3,10,winX,sill,3,'#fbf9f3');
    box(structure,doorW,.12,doorW,doorX+doorW/2,.10,d-doorW/2,'#edd1a0');
    setLighting();
    Object.assign(sun.shadow.camera,{left:-w,right:w,top:d,bottom:-d,far:Math.max(w,d,h)*4});
    sun.shadow.camera.updateProjectionMatrix();
    reset();
  }
  function configureBackground(nextPhoto) {
    photo=nextPhoto;
    structure.visible=!photo&&!scanState;
    scan.visible=!photo&&Boolean(scanState);
    shadowFloor.visible=Boolean(photo?.calibration);
    orbit.enabled=!photo&&!drag;
    if(photo?.calibration) {
      const {matrix,fov,aspect}=photo.calibration;
      new T.Matrix4().fromArray(matrix).decompose(photoCamera.position,photoCamera.quaternion,new T.Vector3());
      photoCamera.aspect=aspect;photoCamera.fov=fov;photoCamera.updateProjectionMatrix();
      photoCamera.updateMatrixWorld();
    }
    if(photo?.bedding&&photo.background!==beddingPhotoUrl) {
      beddingPhotoUrl=photo.background;
      beddingPhotoTexture?.dispose();beddingPhotoTexture=null;
      const requested=beddingPhotoUrl;
      new T.TextureLoader().load(requested,texture=>{
        if(requested!==beddingPhotoUrl){texture.dispose();return;}
        texture.colorSpace=T.SRGBColorSpace;
        beddingPhotoTexture=texture;syncBedding();render();
      },undefined,()=>{});
    }
    setLighting();
    syncPhotos();
    syncBedding();
    resize();drawCheck();
  }
  const sitsOnBedding=item=>photo?.bedding&&items.find(i=>i.id===item.supportId)?.kind==='bedSurface';
  function syncBedding() {
    const candidates=items.filter(item=>item.softContact&&sitsOnBedding(item)&&itemVisible(item));
    for(const [id,contact] of beddingLayers){
      if(candidates.some(i=>i.id===id)&&beddingPhotoTexture)continue;
      beddingGroup.remove(contact);dispose(contact);beddingLayers.delete(id);
    }
    if(!beddingPhotoTexture)return;
    for(const item of candidates) {
      let contact=beddingLayers.get(item.id);
      if(!contact){
        contact=createBedContact(beddingPhotoTexture);
        beddingLayers.set(item.id,contact);beddingGroup.add(contact);
      }
      const support=items.find(i=>i.id===item.supportId);
      const visible=!check(item,room,items).includes('超出承托面');
      const wide=footprint(item),shark=item.form==='plush-shark';
      const left=Math.min(wide.w*(shark?1.42:.92),(support.w/2-Math.abs(item.x-support.x))*2);
      const depth=Math.min(wide.d*(shark?1.9:.68),(support.d/2-Math.abs(item.z-support.z))*2);
      contact.visible=visible&&left>0&&depth>0;
      contact.position.set(item.x+.4,elevation(item,items)+.08,item.z+.6);
      contact.scale.set(left,1,depth);
      contact.material.uniforms.roomPhoto.value=beddingPhotoTexture;
      contact.material.uniforms.pressure.value=shark ? .94 : .34;
    }
    canvas.dataset.beddingContacts=String([...beddingLayers.values()].filter(mesh=>mesh.visible).length);
  }
  function visualUrl(item) {
    if(solidForms[item.form]&&!productImages.has(item.productId))return null;
    return productImages.get(item.productId)??(item.image&&assetPath(item.image));
  }
  function buildPhotoLayer(item, imageUrl) {
    const group=new T.Group();
    const shape=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
      transparent:true,alphaTest:.025,side:T.DoubleSide,toneMapped:false
    }));
    shape.visible=false;
    shape.userData.itemId=item.id;
    const shadow=new T.Mesh(new T.PlaneGeometry(1,1),
      new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,toneMapped:false}));
    shadow.rotation.x=-Math.PI/2;
    shadow.position.y=.12;shadow.renderOrder=-1;
    group.add(shadow,shape);photoObjects.add(group);
    const entry={group,shadow,shape,source:imageUrl,ready:false};
    new T.TextureLoader().load(imageUrl,texture=>{
      if(photoLayers.get(item.id)!==entry){texture.dispose();return;}
      texture.colorSpace=T.SRGBColorSpace;
      texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      shape.material.map=texture;shape.material.needsUpdate=true;
      entry.ready=true;
      syncPhotos();render();
    },undefined,()=>{});
    return entry;
  }
  function syncPhotos() {
    const active=new Map(items.map(i=>[i.id,i]));
    for(const [id,entry] of photoLayers) {
      const item=active.get(id);
      if(item&&visualUrl(item)===entry.source)continue;
      entry.shape.material.map?.dispose();dispose(entry.group);
      photoObjects.remove(entry.group);photoLayers.delete(id);
    }
    let visible=0;
    for(const item of items) {
      const usePhoto=Boolean(photo?.calibration&&itemVisible(item));
      const url=usePhoto&&visualUrl(item);
      let entry=photoLayers.get(item.id);
      if(url&&!entry){entry=buildPhotoLayer(item,url);photoLayers.set(item.id,entry);}
      if(meshes.has(item.id))meshes.get(item.id).visible=itemVisible(item)&&!(url&&entry?.ready);
      if(!entry)continue;
      entry.group.visible=Boolean(url&&entry.ready);
      if(!entry.group.visible)continue;
      visible++;
      const y=elevation(item,items);
      entry.group.position.set(item.x,y,item.z);
      const aspect=entry.shape.material.map.image.width/entry.shape.material.map.image.height;
      const height=item.photoWidth?item.photoWidth/aspect:item.h;
      entry.shape.position.y=height/2;
      entry.shape.scale.set(height*aspect,height,1);
      entry.shape.rotation.y=Math.atan2(photoCamera.position.x-item.x,photoCamera.position.z-item.z);
      const onBed=sitsOnBedding(item)&&item.softContact;
      if(onBed)entry.shape.position.y-=1.55;
      entry.shape.visible=true;
      entry.shape.material.color.set(photo.tint??'#f2eee8');
      entry.shadow.visible=true;
      entry.shadow.material.opacity=onBed ? .92 : 1;
      if(onBed) entry.shadow.scale.set(height*aspect*.94,item.d*.49,1);
      else entry.shadow.scale.set(item.w*1.26,item.d*1.24,1);
    }
    const solids=items.filter(i=>photo?.calibration&&solidForms[i.form]&&!visualUrl(i)&&itemVisible(i));
    canvas.dataset.photoProducts=String(visible+solids.length);
    canvas.dataset.solidProducts=String(solids.length);
  }
  function setProductImage(id,url) {
    if(url)productImages.set(id,url);else productImages.delete(id);
    syncPhotos();render();
  }
  function positionFromPhoto(event,height) {
    if(!photo?.calibration)return null;
    setRay(event);
    return ray.ray.intersectPlane(new T.Plane(plane.normal,-height),new T.Vector3());
  }
  function snapshot(image, occlusion) {
    const output=document.createElement('canvas');
    output.width=image?.naturalWidth||canvas.width;
    output.height=image?.naturalHeight||canvas.height;
    const context=output.getContext('2d');
    if(image)context.drawImage(image,0,0,output.width,output.height);
    if(!canvas.hidden) {
      const indicator=outline?.visible;
      const {x:width,y:height}=renderer.getSize(new T.Vector2());
      const ratio=renderer.getPixelRatio();
      if(outline)outline.visible=false;
      try{
        renderer.setPixelRatio(1);
        renderer.setSize(output.width,output.height,false);
        renderer.setClearColor(clearRoomColor(),photo?0:1);
        renderer.render(scene,activeCamera());
        context.drawImage(canvas,0,0);
      } finally {
        renderer.setPixelRatio(ratio);renderer.setSize(width,height,false);
        if(outline)outline.visible=indicator;
        render();
      }
    }
    if(occlusion?.naturalWidth)context.drawImage(occlusion,0,0,output.width,output.height);
    return new Promise(resolve=>output.toBlob(resolve,'image/png'));
  }
  function setScan(data, options) {
    scan.clear();
    scanState=data;
    if(data) {
      const asset=new T.Group();
      asset.add(data);
      asset.rotation.y=options.yaw*Math.PI/180;
      const box=new T.Box3().setFromObject(asset,true);
      const size=box.getSize(new T.Vector3());
      const center=box.getCenter(new T.Vector3());
      const scale=options.width/size.x;
      const root=new T.Group();
      root.scale.setScalar(scale);
      root.add(asset);
      root.position.set(room.w/2-center.x*scale+(options.x??0),-box.min.y*scale+options.height,room.d/2-center.z*scale+(options.z??0));
      scan.add(root);
    }
    reset();
    configureBackground(photo);
  }
  function setItemModel(id,template) {
    if(template) localModels.set(id,template);
    else localModels.delete(id);
    if(meshes.has(id)){
      const mesh=meshes.get(id);
      dispose(mesh);objects.remove(mesh);meshes.delete(id);
      sync(items,selected);
    }
  }
  function drawCheck() {
    if(outline){scene.remove(outline);dispose(outline);outline=null;}
    const item=items.find(i=>i.id===selected);
    if(!item||!itemVisible(item)){render();return;}
    const {w,d}=footprint(item);
    const color=check(item,room,items).length?'#dc4545':'#3676eb';
    const y=elevation(item,items)+.6;
    const coords=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([x,z])=>new T.Vector3(item.x+x,y,item.z+z));
    outline=new T.LineLoop(new T.BufferGeometry().setFromPoints(coords),new T.LineBasicMaterial({color,depthTest:false}));
    outline.renderOrder=8;scene.add(outline);render();
  }
  function sync(active, activeId){
    const before=new Map(items.map(i=>[i.id,i]));
    items=active;selected=activeId;
    for(const [id,mesh] of [...meshes]){
      const next=active.find(i=>i.id===id),old=before.get(id);
      if(!next||['w','d','h','color','kind','form','lit'].some(k=>next[k]!==old?.[k])){
        objects.remove(mesh);dispose(mesh);meshes.delete(id);
      }
    }
    for(const item of active){
      let mesh=meshes.get(item.id);
      if(!mesh){
        mesh=new T.Group();meshes.set(item.id,mesh);objects.add(mesh);
        mesh.add(solidForms[item.form]?.(item)??furniture(item));
        const slug=modelFor(item);
        const template=localModels.get(item.id);
        if(template||slug) Promise.resolve(template||loadModel(slug)).then(model=>{
          if(meshes.get(item.id)!==mesh)return;
          clear(mesh);mesh.add(fitFurniture(model,item));render();
          mesh.userData.textured=true;
          canvas.dataset.textured=String([...meshes.values()].filter(m=>m.userData.textured).length);
        }).catch(()=>{});
      }
      const sinking=item.form==='plush-shark'&&sitsOnBedding(item)?1.35:0;
      mesh.position.set(item.x,elevation(item,active)-sinking,item.z);
      const softYaw=item.form==='plush-shark'&&sitsOnBedding(item)?14:0;
      mesh.rotation.y=(-item.angle+softYaw)*Math.PI/180;
      mesh.visible=itemVisible(item);
    }
    syncPhotos();syncBedding();drawCheck();
  }
  function setRay(e){
    const rect=canvas.getBoundingClientRect();
    point.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
    ray.setFromCamera(point,activeCamera());
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||drag)return;
    setRay(e);
    const groups=[...objects.children,...photoObjects.children].filter(o=>o.visible);
    const selectedMesh=ray.intersectObjects(groups,true).find(h=>h.object.userData.itemId&&h.object.visible)?.object;
    if(!selectedMesh)return;
    const item=items.find(i=>i.id===selectedMesh.userData.itemId);
    if(!item)return;
    onSelect(item.id);
    plane.constant=-elevation(item,items);
    if(item.locked||!ray.ray.intersectPlane(plane,hit))return;
    drag={id:item.id,dx:item.x-hit.x,dz:item.z-hit.z,pointer:e.pointerId};
    orbit.enabled=false;
    canvas.style.cursor='grabbing';
    canvas.setPointerCapture(e.pointerId);
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(drag?.pointer!==e.pointerId)return;
    setRay(e);
    if(ray.ray.intersectPlane(plane,hit))onMove(drag.id,Math.round(hit.x+drag.dx),Math.round(hit.z+drag.dz),false);
  });
  function end(e){
    if(drag?.pointer!==e.pointerId)return;
    drag=null;orbit.enabled=!photo;canvas.style.cursor='';
    onMove(null,null,null,true);
  }
  canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
  canvas.addEventListener('lostpointercapture',end);
  return { setupRoom, sync, reset, resize, render, configureBackground, setScan, setItemModel,
    setProductImage, positionFromPhoto, snapshot };
}
