import * as THREE from 'three';
import {makeCentralIsland} from './centralIslandPlaza.js';
import {createFacade} from './mysteryFacades.js';
import {clock,createMasonry,bronze,marble,wood,iron,gold,timber,lamp,slate,tau} from './mysteryMasonry.js';
import {addReliquary} from './mysteryGardens.js';
import {cliffWorkshop} from './mysteryHorizon.js';
import {createMysteryRoom} from './mysteryRooms.js';
import {addCourierGarden} from './courierGarden.js';
import {plazaCalendar} from './courierCelebrations.js';
import {finishDistrict,texturePlaza} from './courierSurfaces.js';
import {makeTiantianStall} from './courierShop.js';
import {createCourierRide} from './courierRide.js';
import {plazaActor} from './bellTravellers.js';
import {faceActor} from './actorFacing.js';

const v=(...args)=>new THREE.Vector3(...args);
const shops=[
  ['goods','恬恬商店',-1,7,'shop','#276963','shop'],
  ['fashion','绮梦服装店',1,7,'library','#7b477a','resident4'],
  ['furniture','橡木家具店',-1,-9,'manor','#904035','resident3'],
  ['stable','白羽飞马店',1,-9,null,'#305376','resident1'],
];

function lettering(root,text,x,y,z,width,color,yaw=0){
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=198;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=color;ctx.strokeStyle='#f6c66d';ctx.lineWidth=8;
  ctx.beginPath();ctx.roundRect(6,6,756,186,52);ctx.fill();ctx.stroke();
  ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(17,17,734,164,43);ctx.stroke();
  ctx.fillStyle='#fff4cd';ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.font='bold 103px "STKaiti","KaiTi","Microsoft YaHei",serif';
  ctx.fillText(text,384,104,596);
  ctx.fillStyle='#ffda79';
  for(const u of [60,708]){
    ctx.beginPath();ctx.moveTo(u,70);ctx.lineTo(u+14,99);ctx.lineTo(u,128);ctx.lineTo(u-14,99);ctx.fill();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(width,width*canvas.height/canvas.width),new THREE.MeshBasicMaterial({map,alphaTest:.4,toneMapped:false}));
  sign.position.set(x,y,z);sign.rotation.y=yaw;
  root.add(sign);
  return sign;
}

function bannerLine(p,w,height,accent){
  for(const side of [-1,1]){
    p.post(wood,side*w,height*.5,0,.068,height);
    p.post(bronze,side*w,.3,0,.125,.58);
    p.post(gold,side*w,height+.12,0,.154,.34,'spire');
  }
  const point=t=>[w*t,height-.79*(1-t*t),0];
  for(let i=0;i<24;i++){
    const a=i/12-1,b=(i+1)/12-1;
    const [x,y]=point((a+b)*.5);
    p.beam(timber,point(a),point(b),.021);
    if(i%2)p.form('ball','#ffdf80',[x,y-.081,0],[.077,.104,.077],null,true);
    else p.form('gable',i%4?accent:marble,[x,y,0],[.32,.41,.019],[0,0,Math.PI]);
  }
}

function compass(p,r,accent){
  p.post(accent,0,-.029,0,r,.093,'disc');
  for(const scale of [.77,.981])p.form('ring',gold,[0,.02,0],[r*scale,r*scale,.193],[-Math.PI/2,0,0]);
  p.form('star',gold,[0,.024,0],[r*.91,r*.91,.009],[-Math.PI/2,0,0]);
  p.form('star',marble,[0,.03,0],[r*.49,r*.49,.008],[-Math.PI/2,0,0]);
  for(let i=0;i<8;i++)p.at(0,0,0,tau*i/8+tau/16).box(marble,0,.024,r*.873,.075,.016,.29);
}

