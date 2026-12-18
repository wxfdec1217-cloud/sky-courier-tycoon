import {atlas,takeOff,bearing,wrap,airDistance,openIsland} from './story/skyRoutes.mjs';
import {createRadar} from './game/courierAtlas.js';
import {Vector3} from 'three';
import {COURIER_SAVE,loadCourier,normalizeCourierName,startRide,advanceRide,endDay,handOver,payCourier} from './story/courierRun.mjs';
import {createWorld} from './game/courierWorld.js';
import {makePanels} from './game/courierPanels.js';
import {createStartScreen} from './game/courierStart.js';
import {createCourierOnline} from './game/courierOnline.js';
import {createDecorPanel} from './game/courierDecorPanel.js';
import {createEmotePanel} from './game/courierEmotePanel.js';
import './courier.css';

const $=id=>document.getElementById(id);
let saved;
try{saved=JSON.parse(localStorage.getItem(COURIER_SAVE));}catch{}
const state=loadCourier(saved);
const d=state.delivery;
let requestedOnline=false;
let houseShopping=false;
let noticeTimer;
function notify(text){
  clearTimeout(noticeTimer);$('feedback').textContent=text;
  noticeTimer=setTimeout(()=>$('feedback').textContent='',1800);
}
function save(){
  try{localStorage.setItem(COURIER_SAVE,JSON.stringify(state));$('warning').hidden=true;}
  catch{$('warning').hidden=false;}
}
let world;
const startScreen=createStartScreen({state,onStart(name,mode){
  state.name=normalizeCourierName(name)||'小邮差';
  requestedOnline=mode==='online';
  keys.clear();
  previous=performance.now();
  save();
  if(!state.created)panels.show('closet');
  else if(requestedOnline){requestedOnline=false;online.open();}
}});
const radar=createRadar($('compass').querySelector('canvas'));
const keys=new Set();
let ride,changing=false,previous=performance.now();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const panels=makePanels({state,
  onStart(id){
    const trip=startRide(state,id,state.place);
    if(!trip)return;
    if(ride?.finished)world.visit(state.place);
    launch(trip);
  },
  onDepart:depart,getFlight:()=>ride?.finished?null:ride,
  nearShop(){notify('从街市入口出发，左手第一间红白棚就是恬恬商店。');},
  onSave(){world.refresh();save();},
  onLook:(profile,angle)=>world.showLook(profile,angle),
  onClose(page){
    if(page==='closet')world.hideLook();
    if(ride)ride.paused=false;
    previous=performance.now();
    keys.clear();
    if(page==='closet'&&requestedOnline&&state.created){
      requestedOnline=false;
      online.open();
    }
  },
  onQuit(){if(!ride.order){reset();return;}ride.finished='quit';settle();},
  onNext(){fade(()=>{endDay(state);state.place='home';save();world.goHome();},'第 '+(d.day+1)+' 天　·　清晨');},
  onHome(){
    if(ride.finished==='delivered'){world.explore();ride=null;depart('home');}
    else reset();
  },
  onExplore(){world.explore();ride=null;},
});
const online=createCourierOnline({
  getPose:()=>startScreen.active||!world?null:world.getNetworkPose(),
  getName:()=>state.name||'小邮差',
  onPeers:peers=>world?.setNetworkPeers(peers),
  onStatus:()=>{},
  notify
});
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
function controlsBlocked(){
  return startScreen.active||!!panels.page||!!online.active||!!decor.active||!!emotes.active||changing;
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
    if(world.mode!=='room'){notify('走到自家蘑菇屋门口按 E，进屋后按 H 装修。');return;}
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
    if(page!=='pause'&&(page!=='map'||world.mode!=='ride'))return;
    ride.paused=true;
  }
  panels.show(page);
}
function launch(trip){
  keys.clear();ride=trip;state.journeys++;save();world.begin(ride);
  previous=performance.now();notify('按住 W 飞行，按住 F 对准目标');
}
function depart(to){
  if(ride){
    if(ride.order||!openIsland(state,to)||world.mode!=='ride'||ride.to===to)return;
    const updated=takeOff(state,ride.to,to);
    const {x,y,z,yaw,energy}=ride;
    Object.assign(updated,{x,y,z,yaw,energy,origin:{x,y,z},distance:airDistance(ride,updated.target),left:airDistance(ride,updated.target),obstacles:[],rings:[]});
    ride=updated;world.retarget(ride);notify('已改道 · 按住 F 对准新目标');return;
  }
  const trip=takeOff(state,state.place,to);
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
    const {doorPosition,doorCollider,mailbox}=world.yard;
    if(Math.abs(p.x-doorPosition.x)<doorCollider.w+.21&&p.z>=doorPosition.z&&p.z-doorPosition.z<1.23)
      return ['进入蘑菇屋',()=>fade(()=>world.goHome(true))];

    if(distance(p,world.horse.position)<2.06)return ['骑飞马出行',()=>show('map')];
    if(distance(p,mailbox.position)<1.9)return ['查看今日订单',()=>show('orders')];
  }
  if(m==='room'){
    const {desk,bed}=world.room.points;
    if(Math.abs(p.x)<.79&&p.z>1.95)return ['走出小屋',()=>fade(()=>world.goHome())];
    if(distance(p,desk)<1.16)return ['查看今日订单',()=>show('orders')];
    if(distance(p,bed)<1.26)return ['睡到明天',()=>show('next')];
  }
  if(m==='landing'&&distance(world.horse.position,world.recipient)<=2.5){
    return ['交给'+world.isle.name,()=>{if(handOver(ride,distance(world.horse.position,world.recipient)))settle();}];
  }
  if(m==='town'){
    const pt=world.place.points.filter(x=>distance(p,x)<x.radius).sort((a,b)=>distance(p,a)-distance(p,b))[0];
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
  if(e.isComposing||changing||startScreen.active||online.active||decor.active||emotes.active||!world)return;
  if(panels.page){
    if(e.code==='Escape'){e.preventDefault();if(panels.page!=='result')panels.close();}
    return;
  }
  if(['Space','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Escape'].includes(e.code))e.preventDefault();
  if(e.repeat)return;
  if(e.code==='Escape'&&ride&&!ride.finished){show('pause');return;}
  if(e.code==='KeyE'){interact();return;}
  if((!ride||e.code==='KeyM')&&pages[e.code]){show(pages[e.code]);return;}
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
  const trip=!!flying&&!hidden;
  $('compass').hidden=hidden;
  if(!hidden)radar(world,ride,performance.now());
  $('toolbar').hidden=hidden||!!ride;
  document.querySelector('[data-page="decor"]').hidden=!['home','room'].includes(m);
  $('course').hidden=!trip||m==='landing'||m==='approach';
  $('trail').hidden=!trip;
  $('target').hidden=true;
  $('hints').hidden=hidden;
  $('prompt').hidden=hidden||!!flying;
  const act=action();
  $('action').hidden=!act;
  if(act)$('action').textContent='E　'+act[0];
  if(hidden)return;
  if(trip){
    const duty=!!ride.order;
    $('destination').textContent=ride.target.name+(m==='landing'?' · '+world.isle.name:'');
    $('distance').textContent=m==='approach'?'缓降中':m==='landing'?'距收件人 '+distance(world.horse.position,world.recipient).toFixed(1)+' m':Math.ceil(ride.left)+' m';
    $('progress').style.width=100*ride.progress/ride.distance+'%';
    $('health').textContent=duty?'邮包 '+ '♥'.repeat(ride.hp)+'♡'.repeat(3+ride.level-ride.hp):'自由旅行';
    $('stamps').textContent=duty?'邮戳 × '+ride.stamps:m==='approach'?'自动着陆':'海拔 '+Math.round(ride.y)+' m';
    $('power').value=ride.energy;
    $('timer').hidden=!duty;
    $('timer').textContent=m==='mount'?'准备':ride.remaining.toFixed(1)+' s';
    $('timer').classList.toggle('urgent',duty&&ride.remaining<7);
    const delta=wrap(bearing(ride,ride.target)-ride.yaw),dy=ride.target.y+3-ride.y;
    const guidance=Math.abs(delta)>.16?(delta>0?'↶ 左转':'右转 ↷'):dy>5?'↑ 空格升高':dy< -5?'↓ Q 降低':'◆ 航向正确';
    $('course').textContent=guidance;
    $('hints').textContent=m==='approach'?(duty?'正在降落，计时暂停　·　落地后骑向收件人':'正在降落　·　落地后自动下马'):m==='landing'?'WASD 骑向收件人　·　靠近后按 E 交货':'W/S 前进后退　A/D 转向　空格升高　Q 降低　Shift 冲刺　F 对准';
    if(m==='landing')target(world.recipient,world.isle.name+' · 收件人',2.24);
    return;
  }
  const all=d.orders.every(o=>o.status==='delivered');
  $('location').textContent=(m==='room'?'蘑菇屋':atlas[state.place].name)+'　·　第 '+d.day+' 天';
  if($('courier-name'))$('courier-name').textContent=state.name;
  $('wealth').textContent='◈ '+state.coins+' 金币　　已送 '+d.orders.filter(o=>o.status==='delivered').length+' / 3';
  $('wealth-badge').hidden=d.wealthDay==null;
  let guide;
  if(m==='explore')guide=[world.isle.name+'的家','按 M 选择下一座岛屿。'];
  else if(m==='town'){
    const pts=world.place.points,near=pts.reduce((a,b)=>distance(world.player.position,a)<distance(world.player.position,b)?a:b);
    guide=state.place==='market'?(houseShopping?['橡木家具店','沿主街直走，深处左边的家具店可以购买家居和扩建。']:['风铃街市','入口左侧进货，右侧换装。深处是家具店和飞马店。']):
      state.place==='school'?['星风飞行学校',world.place.indoors?'走近森森，按 E 学习骑术。':'走到教学楼正门，按 E 进入教室。']:
      ['中心广场','走上台阶，在喷泉前按 E 解锁景观。'];
    if(state.place!=='market')target({...near,y:world.place.height(near.x,near.z)},near.label,2.4);
    else if(houseShopping){
      const shop=pts.find(p=>p.type==='furniture');
      if(shop)target({...shop,y:world.place.height(shop.x,shop.z)},'橡木家具店',2.4);
    }
  }
  else if(m==='room'){
    guide=houseShopping?['前往家具店','靠近门按 E 出屋，再按 M 飞往风铃街市。']:['我的小屋 · 扩建 '+d.houseLevel+'/3','按 H 装修小屋 · 书桌接单，床边休息。'];
    if(houseShopping)target({x:0,y:.02,z:2.6},'屋门 · 出发去家具店',1.7);
  }
  else if(m==='home'&&houseShopping)guide=['购买家居','按 M 选择风铃街市，寻找主街深处左侧的橡木家具店。'];
  else if(all)guide=['今天的包裹已全部签收','回屋到床边休息，或按 L 结束今天。'];
  else guide=d.delivered===0?['第一封明信片','按 L 接单上马，第一封信已备好。']:['今日配送','按 M 飞往街市进货，按 L 接单。'];
  $('prompt').firstElementChild.textContent=guide[0];$('prompt').lastElementChild.textContent=guide[1];
  $('hints').textContent='WASD 移动　·　Shift 奔跑　·　G 动作　·　拖动视角　·　滚轮缩放';
  if(m==='home'&&!all)target(world.yard.mailbox.position,'订单信箱',1.37);
}
function frame(now){
  const dt=Math.max(0,(now-previous)/1000);previous=now;
  const down=(...codes)=>codes.some(code=>keys.has(code));
  const c={left:down('KeyA','ArrowLeft'),right:down('KeyD','ArrowRight'),forward:down('KeyW','ArrowUp'),brake:down('KeyS','ArrowDown'),boost:down('ShiftLeft','ShiftRight'),jump:down('Space'),down:down('KeyQ','ControlLeft'),aim:down('KeyF')};
  const blocked=controlsBlocked();
  if(ride&&!ride.finished&&!blocked&&world.mode!=='mount'&&world.mode!=='approach'){
    advanceRide(ride,c,dt);
    if(ride.feedback){notify(ride.feedback);ride.feedback=null;}
    if(ride.finished)settle();
  }
  world.draw(dt,startScreen.active?{}:c,blocked&&!startScreen.active,startScreen.active);
  online.update(now);
  if(ride?.arrived&&!ride.order&&world.mode!=='approach'){
    state.place=world.location;ride=null;keys.clear();save();notify('抵达'+atlas[state.place].name);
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
