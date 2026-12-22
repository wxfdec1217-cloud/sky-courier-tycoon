import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {box, cylinder, material, sphere} from '../models.js';
import {makeIslandPegasus} from './skyIslandPegasus.js';

const {clamp,lerp,smoothstep}=THREE.MathUtils;
const gold='#f3bd5f', leather='#542938', flap='#c15c36', dark='#352333', cream='#fff1c6';
const chestnut=new Map([
  ['f7e6d3','#be623b'],['ffdc94','#542733'],['edc4ab','#f5bf92'],
  ['4c3743','#382333'],['324b72','#23696a'],['de9983','#e69876'],
]);

function strap(group,points,radius,color){
  const line=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(line,16,radius,6,false),material(color)));
}
function cushion(group,size,position,color,radius=.03){
  const m=new THREE.Mesh(new RoundedBoxGeometry(...size,2,radius),material(color));
  m.position.set(...position);
  group.add(m);
  return m;
}

// Batch the tack into the joint it follows. The two coats share positions
// and normals, with their own vertex colours, leaving the original rig intact.
function bake(group,surface,palettes){
  const parts=[];
  for(const part of [...group.children]){
    if(!part.isMesh)continue;
    part.updateMatrix();
    const g=part.geometry;
    g.deleteAttribute('uv');
    g.applyMatrix4(part.matrix);
    const white=part.material.color;
    const bay=new THREE.Color(chestnut.get(white.getHexString())||white);
    const n=g.attributes.position.count;
    const colors=new Float32Array(n*3),other=new Float32Array(n*3);
    for(let i=0;i<colors.length;i+=3){
      bay.toArray(colors,i);
      white.toArray(other,i);
    }
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    g.setAttribute('winter',new THREE.BufferAttribute(other,3));
    if(!g.index)g.setIndex(Array.from({length:n},(_,i)=>i));
    parts.push(g);
    part.removeFromParent();
  }
  if(!parts.length)return;
  const geo=mergeGeometries(parts);
  for(const part of parts)part.dispose();
  palettes.push([geo,geo.getAttribute('color'),geo.getAttribute('winter')]);
  geo.deleteAttribute('winter');
  const mesh=new THREE.Mesh(geo,surface);
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
}

function tack(horse){
  const parcel=new THREE.Group();
  horse.add(parcel);
  // Rolled edges frame the seat. The cargo sits behind it, clear of the cape.
  cushion(horse,[.62,.09,.84],[0,1.414,-.09],leather);
  for(const z of [-.45,.26]){
    sphere(horse,[.295,.067,.07],[0,1.46,z],flap);
    sphere(horse,[.296,.015,.072],[0,1.47,z],gold);
  }
  for(const s of [-1,1]){
    const x=s*.367;
    strap(horse,[[s*.22,1.405,-.32],[s*.361,1.235,-.205],[s*.34,.958,-.09],[s*.18,.758,.015]],.029,leather);
    strap(horse,[[s*.22,1.405,.22],[s*.359,1.185,.15],[s*.34,.958,-.09]],.024,leather);
    sphere(horse,[.032,.057,.057],[s*.351,1.008,-.058],gold);
    // Oiled leather saddle bags with a folded envelope on each flap.
    cushion(horse,[.22,.364,.389],[x,1.136,-.52],leather,.052);
    cushion(horse,[.23,.304,.344],[x,1.122,-.52],flap,.045);
    cushion(horse,[.244,.165,.391],[x,1.262,-.52],'#e08747');
    for(const dz of [-.134,.134]){
      cushion(horse,[.252,.277,.036],[x,1.189,-.52+dz],leather,.012);
      box(horse,[.016,.048,.059],[x*1.35,1.136,-.52+dz],gold);
    }
    box(horse,[.014,.114,.184],[s*.497,1.232,-.52],cream);
    strap(horse,[[s*.506,1.284,-.61],[s*.506,1.222,-.52],[s*.506,1.284,-.43]],.006,'#bc884f');
    sphere(horse,[.013,.027,.027],[s*.507,1.221,-.52],'#b82f42');
    strap(horse,[[s*.169,1.655,1.049],[s*.207,1.681,.873],[s*.24,1.677,.502],[s*.31,1.81,.204]],.014,leather);
  }
  parcel.position.set(0,1.512,-.728);
  cushion(parcel,[.734,.286,.31],[0,0,0],'#edac59',.024);
  cushion(parcel,[.736,.054,.32],[0,.072,0],'#984234',.015);
  for(const x of [-.219,.219])cushion(parcel,[.046,.295,.324],[x,0,0],leather,.01);
  box(parcel,[.28,.162,.012],[0,.012,-.164],cream);
  strap(parcel,[[-.138,.09,-.176],[0,.005,-.176],[.138,.09,-.176]],.009,'#c18343');
  sphere(parcel,[.054,.054,.021],[0,.006,-.182],'#b5243c');
  box(parcel,[.04,.04,.012],[0,.006,-.204],gold).rotation.z=.785;
  parcel.visible=false;
  return parcel;
}

