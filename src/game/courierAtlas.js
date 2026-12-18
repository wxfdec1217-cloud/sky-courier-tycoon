import {atlas,mapIds,openIsland,bearing,airDistance} from '../story/skyRoutes.mjs';
import {courierRecipient} from './courierIsles.js';
const icon={home:'家',market:'市',school:'学',plaza:'泉'};
export const services={goods:'恬恬商店',fashion:'绮梦服装店',stable:'白羽飞马店',furniture:'橡木家具店',lesson:'星风飞行学校',door:'校门',plaza:'许愿喷泉'};
const dot=id=>[50+atlas[id].x/5.8,48+atlas[id].z/6.45];
export function atlasPage(state,selected,flight){
  const p=atlas[selected],ok=openIsland(state,selected),here=state.place===selected;
  const routeColor=ok?'#ad632b':'#828975';
  const [ax,ay]=flight?[50+flight.x/5.8,48+flight.z/6.45]:dot(state.place);
  const [bx,by]=dot(selected);
  const canGo=ok&&(!here||flight)&&!flight?.order&&flight?.to!==selected;
  const nodes=mapIds.map(id=>{
    const q=atlas[id],[x,y]=dot(id);
    return `<button data-do="pin" data-id="${id}" class="map-pin ${id===selected?'focus':''} ${!openIsland(state,id)?'locked':''}" style="left:${x}%;top:${y}%"><span>${!openIsland(state,id)?'◇':icon[id]||'✦'}</span>${q.name}</button>`;
  }).join('');
  const info=p.residential?courierRecipient({destination:selected})+' 的家':p.detail;
  const status=ok?(flight?.order?'本单目的地已确定':here&&!flight?'目前所在岛屿':flight?.to===selected?'正在前往':'飞往'+p.name):'到飞马店购买'+(p.routeId==='moon'?'月铃':'极光')+'航线图';
  return `<small>从小镇邮差到世界首富　✦　${mapIds.filter(id=>openIsland(state,id)).length} / ${mapIds.length} 座岛屿</small><h2 id="panel-title">群岛航图</h2>
  <div class="map-layout"><div class="chart"><svg viewBox="0 0 100 100" preserveAspectRatio="none">
  <path d="M${ax} ${ay} L${bx} ${by}" stroke="${routeColor}" stroke-width=".48" stroke-dasharray="1.1 .72" fill="none"/>
  <circle cx="${ax}" cy="${ay}" r="4.6" stroke="#f7ae43" stroke-width=".56" fill="#fff6b866"/></svg>${nodes}</div>
  <div class="chart-info"><small>${flight?'飞行中':atlas[state.place].name}　→　${Math.round(airDistance(flight||atlas[state.place],p))} 米</small>
  <h3>${p.name}</h3><p>${info}</p>
  <button data-do="depart" data-id="${selected}" class="primary" ${canGo?'':'disabled'}>${status}</button>
  <p>${state.delivery.pegasus?'白羽飞马':'驿站借用 · 栗色飞马'}</p><p>W 前进，A / D 转向，空格升高，Q 降低。按住 F 对准目标，不限制航向。</p>
  <small>金圈标出当前位置。选择岛屿后再起飞，旅行不限时。</small></div></div>`;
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
    ctx.lineWidth=.8;
    for(let i=1;i<=3;i++){
      ctx.beginPath();ctx.arc(80,80,23*i,0,Math.PI*2);ctx.strokeStyle='#e6e3bd42';ctx.stroke();
    }
    const local=world.mode==='town'||world.mode==='home'||world.mode==='explore'||world.mode==='landing';
    const own=local?(world.mode==='landing'?world.horse:world.player).position:flight||atlas[world.location];
    let objects=[];
    const scale=local?(world.mode==='town'?(world.location==='plaza'?1.6:3):6.8):.33;
    if(local){
      if(world.place)objects=world.place.points.map(p=>({...p,tag:({door:world.place.indoors?'门':'校',goods:'恬',fashion:'衣',stable:'马',lesson:'师',furniture:'家',plaza:'泉'})[p.type]}));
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
      const target=flight&&p.id===flight.to;
      const len=Math.hypot(dx,dz);
      if(len>74&&!target&&!local)continue;
      const t=Math.min(1,65/(len||1)),x=80+dx*t,y=80+dz*t;
      if(target){
        ctx.beginPath();ctx.moveTo(80,80);ctx.lineTo(x,y);ctx.strokeStyle='#ffd479';ctx.lineWidth=2;ctx.stroke();
      }
      const label=local?p.tag:icon[p.id];
      point(x,y,target?8:label?8:4,target?'#ffc25d':label?'#fff2c1':'#7dbc91');
      if(label){ctx.fillStyle='#203e35';ctx.fillText(label,x,y);}
    }
    ctx.save();ctx.translate(80,80);ctx.rotate(Math.PI-(local?world.yaw:flight?.yaw||0));
    ctx.fillStyle='#ff9769';ctx.strokeStyle='white';ctx.lineWidth=1.7;
    ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(-6,7);ctx.lineTo(0,4);ctx.lineTo(6,7);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    ctx.fillStyle='#fff2af';ctx.fillText('N',80,9);
  };
}
