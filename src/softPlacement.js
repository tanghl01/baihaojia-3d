import * as THREE from 'three';

let fabricTextures;
function fabricMaps() {
  if(fabricTextures)return fabricTextures;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=384;
  const context=canvas.getContext('2d');
  const image=context.createImageData(canvas.width,canvas.height);
  let seed=1237;
  function random(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  for(let i=0;i<image.data.length;i+=4) {
    const x=(i/4)%canvas.width,y=Math.floor(i/4/canvas.width);
    const tuft=Math.sin(x*.128+y*.223)*Math.cos(y*.183-x*.079);
    const value=142+tuft*14+(random()-.5)*50;
    for(let channel=0;channel<3;channel++)image.data[i+channel]=value;
    image.data[i+3]=255;
  }
  context.putImageData(image,0,0);
  const diffuse=document.createElement('canvas');
  diffuse.width=diffuse.height=canvas.width;
  const diffuseContext=diffuse.getContext('2d');
  diffuseContext.fillStyle='#f3f3f3';diffuseContext.fillRect(0,0,diffuse.width,diffuse.height);
  for(let i=0;i<19000;i++) {
    const x=random()*diffuse.width,y=random()*diffuse.height;
    diffuseContext.strokeStyle=i%4===0?'#ffffff85':'#80808026';
    diffuseContext.lineWidth=.5;
    diffuseContext.beginPath();
    diffuseContext.moveTo(x,y);
    diffuseContext.quadraticCurveTo(x+1,y-.6,x+.65+random()*2.2,y-1);
    diffuseContext.stroke();
  }
  const make=source=>{
    const texture=new THREE.CanvasTexture(source);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=4;
    return texture;
  };
  const map=make(diffuse);map.colorSpace=THREE.SRGBColorSpace;
  fabricTextures={map,bumpMap:make(canvas)};
  return fabricTextures;
}

const blue=new THREE.Color('#547b92');
const belly=new THREE.Color('#ece9df');
const steel=new THREE.Color('#53778c');
const taupe=new THREE.Color('#b0aeaa');
const ringSize=36;

function loft(samples, ring, colorAt) {
  const positions=[],colors=[],uv=[],indices=[];
  for(let i=0;i<=samples;i++) {
    for(let j=0;j<=ringSize;j++){
      const t=i/samples, angle=j/ringSize*Math.PI*2;
      positions.push(...ring(t,angle));
      const color=colorAt(t,angle);
      colors.push(color.r,color.g,color.b);uv.push(t,j/ringSize);
      if(i&&j){
        const end=i*(ringSize+1)+j, start=end-ringSize-1;
        indices.push(start-1,end-1,start,start,end-1,end);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

function curve(points) {
  return new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal');
}

export function createPlushShark(item) {
  const group=new THREE.Group();
  const fabric=new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.96,
    sheen:.46,sheenColor:new THREE.Color('#abbfc4'),sheenRoughness:.95,
    ...fabricMaps(),bumpScale:.17,side:THREE.DoubleSide});
  const tube=curve([
    [-27,.05,.05],[-25.6,3.7,4.1],[-22,5.45,6.4],[-16,6.25,7.45],
    [-7,6.7,7.65],[2,6.2,6.8],[10,4.6,5.05],[17,2.6,3.4],[23,1.35,1.85],[25,.08,.08]
  ]);
  const body=(t,angle)=>{
    const {x,y,z}=tube.getPoint(t);
    const round=x>-20&&x<12 ? .12*Math.sin(angle*3+x*.25) : 0;
    const centerY=5.8-.225*Math.max(x,0);
    return [x,Math.max(-.3,centerY+(y+round)*Math.sin(angle)),z*Math.cos(angle)+.035*Math.max(x,0)];
  };
  const skin=(t,angle)=>{
    const lower=THREE.MathUtils.smoothstep(Math.sin(angle),-.48,-.39);
    const night=THREE.MathUtils.smoothstep(Math.sin(angle),.2,.95);
    return belly.clone().lerp(blue,lower).lerp(steel,night*.17);
  };
  const add=(geometry,material=fabric)=>{
    const mesh=new THREE.Mesh(geometry,material);
    mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.userData.itemId=item.id;group.add(mesh);
  };
  add(loft(75,body,skin));

  function softFin(centers,widths,edge,thickness,top=steel,bottom=blue){
    const path=curve(centers);
    const sizes=curve(widths.map((w,i)=>[i,w,0]));
    const chord=new THREE.Vector3(...edge);
    add(loft(34,(t,angle)=>{
      const center=path.getPoint(t);
      const tangent=path.getTangent(t);
      const normal=new THREE.Vector3().crossVectors(chord,tangent).normalize();
      const half=sizes.getPoint(t).y;
      return center.addScaledVector(chord,Math.cos(angle)*half)
        .addScaledVector(normal,Math.sin(angle)*Math.min(half*.55,thickness*Math.sin(Math.PI*t))).toArray();
    },(t,angle)=>top.clone().lerp(bottom,(Math.sin(angle)+1)*.32)));
  }
  for(const side of [-1,1]) {
    softFin([[-9,3,side*4.1],[-6.3,1.8,side*8],[-2,1,side*11],[2.1,.8,side*12.7]],
      [4.3,3.1,1.6,.025],[1,0,0],.91,blue,steel);
  }
  softFin([[.2,10.2,0],[1.2,13.3,.35],[3.6,16,1],[5.3,16.4,1.4]],
    [4.9,3.5,1.45,.025],[1,0,0],.93,steel,blue);
  softFin([[23,1.7,.6],[24.3,3.9,1],[26.2,6.1,1.5],[27.7,8.6,2.25]],
    [2.8,2.45,1.3,.035],[1,0,0],.78);
  softFin([[22.7,1.6,.8],[24.2,.95,2],[26,.51,3.3],[27.4,.42,4.5]],
    [2.7,2.1,1.35,.035],[1,0,0],.72);

  const eye=new THREE.MeshStandardMaterial({color:'#1e2325',roughness:.65});
  const thread=new THREE.MeshStandardMaterial({color:'#435c6a',roughness:1});
  const piping=new THREE.MeshStandardMaterial({color:'#a7b1b4',roughness:1});
  const mouth=new THREE.MeshStandardMaterial({color:'#786463',roughness:1});
  function stitch(points,diameter,material) {
    add(new THREE.TubeGeometry(curve(points),14,diameter,6,false),material);
  }
  for(const side of [-1,1]) {
    const inset=new THREE.SphereGeometry(.66,20,12);
    inset.scale(1,.83,.43);inset.translate(-18.6,6.4,side*7.14);add(inset,eye);
    for(let i=0;i<3;i++){
      const t=.37+i*.028;
      const gill=[.11,.01,-.13].map((angle,j)=>{
        const p=body(t+(j===1?0:.005),side===1?angle:Math.PI-angle);
        p[2]+=side*.06;
        return p;
      });
      stitch(gill,.088,thread);
    }
    const seam=Array.from({length:28},(_,i)=>{
      const t=.07+i*.027;
      const p=body(t,side===1?-.442:Math.PI+.442);
      p[2]+=side*.045;p[1]-=.02;
      return p;
    });
    stitch(seam,.048,piping);
    stitch([[-25.35,3.12,side*3.72],[-23,2.65,side*5.27],[-19.4,2.26,side*5.9],
      [-16.1,2.1,side*5.94],[-14.7,2.35,side*6.32]],.12,mouth);
    stitch([[-25.2,2.9,side*3.65],[-22,2.46,side*5.39],[-18.4,2.04,side*5.68],[-15.1,2.13,side*6.12]],.075,
      new THREE.MeshStandardMaterial({color:taupe,roughness:1}));
  }
  group.scale.set(item.w/55,item.h/16.4,item.d/22);
  return group;
}

export function createBedContact(texture) {
  const material=new THREE.ShaderMaterial({
    uniforms:{roomPhoto:{value:texture},pressure:{value:.87},lightSide:{value:1}},
    vertexShader:`
      varying vec2 matPoint;
      varying vec4 clipPoint;
      void main(){
        matPoint=uv*2.0-1.0;
        clipPoint=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        gl_Position=clipPoint;
      }
    `,
    fragmentShader:`
      uniform sampler2D roomPhoto;
      uniform float pressure;
      uniform float lightSide;
      varying vec2 matPoint;
      varying vec4 clipPoint;
      void main(){
        vec2 p=matPoint;
        float edge=1.0-smoothstep(.54,.98,length(p));
        if(edge<.004)discard;
        vec2 uv=clipPoint.xy/clipPoint.w*.5+.5;
        vec2 q=(p-vec2(.12*lightSide,-.08))*vec2(1.4,2.35);
        float ambient=exp(-dot(q,q)*1.45);
        vec2 k=(p+vec2(.13,.25))*vec2(1.64,4.05);
        float contact=exp(-dot(k,k)*1.92);
        float gathered=ambient*(.55+.45*cos((p.y+p.x*.19)*14.0));
        vec2 displacement=vec2(-p.x*.0015,p.y*.006+.003)*ambient*pressure;
        vec3 cloth=texture2D(roomPhoto,clamp(uv+displacement,0.0,1.0)).rgb;
        float shade=1.0-pressure*(.27*ambient+.63*contact+.037*gathered);
        gl_FragColor=vec4(cloth*shade,edge);
        #include <colorspace_fragment>
      }
    `,
    transparent:true,depthWrite:false,toneMapped:false
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),material);
  mesh.renderOrder=-3;
  return mesh;
}
