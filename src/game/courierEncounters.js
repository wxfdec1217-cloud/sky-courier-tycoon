import * as THREE from 'three';

const tau=Math.PI*2;
const {smoothstep}=THREE.MathUtils;
const gold='#ffbd54',cream='#fff0cb',berry='#ae3f58',wood='#7b3f37',teal='#21656b',navy='#353259';

function group(parent,x=0,y=0,z=0){
  const node=new THREE.Group();
  node.position.set(x,y,z);parent.add(node);return node;
}

// Geometries and paints are owned by the route and disposed with its root.
function workshop(){
  const sphere=new THREE.SphereGeometry(1,16,12),cube=new THREE.BoxGeometry();
  const cylinder=new THREE.CylinderGeometry(1,1,1,16),cone=new THREE.ConeGeometry(1,1,12);
  const gem=new THREE.OctahedronGeometry(1);
  const star=new THREE.Shape();
  for(let i=0;i<10;i++){
    const a=tau*i/10,r=i%2?.46:1;
    star[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
  }
  const starGeo=new THREE.ShapeGeometry(star);
  const materials=new Map();
  function mesh(node,geometry,c,x,y,z,sx=1,sy=1,sz=1){
    if(!materials.has(c))materials.set(c,typeof c==='number'?
      new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide}):
      new THREE.MeshStandardMaterial({color:c,roughness:.75}));
    const m=new THREE.Mesh(geometry,materials.get(c));
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);node.add(m);
    return m;
  }
  function rod(node,c,x1,y1,z1,x2,y2,z2,r){
    const axis=new THREE.Vector3(x2-x1,y2-y1,z2-z1);
    const part=mesh(node,cylinder,c,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,r,axis.length(),r);
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
  }
  const ball=(p,c,x,y,z,r,h=r,d=r)=>mesh(p,sphere,c,x,y,z,r,h,d);
  const box=(p,c,...v)=>mesh(p,cube,c,...v);
  const spark=(p,x,y,z,r)=>mesh(p,gem,0xfff7bf,x,y,z,r,r*1.8,r);
  const badge=(p,x,y,z,r)=>mesh(p,starGeo,0xfff6bc,x,y,z,r,r);
  return {mesh,rod,box,ball,spark,badge,cylinder,cone};
}

function merchant(node,r,{mesh,rod,ball,box,badge,cylinder}){
  const ship=group(node,r+2.25,0,.7),mint='#33a599';
  const wrap=group(ship,0,4.6,0);
  ball(wrap,berry,0,0,0,2.42,2.71,2.42);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    ball(wrap,i%2?cream:'#da5360',1.25*Math.sin(a),.08,1.25*Math.cos(a),.88,2.72,1.36).rotation.y=a;
  }
  mesh(wrap,cylinder,gold,0,2.72,0,.43,.16,.43);
  mesh(wrap,cylinder,mint,0,-2.42,0,1,.55,1);
  mesh(wrap,cylinder,gold,0,-2.64,0,1.055,.16,1.055);
  for(const s of [-1,1])for(const v of [-1,1]){
    rod(ship,wood,s*1.31,.01,v*.77,s*.64,2,v*.58,.035);
    ball(ship,gold,s*1.34,.01,v*.77,.12);
  }
  box(ship,wood,0,-.52,0,2.79,1.08,1.51);
  for(let i=-4;i<=4;i++)box(ship,i%2?'#bc7042':'#e29651',i*.3,-.53,-.78,.27,.95,.06);
  box(ship,mint,0,-.52,-.85,1.15,1.04,.08);
  badge(ship,0,-.5,-.915,.4);
  for(const y of [-1,0])box(ship,gold,0,y,0,2.89,.12,1.74);
  ball(ship,teal,0,.16,0,.46,.42,.43);
  ball(ship,'#ffd4ab',0,.78,0,.5,.49,.49);
  ball(ship,mint,0,1.12,.02,.57,.25,.58);
  ball(ship,gold,0,1.04,-.32,.52,.055,.36);
  for(const s of [-1,1])ball(ship,navy,.2*s,.78,-.45,.045,.082,.05);
  const hand=group(ship,-.37,.24,0);
  ball(hand,teal,-.14,.15,0,.16,.25,.16).rotation.z=.54;
  ball(hand,cream,-.26,.37,0,.15);
  return t=>{
    ship.position.y=.18*Math.sin(t*1.8);
    ship.rotation.z=.033*Math.sin(t*1.4);
    hand.rotation.z=.43*Math.sin(t*5);
    wrap.rotation.y=t*.075;
  };
}

