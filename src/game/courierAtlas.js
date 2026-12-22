import {atlas,mapIds,openIsland,airDistance,hazardPosition,LANE_HALF_WIDTH} from '../story/skyRoutes.mjs';
import {courierRecipient} from './courierIsles.js';
import {fairOn} from '../story/courierFestival.mjs';
const icon={home:'家',market:'市',school:'学',plaza:'泉'};
export const services={goods:'恬恬商店',fashion:'绮梦服装店',stable:'白羽飞马店',furniture:'橡木家具店',lesson:'星风飞行学校',door:'校门',plaza:'许愿喷泉'};
const dot=id=>[50+atlas[id].x/5.8,48+atlas[id].z/6.45];
export function atlasPage(state,selected){
  const p=atlas[selected],ok=openIsland(state,selected),here=state.place===selected;
  const routeColor=ok?'#ad632b':'#828975';
  const [ax,ay]=dot(state.place);
  const [bx,by]=dot(selected);
  const canGo=ok&&!here;
  const nodes=mapIds.map(id=>{
    const q=atlas[id],[x,y]=dot(id);
    return `<button data-do="pin" data-id="${id}" class="map-pin ${id===selected?'focus':''} ${!openIsland(state,id)?'locked':''}" style="left:${x}%;top:${y}%"><span>${!openIsland(state,id)?'◇':icon[id]||'✦'}</span>${q.name}</button>`;
  }).join('');
  const event=selected==='plaza'?fairOn(state.delivery.day):null;
  const info=p.residential?courierRecipient({destination:selected})+' 的家':event?'今日 · '+event.name+'，在落地平台右前方找活动摊位。':p.detail;
  const status=ok?(here?'目前所在岛屿':'飞往'+p.name):'到飞马店购买'+(p.routeId==='moon'?'月铃':'极光')+'航线图';
  return `<small>从小镇邮差到世界首富　✦　${mapIds.filter(id=>openIsland(state,id)).length} / ${mapIds.length} 座岛屿</small><h2 id="panel-title">群岛航图</h2>
  <div class="map-layout"><div class="chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none">
  <path d="M${ax} ${ay} L${bx} ${by}" stroke="${routeColor}" stroke-width=".48" stroke-dasharray="1.1 .72" fill="none"/>
  <circle cx="${ax}" cy="${ay}" r="4.6" stroke="#f7ae43" stroke-width=".56" fill="#fff6b866"/></svg>${nodes}</div>
  <div class="chart-info"><small>${atlas[state.place].name}　→　${Math.round(airDistance(atlas[state.place],p))} 米</small>
  <h3>${p.name}</h3><p>${info}</p>
  <button data-do="depart" data-id="${selected}" class="primary" ${canGo?'':'disabled'}>${status}</button>
  <p>${state.delivery.pegasus?'白羽飞马':'驿站借用 · 栗色飞马'}</p><p>起飞后自动向前，途中无法更改目的地。</p>
  <small>天气和沿途奖励会随机变化。按 A / D 横移，双击闪避雷云。</small></div></div>`;
}

function pilot(ctx,x,y,yaw=0){
  ctx.save();ctx.translate(x,y);ctx.rotate(yaw);
  ctx.fillStyle='#ff9769';ctx.strokeStyle='white';ctx.lineWidth=1.7;
  ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(-6,7);ctx.lineTo(0,4);ctx.lineTo(6,7);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
}

