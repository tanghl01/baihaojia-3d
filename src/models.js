import {Box3, Group, LoadingManager, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import basisScript from 'three/addons/libs/basis/basis_transcoder.js?url';
import basisWasm from 'three/addons/libs/basis/basis_transcoder.wasm?url';
import dracoWrapper from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';
import dracoWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';

export const assetPath=name=>import.meta.env.BASE_URL+'assets/'+name;
const substitutes={chair:'dining_chair_02',desk:'WoodenTable_01',cabinet:'modern_wooden_cabinet',bed:'double-bed.glb'};
export const modelFor=item=>item.model || (item.owned&&substitutes[item.kind]) || null;
const templates=new Map();
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const localLoader=new GLTFLoader(new LoadingManager().setURLModifier(url=>{
  if (/^(blob:|data:)/i.test(url)) return url;
  throw Error('GLB 引用了外部文件，请导出含贴图的单文件 GLB。');
})).setMeshoptDecoder(MeshoptDecoder);
const transcoderFiles={'basis_transcoder.js':basisScript,'basis_transcoder.wasm':basisWasm,
  'draco_wasm_wrapper.js':dracoWrapper,'draco_decoder.wasm':dracoWasm};

export function configureModelRenderer(renderer) {
  const manager=new LoadingManager().setURLModifier(url=>transcoderFiles[url]??url);
  const textures=new KTX2Loader(manager).detectSupport(renderer);
  const meshes=new DRACOLoader(manager).setDecoderConfig({type:'wasm'});
  for (const gltf of [loader,localLoader])gltf.setKTX2Loader(textures).setDRACOLoader(meshes);
}

export function loadModel(slug) {
  if (!templates.has(slug)) {
    const file=slug.endsWith('.glb')?slug:`${slug}/${slug}_1k.gltf`;
    templates.set(slug,loader.loadAsync(assetPath(file)).then(data=>data.scene));
  }
  return templates.get(slug);
}

export async function openGlb(file) {
  if (!file.name.toLowerCase().endsWith('.glb') || file.size>150*1024*1024) {
    throw Error('请选择不超过 150 MB 的单文件 GLB。');
  }
  const bytes=await file.arrayBuffer();
  if (bytes.byteLength<20 || new DataView(bytes).getUint32(0,true)!==0x46546c67) throw Error('文件内容不是有效的 GLB。');
  const data=await localLoader.parseAsync(bytes,'');
  const box=new Box3().setFromObject(data.scene,true), size=box.getSize(new Vector3());
  if (![size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>0)) throw Error('模型没有有效的三维体积。');
  return data.scene;
}

export function fitFurniture(template,item) {
  const source=template.clone(true);
  const box=new Box3().setFromObject(source,true);
  const size=box.getSize(new Vector3());
  const center=box.getCenter(new Vector3());
  const geometry=new Group();
  geometry.add(source);
  source.position.sub(new Vector3(center.x,box.min.y,center.z));
  geometry.scale.set(item.w/size.x,item.h/size.y,item.d/size.z);
  source.traverse(mesh=>{
    if (!mesh.isMesh) return;
    mesh.userData.itemId=item.id;
    mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.userData.sharedModel=true;
  });
  return geometry;
}