function islet(node,r,{mesh,ball,box,rod,badge,cone}){
  const isle=group(node,0,-1.43,0),size=r+3;
  mesh(isle,new THREE.CylinderGeometry(1,.63,1,11),'#967784',0,-1.35,0,size,2.4,size*.7);
  mesh(isle,cone,'#635577',0,-3.39,0,size*.64,2.2,size*.43).rotation.x=Math.PI;
  ball(isle,'#70b273',0,-.33,0,size,.55,size*.72);
  const rock=new THREE.DodecahedronGeometry(1);
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    mesh(isle,rock,i%2?'#967c90':'#ae8c86',Math.sin(a)*size*.88,-1.11,Math.cos(a)*size*.62,1,1.23,1);
    ball(isle,i%2?'#94c369':'#5b9b66',Math.sin(a)*size*.87,-.19,Math.cos(a)*size*.61,1,.62,1);
  }
  const tree=group(isle,-r-1.2,.05,.2);
  rod(tree,wood,0,0,0,.24,3.72,0,.23);
  for(let i=0;i<6;i++){
    const x=Math.sin(i*2.4)*1.38,y=2.5+i*.36,z=Math.cos(i*2.4);
    rod(tree,wood,0,1.8,0,x,y,z,.12);
    ball(tree,i%2?'#ed9682':'#ffb883',x,y,z,1.38,1.27,1.33);
    ball(tree,gold,x,y-.94,z-.77,.16);
  }
  const chest=group(isle,r+1.04,1,.05);
  chest.rotation.y=.42;
  box(chest,wood,0,-.25,0,2.06,1.11,1.23);
  ball(chest,berry,0,.31,0,1.18,.66,.77);
  for(const x of [-.83,.83])box(chest,gold,x,.04,0,.17,1.68,1.37);
  box(chest,gold,0,.14,0,2.15,.21,1.43);
  badge(chest,0,.15,-.75,.41);
  return t=>{isle.position.y=-1.53+.09*Math.sin(t);};
}

function whale(node,r,{ball,rod,spark}){
  // The rider catches the slipstream just over the animal's back.
  const body=group(node,0,-r-1.36,0),indigo='#3b669b';
  ball(body,indigo,1,0,0,5.4,2.18,2.37);
  ball(body,'#90c3e9',1.56,-.74,-.02,4.68,1.61,2.29);
  ball(body,cream,2,-1.4,0,3.69,1.1,2);
  ball(body,indigo,-3.72,.29,0,3.05,1,.99).rotation.z=-.13;
  const tail=group(body,-6.14,.67,0);
  for(const s of [-1,1]){
    ball(tail,indigo,-1,.51,s*1.23,1.92,.33,.75).rotation.y=s*.88;
    ball(body,'#4b7cb7',-.73,-.92,s*2.17,2,.36,.83).rotation.y=s*.6;
    ball(body,navy,4.33,.12,s*1.84,.23);
    ball(body,0xfff8d2,4.4,.19,s*2,.071);
    for(let i=0;i<6;i++)ball(body,0xffeab3,i*.46-.58,.52+Math.sin(i)*.17,s*2.25,.073);
  }
  const spout=group(body,4.28,1.71,0);
  for(let i=-2;i<=2;i++){
    rod(spout,0xacfff4,0,0,0,i*.2,1.7-Math.abs(i)*.29,0,.055);
    spark(spout,i*.34,2.12-Math.abs(i)*.24,0,.09);
  }
  return t=>{
    body.position.y=-r-1.2+Math.sin(t*1.46)*.42;
    body.position.x=Math.sin(t*.53)*1.3;
    body.rotation.y=Math.sin(t*.89)*.22;
    tail.rotation.z=.25*Math.sin(t*2.6);
    spout.scale.y=.15+.85*(.5+.5*Math.sin(t*2.9));
  };
}

