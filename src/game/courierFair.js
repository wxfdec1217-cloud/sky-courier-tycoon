import * as THREE from 'three';
import {plazaActor} from './bellTravellers.js';
import {createMasonry, gold, timber, bronze, tau} from './mysteryMasonry.js';

const themes={
  flower:{title:'春日花集',role:'resident4',primary:'#bd4256',secondary:'#fff1cb',trim:'#197565',light:'#ffd0cb'},
  star:  {title:'星灯夜市',role:'librarian',primary:'#343473',secondary:'#705299',trim:'#322663',light:'#ffe797'},
  sail:  {title:'云帆竞速节',role:'captain',primary:'#138c98',secondary:'#fff5d7',trim:'#ba3e32',light:'#93fffa'},
};
const ivory='#fff1c7', brass='#f7c968',leaf='#429064';
// Reuse the shop's hand-grained materials and shape library between festivals.
const atelier=createMasonry();

function paintedCloth(width,height,draw){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  draw(ctx);
  // Fine warp and weft, baked once. Only the awning repeats around the tent.
  ctx.fillStyle='#fff6d019';
  for(let x=0;x<width;x+=4)ctx.fillRect(x,0,1,height);
  ctx.fillStyle='#38180e0e';
  for(let y=0;y<height;y+=3)ctx.fillRect(0,y,width,1);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

function crest(ctx,kind){
  ctx.save();
  ctx.fillStyle=ivory;ctx.strokeStyle=brass;ctx.lineWidth=3;
  if(kind==='flower'){
    for(let i=0;i<8;i++){
      ctx.rotate(tau/8);
      ctx.beginPath();ctx.ellipse(0,20,8,16,0,0,tau);ctx.fill();ctx.stroke();
    }
    ctx.fillStyle=brass;ctx.beginPath();ctx.arc(0,0,11,0,tau);ctx.fill();
  }else if(kind==='star'){
    ctx.beginPath();ctx.ellipse(0,0,39,14,-.54,0,tau);ctx.stroke();
    ctx.beginPath();
    for(let i=0;i<16;i++){
      const a=tau*i/16,r=i%2?9:i%4?21:34;
      ctx.lineTo(r*Math.sin(a),r*Math.cos(a));
    }
    ctx.closePath();ctx.fill();
  }else{
    ctx.beginPath();ctx.moveTo(-34,15);ctx.lineTo(-19,28);ctx.lineTo(21,28);ctx.lineTo(36,15);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(-3,9);ctx.lineTo(-3,-35);ctx.lineTo(-30,9);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(3,9);ctx.lineTo(3,-22);ctx.lineTo(27,9);ctx.closePath();ctx.fill();
  }
  ctx.restore();
}

function canopy(root,kind,palette){
  const map=paintedCloth(384,384,ctx=>{
    for(let i=0;i<2;i++){
      const x=i*192;
      ctx.fillStyle=i?palette.secondary:palette.primary;ctx.fillRect(x,0,192,384);
      const shade=ctx.createLinearGradient(x,0,x+192,0);
      for(const [t,c] of [[0,'#3f121a54'],[.14,'#3f121a0a'],[.54,'#fff9d72b'],[1,'#49212c42']])shade.addColorStop(t,c);
      ctx.fillStyle=shade;ctx.fillRect(x,0,192,384);
      ctx.fillStyle=brass;
      for(const u of [3,184])ctx.fillRect(x+u,0,5,384);
      if(!i||kind==='star'){
        ctx.save();ctx.translate(x+96,229);crest(ctx,kind);ctx.restore();
      }
      if(kind==='star'){
        for(let j=0;j<24;j++){
          const u=(j*47)%164+14,v=(j*97)%171+9;
          ctx.fillStyle=j%3?ivory:'#ffa875';ctx.fillRect(x+u,v,3,3);
        }
      }
    }
    ctx.fillStyle=palette.trim;ctx.fillRect(0,294,384,90);
    ctx.fillStyle=brass;
    for(const h of [285,299,369])ctx.fillRect(0,h,384,6);
    if(kind==='sail'){
      for(let i=0;i<24;i++){
        ctx.fillStyle=i%2?'#173855':ivory;ctx.fillRect(i*16,319,16,16);
        ctx.fillStyle=i%2?ivory:'#173855';ctx.fillRect(i*16,335,16,16);
      }
    }else for(let i=0;i<8;i++){
      ctx.save();ctx.translate(i*48+24,337);ctx.rotate(Math.PI/4);ctx.fillRect(-6,-6,12,12);ctx.restore();
    }
  });
  map.wrapS=THREE.RepeatWrapping;
  const pos=[],uv=[],triangles=[],n=144;
  // A concave pavilion roof with sixteen gathered panels and a scalloped hem.
  for(let r=0;r<=14;r++){
    const u=Math.min(r/12,1);
    for(let j=0;j<=n;j++){
      const a=(j/n-.03125)*tau,fold=.5-.5*Math.cos(16*tau*j/n);
      const radius=.014+.986*u+.024*u*fold;
      const y=2.41+1.03*(1-u)**1.72+.068*fold*u-Math.max(0,r-12)*(.115+.102*fold);
      pos.push(Math.sin(a)*radius*2.25,y,Math.cos(a)*radius*1.49);
      uv.push(j/n*8,1-(r<=12?r/16:.75+(r-12)*.125));
      const k=r*(n+1)+j;
      if(j&&r)triangles.push(k-n-2,k-1,k,k-n-2,k,k-n-1);
    }
  }
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  shape.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  shape.setIndex(triangles);shape.computeVertexNormals();
  const mesh=new THREE.Mesh(shape,new THREE.MeshStandardMaterial({map,side:THREE.DoubleSide,roughness:.93}));
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
}

function sign(root,kind,palette){
  const map=paintedCloth(896,200,ctx=>{
    ctx.beginPath();ctx.roundRect(5,5,886,190,85);ctx.fillStyle=palette.trim;ctx.fill();
    ctx.strokeStyle=brass;ctx.lineWidth=9;ctx.stroke();
    ctx.beginPath();ctx.roundRect(20,20,856,160,70);ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle=ivory;ctx.font='bold 112px "STKaiti","KaiTi","Microsoft YaHei",serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(palette.title,448,106,596);
    for(const x of [84,812]){
      ctx.save();ctx.translate(x,100);crest(ctx,kind);ctx.restore();
    }
  });
  const plaque=new THREE.Mesh(new THREE.PlaneGeometry(2.93,.654),new THREE.MeshBasicMaterial({map,alphaTest:.45,toneMapped:false}));
  plaque.position.set(0,2.574,1.572);
  root.add(plaque);
}

function daisy(p,x,y,z,r,color){
  for(let i=0;i<7;i++){
    const a=tau*i/7;
    p.form('ball',color,[x+r*.59*Math.sin(a),y+r*.59*Math.cos(a),z],[r*.304,r*.501,r*.18],[0,0,-a]);
  }
  p.form('ball','#feb537',[x,y,z+r*.12],[r*.361,r*.361,r*.238]);
}

function blossoms(p){
  for(let i=0;i<14;i++){
    const a=i*2.4,u=.64*Math.sin(a),v=.4*Math.cos(a);
    const h=.41+.19*Math.cos(i*1.27);
    p.form('leaf',i%2?'#a3bb55':leaf,[u*.9,h*.39,v],[.123,.336,.141],[v*1.52,0,-u]);
    p.beam(leaf,[u*.8,0,v*.84],[u,h,v],.023);
    daisy(p,u,h,v,.127+.044*(i%3),[ivory,'#ffb1b3','#f06278','#f9be53'][i%4]);
  }
}

function lantern(p,x,y,z,r,tint){
  p.form('ball',tint,[x,y,z],[r,r*1.32,r],null,true);
  for(const d of [-1,1])p.post(gold,x,y+d*r*1.14,z,r*.61,r*.17);
  for(let i=0;i<6;i++){
    const a=tau*i/6;
    const rib=p.at(x,y,z,a);
    rib.beam(bronze,[0,-1.12*r,.51*r],[0,0,1.05*r],r*.076);
    rib.beam(bronze,[0,1.12*r,.51*r],[0,0,1.05*r],r*.076);
  }
  p.form('ball',brass,[x,y-r*1.47,z],[.18*r,.3*r,.18*r]);
}

function regatta(p,side){
  // A model racing sloop with off-white sails and a tiny pennant.
  p.form('ball',timber,[0,.101,0],[.63,.143,.207]);
  p.box(brass,0,.188,0,1.056,.044,.309);
  p.post(wood,0,.589,0,.022,.861);
  p.form('gable',side<0?'#efede1':'#de574d',[-.22,.23,0],[.464,.682,.048],[0,0,-.23]);
  p.form('gable','#62c4bf',[.232,.23,.032],[.377,.533,.044],[0,0,.253]);
  p.form('gable','#f64543',[.007,.95,0],[.157,.339,.034],[0,0,Math.PI*.5]);
}

const wood='#884838';
function stall(p,kind,{primary,trim,light}){
  // Gilded joinery, shelves, recessed panels, tassels and a clear serving window.
  for(const side of [-1,1]){
    for(const z of [-.74,.54]){
      const x=side*1.66;
      p.post(wood,x,1.21,z,.076,2.42);
      p.post(trim,x,.33,z,.12,.62);
      for(const y of [.14,.65,1.94,2.31])p.post(gold,x,y,z,.118,.074);
      p.beam(wood,[x,1.893,z],[x-side*.414,2.349,z],.087);
    }
    p.beam(gold,[side*1.04,2.44,1.53],[side*.991,2.805,.76],.052);
    p.post(bronze,side*1.891,2.08,.28,.02,.377);
    lantern(p,side*1.891,1.729,.28,.184,light);
  }
  p.box(timber,0,1.052,-.839,3.34,2.119,.092);
  p.box(trim,0,1.43,-.768,3.203,1.504,.061);
  for(const y of [.723,1.327])p.box(wood,0,y,-.604,3.241,.07,.446);
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=side*(.812+i*.211),h=.225+.096*(i%3);
      p.post(i%2?primary:light,x,1.356+h*.5,-.605,.088,h);
      p.post(brass,x,1.364+h,-.605,.088,.037);
    }
  }
  p.box(wood,0,.373,.791,3.52,.732,.582);
  for(const side of [-1,0,1]){
    p.box(trim,side*1.116,.409,1.089,1.068,.488,.057);
    for(const y of [.188,.627])p.box(gold,side*1.116,y,1.127,1.012,.021,.02);
    for(const x of [-.5,.5])p.box(gold,side*1.116+x,.409,1.127,.021,.44,.019);
    if(kind==='flower')daisy(p,side*1.116,.401,1.129,.169,ivory);
    else p.form('star',brass,[side*1.116,.401,1.133],[.215,.205,.028]);
  }
  p.box(timber,0,.768,.786,3.74,.11,.795);
  p.box(brass,0,.783,1.184,3.767,.042,.026);
  p.box(wood,0,.833,.786,3.805,.067,.813);
  for(let i=-3;i<=3;i++){
    p.box(i%2?ivory:primary,i*.11,.872,.786,.105,.017,.826);
  }
  for(const side of [-1,1]){
    const q=p.at(side*1.137,.863,.819,-side*.095);
    if(kind==='flower'){
      q.box('#be7551',0,.069,0,1.188,.168,.584);
      blossoms(q.at(0,.156,0));
    }else if(kind==='star'){
      for(let j=-1;j<=1;j++){
        const x=.428*j,y=j===0?.43:.263;
        q.post(bronze,x,.061,0,.142,.125);
        lantern(q,x,y,0,j===0?.217:.142,j===0?light:'#ffc087');
      }
    }else regatta(q,side);
  }
  p.post(bronze,0,3.515,0,.058,.366);
  p.post(gold,0,3.44,0,.151,.089);
  p.form('ball',brass,[0,3.715,0],[.132,.132,.132]);
  if(kind==='flower')daisy(p,0,4.004,0,.465,ivory);
  else if(kind==='star'){
    p.form('ring',brass,[0,4.102,0],[.467,.467,.53]);
    p.form('star',light,[0,4.102,0],[.395,.395,.081],null,true);
    p.form('ring',gold,[0,4.102,0],[.793,.636,.43],[1.18,0,-.521]);
  }else{
    p.post(wood,0,4.134,0,.035,.973);
    p.form('gable',trim,[0,4.329,0],[.473,1.093,.034],[0,0,Math.PI*.5]);
    p.form('star',ivory,[-.285,4.331,.029],[.131,.131,.029]);
  }
}

