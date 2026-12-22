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

// A flight is a straight climbing/descending corridor, in local metres.
// Positive offset is left from the rider's point of view.
export const LANE_HALF_WIDTH=7, HEIGHT_LIMIT=1.6;
export const APPROACH_START=29;
const approachEnd=13;
export function flightPlan(state,from,to,order=null){
  const origin=atlas[from],target=atlas[to];
  const distance=airDistance(origin,target);
  const timeLimit=order?Math.max(19,Math.round(distance/10)+7+(order.routeId==='meadow'?0:2)):0;
  return {from,to,origin,target,distance,timeLimit};
}

// Only generate the sky when the rider actually leaves. Crewmates sharing
// a route get the same daily pattern regardless of who is carrying mail.
export function takeOff(state,from,to,dispatch=null,{roomCode='',random=Math.random}={}){
  if(!openIsland(state,to)||from===to||!openIsland(state,from))return null;
  const {pegasus,courierLevel:level,day}=state.delivery;
  const order=dispatch?.order;
  const trip=flightPlan(state,from,to,order);
  const {origin,target,distance,timeLimit}=trip;
  const yaw=bearing(origin,target);
  const rings=[],obstacles=[],encounters=[];
  const shared=!!roomCode||Number.isFinite(state.roomMinute);
  const roll=shared?null:random();
  const key=[from,to,day,shared?'room/'+roomCode:roll].join('/');
  let seed=Array.from(key).reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619)>>>0,2166136261);
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const intensity=roll??rnd();
  const side=rnd()<.5?-1:1;
  const easy=shared?day===1&&state.delivery.orders[0]?.destination===to:order?.id==='1-1';
  function add(list,d,s,h,kind,extra={}){
    const t=d/distance;
    const item={x:lerp(origin.x,target.x,t)+s*Math.cos(yaw),y:lerp(origin.y,target.y,t)+h,
      z:lerp(origin.z,target.z,t)-s*Math.sin(yaw),d,s,h,kind,phase:rnd()*6.28,...extra};
    list.push(item);
    return item;
  }

  // Stagger the occupied side. There is always room to change sides at
  // maximum speed and no hazard in the mounting or landing animation.
  const capacity=distance<76?0:Math.min(easy?1:5,1+Math.floor((distance-76)/56));
  const banks=intensity<.18?0:Math.min(capacity,1+Math.floor((intensity-.18)/.82*capacity));
  for(let i=0;i<banks;i++){
    const spare=distance-76-56*(banks-1);
    const d=38+i*56+spare*(i+.28+.44*rnd())/banks;
    const s=side*(i%2?-1:1)*(3.18+rnd()*.3);
    const direction=-Math.sign(s);
    add(obstacles,d,s,3,'storm',{radius:10.8,core:4,charge:0,flash:0,direction,
      hit:false,inside:false,cleared:false});
    add(rings,d,direction*5.1,3,'bonus');
  }
  const storms=obstacles.slice();
  for(let d=24+rnd()*14;d<distance-32;d+=44+rnd()*40){
    if(storms.some(o=>Math.abs(o.d-d)<22))continue;
    add(obstacles,d,(rnd()-.5)*9,3+rnd()*1.6,'cloud',{radius:5.2+rnd()*2,core:0,charge:0,flash:0});
  }
  // Nearby rings lead into the safe side, never into the storm core.
  function rewardSide(d){
    const bank=storms.find(o=>Math.abs(o.d-d)<=26);
    return bank?bank.direction*5.1:(rnd()<.5?-1:1)*(2.6+rnd()*2.6);
  }
  for(let d=17;d<distance-20;d+=19+Math.floor(rnd()*10)){
    if(storms.some(o=>Math.abs(o.d-d)<14))continue;
    add(rings,d,d===17?0:rewardSide(d),d===17?3:3+Math.sin(d*.075)*1.15,'ring');
  }
  rings.sort((a,b)=>a.d-b.d);
  const choices=Object.keys(encounterLabels);
  const spots=distance<65?0:distance>245?3:distance>150?2:1;
  for(let i=0;i<spots;i++){
    const d=26+(distance-56)*(i+.24+rnd()*.52)/spots;
    const kind=choices.splice(Math.floor(rnd()*choices.length),1)[0];
    const offset=rewardSide(d);
    const encounter=(d,s,h,radius)=>add(encounters,d,s,h,kind,{radius,taken:false});
    if(kind==='coins'||kind==='meteor'){
      for(let k=-1;k<=1;k++)encounter(d+k*4.5,offset+k*.65,3+k*.75,2.9);
    }else encounter(d,offset,kind==='whale'?4.2:3.1,kind==='rainbow'?4.6:3.7);
  }
  const eventType=easy||distance<95?'calm':['gust','updraft','shower','calm'][Math.floor(rnd()*4)];
  return {...trip,order:order?{...order,timeLimit,distance:Math.round(distance)}:null,level,pegasus,
    obstacles,rings,encounters,progress:0,offset:0,heightOffset:0,elapsed:0,remaining:timeLimit,energy:70+(dispatch?.bonusEnergy||0),hp:3+level,
    stamps:0,stun:0,lean:0,speed:0,yaw,x:origin.x,y:origin.y+3,z:origin.z,
    boosting:false,arrived:false,finished:false,feedback:null,vertical:0,left:distance,
    dodgeLean:0,dodgeTime:0,dodgeCooldown:0,diving:false,momentum:0,
    cloudMist:0,warning:null,tailwind:0,bonus:0,stormPasses:0,
    event:{type:eventType,side,at:distance*(.37+rnd()*.2),duration:0,triggered:false},easy};
}