function rainbow(node,r,{ball}){
  const colors=[0xff7782,0xffb147,0xffe870,0x86f2aa,0x6dbfff,0xca9bff];
  const bow=group(node,0,-1.14,0);
  for(const [i,color] of colors.entries()){
    const rad=r+1.35+(5-i)*.28;
    const geo=new THREE.RingGeometry(rad,rad+.28,44,1,0,Math.PI);
    bow.add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({
      color,transparent:true,opacity:.69,side:THREE.DoubleSide,depthWrite:false
    })));
  }
  for(let i=-1;i<=1;i++)for(const s of [-1,1]){
    ball(bow,cream,(r+2)*s+i,Math.cos(i*2)*.38,0,1.34,1,1);
  }
  return t=>{bow.position.y=-1.14+Math.sin(t*1.6)*.13;};
}

function coins(node,r,{mesh,cylinder,badge}){
  // The route lays out a chain, one coin per pickup.
  const coin=group(node);
  mesh(coin,cylinder,'#ee8b26',0,0,0,.97,.21,.97).rotation.x=Math.PI/2;
  mesh(coin,cylinder,0xffc32a,0,0,0,.82,.24,.82).rotation.x=Math.PI/2;
  for(const s of [-1,1])badge(coin,0,0,s*.14,.62);
  return t=>{
    coin.rotation.y=t*2;
    coin.position.y=Math.sin(t*3)*.22;
  };
}

function birds(node,r,{ball,mesh,cone}){
  const flock=[];
  for(let i=-2;i<=2;i++){
    const bird=group(node,i*1.34,0,-Math.abs(i)*.97);
    ball(bird,navy,0,0,0,.22,.24,.56);
    ball(bird,cream,0,-.13,.11,.21,.15,.4);
    mesh(bird,cone,gold,0,0,.6,.14,.32,.11).rotation.x=Math.PI/2;
    const wings=[-1,1].map(s=>{
      const wing=group(bird,.12*s,.07,0);
      ball(wing,navy,.46*s,0,-.1,.62,.06,.2).rotation.y=s*.4;
      ball(wing,0xffb956,.67*s,0,-.23,.31,.07,.12).rotation.y=s*.4;
      return wing;
    });
    flock.push({bird,wings});
  }
  return t=>flock.forEach(({bird,wings},i)=>{
    bird.position.y=.4*Math.sin(t*2.2+i);
    const flap=Math.sin(t*8+i*3)*.8;
    wings[0].rotation.z=-flap;
    wings[1].rotation.z=flap;
  });
}

function parcel(node,r,{box,ball,badge}){
  const gift=group(node),wings=[];
  box(gift,'#ce8541',0,0,0,1.81,1.32,1.24);
  box(gift,'#f2b85c',0,.53,0,1.94,.38,1.32);
  box(gift,berry,0,0,0,.34,1.51,1.37);
  box(gift,berry,0,0,0,2,.22,1.37);
  badge(gift,0,0,-.71,.32);
  for(const s of [-1,1]){
    const wing=group(gift,s*.91,.21,0);
    wings.push(wing);
    for(let i=0;i<3;i++){
      ball(wing,cream,s*(.64-i*.09),.41-i*.32,0,.84-i*.14,.18,.17).rotation.z=.43*s;
    }
  }
  return t=>{
    gift.position.y=.26*Math.sin(t*2.42);
    gift.rotation.y=t*.85;
    wings[0].rotation.z=Math.sin(t*6)*.52;
    wings[1].rotation.z=-wings[0].rotation.z;
  };
}

