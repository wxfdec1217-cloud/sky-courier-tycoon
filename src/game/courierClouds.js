import * as THREE from 'three';
import {bearing,hazardPosition} from '../story/skyRoutes.mjs';

const {smoothstep,clamp}=THREE.MathUtils;
const tau=Math.PI*2;

// One feathered, top-lit puff shared by every cloud in the flight. Its outline
// has several scales of billows so the overlapping layers retain a soft edge.
function puffTexture(){
  const n=128,bytes=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const x=2*(i%n+.5)/n-1,y=2*(Math.floor(i/n)+.5)/n-1;
    const a=Math.atan2(y,x);
    const r=Math.hypot(x,y)*(1+.047*Math.sin(7*a)+.028*Math.cos(11*a)+.015*Math.sin(17*a));
    const light=clamp(.86+y*.3-x*.07+.13*Math.sin(r*3),0,1);
    bytes.set([light*255,light*255,Math.min(255,light*264),255*(1-smoothstep(r,.58,.94))],4*i);
  }
  const texture=new THREE.DataTexture(bytes,n,n);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

// Forks are ribbons, not single-pixel lines, so their width remains readable
// as the rider approaches. The branches and the halo occupy the same plane.
function arcGeometry(){
  const points=[];
  function stroke(path,width){
    for(let i=2;i<path.length;i+=2){
      const x=path[i-2],y=path[i-1],u=path[i],v=path[i+1];
      const a=width*(1-(i-2)/path.length),b=width*(1-i/path.length);
      points.push(x-a,y,0,x+a,y,0,u-b,v,0,u-b,v,0,x+a,y,0,u+b,v,0);
    }
  }
  stroke([.22,.93,.13,.66,-.13,.41,-.08,.32,-.31,.05,.02,.11,-.13,-.22,.16,-.16,-.11,-.63,-.05,-.56,-.21,-.99],.062);
  stroke([-.1,.38,-.31,.34,-.32,.22,-.54,.17,-.69,-.06,-.85,-.13],.024);
  stroke([.01,.09,.25,.23,.32,.04,.53,.08,.72,-.29,.88,-.35],.029);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  return geo;
}

function lightning(parent,core,texture,boltGeo){
  const face=new THREE.Group();
  face.scale.setScalar(core);parent.add(face);
  function light(geometry,color,order){
    const obj=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
      color,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false
    }));
    obj.renderOrder=order;face.add(obj);return obj;
  }
  const inner=new THREE.Sprite(new THREE.SpriteMaterial({
    map:texture,color:'#ffa04b',depthWrite:false,blending:THREE.AdditiveBlending
  }));
  face.add(inner);inner.renderOrder=2;
  const arc=light(boltGeo,'#ffe095',4);
  const edge=light(new THREE.RingGeometry(.966,1,64),'#ff935e',3);
  const pulse=light(new THREE.RingGeometry(.983,1,64),'#fff6ad',3);
  return (yaw,time,opacity,charge,flash)=>{
    face.rotation.y=yaw;
    const hot=Math.max(charge,flash),spark=.5+.5*Math.sin(time*22+Math.sin(time*15));
    inner.scale.setScalar(1.8+hot+flash);
    inner.material.opacity=opacity*(.21+.5*hot+.17*flash);
    edge.material.opacity=opacity*(.52+.43*hot);
    pulse.visible=charge>0;
    pulse.material.opacity=opacity*(.36+.55*charge);
    // The fully charged strike reaches 1.2 metres past the normal core.
    pulse.scale.setScalar(1+1.2*charge/core);
    arc.scale.set(.87+hot*.37,.69+.22*charge+.69*flash,1);
    arc.rotation.z=.12*Math.sin(time*5)+spark*hot*.33;
    arc.material.opacity=opacity*(.77+.16*spark+.07*hot);
    arc.material.color.set(flash>.1?'#ffffff':charge>.1?'#fff6a3':'#ffcf76');
  };
}