// The second bank of decorations sits along the opposite railing. The middle
// of the landing compass and all ten steps remain clear of hanging objects.
function garland(p,kind,{primary,secondary,trim,light}){
  const first={x:12.43,z:50.78},last={x:17.49,z:48.32};
  const anchors=[first,last];
  for(const {x,z} of anchors){
    const q=p.at(x,0,z,2.83);
    q.post(wood,0,1.674,0,.075,3.348);
    q.post(trim,0,.35,0,.325,.674,'taper');
    for(const y of [.065,.607])q.post(gold,0,y,0,.31,.071);
    for(const y of [.784,2.969,3.322])q.post(brass,0,y,0,.11,.098);
    if(kind==='flower'){
      for(let i=0;i<7;i++){
        const a=tau*i/7;
        q.form('leaf',leaf,[.268*Math.sin(a),.622,.268*Math.cos(a)],[.115,.327,.112],[.72*Math.cos(a),0,-.72*Math.sin(a)]);
      }
      daisy(q,0,3.471,0,.398,ivory);
    }else if(kind==='star')lantern(q,0,3.568,0,.241,light);
    else q.form('gable',trim,[0,3.284,0],[.451,1.021,.036],[0,0,Math.PI*.5]);
  }
  const point=t=>[first.x+t*(last.x-first.x),3.12-2.68*t*(1-t),first.z+t*(last.z-first.z)];
  for(let i=0;i<13;i++){
    const [x,y,z]=point((i+.5)/13);
    p.beam(timber,point(i/13),point((i+1)/13),.024);
    if(i%2){
      if(kind==='flower')daisy(p,x,y-.151,z,.168,i%4===1?ivory:'#ff8191');
      else if(kind==='star')lantern(p,x,y-.173,z,.144,light);
      else p.form('star',brass,[x,y-.124,z],[.158,.184,.046]);
    }else{
      const color=[primary,trim,secondary,trim][(i/2)%4];
      p.form('gable',color,[x,y,z],[.389,.562,.035],[0,.45,Math.PI]);
      p.form('ball',light,[x,y-.547,z],[.041,.041,.041],null,true);
    }
  }
  return anchors;
}

