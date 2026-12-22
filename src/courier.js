import {APPROACH_START,atlas,takeOff,tapTurn} from './story/skyRoutes.mjs';
import {createFlightTeam} from './game/courierFlightTeam.js';
import {createFlightEffects} from './game/courierFlightEffects.js';
import {createRadar} from './game/courierAtlas.js';
import {Vector3} from 'three';
import {loadCourier,normalizeCourierName,startRide,advanceRide,endDay,handOver,payCourier} from './story/courierRun.mjs';
import {readSlot,listSlots,writeSlot} from './story/courierSlots.mjs';
import {selectDeliveryOutfit,yardItems,petName} from './story/delivery.mjs';
import {ROOM_SLEEP_MS} from './story/courierRoomState.mjs';
import {loadRoomPlayer,saveRoomPlayer,roomPlayerSaveRecord,replaceCourierState,getRoomHouse,diffRoomHouse,applyRoomState} from './story/courierRoomSave.mjs';
import {createWorld} from './game/courierWorld.js';
import {makePanels} from './game/courierPanels.js';
import {createStartScreen} from './game/courierStart.js';
import {createCourierOnline} from './game/courierOnline.js';
import {createCourierChat} from './game/courierChat.js';
import {createDecorPanel} from './game/courierDecorPanel.js';
import {createEmotePanel} from './game/courierEmotePanel.js';
import {addFairFlight,fairOn,pickFlower,todayRecord} from './story/courierFestival.mjs';
import {fairNote} from './game/courierAlmanac.js';
import './courier.css';

