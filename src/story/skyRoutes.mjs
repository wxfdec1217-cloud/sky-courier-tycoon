// Map coordinates are in metres. North is -Z, altitude is Y.
const places=[
  ['home','云上小院',0,0,0,'换装、休息、收取新订单'],
  ['market','风铃街市',117,-30,2,'恬恬商店、服装店、家具店和飞马店'],
  ['school','星风飞行学校',-100,-97,9,'向老师学习骑术，提升速度与包裹耐久'],
  ['plaza','中心广场',-61,76,3,'在喷泉前升级景观，切换晴天与雪天'],
];
const houses=[
  ['风车小屋',-181,7,3],['茶田邮亭',37,-179,0],['玻璃温室',81,161,-2],['山顶信箱',215,77,6],
  ['月铃邮亭',-226,-165,15],['雾顶观测台',-79,-228,21],['银叶苗圃',161,-206,12],
  ['北光信塔',-231,156,19],['极光温室',-123,241,6],['白鲸观景台',229,204,25],
];
export const atlas=Object.fromEntries([
  ...places.map(([id,name,x,z,y,detail])=>[id,{id,name,x,z,y,detail,routeId:'meadow'}]),
  ...houses.map(([id,x,z,y],i)=>[id,{id,name:id,x,z,y,residential:true,routeId:i<4?'meadow':i<7?'moon':'aurora'}]),
]);
export const mapIds=Object.keys(atlas);
export const openIsland=(state,id)=>Object.hasOwn(atlas,id)&&state.delivery.routes.includes(atlas[id].routeId);
export const airDistance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const bearing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const lerp=(a,b,t)=>a+(b-a)*t;

// A forecast is an invitation to take a particular path. The pilot can leave
// the ring line, stop or go over the entire weather system at any point.
export const forecasts={
  breeze:{name:'晴空航线',info:'全程无雷暴，送货多 5 秒'},
  cloud:{name:'云海航线',info:'追逐奇遇，沿途寻宝'},
  tempest:{name:'雷暴近路',info:'穿过雷云外围，每片奖励 5 金币'},
};
const forecastKey=id=>Object.hasOwn(forecasts,id)?id:'cloud';
export function flightPlan(state,from,to,order=null,forecast='cloud'){
  const origin=atlas[from],target=atlas[to];
  const distance=airDistance(origin,target);
  forecast=forecastKey(forecast);
  const timeLimit=order?Math.max(19,Math.round(distance/10)+7+(order.routeId==='meadow'?0:2))+(forecast==='breeze'?5:0):0;
  return {from,to,origin,target,distance,timeLimit,forecast};
}

