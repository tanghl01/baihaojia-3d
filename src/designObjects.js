import * as THREE from 'three';

export function createGlassRing(item) {
  const root=new THREE.Group();
  const body=new THREE.MeshPhysicalMaterial({
    color:item.lit?'#ef6633':'#a53a1d',roughness:.17,metalness:.06,
    clearcoat:1,clearcoatRoughness:.08,
    emissive:'#ff5012',emissiveIntensity:item.lit?.44:0
  });
  const underside=new THREE.MeshStandardMaterial({color:'#6b2f1b',roughness:.62});
  function push(geometry,material,y){
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.y=y;mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.userData.itemId=item.id;root.add(mesh);
  }
  const glass=new THREE.TorusGeometry(9.3,5.7,48,96).rotateX(Math.PI/2).scale(1,.80,1);
  push(glass,body,6.1);
  push(new THREE.CylinderGeometry(10,11.5,1.7,72),underside,.85);
  if(item.lit) {
    const glow=new THREE.PointLight('#ff722d',520,56,2);
    glow.position.y=8;
    root.add(glow);
  }
  root.scale.set(item.w/30,item.h/11,item.d/30);
  return root;
}