function makeShower(bank,radius,phase){
  // A thin descending curtain beneath the bank indicates its vertical extent.
  const lines=new Float32Array(6*96);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(lines,3).setUsage(THREE.DynamicDrawUsage));
  const streaks=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({
    color:'#99b6ff',transparent:true,depthWrite:false
  }));
  streaks.frustumCulled=false;
  bank.add(streaks);
  return (t,fade)=>{
    streaks.material.opacity=.56*fade;
    for(let i=0;i<96;i++){
      const a=i*2.399+phase,s=radius*.69*Math.sqrt(i/96);
      const x=Math.cos(a)*s,z=Math.sin(a)*s;
      const y=-radius*(.29+((i*1.618+t*1.45)%1)*.72);
      lines.set([x,y,z,x+.11,y-.43-i%4*.13,z],i*6);
    }
    geometry.attributes.position.needsUpdate=true;
  };
}

export function createWeatherBanks(root,g){
  if(!g.obstacles.length)return ()=>{};
  const texture=puffTexture(),boltGeo=g.obstacles.some(o=>o.kind==='storm')?arcGeometry():null;
  const banks=g.obstacles.map(item=>{
    const bank=new THREE.Group(),radius=item.radius,storm=item.kind==='storm';
    const warn=storm?lightning(bank,item.core,texture,boltGeo):null;
    const shower=storm?makeShower(bank,radius,item.phase):null;
    const shades=storm?['#4c4875','#8287b7','#c8d3ff']:['#a6c8f7','#d8e8ff','#fffafa'];
    const puffs=[];
    function cloud(x,y,z,width,height,shade){
      const material=new THREE.SpriteMaterial({map:texture,color:shades[shade],depthWrite:false});
      const sprite=new THREE.Sprite(material);
      sprite.position.set(x*radius,y*radius,z*radius);
      sprite.scale.set(width*radius,height*radius,1);
      sprite.renderOrder=1;
      bank.add(sprite);
      puffs.push({sprite,base:sprite.position.y,shade:material.color.clone()});
    }
    cloud(0,-.08,0,1.96,1.37,0);
    cloud(0,.29,-.06,1.34,1.51,1);
    for(let i=0;i<12;i++){
      const a=tau*i/12+item.phase;
      cloud(.61*Math.cos(a),.14*Math.sin(a*3),.51*Math.sin(a),
        .99+.14*Math.cos(a*5),.81+.18*Math.sin(a*4),i%3?1:0);
    }
    for(let i=0;i<6;i++){
      const a=tau*i/6+item.phase;
      cloud(.42*Math.cos(a),.44+.13*Math.sin(a*2),.31*Math.sin(a),.92,.84,i%2?1:2);
    }
    root.add(bank);
    return {bank,item,puffs,warn,shower};
  });
  const flashTint=new THREE.Color('#ffcf91');
  return ()=>{
    for(const {bank,item,puffs,warn,shower} of banks){
      const p=hazardPosition(g,item),x=p.x-g.x,y=p.y-g.y,z=p.z-g.z;
      const d=Math.hypot(x,y,z),ahead=x*Math.sin(g.yaw)+z*Math.cos(g.yaw);
      const fade=smoothstep(ahead,-4,4)*(1-smoothstep(d,125,165));
      bank.visible=fade>0;
      if(!bank.visible)continue;
      bank.position.set(p.x,p.y+1.35,p.z);
      const t=g.elapsed+item.phase,charge=item.charge||0,flash=item.flash||0;
      // Ease away the nearest layers before they can cover the horse or route.
      const opacity=fade*(.045+.83*smoothstep(d,item.radius*.66,item.radius*2.15));
      for(let i=0;i<puffs.length;i++){
        const {sprite,base,shade}=puffs[i];
        sprite.material.opacity=opacity;
        sprite.position.y=base+.24*Math.sin(t*.8+i*2);
        if(warn)sprite.material.color.copy(shade).lerp(flashTint,.44*flash+.08*charge);
      }
      if(warn){
        shower(t,opacity);
        const active=item.cleared?0:item.hit?flash:1;
        const strength=Math.max(.75*flash,fade*smoothstep(d,1.8,6)*active);
        warn(bearing(g,p),t,strength,charge,flash);
      }
    }
  };
}