export function takeOff(state,from,to,dispatch=null,forecast='cloud',previous=null){
  if(!openIsland(state,to)||from===to||!openIsland(state,from))return null;
  const {pegasus,courierLevel:level,day}=state.delivery;
  const order=dispatch?.order;
  const trip=flightPlan(state,from,to,order,forecast);
  if(previous){
    trip.origin={x:previous.x,y:previous.y-3,z:previous.z};
    trip.distance=airDistance(trip.origin,trip.target);
  }
  const {origin,target,distance,timeLimit}=trip;
  const yaw=bearing(origin,target);
  const rings=[],obstacles=[],encounters=[];
  // A shared room has the same daily sky for couriers and their escorts.
  const shared=Number.isFinite(state.roomMinute);
  const attempt=shared?1:order?.attempts??state.journeys;
  // Use well-separated seeds even for two consecutive visits to one island.
  let seed=Array.from([from,to,day,attempt,trip.forecast].join('/')).reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619)>>>0,2166136261);
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const side=rnd()<.5?-1:1;
  const stormRoute=trip.forecast==='tempest',clear=trip.forecast==='breeze';
  const easy=(order?.id==='1-1'||shared&&day===1&&state.delivery.orders[0]?.destination===to)&&!stormRoute;
  function add(list,d,s,h,kind,extra={}){
    const t=d/distance;
    const item={x:lerp(origin.x,target.x,t)+s*Math.cos(yaw),y:lerp(origin.y,target.y,t)+h,
      z:lerp(origin.z,target.z,t)-s*Math.sin(yaw),d,s,h,kind,phase:rnd()*6.28,...extra};
    list.push(item);
    return item;
  }
  // A storm bank has a wide, safe fringe and a small charged core. Leave
  // enough open sky for mounting and the whole approach, even on short hops.
  const banks=distance<67||clear||easy?0:stormRoute?clamp(Math.floor((distance-24)/49),1,4):rnd()<.55?1:0;
  for(let i=0;i<banks;i++){
    const d=banks===1?distance*.52:36+(distance-76)*(i/(banks-1));
    const s=side*(i%2?-1:1)*(stormRoute?rnd()*2:5+rnd()*2);
    add(obstacles,d,s,3+rnd()-.5,'storm',{radius:9+rnd()*1.4,core:3.2,charge:0,flash:0,direction:-Math.sign(s||side),
      hit:false,inside:false,cleared:false});
    if(stormRoute)add(rings,d,s-Math.sign(s||side)*6.6,3,'bonus');
  }
  for(let d=24+rnd()*14;d<distance-30;d+=44+rnd()*40){
    if(obstacles.some(o=>Math.abs(o.d-d)<17))continue;
    add(obstacles,d,(rnd()-.5)*9,3+rnd()*1.6,'cloud',{radius:5.2+rnd()*2,core:0,charge:0,flash:0});
  }
  const bends=clear?1:1+Math.floor(rnd()*2);
  const detour=clear?side*Math.min(distance*.11,19):0;
  for(let d=17;d<distance-17;d+=19+Math.floor(rnd()*10)){
    if(obstacles.some(o=>o.kind==='storm'&&Math.abs(o.d-d)<14))continue;
    const offset=clear?detour*Math.sin(Math.PI*d/distance):d===17?0:side*Math.sin((d-17)/distance*Math.PI*bends)*(easy?5:8);
    add(rings,d,offset,d===17?3:3+Math.sin(d*.075)*2.6,'ring');
  }
  rings.sort((a,b)=>a.d-b.d);
  const choices=['coins','whale','rainbow','parcel','meteor','vortex','merchant','birds','islet'];
  const spots=distance<64?[]:stormRoute?[.38]:distance>150?[.32,.69]:[.5];
  for(const [i,f] of spots.entries()){
    const d=distance*f;
    const kind=easy&&attempt===1?(i?'coins':'rainbow'):choices.splice(Math.floor(rnd()*choices.length),1)[0];
    const edge=['islet','merchant','birds','vortex'].includes(kind);
    const offset=(stormRoute?16:edge?12:easy?6.5:4+rnd()*5)*side*(i?-1:1);
    const encounter=(k,d,s,h,radius)=>add(encounters,d,s,h,k,{radius,taken:false});
    if(kind==='coins'||kind==='meteor'){
      for(let k=-1;k<=1;k++)encounter(kind,d+k*5,offset+k*1.3,3.3+k,2.9);
    }else if(kind==='birds'){
      encounter('birds',d-8,offset*.62,3,4);
      encounter('islet',d+10,offset*1.65,5,5);
    }else encounter(kind,d,offset,kind==='whale'?5:3.1,kind==='rainbow'?4.6:4.2);
  }
  const eventType=easy||clear||stormRoute||distance<95?'calm':['gust','updraft','shower','calm'][Math.floor(rnd()*4)];
  return {...trip,order:order?{...order,timeLimit,distance:Math.round(distance)}:null,level,pegasus,
    obstacles,rings,encounters,detour,progress:0,elapsed:0,remaining:timeLimit,energy:previous?.energy??70+(dispatch?.bonusEnergy||0),hp:3+level,
    stamps:0,stun:0,lean:0,speed:previous?.speed??0,yaw:previous?.yaw??yaw,x:origin.x,y:origin.y+3,z:origin.z,
    boosting:false,arrived:false,finished:false,feedback:null,vertical:0,left:distance,
    dodgeLean:0,dodgeTime:0,dodgeCooldown:0,manualYaw:0,manualAlt:0,diving:false,momentum:0,
    cloudMist:0,warning:null,tailwind:0,bonus:0,stormPasses:0,stop:null,
    event:{type:eventType,side,at:distance*(.37+rnd()*.2),duration:0,triggered:false},easy};
}

