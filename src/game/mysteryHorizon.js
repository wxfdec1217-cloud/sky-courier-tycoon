import * as THREE from 'three';
import {bronze, gold, marble, slate, tau, timber} from './mysteryMasonry.js';

// All cliffs, including the distant ones, share one flat-shaded mesh per district.
export function cliffWorkshop(root, p, random) {
  const positions=[], colors=[];
  function face(a,b,c,color,value) {
    const tone=new THREE.Color(color).multiplyScalar(value);
    for(const v of [a,b,c]) {
      positions.push(...v);
      colors.push(tone.r,tone.g,tone.b);
    }
  }
  function island(x,y,z,rx,rz,depth,grass,far=false) {
    const n=far?13:39;
    const points=Array.from({length:n},(_,i)=>{
      const a=i*tau/n;
      return [Math.cos(a),Math.sin(a),random()];
    });
    let prev;
    // The flat rim is slightly larger than the movement ellipse.
    for(const [r,h,color] of [[0,0,grass],[1.02,0,grass],[1.03,.07,'#708656'],[.91,.18,'#957669'],[.79,.49,'#716075'],[.35,.8,'#524464'],[0,1,'#3e3d53']]) {
      const ring=points.map(([u,v,rho])=>{
        const wobble=r*(1+rho*(h?.15:.055));
        return [x+rx*(u*wobble+h*.09),y-depth*h*(r? .89+random()*.2:1),z+rz*(v*wobble-h*.15)];
      });
      if(prev)for(let i=0;i<n;i++){
        const j=(i+1)%n,light=h?.72+random()*.47:.96+random()*.06;
        if(r)face(prev[i],ring[j],ring[i],color,light);
        if(r!==1.02)face(prev[i],prev[j],ring[j],color,light*.93);
      }
      prev=ring;
    }
    for(let i=0;i<(far?4:28);i++){
      const [u,v,rho]=points[Math.floor(random()*n)],size=.17+random()*.32;
      // Keep the bridge approaches free and anchor each vine to its own rim vertex.
      const edge=1.02*(1+rho*.055);
      const a=x+u*rx*edge,b=z+v*rz*edge;
      if(!far&&((Math.abs(a)<3.1&&Math.abs(b)>7.33)||Math.abs(b-2.4)<1.81))continue;
      const item=p.at(a,y,b,Math.atan2(u,v));
      item.form('rock',grass,[0,-.12,0],[size*2,size,size]);
      if(far)continue;
      const length=.61+random()*1.92;
      for(let j=0;j<12;j++){
        const t=j/12;
        const q=item.at(Math.sin(t*7)*.077,-length*t-.06,.17+.43*Math.sin(t*2.76));
        q.form('leaf',j%2?'#63914e':'#85944b',[0,0,0],[.115,.212,.09],[.1,0,j%2?.46:-.46]);
        if(j%3===0)q.form('bloom',j%2?'#ffcc97':'#fcd4e0',[.1,0,.084],[.113,.104,.07]);
      }
    }
    for(let i=0;i<(far?3:9);i++){
      const a=i*2.4, dist=.78+random()*.32, r=.12+random()*.46;
      const shard=p.at(x+rx*dist*Math.cos(a),y-depth*(.4+random()*.71),z+rz*dist*Math.sin(a));
      shard.form('rock','#736480',[0,0,0],[r,r*1.4,r],[a*.085,0,.35]);
      if(i%3===0)shard.form('leaf','#a2ddf8',[0,-r,0],[r*.58,r*1.1,r*.58],null,true);
    }
  }
  function finish(){
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geom.computeVertexNormals();
    const cliff=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));
    cliff.receiveShadow=true;
    root.add(cliff);
  }
  return {island,finish};
}