function tailor(p,tint){
  p.post(wood,0,.182,0,.085,.409);
  p.post(bronze,0,.09,0,.347,.138,'taper');
  p.form('taper',tint,[0,.669,0],[.414,.795,.29]);
  p.form('taper',gold,[0,.303,0],[.421,.061,.295]);
  p.form('ball',tint,[0,1.13,0],[.304,.28,.189]);
  p.post(marble,0,1.43,0,.081,.187);p.post(gold,0,1.551,0,.095,.093);
  for(const side of [-1,1]){
    p.form('ball',tint,[side*.27,1.205,0],[.143,.179,.168]);
    p.beam(marble,[side*.185,1.359,0],[0,1.11,.188],.041);
  }
  for(const y of [1.04,1.115,1.19])p.form('ball',gold,[0,y,.187],[.024,.024,.025]);
  p.form('post',gold,[0,.951,0],[.312,.067,.229]);
}
function armchair(p,tint){
  for(const d of [-1,1]){
    for(const z of [-.4,.4])p.post(wood,d*.49,.152,z,.066,.303,'taper');
    p.box(wood,d*.532,.478,0,.164,.405,1.038);
    p.form('ball',tint,[d*.531,.707,0],[.14,.129,.593]);
    p.form('ball',gold,[d*.531,.698,.562],[.057,.051,.056]);
  }
  p.box(wood,0,.296,0,1.166,.195,.949);
  p.box(tint,0,.466,0,.918,.187,.943);
  p.box(wood,0,.937,-.443,1.21,1.037,.146);
  p.form('ball',tint,[0,1.17,-.344],[.632,.642,.181]);
  for(const x of [-.25,0,.25])p.form('ball',gold,[x,1.239,-.172],[.032,.033,.036]);
}
function stable(p){
  p.box('#edd4b7',0,1.72,-3.815,12.3,3.44,7.7);
  p.box(slate,0,3.59,-3.81,12.67,.43,8.412);
  for(const dir of [-1,1]){
    const section=p.at(dir*3.135,0,0);
    section.form('gable','#ffe4c4',[0,3.79,-3.75],[6.23,2.65,7.69]);
    section.box(wood,0,3.79,-.004,.142,3.14,.398);
    for(const sign of [-1,1]){
      section.box('#386571',sign*1.616,5.093,-3.68,4.37,.279,8.92,[0,0,-sign*.693]);
      section.beam(gold,[0,6.54,.804],[sign*3.33,3.723,.804],.108);
      section.box(wood,sign*2.99,1.78,0,.274,3.52,.404);
      section.box(wood,sign*1.247,1.61,.121,2.413,3.05,.189);
      section.beam(bronze,[sign*.082,.21,.306],[sign*2.32,2.972,.306],.152);
      for(const h of [.404,2.858])section.box(bronze,sign*1.215,h,.3,2.451,.14,.072);
    }
    section.box(timber,0,3.344,.213,6.217,.19,.392);
    section.form('ring',gold,[0,4.862,.228],[.604,.604,1.03]);
    section.form('star',gold,[0,4.862,.24],[.431,.431,.094]);
  }
}

// Obstacles are expressed in the same coordinate space as the public spawn and points.
function district(name,rx,rz,seed){
  const root=new THREE.Group(), p=createMasonry()(root);
  root.name=name;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const rock=cliffWorkshop(root,p,random);
  rock.island(0,-.046,0,rx,rz,rx*.73,'#8eb166');
  rock.finish();
  const animation=[],points=[],blocks=[],trees=[],bushes=[];
  const block=(x,z,w,d=w)=>blocks.push({x,z,w,d});
  const onLand=(x,z)=>(x/(rx-.57))**2+(z/(rz-.57))**2<1;
  function canWalk(x,z){
    return onLand(x,z)&&!blocks.some(item=>Math.abs(x-item.x)<item.w+.225&&Math.abs(z-item.z)<item.d+.225);
  }
  function tree(x,z,h){
    trees.push([x,z,h,random()*tau]);
    block(x,z,.359);
    bushes.push([x+.87,z-.29,.82,random()*tau,true],[x-.73,z+.678,.7]);
  }
  function pave(l,r,a,b){
    const tilesX=Math.round((r-l)/.864), tilesZ=Math.round((b-a)/.6);
    const w=(r-l)/tilesX,d=(b-a)/tilesZ;
    for(let iz=0;iz<tilesZ;iz++){
      let x=l;
      for(let ix=0;ix<tilesX+(iz%2);ix++){
        const ww=(iz%2&&(ix===0||ix===tilesX))?w/2:w;
        const color=new THREE.Color('#e3be95').multiplyScalar(.82+.176*random());
        p.box(color,x+ww*.5,-.067,a+(iz+.5)*d,ww-.012,.132,d-.012);
        x+=ww;
      }
    }
  }
  function person(role,x,z,yaw=0){
    const npc=plazaActor(role);
    root.add(npc);npc.position.set(x,.016,z);npc.rotation.y=yaw;
    block(x,z,.326);
    const {body,eyes,arms}=npc.userData;
    const phase=random()*tau;
    animation.push((t,player,dt)=>{
      const distance=player.distanceTo(npc.position);
      if(distance<7)faceActor(npc,player,dt);
      else npc.rotation.y=yaw;
      body.position.y=.06+Math.sin(t*2.92+phase)*.014;
      for(const eye of eyes)eye.scale.y=(t+phase)%4.041<.117?.012:.085;
      arms[1].rotation.z=distance<6&&distance>2?.9+Math.sin(t*7)*.23:.07;
    });
    return npc;
  }
  function finish(spawn,coverage){
    p.finish();
    finishDistrict(root);
    const garden=addCourierGarden(root,{
      height:()=>-.042,bounds:[-rx*1.02,rx*1.02,-rz*1.02,rz*1.02],
      coverage:(x,z)=>(x/rx)**2+(z/rz)**2<1.036&&coverage(x,z)?1:0,
      spacing:rx>16?.138:.098,trees,bushes,
    });
    return {root,spawn,yaw:Math.PI,height:()=>.026,canWalk,points,ready:garden.ready,
      tick(time,player,dt){
        garden.update(time,player);
        for(const fn of animation)fn(time,player,dt);
      }};
  }
  return {root,p,block,points,animation,pave,person,tree,finish};
}