export function hazardPosition(g,o){
  const a=g.elapsed*.63+o.phase;
  const wave=Math.sin(a)*(o.kind==='cloud'?1.5:.58);
  const heading=bearing(g.origin,g.target);
  return {x:o.x+Math.cos(heading)*wave,y:o.y+Math.cos(a)*.45,z:o.z-Math.sin(heading)*wave};
}

const dodgeDuration=.42;
export function dodge(g,direction,heading=g.yaw){
  if(g.paused||g.finished||g.arrived||g.dodgeCooldown>0||g.stop||Math.abs(direction)!==1)return false;
  g.dodgeTime=dodgeDuration;
  g.dodgeCooldown=.85;
  g.dodgeSide=direction;
  g.dodgeHeading=heading;
  g.manualYaw=.95;
  g.manualAlt=.72;
  g.stop=null;
  return true;
}

// Capture the first press in real time, even when both presses occur between frames.
export function tapTurn(g,side,now){
  const last=g.tap;
  if(last&&side===last.side&&now-last.time<=285&&now>=last.time){
    g.tap=null;
    return dodge(g,side,last.yaw);
  }
  g.tap={side,time:now,yaw:g.yaw};
  return false;
}

function steer(g,c,dt){
  const turn=Number(!!c.left)-Number(!!c.right);
  const climb=Number(!!c.jump)-Number(!!c.down);
  // F follows the scenic ring arc only on clear flights. Manual input always wins.
  let aim=g.target;
  if(g.detour){
    const next=g.rings.find(o=>o.d>g.progress+13);
    if(next)aim=next;
  }
  const align=wrap(bearing(g,aim)-g.yaw);
  const avoiding=g.warning&&!g.warning.risk&&g.warning.forward>0;
  g.manualYaw=Math.max(0,g.manualYaw-dt);
  g.manualAlt=Math.max(0,g.manualAlt-dt);
  g.dodgeCooldown=Math.max(0,g.dodgeCooldown-dt);
  if(g.dodgeTime>0){
    const t=1-g.dodgeTime/dodgeDuration;
    g.dodgeTime=Math.max(0,g.dodgeTime-dt);
    const next=1-g.dodgeTime/dodgeDuration;
    const shift=g.dodgeSide*3.45*(Math.cos(Math.PI*t)-Math.cos(Math.PI*next));
    g.dodgeLean=g.dodgeSide*Math.sin(Math.PI*next);
    g.yaw=wrap(g.yaw+wrap(g.dodgeHeading-g.yaw)*(next===1?1:1-Math.exp(-dt*15)));
    g.x+=Math.cos(g.dodgeHeading)*shift;
    g.z-=Math.sin(g.dodgeHeading)*shift;
  }else{
    g.dodgeLean=0;
    if(turn&&c.aim)g.manualYaw=.34;
    const correct=c.aim&&!turn&&g.manualYaw===0&&!avoiding;
    g.yaw=wrap(g.yaw+(correct?clamp(align*5,-2.4,2.4):turn*1.69)*dt);
  }
  g.lean=lerp(g.lean,g.dodgeTime>0?0:turn,1-Math.exp(-dt*10));
  if(climb&&c.aim)g.manualAlt=.45;
  g.diving=climb<0&&g.y>-21.8&&!c.brake&&g.speed>3;
  const guide=c.aim&&!climb&&!g.manualAlt&&!avoiding;
  const alt=guide?clamp((g.target.y+3-g.y)*2.5,-12,12):climb*(g.diving?14:10);
  g.vertical=lerp(g.vertical,alt,1-Math.exp(-dt*9));
  g.momentum=clamp(g.momentum+(g.diving?.92:climb>0?-.63:-.37)*dt,0,1);
  g.stun=Math.max(0,g.stun-dt);
  g.tailwind=Math.max(0,g.tailwind-dt);
  g.boosting=!!c.boost&&g.energy>0&&!c.brake;
  if(g.boosting)g.energy=Math.max(0,g.energy-dt*(g.pegasus?12:19));
  else if(!c.boost)g.energy=Math.min(100,g.energy+dt*3);
  const cruising=!c.brake&&(c.forward||g.boosting)?(g.order?13.4:20):0;
  const speed=cruising*(1+g.level*.055+(g.pegasus?.19:0))*(g.teamDraft?1.12:1)*
    (1+(g.boosting?.58:0)+g.momentum*.38+(g.tailwind>0?.32:0))*(g.stun>0?.68:1);
  g.speed=lerp(g.speed,speed,1-Math.exp(-dt*(c.brake?15:6)));
  g.x+=Math.sin(g.yaw)*g.speed*dt;
  g.z+=Math.cos(g.yaw)*g.speed*dt;
  g.y+=g.vertical*dt;
}