const $=id=>document.getElementById(id);
const state=loadCourier();
const d=state.delivery;
const homeName=()=>yardItems.find(item=>item.id===d.yard.equipped.house)?.name??'蘑菇屋';
let soloSlot=null,creatingSlot=false;
let titleLobby=null,roomSession=null,roomSnapshot=null,waitingForSleep=false;
let sleepFilm=null;
let houseShopping=false;
let noticeTimer;
function notify(text){
  clearTimeout(noticeTimer);$('feedback').textContent=text;
  noticeTimer=setTimeout(()=>$('feedback').textContent='',1800);
}
function persistRoomPlayer(){
  const {mode,code,identity}=roomSession;
  const record=roomPlayerSaveRecord(state);
  let saved=false;
  try{saved=saveRoomPlayer(localStorage,mode,code,identity,state,record);}catch{}
  $('warning').hidden=saved;
  online.savePersonal(record);
}
function save(){
  if(roomSession){
    const house=getRoomHouse(state),patch=diffRoomHouse(roomSession.house,house);
    roomSession.house=house;
    if(patch)online.submitShared(patch);
    persistRoomPlayer();
    return;
  }
  if(titleLobby||!soloSlot||!state.created)return false;
  try{
    // Two windows may have picked the same empty slot before either finished dressing.
    if(creatingSlot&&!readSlot(localStorage,soloSlot).empty){
      soloSlot=listSlots(localStorage).find(entry=>entry.empty).id;
      notify('该存档已有角色，已改存到 '+soloSlot+' 号存档。');
    }
    if(!writeSlot(localStorage,soloSlot,state,{create:creatingSlot})){
      $('warning').hidden=false;return false;
    }
    creatingSlot=false;
    $('warning').hidden=true;
    return true;
  }catch{$('warning').hidden=false;return false;}
}
let world;
const startScreen=createStartScreen({
  onSolo(slot,name){
    const next=slot.player||loadCourier();
    if(!next.created)next.name=normalizeCourierName(name)||'小邮差';
    next.name||='小邮差';
    replaceCourierState(state,next);
    soloSlot=slot.id;creatingSlot=!!slot.empty;
    keys.clear();previous=performance.now();
    world.applyProfile();world.visit(state.place);
    if(!state.created)panels.show('closet');
  },
  onOnline(){
    keys.clear();
    panels.show('closet',{onOnlineLook(draft){
      if(!draft){startScreen.show();return;}
      titleLobby={solo:structuredClone(state),...draft};
      online.open();
    }});
  },
});
const radar=createRadar($('compass').querySelector('canvas'));
const keys=new Set();
let ride,changing=false,previous=performance.now();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const panels=makePanels({state,
  onStart(id){
    const trip=startRide(state,id,state.place,{roomCode:roomSession?.code});
    if(!trip)return;
    if(ride?.finished)world.visit(state.place);
    launch(trip);
  },
  onDepart:depart,getFlight:()=>ride?.finished?null:ride,
  nearShop(){notify('从街市入口出发，左手第一间红白棚就是恬恬商店。');},
  onSave(){world.refresh();save();},
  onLook:(profile,angle)=>world.showLook(profile,angle),
  onYard:(...args)=>world.showExterior(...args),
  onEndPreview:()=>world.hideLook(),
  onClose(){
    world.hideLook();
    if(ride)ride.paused=false;
    previous=performance.now();
    keys.clear();
  },
  onQuit(){if(!ride.order){reset();return;}ride.finished='quit';settle();},
  onNext(){
    if(roomSession){
      if(world.mode!=='room'){notify('先回共同小屋，走到床边按 E 休息。');return;}
      return confirmRoomSleep();
    }
    if(world.mode==='room')return sleepAlone();
    fade(()=>{endDay(state);state.place='home';save();world.goHome();},'第 '+(d.day+1)+' 天　·　清晨');
  },
  onHome(){
    if(ride.finished==='delivered'){world.explore();ride=null;depart('home');}
    else reset();
  },
  onExplore(){world.explore();ride=null;},
});
const chat=createCourierChat({send:text=>online.sendChat(text),clearKeys:()=>keys.clear()});
const flightTeam=createFlightTeam();
const flightEffects=createFlightEffects();
const online=createCourierOnline({
  getPose:()=>startScreen.active||!world||!roomSession?null:flightTeam.pose(world.getNetworkPose()),
  getName:()=>state.name||'小邮差',
  onPeers:peers=>{flightTeam.peers(peers);world?.setNetworkPeers(peers);},
  onChat:entry=>{chat.receive(entry);world?.showNetworkChat(entry);},
  onStatus:()=>{},
  onJoin:joinRoom,
  onRoomState:receiveRoomState,
  onLeave:leaveRoom,
  onClose:closeRoomLobby,
  onBeforeLeave:()=>{if(roomSession)save();},
  notify
});
function roomSpawnIndex(snapshot){
  return Math.max(0,snapshot.participants?.findIndex(member=>member.id===snapshot.selfId)??0);
}
function joinRoom({mode,code,identity,roomState,personalSave,name,creating=false}){
  const fromTitle=!!titleLobby;
  const solo=titleLobby?.solo||structuredClone(state);
  const character={name:name||state.name||'小邮差',look:titleLobby?.look||state.look,created:true};
  const needsCustomization=creating&&!fromTitle;
  let next;
  try{next=loadRoomPlayer(localStorage,mode,code,identity,character,roomState,personalSave);}
  catch{next=loadRoomPlayer(null,mode,code,identity,character,roomState,personalSave);}
  // Existing residents keep their saved look and equipped outfit unless explicitly changed.
  if(titleLobby?.useForSaved){
    next.look={...titleLobby.look};
    selectDeliveryOutfit(next.delivery,'courier');
  }
  titleLobby=null;
  replaceCourierState(state,next);
  state.created=true;
  roomSession={mode,code,identity,solo,fromTitle,needsCustomization,house:getRoomHouse(state)};
  roomSnapshot=roomState;
  ride=null;keys.clear();houseShopping=false;
  state.place='home';
  world.applyProfile();
  world.setRoomOccupancy(roomState.participants.length);
  world.goHome(true,roomSpawnIndex(roomState));
  persistRoomPlayer();
}
function clearSleepPanel(){
  waitingForSleep=false;
  if($('room-sleep').open)$('room-sleep').close();
  world.setSleeping(false);
}
function updateSleepPanel(){
  if(!waitingForSleep||!roomSnapshot)return;
  const members=roomSnapshot.participants||[],sleeping=new Set(roomSnapshot.sleeping||[]);
  const count=members.filter(member=>sleeping.has(member.id)).length;
  $('room-sleep-summary').textContent=`已入睡 ${count} / ${members.length} 人`;
  $('room-sleep-progress').max=Math.max(1,members.length);
  $('room-sleep-progress').value=count;
  $('room-sleep-confirm').hidden=sleeping.has(roomSnapshot.selfId);
  const list=$('room-sleep-members');list.replaceChildren(...members.map(member=>{
    const item=document.createElement('li'),name=document.createElement('span'),status=document.createElement('b');
    name.textContent=member.name+(member.id===roomSnapshot.selfId?'（你）':'');
    const asleep=sleeping.has(member.id);
    status.textContent=asleep?'已入睡':'还醒着';
    item.dataset.asleep=String(asleep);item.append(name,status);return item;
  }));
}
function cancelRoomSleep(){
  if(sleepFilm)return;
  if(waitingForSleep)online.cancelSleep();
  clearSleepPanel();
  keys.clear();previous=performance.now();
}
function confirmRoomSleep(){
  if(sleepFilm||!roomSnapshot)return;
  waitingForSleep=true;keys.clear();
  if(!world.setSleeping(true,roomSpawnIndex(roomSnapshot),roomSnapshot.participants.length)||!online.requestSleep()){
    clearSleepPanel();notify('正在同步房间，请稍后再休息。');return;
  }
  if(!sleepFilm&&waitingForSleep){
    updateSleepPanel();
    if(!$('room-sleep').open)$('room-sleep').show();
  }
}
$('room-sleep-cancel').onclick=cancelRoomSleep;
$('room-sleep-confirm').onclick=confirmRoomSleep;
$('room-sleep').addEventListener('cancel',event=>{event.preventDefault();cancelRoomSleep();});
// The host commits the new day. The curtain can stay black while a late
// checkpoint arrives, but no client advances its own room clock.
function beginNight(day){
  if(sleepFilm)return;
  changing=true;waitingForSleep=true;keys.clear();
  if($('room-sleep').open)$('room-sleep').close();
  const curtain=$('curtain');
  curtain.hidden=false;curtain.textContent='';
  curtain.classList.add('slow-sleep');
  const night=sleepFilm={day};
  night.fade=setTimeout(()=>{
    curtain.classList.add('dark');
    night.blackAt=performance.now()+1400;
    if(night.wake)showMorning(night.wake);
  },ROOM_SLEEP_MS-1650);
}
function endNight(){
  if(!sleepFilm)return;
  for(const name of ['fade','wakeTimer','open','hide'])clearTimeout(sleepFilm[name]);
  sleepFilm=null;
  const curtain=$('curtain');
  curtain.hidden=true;curtain.classList.remove('slow-sleep','dark');
  changing=false;clearSleepPanel();
  previous=performance.now();
}
function showMorning(wake){
  const night=sleepFilm;
  if(!night.blackAt){night.wake=wake;return;}
  night.wakeTimer=setTimeout(()=>{
    world.setSleeping(false);
    wake();
    const curtain=$('curtain');
    curtain.textContent='第 '+d.day+' 天　·　清晨';
    night.open=setTimeout(()=>{
      curtain.classList.remove('dark');
      night.hide=setTimeout(endNight,1400);
    },1000);
  },Math.max(0,night.blackAt-performance.now()));
}
function sleepAlone(){
  world.setSleeping(true,0,1);
  beginNight(d.day);
  showMorning(()=>{endDay(state);state.place='home';save();world.goHome(true);});
}
function receiveRoomState(snapshot){
  if(!roomSession)return;
  const previousSnapshot=roomSnapshot;
  roomSnapshot=snapshot;
  const {dayChanged,houseChanged}=applyRoomState(state,snapshot);
  roomSession.house=getRoomHouse(state);
  if(snapshot.participants.length!==previousSnapshot?.participants.length)
    world.setRoomOccupancy(snapshot.participants.length);
  if(dayChanged){
    if(panels.page)panels.close();
    if(decor.active)decor.close();
    if(emotes.active)emotes.close();
    ride=null;keys.clear();state.place='home';
    persistRoomPlayer();
    beginNight(previousSnapshot?.day??snapshot.day-1);
    showMorning(()=>{world.refresh();world.goHome(true,roomSpawnIndex(roomSnapshot));});
    return;
  }else if(houseChanged){
    const canonical=roomSession.house;
    world.refresh();
    roomSession.house=getRoomHouse(state);
    const repair=diffRoomHouse(canonical,roomSession.house);
    const session=roomSession;
    if(repair)queueMicrotask(()=>{if(roomSession===session)online.submitShared(repair);});
    if(decor.active)decor.refresh?.();
    panels.refresh();
    persistRoomPlayer();
  }
  if(snapshot.sleepTransition){
    if(!sleepFilm){
      world.setSleeping(true,roomSpawnIndex(snapshot),snapshot.participants.length);
      beginNight(snapshot.day);
    }
    return;
  }
  if(sleepFilm){
    if(sleepFilm.day===snapshot.day){endNight();notify('房间成员有变化，请重新确认休息。');}
    return;
  }
  if(waitingForSleep){
    const signature=value=>JSON.stringify([value?.participants,value?.sleeping]);
    if(signature(previousSnapshot)!==signature(snapshot)){
      world.setSleeping(snapshot.sleeping.includes(snapshot.selfId),roomSpawnIndex(snapshot),snapshot.participants.length);
      updateSleepPanel();
    }
  }
}
function restoreSolo(solo,returnToTitle=false){
  endNight();clearSleepPanel();roomSnapshot=null;roomSession=null;titleLobby=null;
  ride=null;keys.clear();houseShopping=false;
  replaceCourierState(state,solo);
  world.setRoomOccupancy(1);
  world.applyProfile();world.visit(state.place);
  if(returnToTitle||!state.created)startScreen.show();
}
function leaveRoom(){
  flightTeam.reset();
  chat.reset();
  world.clearNetworkChat();
  if(!roomSession)return;
  const {solo,fromTitle}=roomSession;
  persistRoomPlayer();
  restoreSolo(solo,fromTitle);
  if(!fromTitle)notify('已回到个人存档。');
}
function closeRoomLobby(){
  if(!roomSession&&titleLobby)restoreSolo(titleLobby.solo,true);
  keys.clear();previous=performance.now();
  if(roomSession?.needsCustomization){
    roomSession.needsCustomization=false;
    panels.show('closet');
  }
}
const decor=createDecorPanel({
  state,
  onChange(){world.refresh();save();},
  onClose(){world?.hideDecor();keys.clear();previous=performance.now();},
  onShop(){
    houseShopping=true;
    keys.clear();
    notify('从屋门出发，按 M 飞往风铃街市，橡木家具店在主街深处左侧。');
  },
  onView(direction){world?.rotateDecor(direction);},
  onPick:(x,y)=>world?.pickDecorFurniture(x,y),
  onDragStart:id=>world?.beginDecorDrag(id),
  onDragMove:(x,y)=>world?.previewDecorDrag(x,y),
  onDragRotate:()=>world?.rotateDecorDrag(),
  onDragHide:()=>world?.hideDecorGhost(),
  onDrop:(x,y)=>world?.finishDecorDrag(x,y),
  onDragEnd:()=>world?.clearDecorDrag(),
  canApplyFurnitureOption:(id,field,value)=>world?.room.canApplyFurnitureOption(id,field,value),
});
const emotes=createEmotePanel({
  onPlay(id){if(!world?.playEmote(id))notify('请在地面步行状态下使用动作。');},
  onClose(){keys.clear();previous=performance.now();},
  notify
});
const savePanel=$('save-panel');
function openSavePanel(){
  if(controlsBlocked()||ride||roomSession||!soloSlot)return;
  keys.clear();
  $('slot-current').textContent='个人存档 '+String(soloSlot).padStart(2,'0')+' · '+state.name;
  $('save-details').textContent='第 '+d.day+' 天　·　'+state.coins+' 金币　·　已投递 '+d.delivered+' 单';
  $('save-status').textContent='进度会自动保存在本浏览器中。';
  savePanel.showModal();
}
$('save-menu').onclick=openSavePanel;
$('save-close').onclick=()=>savePanel.close();
function manualSave(){
  const ok=save();
  $('save-status').textContent=ok?'已保存到个人存档 '+soloSlot+'。':'保存失败，请检查浏览器存储权限和可用空间。';
  return ok;
}
$('save-now').onclick=manualSave;
$('save-return').onclick=()=>{
  if(!manualSave())return;
  savePanel.close();
  soloSlot=null;houseShopping=false;
  replaceCourierState(state,loadCourier());
  world.applyProfile();world.goHome();startScreen.show();
};
function controlsBlocked(){
  return startScreen.active||savePanel.open||!!panels.page||!!online.active||!!decor.active||!!emotes.active||changing||waitingForSleep;
}
function show(page){
  if(controlsBlocked())return;
  keys.clear();
  if(page==='online'){
    if(ride&&!ride.finished){notify('请降落后再管理联机房间');return;}
    online.open();
    return;
  }
  if(page==='decor'){
    if(world.mode==='home'){panels.show('yard');return;}
    if(world.mode!=='room'){notify('回到自家小岛按 H 装扮庭院，进屋按 H 装修。');return;}
    houseShopping=false;
    if(world.showDecor())decor.open();
    return;
  }
  if(page==='emotes'){
    if(!['home','room','town','explore'].includes(world.mode)){notify('请下马后再使用动作。');return;}
    emotes.open();
    return;
  }
  if(page==='furniture')houseShopping=false;
  if(world.place?.indoors&&['map','orders'].includes(page)){notify('先从教室走回校园再起飞。');return;}
  if(ride&&!ride.finished){
    if(page!=='pause')return;
    ride.paused=true;
  }
  panels.show(page);
}
function launch(trip){
  flightEffects.start();
  keys.clear();ride=trip;state.journeys++;save();world.begin(ride);
  previous=performance.now();notify('自动向前飞行 · A / D 横移，双击闪避');
}
function depart(to){
  if(ride)return;
  const trip=takeOff(state,state.place,to,null,{roomCode:roomSession?.code});
  if(trip)launch(trip);
}
function reset(){fade(()=>{ride=null;world.visit(state.place);});}
function fade(fn,text=''){
  if(changing)return;
  changing=true;keys.clear();
  const curtain=$('curtain');curtain.hidden=false;curtain.textContent=text;
  void curtain.offsetWidth;
  curtain.classList.add('dark');
  setTimeout(()=>{
    fn();
    setTimeout(()=>{
      curtain.classList.remove('dark');
      setTimeout(()=>{changing=false;curtain.hidden=true;},330);
    },text?900:70);
  },350);
}
function settle(){
  const receipt=payCourier(state,ride);
  if(!receipt)return;
  if(receipt.success)state.place=ride.to;
  save();keys.clear();notify('');
  world.signed();
  panels.result({ride,receipt,who:world.isle?.name,line:world.isle?.greeting});
}
function action(){
  if(controlsBlocked())return;
  const m=world.mode,p=world.player.position;
  if(m==='home'){
    const {customDoor,mailbox}=world.yard;
    const doorPosition=customDoor??world.yard.doorPosition,doorCollider=customDoor??world.yard.doorCollider;
    if(Math.abs(p.x-doorPosition.x)<doorCollider.w+.21&&p.z>=doorPosition.z&&p.z-doorPosition.z<1.23)
      return ['进入'+homeName(),()=>fade(()=>world.goHome(true))];

    if(distance(p,world.horse.position)<2.06)return ['骑飞马出行',()=>show('map')];
    if(distance(p,mailbox.position)<1.9)return ['查看今日订单',()=>show('orders')];
  }
  if(m==='room'){
    const {desk,bed}=world.room.points;
    if(d.pet&&distance(p,world.companion.nest.position)<.931)return ['照看'+petName(d),()=>show('pets')];
    if(Math.abs(p.x)<.79&&p.z>1.95)return ['走出小屋',()=>fade(()=>world.goHome())];
    if(distance(p,desk)<1.16)return ['查看今日订单',()=>show('orders')];
    if(distance(p,bed)<1.26)return ['睡到明天',()=>show('next')];
  }
  if(m==='landing'&&distance(world.horse.position,world.recipient)<=2.5){
    return ['交给'+world.isle.name,()=>{if(handOver(ride,distance(world.horse.position,world.recipient)))settle();}];
  }
  if(m==='town'){
    const pt=world.place.points.filter(x=>distance(p,x)<x.radius).sort((a,b)=>distance(p,a)-distance(p,b))[0];
    if(pt?.type==='bouquet')return [pt.label,()=>{
      if(!pickFlower(state,pt.index))return;
      world.place.calendar.prepare(state);
      save();
      const count=todayRecord(state).progress;
      notify(count===3?'集齐三束花，回春日花集摊位领奖':'收好花束 · '+count+' / 3');
    }];
    if(pt)return [pt.label,()=>pt.type==='door'?fade(()=>world.moveTo(pt.enter())):show(pt.type)];
  }
  if(m==='explore'&&distance(p,world.recipient)<2.4)return ['与'+world.isle.name+'交谈',()=>notify(world.isle.greeting)];
  if(m==='explore'&&distance(p,world.horse.position)<2.2)return ['飞往其他岛',()=>show('map')];
}
function interact(){action()?.[1]();}
$('action').onclick=interact;
$('pause').onclick=()=>show('pause');
document.querySelectorAll('[data-page]').forEach(btn=>btn.onclick=()=>show(btn.dataset.page));
const pages={KeyL:'orders',KeyM:'map',KeyT:'map',KeyB:'bag',KeyC:'closet',KeyN:'online',KeyH:'decor',KeyG:'emotes'};
addEventListener('keydown',e=>{
  if(chat.typing||e.isComposing||e.keyCode===229)return;
  if(chat.visible&&(e.code==='Enter'||e.code==='NumpadEnter')&&!e.repeat&&!e.target.closest?.('button, input, select, textarea')){
    e.preventDefault();chat.open();return;
  }
  if(waitingForSleep&&e.code==='Escape'&&!changing){e.preventDefault();cancelRoomSleep();return;}
  if(e.isComposing||changing||startScreen.active||online.active||savePanel.open||decor.active||emotes.active||waitingForSleep||!world)return;
  if(panels.page){
    if(e.code==='Escape'){e.preventDefault();if(panels.page!=='result')panels.close();}
    return;
  }
  if(['Space','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Escape'].includes(e.code))e.preventDefault();
  if(e.repeat)return;
  if(e.code==='Escape'&&ride&&!ride.finished){show('pause');return;}
  if(e.code==='Escape'&&!ride){if(roomSession)show('online');else openSavePanel();return;}
  if(e.code==='KeyE'){interact();return;}
  if(world.mode==='ride'&&ride&&!ride.finished){
    const side=({KeyA:1,ArrowLeft:1,KeyD:-1,ArrowRight:-1})[e.code];
    if(side)tapTurn(ride,side,performance.now());
  }
  if(!ride&&pages[e.code]){show(pages[e.code]);return;}
  keys.add(e.code);
});
addEventListener('keyup',e=>keys.delete(e.code));
function blur(){keys.clear();if(ride&&!ride.finished&&!controlsBlocked())show('pause');}
addEventListener('blur',blur);
document.addEventListener('visibilitychange',()=>{if(document.hidden)blur();});
function target(point,name,height){
  const at=world.project(new Vector3(point.x,(point.y||0)+height,point.z));
  const el=$('target');
  if(at.z>1||at.z<0||Math.abs(at.x)>.91||Math.abs(at.y)>.77)return;
  el.hidden=false;el.style.left=(50+at.x*50)+'%';el.style.top=(50-at.y*50)+'%';el.textContent=name;
}
function updateHUD(){
  const flying=ride&&!ride.finished,m=world.mode;
  const hidden=controlsBlocked();
  chat.update(!!roomSession&&(!hidden||waitingForSleep&&!changing),online.status.count,waitingForSleep);
  const trip=!!flying&&!hidden;
  flightEffects.update(trip&&m==='ride'?ride:null);
  const compass=$('compass');
  compass.hidden=hidden;
  const label=flying?(m==='landing'?'收件人位置':'航道雷达'):'航图 M';
  const caption=compass.querySelector('span');
  if(caption.textContent!==label){
    caption.textContent=label;
    compass.setAttribute('aria-label',flying?label:'群岛航图');
    compass.setAttribute('aria-disabled',String(!!flying));
    compass.style.pointerEvents=flying?'none':'';
  }
  if(!hidden)radar(world,ride,performance.now());
  $('toolbar').hidden=hidden||!!ride;
  $('save-menu').hidden=!!roomSession;
  const decorButton=document.querySelector('[data-page="decor"]');
  decorButton.hidden=!['home','room'].includes(m);
  const decorLabel=m==='home'?'住宅与庭院 ':'装修小屋 ';
  if(decorButton.firstChild.nodeValue!==decorLabel)decorButton.firstChild.nodeValue=decorLabel;
  $('course').hidden=!trip||m==='landing'||m==='approach';
  $('trail').hidden=!trip;
  $('target').hidden=true;
  $('hints').hidden=hidden;
  $('prompt').hidden=hidden||!!flying||m==='explore';
  const minute=Math.floor(state.roomMinute??420);
  const roomTime=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
  $('flight-room-clock').hidden=!roomSession||!flying;
  if(roomSession&&flying)$('flight-room-clock').textContent=`第 ${d.day} 天 · ${roomTime}`;
  const act=action();
  $('action').hidden=!act;
  if(act)$('action').textContent='E　'+act[0];
  if(hidden)return;
  if(trip){
    const duty=!!ride.order;
    $('destination').textContent=ride.target.name+(m==='landing'?' · '+world.isle.name:'');
    $('distance').textContent=m==='approach'?'缓降中':m==='landing'?'距收件人 '+distance(world.horse.position,world.recipient).toFixed(1)+' m':Math.ceil(ride.left)+' m';
    $('progress').style.width=100*ride.progress/ride.distance+'%';
    $('health').textContent=duty?'邮包 '+ '♥'.repeat(ride.hp)+'♡'.repeat(3+ride.level-ride.hp):'岛间旅行';
    $('stamps').textContent=duty?'邮戳 × '+ride.stamps:m==='approach'?'自动着陆':'海拔 '+Math.round(ride.y)+' m';
    $('power').value=ride.energy;
    $('timer').hidden=!duty;
    $('timer').textContent=m==='mount'?'准备':ride.remaining.toFixed(1)+' s';
    $('timer').classList.toggle('urgent',duty&&ride.remaining<7);
    $('course').textContent=m==='landing'?'地面骑行':m==='approach'||ride.left<=APPROACH_START?'准备着陆':
      ride.warning?.risk?'⚡ 横移避开雷暴':ride.warning?'已在安全侧':'自动前进 · 穿过风环';
    $('hints').textContent=m==='approach'?(duty?'正在降落，计时暂停　·　落地后骑向收件人':'正在降落　·　落地后自动下马'):m==='landing'?'WASD 骑向收件人　·　靠近后按 E 交货':'A / D 横移 · 双击闪避　W 加速　S 减速　Shift 冲刺　空格 / Q 微调高度';
    if(m==='landing')target(world.recipient,world.isle.name+' · 收件人',2.24);
    return;
  }
  const all=d.orders.every(o=>o.status==='delivered');
  $('location').textContent=(m==='room'?homeName():atlas[state.place].name)+'　·　第 '+d.day+' 天';
  const clock=$('room-clock');
  clock.hidden=!roomSession;
  if(roomSession){
    const sleeping=roomSnapshot?.sleeping?.length||0;
    clock.textContent=`房间 ${roomSession.code}　·　${roomTime}　·　休息 ${sleeping}/${roomSnapshot?.participants?.length||1}`;
  }
  if($('courier-name'))$('courier-name').textContent=state.name;
  $('wealth').textContent='◈ '+state.coins+' 金币　　已送 '+d.orders.filter(o=>o.status==='delivered').length+' / 3';
  $('wealth-badge').hidden=d.wealthDay==null;
  const fairGuide=$('fair-guide'),note=fairNote(state);
  if(fairGuide.textContent!==note)fairGuide.textContent=note;
  let guide;
  if(m==='explore'){
    $('hints').textContent=world.isle.name+'的家　·　WASD 移动　·　拖动视角　·　M 选择下一站';
    return;
  }
  if(m==='town'){
    const pts=world.place.points;
    let near=pts.reduce((a,b)=>distance(world.player.position,a)<distance(world.player.position,b)?a:b);
    guide=state.place==='market'?(houseShopping?['橡木家具店','沿主街直走，深处左边的家具店可以购买家居和扩建。']:['风铃街市','入口左侧进货，右侧换装。深处是家具店和飞马店。']):
      state.place==='school'?['星风飞行学校',world.place.indoors?'走近森森，按 E 学习骑术。':'走到教学楼正门，按 E 进入教室。']:
      ['中心广场','走上台阶，在喷泉前按 E 解锁景观。'];
    const festival=state.place==='plaza'&&fairOn(d.day);
    if(festival&&!state.festival.claimed){
      const complete=state.festival.progress>=festival.goal;
      guide=[festival.name,complete?'回到落地平台的活动摊位，按 E 领奖。':festival.kind==='flower'?'走近发光的花篮，按 E 拾取花束。':'靠近活动摊位按 E，查看今日挑战。'];
      if(distance(world.player.position,near)>near.radius){
        near=pts.find(p=>p.type==='bouquet')||pts.find(p=>p.type==='fair')||near;
      }
    }
    if(state.place!=='market')target({...near,y:world.place.height(near.x,near.z)},near.label,2.4);
    else if(houseShopping){
      const shop=pts.find(p=>p.type==='furniture');
      if(shop)target({...shop,y:world.place.height(shop.x,shop.z)},'橡木家具店',2.4);
    }
  }
  else if(m==='room'){
    guide=houseShopping?['前往家具店','靠近门按 E 出屋，再按 M 飞往风铃街市。']:[(roomSession?'共同小屋':'我的小屋')+' · 扩建 '+d.houseLevel+'/3',roomSession?'所有在线伙伴确认休息后一起进入明天。':'按 H 装修小屋 · 书桌接单，床边休息。'];
    if(houseShopping)target({x:0,y:.02,z:2.6},'屋门 · 出发去家具店',1.7);
  }
  else if(m==='home'&&houseShopping)guide=['购买家居','按 M 选择风铃街市，寻找主街深处左侧的橡木家具店。'];
  else if(all)guide=['今天的包裹已全部签收',roomSession?'回共同小屋，等所有伙伴确认休息。':'回屋到床边休息，或按 L 结束今天。'];
  else guide=d.delivered===0?['第一封明信片','按 L 接单上马，第一封信已备好。']:['今日配送','按 M 飞往街市进货，按 L 接单。'];
  $('prompt').firstElementChild.textContent=guide[0];$('prompt').lastElementChild.textContent=guide[1];
  $('hints').textContent='WASD 移动　·　Shift 奔跑　·　G 动作　·　拖动视角　·　滚轮缩放';
  if(m==='home'&&!all)target(world.yard.mailbox.position,'订单信箱',1.37);
}
function frame(now){
  const dt=Math.max(0,(now-previous)/1000);previous=now;
  const down=(...codes)=>codes.some(code=>keys.has(code));
  const c={left:down('KeyA','ArrowLeft'),right:down('KeyD','ArrowRight'),forward:down('KeyW','ArrowUp'),brake:down('KeyS','ArrowDown'),boost:down('ShiftLeft','ShiftRight'),jump:down('Space'),down:down('KeyQ','ControlLeft')};
  const blocked=controlsBlocked();
  if(ride&&!ride.finished&&!blocked&&world.mode!=='mount'&&world.mode!=='approach'){
    advanceRide(ride,c,dt);
    if(ride.feedback){notify(ride.feedback);ride.feedback=null;}
    if(ride.finished)settle();
  }
  world.draw(dt,startScreen.active?{}:c,blocked&&!startScreen.active,startScreen.active);
  flightTeam.update(roomSession?ride:null,world.mode,controlsBlocked(),now);
  online.update(now);
  if(ride?.arrived&&!ride.order&&world.mode!=='approach'){
    addFairFlight(state,ride);
    const extra=ride.bonus;
    state.coins+=extra;
    state.place=world.location;ride=null;keys.clear();save();notify('抵达'+atlas[state.place].name+(extra?' · 飞行奖金 +'+extra+' 金币':''));
  }
  updateHUD();
  requestAnimationFrame(frame);
}
async function initialize(){
  try{
    startScreen.step(14,'正在准备邮差档案');
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    startScreen.step(32,'正在构建空岛与角色');
    world=createWorld(state,notify,(percent,label)=>startScreen.step(percent,label));
    startScreen.step(59,'正在载入屋舍与植被');
    previous=performance.now();
    requestAnimationFrame(frame);
    await world.ready;
    startScreen.step(96,'正在准备启程');
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    startScreen.ready();
  }catch(error){
    console.error(error);
    startScreen.fail('无法加载 3D 小院。请刷新重试，或使用开启硬件加速的 Edge 或 Chrome。');
  }
}
initialize();