// Keep the original feather pairs, but let primaries trail behind the
// shoulder on each stroke. Each group is baked to a single draw call.
function articulateWing(wing){
  const side=Math.sign(wing.position.x);
  const elbow=new THREE.Group(),wrist=new THREE.Group(),tip=new THREE.Object3D();
  wing.position.z=.453;
  elbow.position.set(.66*side,.044,-.05);
  wrist.position.set(.48*side,.041,-.066);
  const feathers=[...wing.children];
  for(const [index,feather] of feathers.entries()){
    const i=index>>1,covert=index%2;
    const joint=i<3?wing:i<6?elbow:wrist;
    if(covert){
      feather.material=material(i%2?'#ffedc9':'#ffcf80');
      feather.scale.z*=1.17;
    }else{
      // A little curl along the leading edge and tapered, overlapping tips.
      const positions=feather.geometry.attributes.position;
      for(let j=0;j<positions.count;j++){
        const z=positions.getZ(j);
        positions.setX(j,positions.getX(j)*(1+.23*z)+side*z*z*.20);
        positions.setY(j,positions.getY(j)-.47*z*z);
      }
      feather.geometry.computeVertexNormals();
      feather.scale.x*=1.12;
      feather.scale.z*=1+.02*i;
    }
    if(joint!==wing){
      feather.position.sub(elbow.position);
      if(joint===wrist)feather.position.sub(wrist.position);
      joint.add(feather);
    }
    if(index===feathers.length-2){
      // Mark the physical end of the longest primary before batching.
      feather.updateMatrix();
      tip.position.set(.2*side,-.47,-1).applyMatrix4(feather.matrix);
      wrist.add(tip);
    }
  }
  wing.add(elbow);elbow.add(wrist);
  return {wing,elbow,wrist,tip,side};
}