function market(){
  const {root,p,block,points,animation,pave,person,tree,finish}=district('风铃街市',22,28,823);
  pave(-8.5,8.5,-16.4,15.2);
  pave(-3,3,-21.2,-16.4);
  pave(-3,3,15.2,18.2);
  for(const side of [-1,1]){
    p.box('#996852',side*3.74,.001,-.6,.629,.016,31.52);
    p.box('#f6d89e',side*3.74,.011,-.6,.344,.012,31.52);
    for(let i=-14;i<=15;i++){
      p.box('#92594c',side*3.74,.019,-.6+i,.23,.014,.23,[0,.7854,0]);
    }
  }
  compass(p.at(0,0,12.96),2.16,'#266974');
  compass(p.at(0,0,-1.08),2.62,'#ab4939');
  compass(p.at(0,0,-14.08),1.89,slate);
  for(const [type,name,s,z,facade,tint,role] of shops){
    const x=s*8.38, yaw=-s*Math.PI/2;
    const shop=p.at(x,0,z,yaw);
    if(facade)createFacade(shop,facade);else stable(shop);
    block(s*12.25,z,4.31,6.27);
    // Projecting signs remain readable from both ends of the avenue.
    const signZ=z+1.74;
    p.box(wood,s*6.957,3.54,signZ,2.89,.11,.128);
    p.beam(bronze,[s*7.99,4.226,signZ],[s*6.76,3.57,signZ],.059);
    for(const offset of [-1,1])p.post(bronze,s*(6.895+offset*.875),3.37,signZ,.026,.32);
    for(const dir of [-1,1]){
      lettering(root,name,s*6.895,2.95,signZ+dir*.04,2.68,tint,dir===1?0:Math.PI);
    }
    lettering(root,name,s*7.42,3.44,z,2.73,tint,yaw);
    points.push({x:s*5.45,z,label:name,type,radius:2.1});
    if(type==='goods'){
      const cart=makeTiantianStall();
      root.add(cart.root);
      cart.root.position.set(-5.82,.02,z);
      block(-5.83,z,.955,1.351);
      block(-7.49,z-4,.44,1.9);block(-7.49,z+4,.44,1.9);
      animation.push((t,player,dt)=>{
        cart.tick(t);
        if(player.distanceTo(cart.root.position)<7)faceActor(cart.keeper,player,dt);
        else cart.keeper.rotation.y=Math.PI/2;
      });
    }else{
      person(role,s*5.45,z,yaw);
      for(const dir of [-1,1]){
        const tab=p.at(s*6,.004,z+dir*3.31,yaw+dir*.2);
        if(type==='fashion'){
          tab.post('#bb9b7d',0,.045,0,1.172,.079,'disc');
          for(const k of [-1,1])tailor(tab.at(k*.486,.08,0),['#bb4679','#448c91','#785491','#b67439'][1+(dir===1?2:0)+(k===1?0:-1)]);
          block(s*6,z+dir*3.31,.64,1.09);
        }else if(type==='furniture'){
          armchair(tab,dir===1?'#bb4858':'#37776f');
          const side=tab.at(dir*1.072,0,0);
          side.post(wood,0,.345,0,.091,.681);
          side.post(wood,0,.71,0,.393,.12,'disc');
          lamp(side,.975);
          block(s*6,z+dir*3.31,.77,1.61);
        }else{
          const winged=createCourierRide(),horse=winged.root;
          winged.setPegasus(true);
          root.add(horse);
          horse.rotation.y=yaw+dir*.38;
          horse.position.set(s*6.259,.022,z+dir*3.45);
          animation.push(t=>winged.tick(t+dir*.43));
          for(const k of [-1,1]){
            tab.post(wood,k*1.53,.41,1.046,.087,.856);
            tab.post(gold,k*1.53,.872,1.046,.121,.115);
          }
          for(const h of [.249,.684])tab.box(wood,0,h,1.046,3.12,.096,.09);
          block(s*6.15,z+dir*3.45,1.48,1.58);
        }
      }
    }
  }
  for(const z of [11.93,2.85,-4.95,-13.42]){
    for(const s of [-1,1]){
      lamp(p.at(s*3.7,0,z),2.59,true);
      block(s*3.7,z,.237);
      tree(s*17.877,z*.82,5.83);
    }
    if(z>5||z< -2)bannerLine(p.at(0,0,z),4.41,4.9,z<0?'#08776c':'#b14f46');
  }

  // The canopy of the post clock frames the garden paths beyond the shop fronts.
  const tower=p.at(0,0,-19.56);
  tower.post('#fff2d1',0,2.688,0,1.56,5.446);
  tower.post(slate,0,7.004,0,2.108,3.993,'spire');
  tower.post(gold,0,9.062,0,.077,1.151);
  tower.form('star',gold,[0,9.614,0],[.447,.447,.097]);
  for(const h of [.627,1.002,3.34,5.383])tower.post(bronze,0,h,0,1.73,.128);
  for(let i=0;i<5;i++)clock(tower.at(0,0,0,tau*i/5).at(0,4.423,1.552),.805);
  block(0,-19.56,1.59);
  for(const s of [-1,1]){
    for(const [x,z,h] of [[6.5,16.45,4.07],[8.77,16.3,5.6],[13.36,17.59,5.226],[3.934,-17.97,5.08],[8.371,-17.14,6.473],[13.26,-18.49,5.492],[3.31,-23.31,6.073],[8.36,-22.372,6.4],[6.89,21.56,6.51]])tree(s*x,z,h);
  }
  tree(-12.4,-.95,5.77);tree(12.4,-.95,5.77);
  const market=finish({x:0,z:13},(x,z)=>{
    const u=Math.abs(x);
    return !(u<8.589&&z> -16.45&&z<15.28)
      &&!(u<3.071&&z> -21.27&&z<18.28)
      &&!(u>=8.3&&u<16.39&&(Math.abs(z-7)<6.34||Math.abs(z+9)<6.34));
  });
  return market;
}

