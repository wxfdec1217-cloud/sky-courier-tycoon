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

export function flightPlan(state,from,to,order=null){
  const origin=atlas[from],target=atlas[to];
  const distance=airDistance(origin,target);
  const timeLimit=order?Math.max(19,Math.round(distance/10)+7+(order.routeId==='meadow'?0:2)):0;
  return {from,to,origin,target,distance,timeLimit};
}
export function takeOff(state,from,to,dispatch=null){
  if(!openIsland(state,to)||from===to||!openIsland(state,from))return null;
  const {pegasus,courierLevel:level,day}=state.delivery;
  const order=dispatch?.order;
  const trip=flightPlan(state,from,to,order),{origin,target,distance,timeLimit}=trip;
  const yaw=bearing(origin,target);
  const rings=[],obstacles=[];
  let seed=Array.from(from+to+day+(order?.attempts||state.journeys)).reduce((n,c)=>(Math.imul(31,n)+c.charCodeAt(0))>>>0,27);
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const side=rnd()<.5?-1:1;
  const easy=order?.id==='1-1';
  function add(list,d,s,h,kind){
    const t=d/distance;
    list.push({x:lerp(origin.x,target.x,t)+s*Math.cos(yaw),y:lerp(origin.y,target.y,t)+h,
      z:lerp(origin.z,target.z,t)-s*Math.sin(yaw),d,s,h,kind,phase:rnd()*6.28});
  }
  // The optional postmark chain traces a new arc each trip. The rider can ignore it entirely.
  const bends=1+Math.floor(rnd()*3);
  for(let i=0,d=17;d<distance-18;d+=24,i++){
    const shift=i===0?0:side*Math.sin(d/distance*Math.PI*bends)*(easy?5:8+rnd()*9);
    add(rings,d,shift,i===0?3:3+Math.sin(i*1.54)*3,'ring');
    if(d+12<distance-24){
      const cross=(i===0||easy?4.8:1.7+rnd()*4)*(i%2?-side:side);
      add(obstacles,d+12,cross,2+rnd()*3,i%3===1?'birds':'storm');
    }
  }
  // Final approach always has a hazard. Harder routes weave across the descent.
  add(obstacles,distance-19,side*(easy?4.5:2.65),3,'squall');
  const eventType=['gust','updraft','shower'][Math.floor(rnd()*3)];
  return {...trip,order:order?{...order,timeLimit,distance:Math.round(distance)}:null,level,pegasus,
    obstacles,rings,progress:0,elapsed:0,remaining:timeLimit,energy:70+(dispatch?.bonusEnergy||0),hp:3+level,
    stamps:0,stun:0,lean:0,speed:0,yaw,x:origin.x,y:origin.y+3,z:origin.z,
    boosting:false,arrived:false,finished:false,feedback:null,vertical:0,left:distance,
    event:{type:eventType,side,at:distance*(.37+rnd()*.23),duration:0,triggered:false},easy};
}
export function hazardPosition(g,o){
  const a=g.elapsed*(o.kind==='birds'?1.42:.93)+o.phase;
  const wave=Math.sin(a)*(o.kind==='birds'?6:o.kind==='squall'?(g.easy?1:4.6):1.3);
  const heading=bearing(g.origin,g.target);
  return {x:o.x+Math.cos(heading)*wave,y:o.y+Math.cos(a)*.78,z:o.z-Math.sin(heading)*wave};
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
  const turn=Number(!!c.left)-Number(!!c.right);
  const climb=Number(!!c.jump)-Number(!!c.down);
  g.lean=lerp(g.lean,turn,1-Math.exp(-dt*11));
  const yawError=wrap(bearing(g,g.target)-g.yaw);
  g.yaw=wrap(g.yaw+(c.aim&&!turn?clamp(yawError*6,-2.65,2.65):turn*1.69)*dt);
  const guide=c.aim&&!climb;
  const alt=guide?clamp((g.target.y+3-g.y)*1.8,-10,10):climb*10;
  g.vertical=lerp(g.vertical,alt,1-Math.exp(-dt*9));
  g.stun=Math.max(0,g.stun-dt);
  g.boosting=!!c.boost&&g.energy>0&&!c.brake;
  if(g.boosting)g.energy=Math.max(0,g.energy-dt*(g.pegasus?12:19));
  else if(!c.boost)g.energy=Math.min(100,g.energy+dt*3);
  const cruising=c.brake?-5:c.forward||g.boosting?(g.order?13.4:20):0;
  const speed=cruising*(1+g.level*.055+(g.pegasus?.19:0))*(g.boosting?1.58:1)*(g.stun>0?.37:1);
  g.speed=lerp(g.speed,speed,1-Math.exp(-dt*6));
  g.x+=Math.sin(g.yaw)*g.speed*dt;
  g.z+=Math.cos(g.yaw)*g.speed*dt;
  g.y+=g.vertical*dt;
  const e=g.event;
  if(!e.triggered&&g.progress>e.at){
    e.triggered=true;e.duration=2.45;
    g.feedback={gust:'突发侧风 · 注意修正航向',updraft:'上升气流 · 按 Q 降低高度',shower:'骤雨来袭 · 注意前方雷云'}[e.type];
  }
  if(e.duration>0){
    e.duration-=dt;
    if(e.type==='gust'){
      const yaw=bearing(g.origin,g.target),drift=e.side*dt*(g.easy?1.25:3.2);
      g.x+=Math.cos(yaw)*drift;g.z-=Math.sin(yaw)*drift;
    }else if(e.type==='updraft')g.y+=dt*(g.easy?1.3:3.4);
    else g.speed*=Math.exp(-dt*1.25);
  }
  g.x=clamp(g.x,-353,353);g.z=clamp(g.z,-356,356);g.y=clamp(g.y,-22,63);
  const left=airDistance(g,g.target);
  g.left=left;g.progress=clamp(g.distance-left,0,g.distance);
  for(const ring of g.rings){
    if(ring.taken||Math.hypot(g.x-ring.x,g.z-ring.z,g.y-ring.y)>2.7)continue;
    ring.taken=true;g.stamps++;g.energy=Math.min(100,g.energy+16);
    if(g.order)g.remaining+=.5;
    g.feedback=g.order?'邮戳 +1　加时 0.5 秒':'穿过风环　冲刺能量 +16';
  }
  for(const o of g.obstacles){
    if(o.hit||g.stun>0)continue;
    const p=hazardPosition(g,o);
    if(Math.hypot(g.x-p.x,g.y-p.y,g.z-p.z)>2.78)continue;
    o.hit=true;g.stun=1.1;
    g.feedback=(o.kind==='birds'?'惊动鸟群':'卷入雷云')+(g.order?'　包裹耐久 −1':'　暂时减速');
    if(g.order&&--g.hp<=0){g.finished='damaged';return;}
  }
  if(left<13&&Math.abs(g.y-g.target.y-2)<(g.easy?13:9)){
    g.arrived=true;g.progress=g.distance;
  }
}