function vortex(node,r,{spark}){
  const funnel=group(node);
  for(let i=0;i<3;i++){
    const points=[];
    for(let j=0;j<=55;j++){
      const a=i*tau/3+j*.248,u=j/55,radius=(.28+.83*u*u)*r;
      points.push(new THREE.Vector3(Math.sin(a)*radius,(u-.52)*r*2,Math.cos(a)*radius));
    }
    funnel.add(new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),60,.096,5,false),
      new THREE.MeshBasicMaterial({color:i===1?0x80f5ed:0xfffbd9,transparent:true,opacity:.71,depthWrite:false})
    ));
    for(let j=0;j<5;j++){
      const p=points[j*11+3];spark(funnel,p.x,p.y,p.z,.14);
    }
  }
  return t=>{funnel.rotation.y=t*3;};
}

function meteor(node,r,{spark,rod,badge}){
  const comet=group(node);
  spark(comet,0,0,0,.7);badge(comet,0,0,0,1.18);
  for(let i=0;i<5;i++){
    const l=1.64+Math.sin(i*3.3)*.7+i*.3;
    rod(comet,i%2?0xffbc56:0xfff0cd,.22,.24,0,l,l+i*.46,1,.072);
    spark(comet,l+.4,l+.25+i*.46,1,.09);
  }
  return t=>{
    comet.position.set(.6*Math.cos(t*2.5),.74*Math.cos(t*2.5),0);
    comet.rotation.z=.14*Math.sin(t*2);
  };
}

const models={merchant,islet,whale,rainbow,coins,birds,parcel,vortex,meteor};

// Batch the ornaments on each moving part separately, so a rotating balloon
// and the merchant waving below it can still be posed independently.
function batchDetails(node){
  const batches=new Map();
  for(const part of node.children){
    if(part.isGroup){batchDetails(part);continue;}
    if(!part.isMesh||part.material.transparent)continue;
    const id=part.geometry.uuid+part.material.type;
    if(!batches.has(id))batches.set(id,[]);
    batches.get(id).push(part);
  }
  for(const parts of batches.values()){
    if(parts.length<3)continue;
    const material=parts[0].material.clone();
    material.color.set(0xffffff);
    const instances=new THREE.InstancedMesh(parts[0].geometry,material,parts.length);
    parts.forEach((part,i)=>{
      part.updateMatrix();
      instances.setMatrixAt(i,part.matrix);
      instances.setColorAt(i,part.material.color);
      node.remove(part);
    });
    node.add(instances);
  }
}

export function createEncounters(parent,g,heading){
  const kit=workshop(),events=[];
  for(const item of g.encounters||[]){
    const make=models[item.kind];
    if(!make)continue;
    const root=group(parent,item.x,item.y+1.35,item.z);
    root.rotation.y=heading;
    const radius=item.radius;
    const action=make(root,radius,kit);
    const mark=group(root);
    const pickup=['parcel','coins','meteor'].includes(item.kind);
    for(let i=0;i<4;i++){
      const arc=group(mark);
      arc.rotation.z=tau*i/4;
      kit.mesh(arc,new THREE.RingGeometry(.973,1,18,1,.13,1.31),0x8cfff1,0,0,0);
      kit.spark(arc,0,.98,0,.065);
    }
    mark.scale.setScalar(radius);
    batchDetails(root);
    events.push({item,root,mark,action,radius,pickup});
  }
  return ()=>{
    for(const {item,root,mark,action,radius,pickup} of events){
      const d=Math.hypot(g.x-item.x,g.y-item.y,g.z-item.z);
      const ahead=(item.x-g.x)*Math.sin(g.yaw)+(item.z-g.z)*Math.cos(g.yaw);
      // Remove scenery between the rider and the chase camera after passing.
      root.visible=d<150&&ahead>-.8&&!(item.taken&&pickup);
      if(!root.visible)continue;
      const t=g.elapsed+item.phase;
      root.scale.setScalar((1-smoothstep(d,105,150))*smoothstep(ahead,-.8,.9));
      mark.visible=!item.taken;
      mark.rotation.z=t*.46;
      mark.scale.setScalar(radius*(.98+.02*Math.sin(t*3)));
      action(t);
    }
  };
}