function academy(){
  const {root,p,block,points,pave,tree,finish}=district('星风飞行学校',13.27,15,341);
  const campus=new THREE.Group();
  createFacade(p.at(0,0,-2.56),'school');
  block(0,-6.464,6.374,4.29);
  block(-5,-3.406,1.715,1.715);
  pave(-2.144,2.144,-2.55,11.079);
  pave(-6.043,-2.144,1.29,3.757);
  pave(2.144,6.043,1.29,3.757);
  compass(p.at(0,0,2.54),2.242,'#247372');
  compass(p.at(0,0,9.43),2.274,slate);
  lettering(root,'星风飞行学校',0,3.55,-2.015,3.33,'#165750');
  for(const side of [-1,1]){
    for(const [x,z,h] of [[8.381,-4.127,6.461],[9.974,2.132,6.28],[5.357,6.53,5.656],[4.376,10.523,4.531],[8.512,-8.537,5.427],[4.275,-11.668,5.07]])tree(side*x,z,h);
    for(const z of [6.29,.669]){
      lamp(p.at(side*2.32,0,z),2.39,true);
      block(side*2.32,z,.223);
    }
    const dais=p.at(side*5.901,0,2.523,-side*.54);
    dais.post(marble,0,.058,0,1.506,.158,'disc');
    dais.post(gold,0,.121,0,1.51,.044,'disc');
    addReliquary(dais.at(0,.148,0),side>0?'library':'school','#287376');
    block(side*5.901,2.523,.781);
    const buoys=p.at(side*4.065,0,4.371);
    buoys.post(timber,0,.486,0,.076,.98);
    buoys.post(bronze,0,.15,0,.262,.348,'taper');
    buoys.form('ring',gold,[0,1.83,0],[.881,.881,1.084]);
    buoys.form('star','#ffcc71',[0,1.83,0],[.339,.34,.037],null,true);
    block(side*4.065,4.371,.28);
  }
  const yard=finish({x:0,z:9.5},(x,z)=>!(Math.abs(x)<2.199&&z<11.12&&z> -2.69)
    &&!(Math.abs(x)<6.442&&z< -2.294&&z> -10.62)&&!(Math.abs(x)<6.124&&Math.abs(z-2.51)<1.265));
  // Keep player positions local to whichever side of the doorway is visible.
  const lobby=new THREE.Group();
  lobby.add(root);
  const room=createMysteryRoom('school');
  campus.add(room.root);
  const base=createMasonry()(campus);
  base.box(timber,0,-.87,0,13.08,1.38,12.046);
  base.box(bronze,0,-.273,0,13.13,.042,12.066);
  base.finish();
  const teacher=plazaActor('principal');
  teacher.position.set(.92,.06,-3.39);
  campus.add(teacher);campus.visible=false;lobby.add(campus);
  const fallback={position:v(0,3.47,7)};
  const place={...yard,root:lobby,indoors:false,
    canWalk(x,z){
      if(!place.indoors)return yard.canWalk(x,z);
      return room.canWalk(x,z)&&Math.hypot(x-teacher.position.x,z-teacher.position.z)>.56;
    },
    tick(t,player,dt,camera){
      if(!place.indoors)return yard.tick(t,player,dt);
      room.update(t,camera||fallback,false);
      teacher.userData.body.position.y=.06+Math.sin(t*2.3)*.014;
      for(const eye of teacher.userData.eyes)eye.scale.y=(t%3.873)<.13?.012:.085;
      faceActor(teacher,player,dt);
    },
  };
  const door={x:0,z:-2.18,type:'door',label:'进入飞行教室',radius:1.62,enter:()=>through(true)};
  const exit={x:0,z:5.79,type:'door',label:'回到校园',radius:1.47,enter:()=>through(false)};
  const lesson={x:teacher.position.x,z:teacher.position.z,type:'lesson',label:'向森森学习骑术',radius:2.23};
  function through(inside){
    place.indoors=inside;
    root.visible=!inside;campus.visible=inside;
    points.splice(0,points.length,...(inside?[lesson,exit]:[door]));
    return inside?{x:0,z:room.spawn[1],yaw:Math.PI}:{x:0,z:-.32,yaw:0};
  }
  points.push(door);
  return place;
}

function plaza(){
  const root=new THREE.Group(),hall=makeCentralIsland(root);
  texturePlaza(hall.pavement);
  hall.site.visible=true;
  hall.setNight(false);
  // Shopkeepers and the school principal are at work on their own islands.
  for(const guest of hall.guests){
    if(['shop','principal'].includes(guest.id)){
      guest.fallback.visible=false;
      const visitor=plazaActor(guest.id==='shop'?'resident4':'resident3');
      guest.actor.add(visitor);guest.fallback=visitor;
    }
  }
  const points=[{x:8,z:67.7,type:'plaza',label:'喷泉广场',radius:2.6}];
  const place={root,spawn:{x:hall.crossing.x,z:hall.crossing.z},yaw:0,points,
    canWalk:hall.canWalk,height:hall.height,nearbySeat:hall.nearbySeat,
    tick(time,player){hall.update(time,player);place.calendar.update(time,player);}};
  place.calendar=plazaCalendar(place,hall.setNight);
  return place;
}

export function createCourierPlace(id){
  if(id==='market')return market();
  if(id==='school')return academy();
  if(id==='plaza')return plaza();
  throw new Error('没有这个目的地 '+id);
}