let cloudMap;
function cumulus() {
  if(cloudMap)return cloudMap;
  // A soft billowing silhouette rather than a flat plane under the islands.
  const w=192,h=96,data=new Uint8Array(w*h*4);
  const lobes=Array.from({length:18},(_,i)=>{
    const u=.12+.76*(i/17),v=.58-.313*Math.sin(i*2.4)**2*Math.sin(i*.18);
    return [u,v,.11+.066*Math.sin(i*1.24)**2,.13+.125*Math.cos(i*.923)**2];
  });
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i/w,v=j/h;
    let d=0;
    for(const [a,b,rx,ry] of lobes)d=Math.max(d,1-((a-u)/rx)**2-((b-v)/ry)**2);
    const alpha=THREE.MathUtils.smoothstep(d,0,.67)*Math.min(1,u*13,(1-u)*13);
    const brightness=(1-v)*.8+d*.18;
    data.set([185+67*brightness,192+61*brightness,240+15*brightness,255*alpha],4*(j*w+i));
  }
  cloudMap=new THREE.DataTexture(data,w,h);
  cloudMap.needsUpdate=true;
  cloudMap.magFilter=THREE.LinearFilter;
  cloudMap.colorSpace=THREE.SRGBColorSpace;
  return cloudMap;
}

function distantSpire(p,color) {
  p.post(marble,0,1.53,0,1.09,3.12,'taper');
  for(let i=0;i<6;i++) {
    const q=p.at(0,0,0,i*tau/6);
    q.box(timber,0,2.17,.82,.286,.81,.063);
    q.form('box','#ffd78b',[0,2.17,.86],[.17,.66,.04],null,true);
  }
  p.post(bronze,0,3.1,0,1.05,.17);
  p.post(color,0,4.5,0,1.21,2.76,'spire');
  p.post(gold,0,6.19,0,.061,.84);
}

export function horizon(root,p,terrain,random,skyline) {
  for(let i=0;i<15;i++) {
    const a=tau*(i+.21)/15, dist=38+random()*28, x=dist*Math.sin(a),z=dist*Math.cos(a);
    const y= i%3===0?4.2+random()*4:-3.75+random()*3;
    const r=2.28+random()*3.66;
    terrain.island(x,y,z,r,r*.77,r*1.52,'#738950',true);
    if(i%3===1)distantSpire(p.at(x,y,z),i%2?slate:skyline);
    for(let j=0;j<8;j++) {
      const b=j*2.39996,s=.55+random()*.94;
      const grove=p.at(x+Math.cos(b)*r*.61,y,z+Math.sin(b)*r*.5);
      grove.post(timber,0,s*.38,0,.132,s*.79);
      for(let k=0;k<3;k++)grove.post(k===2?'#689059':'#39635b',0,s*(.822+k*.494),0,s*(.636-.12*k),s*1.2,'spire');
    }
  }
  const clouds=[];
  const material=new THREE.SpriteMaterial({
    map:cumulus(),transparent:true,depthWrite:false,opacity:.91,toneMapped:false,
  });
  for(let i=0;i<49;i++) {
    const a=i*2.39996,r=i<24?7+random()*27:45+random()*33;
    const y=i<24?-11.4-random()*7:-10+random()*12;
    const size=i<24?21+random()*14:25+random()*20;
    const image=new THREE.Sprite(material);
    const x=r*Math.sin(a),z=r*Math.cos(a);
    image.scale.set(size,size*.37,1);
    image.position.set(x,y,z);
    root.add(image);
    clouds.push({image,x,y});
  }
  const sparkle=new THREE.BufferGeometry(),points=[];
  for(let i=0;i<160;i++)points.push((random()-.5)*35,random()*6-.41,(random()-.5)*31+3);
  sparkle.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  const sparks=new THREE.Points(sparkle,new THREE.PointsMaterial({
    size:.053,color:'#fff8bc',transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending,
  }));
  root.add(sparks);
  return {
    setNight(night){material.color.set(night?'#434975':'#ffeff2');},
    update(t){
      clouds.forEach(({image,x,y},i)=>{
        image.position.x=x+Math.sin(i+t*.069)*2.1;
        image.position.y=y+Math.cos(i+t*.13)*.36;
      });
      sparks.position.set(Math.sin(t*.38),Math.sin(t*.75)*.58,Math.cos(t*.32));
      sparks.material.opacity=.6+Math.sin(t*.7)*.29;
    }
  };
}