export function hazardPosition(g,o){
  const a=g.elapsed*.63+o.phase;
  const wave=Math.sin(a)*(o.kind==='cloud'?1.5:.22);
  return {x:o.x+Math.cos(g.yaw)*wave,y:o.y+Math.cos(a)*.45,z:o.z-Math.sin(g.yaw)*wave};
}

const dodgeDuration=.42;
export function dodge(g,direction){
  if(g.paused||g.finished||g.arrived||g.left<=APPROACH_START||g.dodgeCooldown>0||Math.abs(direction)!==1)return false;
  g.dodgeTime=dodgeDuration;
  g.dodgeCooldown=.85;
  g.dodgeSide=direction;
  g.dodgeFrom=g.offset;
  g.dodgeTo=direction*Math.max(5.1,direction*g.offset);
  return true;
}

// Capture both taps even when the monitor hasn't repainted between them.
export function tapTurn(g,side,now){
  const last=g.tap;
  if(last&&side===last.side&&now-last.time<=285&&now>=last.time){
    g.tap=null;
    return dodge(g,side);
  }
  g.tap={side,time:now};
  return false;
}

function steer(g,c,dt){
  const turn=Number(!!c.left)-Number(!!c.right);
  const climb=Number(!!c.jump)-Number(!!c.down);
  g.dodgeCooldown=Math.max(0,g.dodgeCooldown-dt);
  if(g.dodgeTime>0){
    g.dodgeTime=Math.max(0,g.dodgeTime-dt);
    const t=1-g.dodgeTime/dodgeDuration;
    g.offset=lerp(g.dodgeFrom,g.dodgeTo,(1-Math.cos(Math.PI*t))*.5);
    g.dodgeLean=g.dodgeSide*Math.sin(Math.PI*t);
  }else{
    g.dodgeLean=0;
    g.offset+=turn*11.5*dt;
  }
  const banking=g.dodgeTime<=0&&g.left>APPROACH_START&&turn*g.offset<LANE_HALF_WIDTH;
  g.lean=lerp(g.lean,banking?turn:0,1-Math.exp(-dt*10));
  g.diving=climb<0&&g.heightOffset>-HEIGHT_LIMIT&&!c.brake&&g.speed>3;
  const alt=climb*g.heightOffset>=HEIGHT_LIMIT?0:climb*5;
  g.vertical=lerp(g.vertical,alt,1-Math.exp(-dt*12));
  g.heightOffset+=g.vertical*dt;
  g.momentum=clamp(g.momentum+(g.diving?1.4:climb>0?-.63:-.37)*dt,0,1);
  g.stun=Math.max(0,g.stun-dt);
  g.tailwind=Math.max(0,g.tailwind-dt);
  g.boosting=!!c.boost&&g.energy>0&&!c.brake;
  if(g.boosting)g.energy=Math.max(0,g.energy-dt*(g.pegasus?12:19));
  else if(!c.boost)g.energy=Math.min(100,g.energy+dt*3);
  const cruise=(g.order?13.4:18)*(c.brake?.36:c.forward||g.boosting?1:.83);
  const speed=cruise*(1+g.level*.055+(g.pegasus?.19:0))*(g.teamDraft?1.12:1)*
    (1+(g.boosting?.58:0)+g.momentum*.38+(g.tailwind>0?.32:0))*(g.stun>0?.68:1);
  g.speed=lerp(g.speed,Math.min(31,speed),1-Math.exp(-dt*(c.brake?15:6)));
  g.progress=Math.min(g.distance,g.progress+g.speed*dt);
  g.left=g.distance-g.progress;
}