export function createCourierRide(player){
  const root=new THREE.Group();
  const {horse}=makeIslandPegasus();
  root.name='courier-mount';
  root.add(horse);
  const surface=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.73});
  const palettes=[];
  const pivots=horse.children.filter(part=>part.isGroup);
  const wings=pivots.filter(part=>part.position.y>1);
  const limbs=pivots.filter(part=>part.position.y<1);
  const tail=horse.children.find(part=>part.position.z<-.85);
  const head=new THREE.Group(),tailPivot=new THREE.Group();
  head.position.set(0,1.47,.532);
  tailPivot.position.set(0,1.187,-.725);
  horse.add(head,tailPivot);
  // Retarget the old two-seat reins to the lone rider's hands.
  for(const m of [...horse.children]){
    if(!m.isMesh)continue;
    if(m.geometry.type==='TubeGeometry'){
      m.removeFromParent();
      m.geometry.dispose();
    }else if(m.position.y>1.56)head.attach(m);
  }
  tailPivot.attach(tail);
  sphere(tailPivot,[.073,.308,.083],[-.068,-.441,-.197],'#ffdc94').rotation.x=.48;
  sphere(tailPivot,[.067,.269,.074],[.084,-.415,-.183],'#ffdc94').rotation.x=.51;
  sphere(head,[.059,.129,.047],[0,.338,.51],cream).rotation.x=-.54;
  for(const s of [-1,1]){
    sphere(head,[.081,.098,.122],[s*.059,.427,.304],'#ffdc94').rotation.z=.6;
    sphere(head,[.024,.046,.037],[s*.18,.314,.271],dark);
  }
  const knees=limbs.map((limb,i)=>{
    const knee=new THREE.Group();
    knee.position.y=-.376;
    limb.add(knee);
    for(const part of [...limb.children]){
      if(part===knee)continue;
      if(part.position.y<-.49)knee.attach(part);
      else if(part.geometry.type==='CylinderGeometry'){
        part.removeFromParent();
        part.geometry.dispose();
      }
    }
    cylinder(limb,.103,.071,.317,[0,-.218,0],'#f7e6d3');
    sphere(knee,[.082,.089,.083],[0,0,0],'#f7e6d3');
    cylinder(knee,.073,.065,.286,[0,-.138,0],i%3===0?cream:'#f7e6d3');
    return knee;
  });
  const parcel=tack(horse);
  const fans=wings.map(articulateWing);
  const joints=fans.flatMap(({wing,elbow,wrist})=>[wing,elbow,wrist]);
  for(const joint of [horse,parcel,head,tailPivot,...limbs,...knees,...joints])bake(joint,surface,palettes);
  let flying=false,seated=false,previousTime,cycle=0;
  let wingPhase=0,dive=0,accel=0,roll=0;
  const seat=new THREE.Vector3();
  function setPegasus(unlocked){
    if(flying===!!unlocked)return;
    flying=!!unlocked;
    for(const [geo,bay,white] of palettes)geo.setAttribute('color',flying?white:bay);
  }
  function setParcel(visible){parcel.visible=!!visible;}

  function pose(blend,swing=0){
    const {body,arms,legs}=player.userData;
    body.position.y=.06;
    body.rotation.set(0,0,0);
    for(const {side,thigh,shin} of legs){
      const across=side>0?swing:0;
      thigh.position.x=side*(.15+.136*blend);
      thigh.rotation.set(-.83*blend+.86*across,0,side*(.78*blend+.54*across));
      shin.rotation.set(.63*blend,0,-side*.65*blend);
    }
    for(const [i,arm] of arms.entries())arm.rotation.set(-.95*blend,0,(i?-.24:.24)*blend);
  }
  function mount(blend){
    if(player.parent!==horse)horse.add(player);
    const t=clamp(blend,0,1);
    const across=smoothstep(t,.35,.96),up=smoothstep(t,.04,.69);
    const swing=Math.sin(across*Math.PI);
    const height=1.59-(player.userData.hips+.06)*player.scale.y;
    player.position.set(-1.10*(1-across),height*up+.24*swing,-.108-.055*swing);
    player.rotation.set(.061*up+.19*swing,(1-across)*Math.PI/2,-.155*swing);
    pose(smoothstep(t,.14,.92),swing);
    seated=t===1;
  }
  function dismount(parent){
    if(player.parent!==horse)return;
    const ground=root.localToWorld(new THREE.Vector3(-1.10,0,-.108));
    parent.add(player);
    player.position.copy(parent.worldToLocal(ground));
    player.rotation.set(0,root.rotation.y,0);
    pose(0);
    seated=false;
  }
  function tick(time,speed=0,air=0,bank=0,motion=null){
    const dt=clamp(time-(previousTime??time),0,.10);
    previousTime=time;
    const lift=clamp(air,0,1);
    const stride=clamp(speed,0,1)*(1-lift);
    const dodge=motion?.dodgeLean??0;
    const soaring=smoothstep(speed,.45,1);
    const rising=clamp(-root.rotation.x*3,0,1);
    const diving=motion?Number(!!motion.diving):smoothstep(root.rotation.x,.16,.38);
    dive=lift?THREE.MathUtils.damp(dive,diving,8,dt):0;
    accel=lift?THREE.MathUtils.damp(accel,motion?.boosting?1:motion?.momentum??0,7,dt):0;
    const targetRoll=-clamp(.30*bank+.60*dodge,-.78,.78);
    roll=lift?THREE.MathUtils.damp(roll,targetRoll,18,dt):0;
    cycle+=dt*(6.6+5.68*speed);
    // Alternate strong beats with glides. A climbing mount always beats
    // against the air while a diving one sweeps its primaries back.
    wingPhase+=dt*(6.5+2.7*rising+1.3*accel);
    const glide=soaring*(1-rising)*smoothstep(Math.sin(time*1.72),.04,.85);
    const force=(1-.91*dive)*(1-.89*glide)*(1-.38*accel);
    const beat=Math.sin(wingPhase);
    for(const {side,wing,elbow,wrist} of fans){
      const low=clamp(-side*roll,0,.7);
      const stroke=.16+.52*beat*force-.25*dive+.18*low;
      const sweep=.04+.62*dive+.17*accel+.34*low;
      wing.rotation.set(0,side*lerp(1.02,sweep,lift),side*lerp(-.37+Math.sin(time*2.3)*.06,stroke,lift),'YXZ');
      wing.scale.x=lerp(.67,1.06-.15*dive,lift);
      elbow.rotation.set(.08*dive,side*.18*dive,side*lift*(-.07+.24*Math.sin(wingPhase-.97)*force));
      wrist.rotation.set(-.08*force*beat*lift,side*lift*(.12*dive+.07*force*beat),
        side*lift*(.12+.26*Math.sin(wingPhase-1.96)*force));
    }
    const bounce=stride*Math.sin(2*cycle);
    // Rotate about the ribcage, not the hooves. The position sent to
    // collision and navigation remains fixed during the banking pose.
    const heave=-.055*lift*force*Math.sin(wingPhase-.65);
    horse.position.x=1.15*Math.sin(roll);
    horse.position.y=.023*bounce+.011*stride+heave+1.15*(1-Math.cos(roll));
    horse.rotation.set(.019*bounce+.024*lift*beat*force,0,roll);
    head.rotation.x=.025*Math.sin(2.49*time)-.056*bounce-.084*lift+.14*dive+.082*accel;
    head.rotation.y=.054*Math.sin(1.61*time)*(1-speed)-.18*roll;
    tailPivot.rotation.x=.21*stride+lift*(.65+.29*dive+.14*accel+.056*Math.sin(wingPhase-.4));
    tailPivot.rotation.z=.1*Math.sin(time*4.4)-.44*roll;
    tail.rotation.z=.042*Math.sin(time*5);
    for(const [i,limb] of limbs.entries()){
      const front=i%2===1;
      const phase=cycle+(i===0||i===3?0:Math.PI)+(front?.25:-.25);
      const bend=Math.max(0,Math.cos(phase))*(front?.83:-.71);
      // Bring the foreknees forward under the chest and trail the hind
      // fetlocks aft, keeping the two pairs of hooves clear of each other.
      const reach=(i<2?1:-1)*(.08+.042*Math.sin(wingPhase-.5));
      const upper=front?-.42+.30*dive:-.08+.55*dive;
      const lower=front?1.78-.10*dive:1.02-.34*dive;
      limb.rotation.x=stride*(.57*Math.sin(phase)-bend*.48)+lift*(upper+reach);
      knees[i].rotation.x=bend*stride+lift*(lower-.52*reach);
    }
    if(seated){
      const {body,hips,eyes}=player.userData;
      const tuck=lift*clamp(.65*dive+.51*accel+.22*Math.abs(roll),0,1);
      player.rotation.x=.06+.07*speed+.018*bounce+.235*tuck;
      player.rotation.z=-.21*roll;
      body.position.y=.064+.009*bounce;
      // Hips stay over the saddle as the upper body leans into a sprint.
      seat.set(0,(hips+body.position.y)*player.scale.y,0).applyQuaternion(player.quaternion);
      player.position.set(-seat.x,1.59-seat.y,-.083-seat.z);
      for(const eye of eyes)eye.scale.y=time%4.36<.14?.012:.085;
    }
  }
  return {root,parcel,setPegasus,setParcel,mount,tick,dismount,wingTips:fans.map(fan=>fan.tip)};
}