// Flight shares the pilot's heading. Positive track offsets are to the left.
function drawFlightRadar(ctx,g,point){
  const range=40,sideScale=42/LANE_HALF_WIDTH;
  const x=s=>80-s*sideScale, y=d=>120-(d-g.progress)*94/range;
  const ahead=o=>o.d>=g.progress&&o.d<=g.progress+range;
  ctx.fillStyle='#77bcaf25';
  ctx.fillRect(38,26,84,102);
  ctx.strokeStyle='#ffedb08c';ctx.lineWidth=1.5;
  for(const edge of [38,122]){
    ctx.beginPath();ctx.moveTo(edge,26);ctx.lineTo(edge,128);ctx.stroke();
  }
  ctx.strokeStyle='#fffde443';ctx.lineWidth=1;
  for(let d=0;d<=range;d+=10){
    ctx.beginPath();ctx.moveTo(38,y(g.progress+d));ctx.lineTo(122,y(g.progress+d));ctx.stroke();
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px sans-serif';
  ctx.fillStyle='#fff1c2';ctx.fillText(range+' m',80,14);
  for(const o of g.obstacles){
    if(o.kind!=='storm'||o.hit||o.cleared||!ahead(o))continue;
    const p=hazardPosition(g,o);
    const s=g.offset+(p.x-g.x)*Math.cos(g.yaw)-(p.z-g.z)*Math.sin(g.yaw);
    const radius=(o.core+1.65)*sideScale;
    const left=Math.max(38,x(s)-radius),right=Math.min(122,x(s)+radius);
    ctx.fillStyle='#a96aaedb';ctx.fillRect(left,y(o.d)-7,right-left,14);
    ctx.fillStyle='#fff6ae';ctx.fillText('ϟ',x(s),y(o.d));
  }
  for(const ring of g.rings){
    if(ring.taken||!ahead(ring))continue;
    ctx.strokeStyle='#ffdb73';ctx.lineWidth=2.4;
    ctx.beginPath();ctx.arc(x(ring.s),y(ring.d),5,0,Math.PI*2);ctx.stroke();
  }
  for(const item of g.encounters){
    if(!item.taken&&ahead(item))point(x(item.s),y(item.d),3.5,'#95ffe0');
  }
  pilot(ctx,x(g.offset),120);
}

export function createRadar(canvas){
  const ctx=canvas.getContext('2d'),w=canvas.width;
  let last=-Infinity;
  return (world,flight,now)=>{
    if(now-last<65)return;
    last=now;
    ctx.setTransform(w/160,0,0,w/160,0,0);
    ctx.clearRect(0,0,160,160);
    const point=(x,y,r,c)=>{
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    };
    point(80,80,80,'#174b50');
    if(flight&&['mount','ride','approach'].includes(world.mode))return drawFlightRadar(ctx,flight,point);
    ctx.lineWidth=.8;
    for(let i=1;i<=3;i++){
      ctx.beginPath();ctx.arc(80,80,23*i,0,Math.PI*2);ctx.strokeStyle='#e6e3bd42';ctx.stroke();
    }
    const local=world.mode==='town'||world.mode==='home'||world.mode==='explore'||world.mode==='landing';
    const own=local?(world.mode==='landing'?world.horse:world.player).position:atlas[world.location];
    let objects=[];
    const scale=local?(world.mode==='town'?(world.location==='plaza'?1.6:3):6.8):.33;
    if(local){
      if(world.place)objects=world.place.points.map(p=>({...p,tag:({door:world.place.indoors?'门':'校',goods:'恬',fashion:'衣',stable:'马',lesson:'师',furniture:'家',plaza:'泉',fair:'集',bouquet:'✿'})[p.type]}));
      else if(world.isle)objects=[{...world.recipient,tag:'收'}];
      else objects=[{...world.yard.doorPosition,tag:'家'},{...world.yard.mailbox.position,tag:'信'},{...world.horse.position,tag:'马'}];
      if(world.location==='market'){
        ctx.fillStyle='#64958477';ctx.fillRect(80-(own.x+4)*scale,0,8*scale,160);
        ctx.fillRect(0,80-(own.z+1.2)*scale,160,2.4*scale);
      }
    }else objects=Object.values(atlas);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 11px sans-serif';
    for(const p of objects){
      const dx=(p.x-own.x)*scale,dz=(p.z-own.z)*scale;
      const len=Math.hypot(dx,dz);
      if(len>74&&!local)continue;
      const t=Math.min(1,65/(len||1)),x=80+dx*t,y=80+dz*t;
      const label=local?p.tag:icon[p.id];
      point(x,y,label?8:4,label?'#fff2c1':'#7dbc91');
      if(label){ctx.fillStyle='#203e35';ctx.fillText(label,x,y);}
    }
    pilot(ctx,80,80,Math.PI-(local?world.yaw:0));
    ctx.fillStyle='#fff2af';ctx.fillText('N',80,9);
  };
}