function followTrack(g){
  const {origin,target,yaw,progress,left}=g;
  // Smoothly funnel all inputs back to the island's landing beacon.
  const t=clamp((left-approachEnd)/(APPROACH_START-approachEnd),0,1);
  const width=t*t*(3-2*t);
  g.offset=width?clamp(g.offset,-LANE_HALF_WIDTH*width,LANE_HALF_WIDTH*width):0;
  g.heightOffset=width?clamp(g.heightOffset,-HEIGHT_LIMIT*width,HEIGHT_LIMIT*width):0;
  g.x=origin.x+Math.sin(yaw)*progress+Math.cos(yaw)*g.offset;
  g.z=origin.z+Math.cos(yaw)*progress-Math.sin(yaw)*g.offset;
  g.y=lerp(origin.y,target.y,progress/g.distance)+3+g.heightOffset;
}

function weather(g,dt){
  let mist=0;
  g.warning=null;
  for(const o of g.obstacles){
    const p=hazardPosition(g,o);
    const x=p.x-g.x,y=p.y-g.y,z=p.z-g.z;
    if(o.kind==='cloud'){
      mist=Math.max(mist,clamp(1-Math.hypot(x,y,z)/o.radius,0,1));
      continue;
    }
    // A thunderhead occupies the entire altitude range. Only moving
    // sideways changes whether the rider crosses the charged column.
    const r=Math.hypot(x,z);
    o.flash=Math.max(0,o.flash-dt*3.6);
    if(o.hit||o.cleared)continue;
    const forward=x*Math.sin(g.yaw)+z*Math.cos(g.yaw);
    const lateral=x*Math.cos(g.yaw)-z*Math.sin(g.yaw);
    if(forward>=0&&forward<Math.max(32,g.speed*1.65)){
      o.charge=Math.min(1,o.charge+dt/1.05);
      const risk=Math.abs(lateral)<o.core+1.65;
      g.warning={distance:r,forward,side:o.direction,risk,charge:o.charge};
    }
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
      o.cleared=true;
      g.stormPasses++;g.bonus+=5;
      g.feedback='穿越雷暴外围 · 奖金 +5';
    }
  }
  g.cloudMist=lerp(g.cloudMist,mist,1-Math.exp(-dt*10));
}

export const encounterLabels={whale:'巨鲸顺风',rainbow:'彩虹航道',coins:'云端金币',birds:'领航鸟群',vortex:'螺旋气流',
  parcel:'遗失的包裹',meteor:'流星碎片'};

function encounter(g){
  for(const item of g.encounters){
    if(item.taken)continue;
    const dist=Math.hypot(g.x-item.x,g.y-item.y,g.z-item.z);
    if(dist>item.radius)continue;
    item.taken=true;
    if(item.kind==='whale'||item.kind==='rainbow'){
      g.tailwind=3.5;g.energy=Math.min(100,g.energy+25);
      g.feedback=encounterLabels[item.kind]+' · 顺风加速 3.5 秒';
    }else if(item.kind==='vortex'){
      g.lift=.85;g.energy=100;g.feedback='乘风上升 · 冲刺能量已满';
    }else if(item.kind==='birds'){
      g.energy=Math.min(100,g.energy+18);g.feedback='飞入鸟群 · 冲刺能量 +18';
    }else if(item.kind==='parcel'){
      g.recovered=true;g.bonus+=4;g.feedback='捡到失物 · 带到目的地领取 4 金币';
    }else{
      const value=item.kind==='meteor'?2:1;
      g.bonus+=value;g.feedback=encounterLabels[item.kind]+' · 奖金 +'+value;
    }
  }
}

export function advanceRide(game,controls,dt){
  if(game.finished||game.paused||!(dt>0)||!Number.isFinite(dt))return;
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
    g.feedback={gust:'突发侧风 · 横移稳住位置',updraft:'上升气流 · 按 Q 降低高度',shower:'骤雨来袭 · 速度暂时降低'}[e.type];
  }
  if(e.duration>0){
    e.duration-=dt;
    if(e.type==='gust'){
      if(!g.dodgeTime)g.offset+=e.side*dt*1.4;
    }else if(e.type==='updraft')g.heightOffset+=dt*1.6;
    else g.speed*=Math.exp(-dt*1.25);
  }
  if(g.lift>0){g.heightOffset+=dt*4;g.lift-=dt;}
  followTrack(g);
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
  if(g.left<approachEnd){
    g.warning=null;g.arrived=true;g.progress=g.distance;
  }
}
