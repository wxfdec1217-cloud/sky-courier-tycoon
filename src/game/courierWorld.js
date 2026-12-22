import {makeCompanion} from './courierCompanion.js';
import {buildEstate,plots} from './courierEstate.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {traveller} from './bellTravellers.js';
import {makeIslandTerrain,insideIsland,islandHeight} from './skyIslandTerrain.js';
import {buildIslandYard} from './islandYard.js';
import {makeIslandPetals} from './skyIslandPetals.js';
import {makeIslandClouds} from './skyIslandClouds.js';
import {addIslandSky} from './skyIslandSun.js';
import {makeSkyEnvironment} from './skyIslandLighting.js';
import {createCourierRoom} from './courierRoom.js';
import {createCourierIsle} from './courierIsles.js';
import {createCourierRide} from './courierRide.js';
import {makeSlipstream} from './courierSlipstream.js';
import {createCourierPlace} from './courierPlaces.js';
import {atlas} from '../story/skyRoutes.mjs';
import {fairOn} from '../story/courierFestival.mjs';
import {seasons} from './courierSeasons.js';
import {buildAirspace,makeArchipelago} from './courierTrail.js';
import {flightSpace,landingPad,descend} from './courierApproach.mjs';
import {makeSpringArm} from './springArm.js';
import {faceActor} from './actorFacing.js';
import {hitsObstacle} from './collision.js';
import {outfitFor,START_Z} from '../story/courierRun.mjs';
import {validPet} from '../story/delivery.mjs';
import {EMOTES,playCourierEmote,resetCourierEmote} from './courierEmotes.js';
import {setFurnitureOption} from '../story/courierDecor.mjs';
import {createCourierPeers,createCourierChatBubble,COURIER_SLEEP_PITCH,poseSleepingCourier,wakeSleepingCourier} from './courierPeers.js';

