import {Matrix4, PerspectiveCamera, Vector3} from 'three';

export function sampleCamera() {
  const camera=new PerspectiveCamera(58,1.5,1,4500);
  camera.position.set(207,155,246);
  camera.lookAt(207,155-Math.tan(Math.PI/6)*100,146);
  camera.updateMatrixWorld();
  return {matrix:camera.matrixWorld.toArray(),fov:camera.fov,aspect:camera.aspect};
}

function solve(rows) {
  for (let col=0;col<8;col++) {
    let pivot=col;
    for (let row=col+1;row<8;row++) if (Math.abs(rows[row][col])>Math.abs(rows[pivot][col])) pivot=row;
    [rows[col],rows[pivot]]=[rows[pivot],rows[col]];
    const scale=rows[col][col];
    if (Math.abs(scale)<1e-9) throw Error('四个点太接近。请选择照片中更大的地面矩形。');
    rows[col]=rows[col].map(value=>value/scale);
    for (let row=0;row<8;row++) if(row!==col) {
      const ratio=rows[row][col];
      rows[row]=rows[row].map((value,index)=>value-ratio*rows[col][index]);
    }
  }
  return rows.map(row=>row[8]);
}

export function calibratePhoto(points, patch, aspect) {
  const {x,z,w,d}=patch;
  const scale=Math.max(w,d);
  const world=[[0,0],[w/scale,0],[w/scale,d/scale],[0,d/scale]];
  const screen=points.map(([u,v])=>[(u-.5)*aspect,v-.5]);
  const rows=world.flatMap(([a,b],i)=>{
    const [u,v]=screen[i];
    return [[a,b,1,0,0,0,-a*u,-b*u,u],[0,0,0,a,b,1,-a*v,-b*v,v]];
  });
  const [a,b,c,e,f,g,p,q]=solve(rows);
  const focalSquared=-(a*b+e*f)/(p*q);
  const inferredFocal=Math.sqrt(focalSquared);
  const fallback=1/(2*Math.tan((patch.fov || 55)*Math.PI/360));
  const focal=inferredFocal>.35&&inferredFocal<2.8 ? inferredFocal : fallback;
  const rawX=new Vector3(a/focal,e/focal,p), rawZ=new Vector3(b/focal,f/focal,q);
  const multiplier=scale*2/(rawX.length()+rawZ.length());
  const axisX=rawX.normalize();
  const axisZ=rawZ.addScaledVector(axisX,-rawZ.dot(axisX)).normalize();
  const axisY=new Vector3().crossVectors(axisZ,axisX);
  const offset=new Vector3(c/focal,g/focal,1).multiplyScalar(multiplier);
  offset.addScaledVector(axisX,-x).addScaledVector(axisZ,-z);
  // The photo uses down/forward axes. Three.js uses up/backward axes.
  const worldToCamera=new Matrix4().set(
    axisX.x,axisY.x,axisZ.x,offset.x,
    -axisX.y,-axisY.y,-axisZ.y,-offset.y,
    -axisX.z,-axisY.z,-axisZ.z,-offset.z,
    0,0,0,1
  );
  const cameraMatrix=worldToCamera.clone().invert();
  const position=new Vector3().setFromMatrixPosition(cameraMatrix);
  const maxError=Math.max(...world.map(([a,b],i)=>{
    const cp=new Vector3(x+a*scale,0,z+b*scale).applyMatrix4(worldToCamera);
    if (cp.z>=0) return Infinity;
    return Math.hypot(-cp.x*focal/cp.z-screen[i][0],cp.y*focal/cp.z-screen[i][1]);
  }));
  if (position.y<10 || !Number.isFinite(maxError) || maxError>.065) {
    throw Error('无法对齐地面。请按后左、后右、前右、前左的顺序重选四点。');
  }
  return {matrix:cameraMatrix.toArray(),fov:Math.atan(.5/focal)*360/Math.PI,aspect};
}