function weather(g,dt){
  let mist=0;
  g.warning=null;
  for(const o of g.obstacles){
    const p=hazardPosition(g,o);
    const x=p.x-g.x,y=p.y-g.y,z=p.z-g.z;
    const r=Math.hypot(x,y,z);
    if(o.kind==='cloud'){
      mist=Math.max(mist,clamp(1-r/o.radius,0,1));
      continue;
    }
    o.flash=Math.max(0,o.flash-dt*3.6);
    if(o.hit||o.cleared)continue;
    const forward=x*Math.sin(g.yaw)+z*Math.cos(g.yaw);
    const lateral=x*Math.cos(g.yaw)-z*Math.sin(g.yaw);
    const ahead=Math.max(32,g.speed*1.65);
    const danger=forward>=-o.core&&forward<ahead&&Math.abs(lateral)<o.radius+2&&Math.abs(y)<o.radius;
    if(danger||r<o.radius){
      o.charge=Math.min(1,o.charge+dt/1.05);
      const risk=Math.hypot(lateral,y)<4.95&&forward>=-o.core;
      if(risk&&(!o.direction||Math.abs(lateral)>1.3))o.direction=lateral>0?-1:1;
      if(!g.warning||r<g.warning.distance)g.warning={distance:r,forward,side:o.direction,
        risk,charge:o.charge};
    }else o.charge=Math.max(0,o.charge-dt);
    // Telegraph an expanding electric core. Never punish a harmless cloud
    // crossing or a player who is already leaving before the charge completes.
    if(o.charge>=1&&r<o.core+1.2&&!o.discharged){o.flash=1;o.discharged=true;}
    if(r<=o.core||o.flash>0&&r<o.core+1.2){
      if(g.stun>0)continue;
      o.hit=true;o.flash=1;g.warning=null;
      if(g.order&&g.teamShield){
        g.teamShield=false;g.feedback='同行护盾 · 抵挡一次损伤';
      }else{
        g.stun=.52;
        g.feedback=g.order?'击中雷暴核心 · 邮包耐久 −1':'卷入雷暴 · 短暂减速';
        if(g.order&&--g.hp<=0){g.finished='damaged';return;}
      }
    }else if(r<=o.radius)o.inside=true;
    else if(o.inside&&g.progress>=o.d){
      o.cleared=true;g.warning=null;
      g.stormPasses++;g.bonus+=5;
      g.feedback='穿越雷暴外围 · 奖金 +5';
    }
  }
  g.cloudMist=lerp(g.cloudMist,mist,1-Math.exp(-dt*10));
}

export const encounterLabels={whale:'巨鲸顺风',rainbow:'彩虹航道',coins:'云端金币',birds:'领航鸟群',vortex:'螺旋气流',
  merchant:'气球商人',parcel:'遗失的包裹',islet:'隐秘宝岛',meteor:'流星碎片'};

function encounter(g){
  g.nearStop=null;
  for(const item of g.encounters){
    if(item.taken)continue;
    const dist=Math.hypot(g.x-item.x,g.y-item.y,g.z-item.z);
    if(item.kind==='merchant'||item.kind==='islet'){
      if(dist<item.radius+6)g.nearStop=item;
      continue;
    }
    if(dist>item.radius)continue;
    item.taken=true;
    if(item.kind==='whale'||item.kind==='rainbow'){
      g.tailwind=3.5;g.energy=Math.min(100,g.energy+25);
      g.feedback=encounterLabels[item.kind]+' · 顺风加速 3.5 秒';
    }else if(item.kind==='vortex'){
      g.lift=.85;g.energy=100;g.feedback='乘风上升 · 冲刺能量已满';
    }else if(item.kind==='birds'){
      g.feedback='跟随鸟群，前面藏着一座宝岛';
    }else if(item.kind==='parcel'){
      g.recovered=true;g.bonus+=4;g.feedback='捡到失物 · 带到目的地领取 4 金币';
    }else{
      const value=item.kind==='meteor'?2:1;
      g.bonus+=value;g.feedback=encounterLabels[item.kind]+' · 奖金 +'+value;
    }
  }
}