const v=(...p)=>new THREE.Vector3(...p);
const smooth=THREE.MathUtils.smoothstep;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function walk(actor,t,moving){
  const {body,arms,legs,eyes}=actor.userData;
  const s=moving?Math.sin(t*11):0;
  body.position.y=.06+Math.abs(s)*.038+.008*Math.sin(t*2.5);
  for(const eye of eyes)eye.scale.y=t%4.36<.14?.012:.085;
  arms.forEach((a,i)=>a.rotation.x=(i?-1:1)*s*.4);
  for(const leg of legs){
    leg.thigh.rotation.x=leg.side*s*.55;
    leg.shin.rotation.x=Math.max(0,-leg.side*s)*.44;
  }
}
export function createWorld(state,notify,reportLoad=()=>{}){
  const scene=new THREE.Scene(),home=new THREE.Group(),sky=new THREE.Group(),cloudLayer=new THREE.Group();
  scene.add(home,sky,cloudLayer);
  const camera=new THREE.PerspectiveCamera(45,1,.07,530);
  const view=camera.clone(),yardCamera=camera.clone(),portrait=camera.clone(),openingCamera=camera.clone(),decorCamera=camera.clone(),sleepCamera=camera.clone();
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  const canvas=renderer.domElement;
  document.getElementById('island').append(canvas);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.toneMapping=THREE.NeutralToneMapping;
  renderer.toneMappingExposure=1.08;
  scene.environment=makeSkyEnvironment(renderer);
  scene.environmentIntensity=.86;
  const sun=new THREE.DirectionalLight('#fff1d9',2.04);
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
  sun.shadow.normalBias=.024;sun.shadow.bias=-.00032;
  Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.5,far:64});
  sun.shadow.intensity=.65;
  const fill=new THREE.HemisphereLight('#e4edff','#eed1aa',.85);
  scene.add(sun,sun.target,fill);
  const setNight=addIslandSky(sky);
  scene.fog=new THREE.FogExp2('#c7d9ea',.0095);
  const clouds=makeIslandClouds(cloudLayer);
  const terrain=makeIslandTerrain(home),petals=makeIslandPetals(home,islandHeight);
  const terrainReady=terrain.ready.catch(err=>{console.error(err);notify('庭院的花草载入失败。');});
  const blockers=[];
  const yard=buildIslandYard(home,renderer,blockers,notify);
  yard.gateWall.disabled=true;
  yard.leaves.forEach(({hinge,sign})=>hinge.rotation.y=sign*1.49);
  blockers.push({x:0,z:START_Z,radius:.64});
  const archipelago=makeArchipelago(cloudLayer),weather=seasons(scene);
  const estate=buildEstate(home,yard,blockers,weather);
  estate.apply(state.delivery.yard.equipped);
  archipelago.root.visible=false;
  terrainReady.then(()=>weather.prepare(home)).catch(console.error);
  weather.prepare(archipelago.root);
  const room=createCourierRoom();
  const normalRoomBackground=room.scene.background;
  const sleepRoomBackground=new THREE.Color('#d8d0c5');
  const player=traveller(false,outfitFor(state)),saddle=createCourierRide(player),horse=saddle.root;
  scene.add(horse,player);
  const companion=makeCompanion(room);
  const slipstream=makeSlipstream(scene,saddle.wingTips);
  let lensRush=0;
  let lookKey=JSON.stringify(outfitFor(state));
  function dress(profile){
    const style=outfitFor(profile),id=JSON.stringify(style);
    if(lookKey===id)return;
    const fresh=traveller(false,style);
    player.traverse(o=>{o.geometry?.dispose();if(o.material?.vertexColors)o.material.dispose();});
    player.clear();player.add(...fresh.children);player.userData=fresh.userData;
    lookKey=id;
  }

  const orbit=new OrbitControls(camera,canvas),arm=makeSpringArm({minLength:1.25});
  orbit.enablePan=false;orbit.enableDamping=true;orbit.maxPolarAngle=Math.PI*.474;
  const islands=new Map();
  let mode,road,ride,isle,recipient,preview,clock=1,stepTime=0,place,location='home',destination;
  let walkYaw=Math.PI,veil=0;
  let space,descent;
  let decorating=false,decorYaw=.55,decorTargetYaw=.55;
  let decorDrag=null;
  const decorRay=new THREE.Raycaster(),floorPlane=new THREE.Plane(v(0,1,0),-.025);
  const decorPointer=new THREE.Vector2(),floorPoint=v();
  let currentEmote=null;
  let sleeping=null,roomOccupancy=1;
  let networkSpeed=0,networkClock=0;
  let localBubble=null,localBubbleUntil=0;
  let roomSpawnIndex;
  const roommateSpawns=[[-.68,1.75],[.68,1.75],[-.12,.9],[.92,.9]];
  const peers=createCourierPeers(scene,projectNetworkPose,walk,room);
  function showNetworkChat(message){
    if(!message?.id)return;
    if(message.mine){
      localBubble?.removeFromParent();
      localBubble?.material?.map?.dispose();localBubble?.material?.dispose();
      localBubble=createCourierChatBubble(message.name,message.text,true);
      localBubbleUntil=performance.now()+6500;
      player.add(localBubble);localBubble.position.set(0,player.parent===horse?3.45:2.18,0);
    }else peers.setChat(message);
  }
  function clearNetworkChat(){
    localBubble?.removeFromParent();
    localBubble?.material?.map?.dispose();localBubble?.material?.dispose();
    localBubble=null;localBubbleUntil=0;peers.clearChat();
  }

  function getNetworkPose(){
    if(preview)return null;
    const inside=mode==='room'||place?.indoors;
    const flying=mode==='ride'||mode==='approach';
    const mounted=flying||mode==='landing'||mode==='mount';
    const actor=mounted?horse:player;
    const point=actor.position.clone();
    let yaw=actor.rotation.y;
    const air=flying?(mode==='approach'?1-smooth(descent?.progress??0,.55,1):1):0;
    const arrival=mode==='approach'&&destination?{
      site:ride.to,x:point.x,y:point.y,z:point.z,yaw,
    }:null;
    if(flying&&space&&destination){
      // Send actual rendered altitude, including the approach animation and
      // roof clearance. Each client's destination scene has its own frame.
      space.skyMap.worldToLocal(point);
      yaw-=destination.angle;
    }
    return {
      space:flying?'air':(inside?'room:':'ground:')+location,x:point.x,y:point.y,z:point.z,yaw,
      air,mounted,speed:networkSpeed,pitch:actor.rotation.x,lean:flying?ride.lean:0,
      pegasus:state.delivery.pegasus,parcel:!!ride?.order&&!ride.finished,
      pet:state.delivery.pets.includes(state.delivery.pet)?validPet(state.delivery.pet):'',
      look:outfitFor(state),arrival,
      sleeping:!!sleeping,
      emote:!mounted&&!sleeping&&currentEmote?{...currentEmote}:null,
    };
  }
  function siteRoot(id){
    const root=id==='home'?home:islands.get(id)?.root;
    for(let parent=root;parent;parent=parent.parent){
      if(!parent.visible)return null;
      if(parent===scene)return root;
    }
    return null;
  }
  function projectedOn(root,pose){
    const localPoint=root.localToWorld(v(pose.x,pose.y,pose.z));
    const forward=v(Math.sin(pose.yaw),0,Math.cos(pose.yaw)).transformDirection(root.matrixWorld);
    return {x:localPoint.x,y:localPoint.y,z:localPoint.z,yaw:Math.atan2(forward.x,forward.z)};
  }
  function projectNetworkPose(pose){
    if(preview)return null;
    const inside=mode==='room'||place?.indoors;
    if(inside)return pose.space==='room:'+location?pose:null;
    if(pose.space.startsWith('room:'))return null;
    const flying=(mode==='ride'||mode==='approach')&&space&&destination;
    if(pose.space==='air'){
      // A player about to touch down is anchored to the same scene's landing
      // pad, even when approaching from a route with a different rotation.
      if(pose.arrival){
        const root=siteRoot(pose.arrival.site);
        if(root&&(flying||location===pose.arrival.site))return projectedOn(root,pose.arrival);
      }
      return flying?projectedOn(space.skyMap,pose):null;
    }
    const site=pose.space.slice('ground:'.length);
    if(flying){
      const root=siteRoot(site);
      return root?projectedOn(root,pose):null;
    }
    return site===location?pose:null;
  }
  function markSite(id,area){
    canvas.dataset.site=id;
    canvas.dataset.siteRoot=area.root.uuid;
  }
  function loadSite(id){
    if(id==='home')return {root:home,height:islandHeight};
    if(!islands.has(id)){
      const p=atlas[id];
      const area=p.residential?createCourierIsle({destination:id,routeId:p.routeId}):createCourierPlace(id);
      islands.set(id,area);
      weather.prepare(area.root);
      area.ready?.then(()=>weather.prepare(area.root)).catch(console.error);
    }
    const site=islands.get(id);
    site.calendar?.prepare(state);
    return site;
  }
  function clearFlight(){
    road?.dispose();road=null;ride=null;archipelago.root.visible=false;
    space?.dispose();space=null;destination=null;descent=null;
    delete canvas.dataset.approach;
    isle?.root.removeFromParent();isle=null;
    place?.root.removeFromParent();place=null;
    saddle.dismount(scene);
    home.position.set(0,0,0);home.rotation.set(0,0,0);scene.add(home);
    horse.visible=true;horse.rotation.set(0,0,0);
    saddle.setParcel(false);
  }
  function setMode(next){
    if(sleeping)setSleeping(false);
    stopEmote();
    mode=next;canvas.dataset.mode=mode;
    if(mode!=='ride')slipstream.reset();
    orbit.enabled=['home','room','explore','landing','town'].includes(mode);
    arm.reset();
  }
  function resize(){
    const w=window.innerWidth,h=window.innerHeight;
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(2160000/(w*h))));
    renderer.setSize(w,h);
    for(const c of [camera,view,portrait,openingCamera,decorCamera,sleepCamera]){c.aspect=w/h;c.updateProjectionMatrix();}
    // Keep hats and boots inside the free space beside (or above) dialog.closet.
    const stacked=w<=720;
    const panelWidth=Math.min(480,Math.max(400,w*.42))+Math.min(100,w*.05);
    portrait.fov=stacked?77:41;
    portrait.zoom=stacked?1:Math.min(1,1.48*(w-panelWidth)/h);
    portrait.position.set(.08,1.41,stacked?5.36:4.74);
    portrait.lookAt(.04,1.06,1.22);
    portrait.setViewOffset(w,h,stacked?0:panelWidth/2,stacked?h*.30:0,w,h);
    decorCamera.setViewOffset(w,h,w<=760?0:-Math.min(w*.16,225),w<=760?-h*.14:0,w,h);
  }
  resize();window.addEventListener('resize',resize);
  function focusHeight(next){
    return next==='landing'?1.9:next==='explore'?1.65:1;
  }
  function groundView(next,position,yaw,indoors=false){
    const inside=next==='room',riding=next==='landing',outdoors=next==='town'&&!indoors;
    const reach=outdoors?9.5:6.15;
    const fov=inside?49:riding?53:outdoors?54:next==='town'?51:next==='explore'?50:44;
    const target=position.clone();
    target.y+=focusHeight(next);
    const offset=inside?[1.32,1.88,4.21]:next==='home'?[2.45,3.44,5.12]:
      next==='town'?[-Math.sin(yaw)*reach,outdoors?1.95:2.45,-Math.cos(yaw)*reach]:
      riding?[.28,3.78,-8.8]:[-.42,2.42,-8.65];
    return {target,eye:target.clone().add(v(...offset)),fov};
  }
  function follow(){
    const inside=mode==='room',riding=mode==='landing';
    orbit.minDistance=inside?1.6:3.1;orbit.maxDistance=inside?7:11;
    const goal=groundView(mode,riding?horse.position:player.position,walkYaw,place?.indoors);
    camera.fov=goal.fov;
    camera.updateProjectionMatrix();
    orbit.target.copy(goal.target);
    camera.position.copy(goal.eye);
    orbit.update();view.copy(camera);
  }
  function goHome(inRoom=false,spawnIndex){
    clearFlight();location='home';markSite('home',{root:home});
    const wasInside=mode==='room';
    setMode(inRoom?'room':'home');
    (inRoom?room.scene:scene).add(player);
    home.visible=true;
    if(inRoom){
      if(Number.isInteger(spawnIndex)&&spawnIndex>=0)roomSpawnIndex=spawnIndex%4;
      const spawn=roomSpawnIndex===undefined?[0,1.65]:roommateSpawns[roomSpawnIndex];
      player.position.set(spawn[0],.047,spawn[1]);
      refreshDecor();
    }else{
      const z=wasInside?(yard.customDoor??yard.doorPosition).z+.88:2.04;
      player.position.set(0,islandHeight(0,z),z);
    }
    player.rotation.set(0,wasInside?0:Math.PI,0);
    horse.position.set(0,islandHeight(0,START_Z)+.02,START_Z);
    horse.rotation.set(0,-.66,0);
    saddle.setPegasus(state.delivery.pegasus);
    saddle.setParcel(false);
    follow();
  }
  function refreshDecor(){
    if(!preview?.yard)applyExterior();
    state.decor=room.refresh(state.delivery,state.decor);
    if(mode==='room'&&!sleeping&&!room.canWalk(player.position.x,player.position.z)){
      const roommates=roomSpawnIndex===undefined?[]:[...roommateSpawns.slice(roomSpawnIndex),...roommateSpawns.slice(0,roomSpawnIndex)];
      const options=[...roommates,[0,1.65],[.75,1.65],[-.75,1.65],[0,.7],[.7,.7],[-.7,.7]];
      const safe=options.find(([x,z])=>room.canWalk(x,z));
      if(safe){player.position.set(safe[0],.047,safe[1]);follow();}
    }
  }
  function setRoomOccupancy(count){
    roomOccupancy=Math.max(1,Math.min(4,Math.floor(count)||1));
    room.setSleepingCapacity(roomOccupancy);
  }
  function setSleeping(ready,index=0,count=roomOccupancy){
    if(ready){
      if(mode!=='room'||preview||decorating)return false;
      const bedIndex=Math.max(0,Math.min(3,Math.floor(index)||0));
      setRoomOccupancy(count);
      const point=room.sleepPosition(bedIndex,roomOccupancy);
      if(!point)return false;
      if(!sleeping)sleeping={standing:player.position.clone(),rotation:player.rotation.clone()};
      stopEmote();
      // A slight incline lets the large head rest on its pillow while the
      // smaller body and boots settle onto the mattress.
      player.position.set(point.x,point.y,point.z);
      player.rotation.set(COURIER_SLEEP_PITCH,point.yaw,0,'YXZ');
      poseSleepingCourier(player,networkClock);
      orbit.enabled=false;
    }else if(sleeping){
      const {standing,rotation}=sleeping;
      sleeping=null;
      player.position.copy(standing);
      player.rotation.copy(rotation);
      wakeSleepingCourier(player);
      if(mode==='room'){
        orbit.enabled=true;
        refreshDecor();follow();
      }
    }
    canvas.dataset.sleeping=String(!!sleeping);
    return true;
  }
  function sleepView(){
    const points=Array.from({length:roomOccupancy},(_,index)=>room.sleepPosition(index,roomOccupancy));
    const minX=Math.min(...points.map(point=>point.x)),maxX=Math.max(...points.map(point=>point.x));
    const lowestY=Math.min(...points.map(point=>point.y));
    const center=v((minX+maxX)/2,lowestY+.25,points[0].z-.90);
    const bunk=roomOccupancy>2;
    sleepCamera.fov=37;
    const scale=Math.max(1,1.25/sleepCamera.aspect);
    sleepCamera.position.copy(center).add(v(bunk?3.7:1.25,(bunk?3.9:2.8)*scale,3.8*scale));
    sleepCamera.lookAt(center.clone().add(v(0,bunk?.48:0,0)));
    sleepCamera.updateProjectionMatrix();
    return sleepCamera;
  }
  function showDecor(){
    if(mode!=='room')return false;
    stopEmote();
    decorating=true;
    decorYaw=decorTargetYaw=.55;
    orbit.enabled=false;
    refreshDecor();
    return true;
  }
  function hideDecor(){
    clearDecorDrag();
    decorating=false;
    if(mode==='room'){orbit.enabled=true;follow();}
  }
  function rotateDecor(direction){
    if(decorating)decorTargetYaw+=(direction===-1||direction==='left'?-1:1)*Math.PI/2;
  }
  function pointDecorRay(clientX,clientY){
    const rect=canvas.getBoundingClientRect();
    decorPointer.set((clientX-rect.left)/rect.width*2-1,1-(clientY-rect.top)/rect.height*2);
    decorRay.setFromCamera(decorPointer,decorCamera);
    return decorRay;
  }
  function pickDecorFurniture(x,y){
    if(!decorating)return null;
    return room.pickFurniture(pointDecorRay(x,y));
  }
  function beginDecorDrag(id){
    if(!decorating||!state.delivery.furniture.includes(id))return false;
    const placement=room.getFurniturePlacement(id);
    if(!placement)return false;
    decorDrag={id,yaw:placement.yaw};
    return true;
  }
  function previewDecorDrag(x,y){
    if(!decorating||!decorDrag)return null;
    if(!pointDecorRay(x,y).ray.intersectPlane(floorPlane,floorPoint)){
      room.clearPlacementPreview();
      return null;
    }
    return room.previewPlacement(decorDrag.id,floorPoint.x,floorPoint.z,decorDrag.yaw);
  }
  function rotateDecorDrag(){
    if(decorDrag)decorDrag.yaw+=Math.PI/2;
  }
  function hideDecorGhost(){room.clearPlacementPreview();}
  function clearDecorDrag(){hideDecorGhost();decorDrag=null;}
  function finishDecorDrag(x,y){
    if(!decorDrag)return false;
    const candidate=previewDecorDrag(x,y);
    const id=decorDrag.id;
    clearDecorDrag();
    if(!candidate?.valid)return false;
    setFurnitureOption(state,id,'position',{x:candidate.x,z:candidate.z,yaw:candidate.yaw});
    setFurnitureOption(state,id,'placed',true);
    refreshDecor();
    return true;
  }
  function roomPreview(dt){
    decorYaw+=(decorTargetYaw-decorYaw)*(1-Math.exp(-Math.min(.1,dt)*7));
    const level=state.delivery.houseLevel;
    const width=6.3+2.6*level;
    const center=v(1.3*level,.8,0);
    const distance=Math.max(10.8,width*1.68,7.8/Math.max(.7,decorCamera.aspect));
    decorCamera.fov=43;
    decorCamera.position.copy(center).add(v(Math.sin(decorYaw)*distance*.78,distance*.66,Math.cos(decorYaw)*distance*.78));
    decorCamera.lookAt(center);
    decorCamera.updateProjectionMatrix();
    return decorCamera;
  }
  function moveTo(point){
    walkYaw=point.yaw??Math.PI;
    player.position.set(point.x,place.height(point.x,point.z),point.z);
    player.rotation.set(0,walkYaw,0);horse.visible=!place.indoors;follow();
  }
  function visit(id,timed=false){
    if(id==='home'){goHome();return;}
    const game=ride;
    clearFlight();
    location=id;
    home.visible=false;
    const area=loadSite(id);
    markSite(id,area);
    area.root.position.set(0,0,0);area.root.rotation.set(0,0,0);
    area.root.visible=true;scene.add(area.root);
    scene.add(player);
    if(!atlas[id].residential){
      place=area;setMode('town');
      if(area.indoors)area.points.find(pt=>pt.type==='door')?.enter();
      moveTo({...area.spawn,yaw:area.yaw});
      horse.position.copy(player.position).x+=2.4;horse.rotation.y=walkYaw+.57;
      return;
    }
    isle=area;
    recipient=isle.resident.getWorldPosition(v());
    horse.position.copy(landingPad(id,area).point);horse.rotation.set(0,0,0);
    if(timed){
      ride=game;setMode('landing');saddle.mount(1);saddle.setParcel(true);
    }else{
      setMode('explore');player.position.set(.12,.022,-5.92);player.rotation.set(0,0,0);
    }
    follow();
  }
  visit(state.place);
  const loadingTasks=[
    {promise:terrainReady,label:'庭院花草准备完成'},
    ...(yard.houseReady||yard.gardenReady?[
      {promise:yard.houseReady,label:'蘑菇屋模型准备完成'},
      {promise:yard.gardenReady,label:'庭院装饰准备完成'},
    ]:[{promise:yard.ready,label:'云上小院准备完成'}]),
    {promise:(place||isle)?.ready,label:'停留岛屿准备完成'},
  ].filter(task=>task.promise);
  let completed=0;
  const ready=Promise.all(loadingTasks.map(async task=>{
    try{await task.promise;}
    catch(error){console.error(error);}
    completed++;
    reportLoad(Math.round(60+34*completed/loadingTasks.length),task.label);
  })).then(()=>undefined);
  function showLook(profile,angle){
    stopEmote();
    if(!preview)preview={parent:player.parent,position:player.position.clone(),rotation:player.rotation.clone()};
    dress(profile);
    scene.add(player);
    if(home.parent!==scene)scene.add(home);
    home.visible=true;horse.visible=false;
    if(place)place.root.visible=false;
    if(isle)isle.root.visible=false;
    player.position.set(.04,islandHeight(.04,1.22),1.22);
    player.rotation.set(0,angle+.08,0);
    walk(player,clock,false);
  }
  function applyExterior(){
    estate.apply(state.delivery.yard.equipped);
    if(mode==='home'&&!preview&&!canMove(player.position.x,player.position.z)){
      player.position.set(0,islandHeight(0,1),1);
      follow();
    }
  }
  function showExterior(selection,slot,turn){
    if(!preview)showLook(state,0);
    Object.assign(preview,{yard:selection,slot,turn});
    player.visible=false;
    if(slot!=='pet')estate.apply(selection);
  }
  function yardView(){
    const {slot,turn,yard:selection}=preview;
    const height=({house_star:7.6,house_rose:5.9,house_pine:4.7})[selection.house]??4.6;
    const bed=plots[slot],small=bed&&selection[slot]==='plant_tulip',pet=slot==='pet';
    const [x,y,z,span,incline]=bed?[bed[0],small?.47:1.18,bed[1],small?1.92:3.53,.343]:{
      pet:[room.nest.x,.608,room.nest.z,1.47,.252],
      house:[0,height*.445,-2.94,height+3.48,.27],
      mail:[1.49,.91,3.05,2.56,.16],
      garden:[-4.34,1.17,.56,3.63,.32],
      fence:[-.51,1.39,.24,12.7,.66],
    }[slot];
    const w=innerWidth,h=innerHeight,stack=w<=720;
    const panel=Math.min(480,Math.max(400,w*.42))+Math.min(100,w*.05);
    const free=stack?Math.min(w,h*.385):Math.min(w-panel,h);
    const angle=(pet?0:turn)+(slot==='mail'?.45:.245),distance=pet?1.39:span*1.38;
    yardCamera.aspect=w/h;
    yardCamera.fov=pet?54:40;
    yardCamera.zoom=Math.max(.19,free/h);
    yardCamera.position.set(x+distance*Math.sin(angle)*Math.cos(incline),y+distance*Math.sin(incline),z+distance*Math.cos(angle)*Math.cos(incline));
    if(pet&&z>1.31)yardCamera.position.set(x+1.116,y+.562,z+.42);
    yardCamera.lookAt(x,y,z);
    yardCamera.setViewOffset(w,h,stack?0:panel/2,stack?h*.304:0,w,h);
    return yardCamera;
  }
  function hideLook(){
    if(!preview)return;
    dress(state);preview.parent.add(player);
    player.position.copy(preview.position);player.rotation.copy(preview.rotation);
    home.visible=location==='home';horse.visible=!place?.indoors;
    if(place)place.root.visible=true;
    if(isle)isle.root.visible=true;
    const yardPreview=preview.yard;
    preview=null;player.visible=true;
    if(yardPreview)applyExterior();
  }
  function applyProfile(){
    if(preview)hideLook();
    if(sleeping)setSleeping(false);
    stopEmote();
    dress(state);
    if(!Number.isFinite(state.roomMinute)){roomSpawnIndex=undefined;setRoomOccupancy(1);}
    refreshDecor();
    saddle.setPegasus(state.delivery.pegasus);
  }
  function begin(game){
    if(mode==='room')goHome();
    ride=game;setMode('mount');stepTime=0;
    horse.visible=true;
    horse.rotation.set(0,0,0);
    saddle.setParcel(!!game.order);saddle.setPegasus(game.pegasus);saddle.mount(0);
    loadSite(game.to); // Load plants and houses during the mounting animation.
    view.fov=47;view.updateProjectionMatrix();
  }
  function navigate(g){
    ride=g;
    lensRush=0;
    slipstream.reset();
    road?.dispose();
    road=buildAirspace(g);
    space.skyMap.add(road.root,archipelago.root);
    archipelago.root.visible=true;
    destination=space.aim(g);
    markSite(g.to,destination.area);
    rideView(0);
  }
  function rideView(dt){
    const g=ride;
    space.update(g,horse.position);
    const p=horse.position,altitude=p.y;
    p.y+=.048*Math.sin(clock*3.6);
    const yaw=g.yaw+destination.angle,x=Math.sin(yaw),z=Math.cos(yaw);
    const pitch=THREE.MathUtils.clamp(-g.vertical*.029,-.34,.46);
    horse.rotation.set(pitch,yaw,0,'YXZ');
    networkSpeed=Math.abs(g.speed);
    saddle.tick(clock,Math.min(networkSpeed/13,1),1,g.lean,g);
    const near=1-smooth(g.left,17,62);
    const glide=smooth(g.left,14,51)*(1-smooth(g.left,64,106));
    const rush=Math.max(g.boosting?1:0,g.momentum||0,g.diving?.68:0);
    lensRush=THREE.MathUtils.damp(lensRush,rush,g.boosting?8:4,dt);
    // The lens always looks parallel to the route. Let the rider move across
    // the frame without rolling the horizon or turning into the dodge.
    const narrow=1-smooth(view.aspect,.52,1.12);
    const side=g.offset*Math.min(.40,view.aspect*.22);
    const cx=p.x-z*side,cz=p.z+x*side;
    const cy=altitude-.46*g.heightOffset*(1-near);
    const grade=(g.target.y-g.origin.y)/g.distance*(1-near);
    const boom=7.4+glide*3.25+.52*lensRush+4*narrow;
    const height=3.65+near*1.4+glide*2.05+.19*lensRush+1.4*narrow;
    view.position.set(cx-x*boom,cy+height-grade*boom,cz-z*boom);
    view.lookAt(cx+x*7,cy+.86+grade*7-near*2+glide*1.76,cz+z*7);
    const fov=52+2*smooth(networkSpeed,2,18)+8*lensRush+18*narrow;
    view.fov=THREE.MathUtils.damp(view.fov,fov,7,dt);
    view.updateProjectionMatrix();
    slipstream.update(g,dt,view);
    archipelago.update(g);road.update();
    if(g.arrived){
      const timed=!!g.order,{pad}=destination;
      const next=timed?'landing':g.to==='home'?'home':g.target.residential?'explore':'town';
      const foot=pad.point.clone();
      if(!timed){
        foot.x-=1.1*Math.cos(pad.yaw);
        foot.z-=.108*Math.cos(pad.yaw);
        if(g.to==='home')foot.y=islandHeight(foot.x,foot.z);
      }
      const goal=groundView(next,foot,pad.yaw);
      descent={next,foot,step:descend({horse,view,pad,saddle,timed,goal,lean:g.lean})};
      setMode('approach');canvas.dataset.approach='0';
    }
  }
  function approachView(dt){
    const t=descent.step(dt,clock);
    networkSpeed=12*(1-t);
    descent.progress=t;
    canvas.dataset.approach=t.toFixed(3);
    if(!ride.order)player.rotation.y*=1-smooth(t,.90,1);
    archipelago.update(ride,1-smooth(t,0,.95));
    if(t<1)return;
    // The selected island stays attached to the scene. Only the route and
    // neighbouring scenery are retired, leaving the camera on the same pad.
    const {area,pad}=destination;
    location=ride.to;
    space.dispose(true);space=null;
    home.visible=location==='home';
    road.dispose();road=null;archipelago.root.visible=false;
    if(ride.target.residential){
      isle=area;
      recipient=isle.resident.getWorldPosition(v());
    }else if(location!=='home')place=area;
    walkYaw=pad.yaw;
    setMode(descent.next);
    if(!ride.order){
      saddle.dismount(scene);
      player.position.copy(descent.foot);
      player.rotation.set(0,walkYaw,0);
      ride=null;
    }
    destination=null;descent=null;delete canvas.dataset.approach;
    follow();
  }
  function mountView(dt){
    stepTime+=dt;
    saddle.mount(smooth(stepTime,.11,1.16));saddle.tick(clock);
    const a=smooth(stepTime,.52,1.6),p=horse.position;
    view.position.set(p.x-Math.cos(a*1.571)*4.86,p.y+2.3+a*2,p.z-1.66-4.86*a);
    view.lookAt(p.x,p.y+1.4,p.z+.5+a*4.8);
    if(stepTime>=1.6){
      setMode('ride');
      home.removeFromParent();
      isle?.root.removeFromParent();isle=null;
      place?.root.removeFromParent();place=null;
      space=flightSpace(scene,loadSite,ride);
      navigate(ride);veil=.32;
    }
  }
  function explore(){
    setMode('explore');saddle.setParcel(false);saddle.dismount(scene);
    ride=null;follow();
  }
  function canMove(x,z){
    if(mode==='town')return place.canWalk(x,z)&& (place.indoors||dist({x,z},horse.position)>.83);
    if(mode==='room')return room.canWalk(x,z);
    if(mode==='home')return insideIsland(x,z)&&!blockers.some(o=>hitsObstacle(x,z,o,.21));
    const rz=z-isle.root.position.z;
    if(Math.hypot(x,rz)>8.85||dist({x,z},recipient)<(mode==='landing'?1.48:.74))return false;
    if(mode==='explore'&&dist({x,z},horse.position)<.76)return false;
    return !isle.obstacles.some(o=>hitsObstacle(x,rz,o,mode==='landing'?.51:.21));
  }
  const anchor=v(),dir=v();
  function stopEmote(){
    if(!currentEmote)return;
    resetCourierEmote(player);
    currentEmote=null;
    canvas.dataset.emote='';
  }
  function playEmote(id){
    if(id==null){stopEmote();return true;}
    if(preview||decorating||sleeping||!['home','room','town','explore'].includes(mode))return false;
    if(!EMOTES.some(emote=>emote.id===id))return false;
    stopEmote();
    currentEmote={id,time:0};
    canvas.dataset.emote=id;
    return true;
  }
  function onFoot(dt,c){
    const riding=mode==='landing',actor=riding?horse:player,p=actor.position;
    const x=Number(!!c.right)-Number(!!c.left),z=Number(!!c.forward)-Number(!!c.brake);
    const moving=Boolean(x||z),inRoom=mode==='room';
    const old=p.clone();
    if(moving){
      stopEmote();
      dir.subVectors(orbit.target,camera.position);dir.y=0;dir.normalize();
      dir.set(dir.x*z-dir.z*x,0,dir.z*z+dir.x*x).normalize();
      const step=dt*(mode==='town'?(c.boost?8:4.56):riding?5.6:inRoom?2.3:c.boost?5.5:3.28);
      if(canMove(p.x+dir.x*step,p.z))p.x+=dir.x*step;
      if(canMove(p.x,p.z+dir.z*step))p.z+=dir.z*step;
      p.y=mode==='town'?place.height(p.x,p.z):mode==='home'?islandHeight(p.x,p.z):inRoom?.047:.018;
      const delta=Math.atan2(dir.x,dir.z)-actor.rotation.y;
      actor.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*15));
    }
    const walking=old.distanceTo(p)>.001;
    networkSpeed=dt>0?Math.hypot(old.x-p.x,old.z-p.z)/dt:0;
    if(!riding){
      walk(player,clock,walking);
      if(currentEmote){
        currentEmote.time+=dt;
        if(!playCourierEmote(player,currentEmote.id,currentEmote.time))stopEmote();
      }
    }
    saddle.tick(clock,riding&&walking?.63:0);
    anchor.copy(p).y+=focusHeight(mode);
    camera.position.sub(orbit.target).add(anchor);
    orbit.target.copy(anchor);orbit.update();view.copy(camera);
    if(mode==='home'&&!estate.bounds.isEmpty()){
      view.position.copy(arm.solve(anchor,camera.position,[estate.bounds],islandHeight,dt));
      view.lookAt(anchor);
    }
  }
  function draw(dt,controls,paused,startMenu=false){
    const step=paused?0:Math.min(.1,dt);
    networkClock+=Math.min(.1,dt);
    networkSpeed=0;
    if(!paused||preview)clock+=Math.min(.1,dt);
    if(preview)walk(player,clock,false);
    else if(sleeping)poseSleepingCourier(player,networkClock);
    else if(!paused){
      if(mode==='mount')mountView(step);
      else if(mode==='ride')rideView(step);
      else if(mode==='approach')approachView(step);
      else onFoot(step,controls);
    }
    const sharedTime=Number.isFinite(state.roomMinute);
    const dusk=sharedTime?state.roomMinute>=19*60:state.delivery.orders.every(o=>o.status==='delivered');
    const timeShade=sharedTime?smooth(state.roomMinute,18*60,21*60):dusk?.58:0;
    let cam=preview?.yard?yardView():preview?portrait:view;
    const focus=preview?player:ride?horse:player;
    if(startMenu&&location==='home'&&mode==='home'){
      const w=innerWidth,h=innerHeight,vertical=w<=h||w<=760&&h>510;
      openingCamera.fov=vertical?54:43;
      openingCamera.position.set(1.05+.16*Math.sin(clock*.24),2.12,vertical?8.25:7.32);
      openingCamera.lookAt(-.4,1.42,2.2);
      openingCamera.setViewOffset(w,h,vertical?0:-w*.21,vertical?h*.025:0,w,h);
      cam=openingCamera;
    }
    const air=mode==='ride'||mode==='approach';
    const blend=mode==='approach'?1-smooth(descent.progress??0,0,.95):air?1:0;
    const rain=air&&ride.event?.type==='shower'&&ride.event.duration>0;
    const region=preview?'meadow':(ride?.target??atlas[location]).routeId;
    const siteID=ride?.to??location;
    const lanterns=siteID==='plaza'&&fairOn(state.delivery.day)?.kind==='star';
    const routeShade=lanterns?.87:rain?.62:siteID==='极光温室'?.76:region==='moon'?.72:region==='aurora'?.49:0;
    const shade=sharedTime?Math.max(timeShade,routeShade):routeShade||timeShade;
    canvas.style.opacity=String(1-Math.min(.95,veil*2.9));veil=Math.max(0,veil-step);
    const mounted=mode==='ride'||mode==='mount'||mode==='approach'||mode==='landing';
    const actor=mounted?horse:player;
    const petView=preview?.slot==='pet';
    const homeInterior=mode==='room'&&!preview||petView;
    companion.update(petView?preview.yard.pet:state.delivery.pet,clock,!!sleeping);
    companion.nest.rotation.y=petView?preview.turn:0;
    canvas.dataset.petHome=homeInterior&&companion.nest.visible?'yes':'no';
    const inside=homeInterior||(!preview&&place?.indoors);
    const renderScene=homeInterior?room.scene:scene;
    if(homeInterior&&decorating)cam=roomPreview(dt);
    else if(homeInterior&&sleeping)cam=sleepView();
    peers.update(Math.min(.1,dt),networkClock,cam,{
      position:actor.position,yaw:actor.rotation.y,mounted,sleeping:!!sleeping,canPlacePeer:inside?canMove:null,
    },renderScene);
    if(localBubble)localBubble.visible=performance.now()<localBubbleUntil&&!sleeping;
    canvas.dataset.peerCount=String(peers.size);
    canvas.dataset.peerVisible=String(peers.visibleCount);
    canvas.dataset.peerRoomVisible=String(inside?peers.visibleCount:0);
    canvas.dataset.sleeping=String(!!sleeping);
    canvas.dataset.peerSleeping=String(inside?peers.visibleSleepingCount:0);
    canvas.dataset.peerEmote=peers.visibleEmotes;
    canvas.dataset.peerNestPetCount=String(peers.visibleNestPetCount);
    if(homeInterior){
      room.scene.background=sleeping?sleepRoomBackground:normalRoomBackground;
      room.render(renderer,cam,dusk,clock);return;
    }
    setNight(shade,siteID==='极光温室'&&!preview?clock:-1);sky.position.copy(cam.position);
    cloudLayer.position.set(focus.position.x,Math.min(0,focus.position.y-2)*blend,focus.position.z);
    const publicSite=!!place||(air&&!ride.target.residential&&ride.to!=='home');
    clouds(clock,shade>.55,publicSite||blend>.5);
    scene.fog.density=THREE.MathUtils.lerp(publicSite?.006:siteID==='雾顶观测台'?.025:.0095,.0068,blend);
    scene.fog.color.set(shade>.55?'#696699':'#c7d9ea');
    sun.target.position.copy(focus.position);
    sun.position.set(-10,16,9).add(focus.position);
    sun.intensity=2.04-shade*.84;
    sun.color.set(shade>.55?'#ffd6bb':'#fff1d9');
    weather.update(clock,focus.position,place?.indoors&&!preview?'sun':state.scenery,rain,air);
    if(destination&&ride.to!=='home')destination.area.tick(clock,horse.position,step,cam);
    if(home.visible&&home.parent===scene){
      terrain.update(clock,focus.position);petals(clock);
      if(state.scenery==='snow'&&!home.userData.prepared){weather.prepare(home);home.userData.prepared=true;}
    }
    if(isle?.root.visible){
      isle.tick(clock,focus.position);
      faceActor(isle.resident,focus.position,step);
    }
    if(place?.root.visible)place.tick(clock,focus.position,step,cam);
    if(cam===openingCamera){
      // Stage the title portrait only for this render, leaving gameplay and network poses intact.
      const p=player.position.clone(),q=horse.position.clone(),a=player.rotation.y,b=horse.rotation.y;
      player.position.set(.16,islandHeight(.16,2.86),2.86);
      player.rotation.y=.01;
      horse.position.set(-1.6,islandHeight(-1.6,1.97),1.97);
      horse.rotation.y=.67;
      renderer.render(scene,cam);
      player.position.copy(p);horse.position.copy(q);player.rotation.y=a;horse.rotation.y=b;
    }else renderer.render(scene,cam);
  }
  return {canvas,player,horse,yard,room,companion,orbit,goHome,showExterior,showLook,hideLook,begin,draw,explore,visit,moveTo,ready,
    getNetworkPose,setNetworkPeers:peers.setPeers,showNetworkChat,clearNetworkChat,showDecor,hideDecor,rotateDecor,playEmote,applyProfile,setSleeping,setRoomOccupancy,
    pickDecorFurniture,beginDecorDrag,previewDecorDrag,rotateDecorDrag,hideDecorGhost,clearDecorDrag,finishDecorDrag,
    get location(){return location;},get place(){return place;},
    get yaw(){return Math.atan2(orbit.target.x-camera.position.x,orbit.target.z-camera.position.z);},
    get mode(){return mode;},get isle(){return isle;},get recipient(){return recipient;},
    refresh(){refreshDecor();saddle.setPegasus(state.delivery.pegasus);},
    project(pos){return pos.clone().project(view);},
    signed(){saddle.setParcel(false);}
  };
}