// A single instanced mesh for the loose petals, lantern sparks or racing confetti.
function shimmer(parent,kind,{primary,light}){
  const sparks=kind==='star',flower=kind==='flower';
  const geometry=flower?new THREE.SphereGeometry(.047,6,4):sparks?new THREE.OctahedronGeometry(.05):new THREE.BoxGeometry(.068,.141,.011);
  const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial(),43);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled=false;
  const matrix=new THREE.Object3D();
  for(let i=0;i<mesh.count;i++)mesh.setColorAt(i,new THREE.Color([light,sparks?ivory:primary,brass][i%3]));
  parent.add(mesh);
  return t=>{
    for(let i=0;i<mesh.count;i++){
      const u=(t*(.113+(i%5)*.014)+.618*i)%1;
      const a=i*2.392+.48*Math.sin(t+i);
      const fade=Math.sin(Math.PI*u);
      matrix.position.set(Math.cos(a)*2.77,.24+4.42*(sparks?u:1-u),.55+1.56*Math.sin(a));
      matrix.rotation.set(i+t,t+i*.175,sparks?0:t*1.7+i);
      matrix.scale.set(fade,fade*1.6,fade*(flower?.24:1));
      matrix.updateMatrix();mesh.setMatrixAt(i,matrix.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}

export function addTownFair(place,kind){
  const palette=themes[kind];
  if(!palette)throw new Error('未知的广场活动 '+kind);
  const root=new THREE.Group(),booth=new THREE.Group();
  root.name=palette.title;
  const cx=2.55,cz=49.62,yaw=2.57,c=Math.cos(yaw),s=Math.sin(yaw);
  const ground=place.height(cx,cz)+.021;
  root.position.y=ground;
  booth.position.set(cx,0,cz);
  booth.rotation.y=yaw;
  root.add(booth);
  const p=atelier(root);
  stall(p.at(cx,0,cz,yaw),kind,palette);
  const posts=garland(p,kind,palette);
  p.finish();
  for(const mesh of root.children)if(mesh.isInstancedMesh&&mesh.receiveShadow)mesh.castShadow=true;
  canopy(booth,kind,palette);
  sign(booth,kind,palette);
  const animate=shimmer(booth,kind,palette);
  const keeper=plazaActor(palette.role);
  keeper.position.set(0,.063,.018);
  booth.add(keeper);
  const {body,arms,eyes}=keeper.userData;
  place.root.add(root);
  const walk=place.canWalk;
  function canWalk(x,z){
    if(!walk(x,z))return false;
    if(posts.some(p=>(x-p.x)**2+(z-p.z)**2<.55**2))return false;
    const dx=x-cx,dz=z-cz;
    return Math.abs(dx*c-dz*s)>2.124||dx*s+dz*c>1.432||dx*s+dz*c< -1.155;
  }
  place.canWalk=canWalk;
  let disposed=false,last=0;
  function update(t,player){
    const dt=Math.min(.1,Math.max(0,t-last));
    last=t;
    animate(t);
    const dx=(player?.x??place.spawn.x)-cx,dz=(player?.z??place.spawn.z)-cz;
    const distance=Math.hypot(dx,dz);
    const angle=Math.atan2(dx*c-dz*s,dx*s+dz*c);
    const facing=distance<9?THREE.MathUtils.clamp(angle,-1.32,1.32):0;
    keeper.rotation.y=THREE.MathUtils.damp(keeper.rotation.y,facing,11,dt);
    body.position.y=.06+Math.sin(t*3)*.012;
    for(const eye of eyes)eye.scale.y=t%3.923<.104?.012:.085;
    arms[1].rotation.z=distance>2.2&&distance<10&&Math.abs(angle)<1.4?1.09+.24*Math.sin(t*7.8):.09;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    if(place.canWalk===canWalk)place.canWalk=walk;
    root.removeFromParent();
    root.traverse(mesh=>{
      if(!mesh.isMesh)return;
      if(mesh.isInstancedMesh){
        mesh.dispose();
        if(mesh.parent===root)return; // Shared shape and material owned by atelier.
      }
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    });
  }
  update(0);
  return {x:cx+s*1.31,z:cz+c*1.31,update,dispose};
}