// Docking is optional. Freeze the local delivery timer alongside the rider;
// room time and other players keep running. Departing consumes this stop.
export function dock(g){
  const stop=g.nearStop;
  if(!stop||stop.taken||g.arrived||g.finished||g.paused||g.stop)return false;
  g.stop=stop;g.speed=0;g.vertical=0;g.dodgeTime=0;g.dodgeLean=0;
  g.boosting=g.diving=false;
  return true;
}
export function undock(g,state,interact){
  const stop=g.stop;
  if(!stop)return false;
  if(interact&&stop.kind==='merchant'){
    if(state.coins<2)return false;
    state.coins-=2;g.energy=100;g.hp=Math.min(g.hp+1,3+g.level);
    g.feedback='补给完毕 · 能量回满，修补 1 点耐久';
  }else if(interact){
    g.bonus+=6;g.feedback='宝箱已开启 · 奖金 +6';
  }
  stop.taken=true;g.stop=null;g.nearStop=null;
  return true;
}

export function advanceRide(game,controls,dt){
  if(game.finished||game.paused||game.stop||!(dt>0)||!Number.isFinite(dt))return;
  // A hidden tab is paused by the controller. Keep all collision samples within a metre.
  let rest=game.order?Math.min(dt,game.remaining+game.rings.length+1):Math.min(dt,60);
  while(rest>0&&!game.finished){
    const step=Math.min(rest,1/60);
    flyStep(game,controls,step);
    rest-=step;
  }
}
function flyStep(g,c,dt){
  g.elapsed+=dt;
  if(g.order&&(g.remaining-=dt)<=0){g.finished='late';return;}
  if(g.arrived)return;
  steer(g,c,dt);
  const e=g.event;
  if(e.type!=='calm'&&!e.triggered&&g.progress>e.at){
    e.triggered=true;e.duration=2.45;
    g.feedback={gust:'突发侧风 · 注意修正航向',updraft:'上升气流 · 按 Q 降低高度',shower:'骤雨来袭 · 速度暂时降低'}[e.type];
  }
  if(e.duration>0){
    e.duration-=dt;
    if(e.type==='gust'){
      const yaw=bearing(g.origin,g.target),drift=e.side*dt*(g.easy?1.25:3.2);
      g.x+=Math.cos(yaw)*drift;g.z-=Math.sin(yaw)*drift;
    }else if(e.type==='updraft')g.y+=dt*(g.easy?1.3:3.4);
    else g.speed*=Math.exp(-dt*1.25);
  }
  if(g.lift>0){g.y+=dt*9;g.lift-=dt;}
  g.x=clamp(g.x,-353,353);g.z=clamp(g.z,-356,356);g.y=clamp(g.y,-22,63);
  const left=airDistance(g,g.target);
  g.left=left;g.progress=clamp(g.distance-left,0,g.distance);
  for(const ring of g.rings){
    if(ring.taken||Math.hypot(g.x-ring.x,g.z-ring.z,g.y-ring.y)>2.7)continue;
    ring.taken=true;g.stamps++;g.energy=Math.min(100,g.energy+16);
    if(ring.kind==='bonus')g.tailwind=Math.max(g.tailwind,1.25);
    if(g.order)g.remaining+=.5;
    g.feedback=g.order?'邮戳 +1　加时 0.5 秒':'穿过风环　冲刺能量 +16';
  }
  encounter(g);
  weather(g,dt);
  if(g.finished)return;
  if(left<13&&Math.abs(g.y-g.target.y-2)<(g.easy?13:9)){
    g.warning=null;g.nearStop=null;g.arrived=true;g.progress=g.distance;
  }
}
