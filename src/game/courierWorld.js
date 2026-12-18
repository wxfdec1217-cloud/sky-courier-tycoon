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
import {createCourierPlace} from './courierPlaces.js';
import {atlas} from '../story/skyRoutes.mjs';
import {seasons} from './courierSeasons.js';
import {buildAirspace,makeArchipelago} from './courierTrail.js';
import {flightSpace,landingPad,descend} from './courierApproach.mjs';
import {makeSpringArm} from './springArm.js';
import {faceActor} from './actorFacing.js';
import {hitsObstacle} from './collision.js';
import {outfitFor,START_Z} from '../story/courierRun.mjs';
import {EMOTES,playCourierEmote,resetCourierEmote} from './courierEmotes.js';
import {setFurnitureOption} from '../story/courierDecor.mjs';
import {createCourierPeers} from './courierPeers.js';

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
  const view=camera.clone(),portrait=camera.clone(),openingCamera=camera.clone(),decorCamera=camera.clone();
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
  archipelago.root.visible=false;
  terrainReady.then(()=>weather.prepare(home)).catch(console.error);
  weather.prepare(archipelago.root);
  const room=createCourierRoom();
  const player=traveller(false,outfitFor(state)),saddle=createCourierRide(player),horse=saddle.root;
  scene.add(horse,player);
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
  let networkSpeed=0,networkClock=0;
  const peers=createCourierPeers(scene,projectNetworkPose,walk);

  function getNetworkPose(){
    if(preview||mode==='room'||place?.indoors){
      return {space:'room:'+location,x:0,y:0,z:0,yaw:0,mounted:false,air:0};
    }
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
      space:flying?'air':'ground:'+location,x:point.x,y:point.y,z:point.z,yaw,
      air,mounted,speed:networkSpeed,pitch:actor.rotation.x,lean:flying?ride.lean:0,
      pegasus:state.delivery.pegasus,parcel:!!ride?.order&&!ride.finished,look:outfitFor(state),arrival,
      emote:!mounted&&currentEmote?{...currentEmote}:null,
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
    if(preview||mode==='room'||place?.indoors||pose.space.startsWith('room:'))return null;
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
    return islands.get(id);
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
    stopEmote();
    mode=next;canvas.dataset.mode=mode;
    orbit.enabled=['home','room','explore','landing','town'].includes(mode);
    arm.reset();
  }
  function resize(){
    const w=window.innerWidth,h=window.innerHeight;
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,Math.sqrt(2160000/(w*h))));
    renderer.setSize(w,h);
    for(const c of [camera,view,portrait,openingCamera,decorCamera]){c.aspect=w/h;c.updateProjectionMatrix();}
    portrait.setViewOffset(w,h,w<=760?0:Math.min(w*.226,265),w<=760?h*.255:0,w,h);
    decorCamera.setViewOffset(w,h,w<=760?0:-Math.min(w*.16,225),w<=760?-h*.14:0,w,h);
  }
  resize();window.addEventListener('resize',resize);
  function groundView(next,position,yaw,indoors=false){
    const inside=next==='room',riding=next==='landing',outdoors=next==='town'&&!indoors;
    const reach=outdoors?9.5:6.15;
    const fov=inside?49:riding?51:outdoors?54:next==='town'?51:44;
    const target=position.clone();
    target.y+=riding?1.66:1;
    const offset=inside?[1.32,1.88,4.21]:next==='home'?[2.45,3.44,5.12]:
      next==='town'?[-Math.sin(yaw)*reach,outdoors?1.95:2.45,-Math.cos(yaw)*reach]:
      riding?[.28,3.32,-6.38]:[-.42,2.64,-6.65];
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
  function goHome(inRoom=false){
    clearFlight();location='home';markSite('home',{root:home});
    const wasInside=mode==='room';
    setMode(inRoom?'room':'home');
    (inRoom?room.scene:scene).add(player);
    home.visible=true;
    if(inRoom){
      player.position.set(0,.047,1.65);
      refreshDecor();
    }else{
      const z=wasInside?yard.doorPosition.z+.88:2.04;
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
    state.decor=room.refresh(state.delivery,state.decor);
    if(mode==='room'&&!room.canWalk(player.position.x,player.position.z)){
      const options=[v(0,.047,1.65),v(.75,.047,1.65),v(-.75,.047,1.65),
        v(0,.047,.7),v(.7,.047,.7),v(-.7,.047,.7)];
      const safe=options.find(p=>room.canWalk(p.x,p.z));
      if(safe){player.position.copy(safe);follow();}
    }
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
    portrait.fov=innerWidth<=760?57:36;
    portrait.updateProjectionMatrix();
    portrait.position.set(.08,1.41,innerWidth<=760?5.36:4.74);
    portrait.lookAt(.04,.98,1.22);
  }
  function hideLook(){
    if(!preview)return;
    dress(state);preview.parent.add(player);
    player.position.copy(preview.position);player.rotation.copy(preview.rotation);
    home.visible=location==='home';horse.visible=!place?.indoors;
    if(place)place.root.visible=true;
    if(isle)isle.root.visible=true;
    preview=null;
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
    p.y+=.13*Math.sin(clock*5.4);
    const yaw=g.yaw+destination.angle,x=Math.sin(yaw),z=Math.cos(yaw);
    horse.rotation.set(-g.vertical*.025,yaw,0,'YXZ');
    networkSpeed=Math.abs(g.speed);
    saddle.tick(clock,Math.min(Math.abs(g.speed)/13,1),1,g.lean);
    const near=1-smooth(g.left,17,62);
    const glide=smooth(g.left,14,51)*(1-smooth(g.left,64,106));
    const height=3.65+near*1.4+glide*2.05;
    const boom=7.4+glide*3.25;
    view.position.set(p.x-x*boom,altitude+height,p.z-z*boom);
    view.lookAt(p.x+x*7,altitude+.86+g.vertical*.19-near*2+glide*1.76,p.z+z*7);
    view.fov=THREE.MathUtils.damp(view.fov,g.boosting?63:53,5,dt);
    view.updateProjectionMatrix();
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
    if(preview||decorating||!['home','room','town','explore'].includes(mode))return false;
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
    anchor.copy(p).y+=riding?1.66:1;
    camera.position.sub(orbit.target).add(anchor);
    orbit.target.copy(anchor);orbit.update();view.copy(camera);
    if(mode==='home'&&!yard.houseBounds.isEmpty()){
      view.position.copy(arm.solve(anchor,camera.position,[yard.houseBounds],islandHeight,dt));
      view.lookAt(anchor);
    }
  }
  function draw(dt,controls,paused,startMenu=false){
    const step=paused?0:Math.min(.1,dt);
    networkClock+=Math.min(.1,dt);
    networkSpeed=0;
    if(!paused||preview)clock+=Math.min(.1,dt);
    if(preview)walk(player,clock,false);
    else if(!paused){
      if(mode==='mount')mountView(step);
      else if(mode==='ride')rideView(step);
      else if(mode==='approach')approachView(step);
      else onFoot(step,controls);
    }
    const dusk=state.delivery.orders.every(o=>o.status==='delivered');
    let cam=preview?portrait:view;
    const focus=preview?player:ride?horse:player;
    if(startMenu&&location==='home'&&mode==='home'){
      openingCamera.fov=45;
      openingCamera.position.set(8.4,5.8,11.2);
      openingCamera.lookAt(-2.6,.9,-1.45);
      openingCamera.updateProjectionMatrix();
      cam=openingCamera;
    }
    const air=mode==='ride'||mode==='approach';
    const blend=mode==='approach'?1-smooth(descent.progress??0,0,.95):air?1:0;
    const rain=air&&ride.event.type==='shower'&&ride.event.duration>0;
    const region=preview?'meadow':(ride?.target??atlas[location]).routeId;
    const shade=rain?.62:region==='moon'?.72:region==='aurora'?.49:dusk?.58:0;
    canvas.style.opacity=String(1-Math.min(.95,veil*2.9));veil=Math.max(0,veil-step);
    const mounted=mode==='ride'||mode==='mount'||mode==='approach'||mode==='landing';
    const actor=mounted?horse:player;
    peers.update(Math.min(.1,dt),networkClock,cam,{position:actor.position,yaw:actor.rotation.y,mounted});
    canvas.dataset.peerCount=String(peers.size);
    canvas.dataset.peerVisible=String(peers.visibleCount);
    canvas.dataset.peerEmote=peers.visibleEmotes;
    if(mode==='room'&&!preview){room.render(renderer,decorating?roomPreview(dt):view,dusk,clock);return;}
    setNight(shade);sky.position.copy(cam.position);
    cloudLayer.position.set(focus.position.x,Math.min(0,focus.position.y-2)*blend,focus.position.z);
    const publicSite=!!place||(air&&!ride.target.residential&&ride.to!=='home');
    clouds(clock,shade>.55,publicSite||blend>.5);
    scene.fog.density=THREE.MathUtils.lerp(publicSite?.006:.0095,.0068,blend);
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
    renderer.render(scene,cam);
  }
  return {canvas,player,horse,yard,room,orbit,goHome,showLook,hideLook,begin,draw,explore,visit,moveTo,ready,
    getNetworkPose,setNetworkPeers:peers.setPeers,showDecor,hideDecor,rotateDecor,playEmote,
    pickDecorFurniture,beginDecorDrag,previewDecorDrag,rotateDecorDrag,hideDecorGhost,clearDecorDrag,finishDecorDrag,
    retarget:navigate,
    get location(){return location;},get place(){return place;},
    get yaw(){return Math.atan2(orbit.target.x-camera.position.x,orbit.target.z-camera.position.z);},
    get mode(){return mode;},get isle(){return isle;},get recipient(){return recipient;},
    refresh(){refreshDecor();saddle.setPegasus(state.delivery.pegasus);},
    project(pos){return pos.clone().project(view);},
    signed(){saddle.setParcel(false);}
  };
}
