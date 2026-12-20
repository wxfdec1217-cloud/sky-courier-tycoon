import {atlas,airDistance} from '../story/skyRoutes.mjs';
import './courierFlightTeam.css';

const FORMATION_SECONDS=1.5;
const FINISH_WINDOW=10000;
const isIsland=id=>typeof id==='string'&&Object.hasOwn(atlas,id);

// Advertise elapsed travel time, never a client clock, reward or destination save.
// The last time is repeated briefly on the landing pad to survive a dropped packet.
export function sanitizeTeamLeg(pose){
  const leg=pose.leg;
  if(!leg||!isIsland(leg.from)||!isIsland(leg.to)||leg.from===leg.to||
    !Number.isSafeInteger(leg.run)||leg.run<1||
    !Number.isInteger(leg.ms)||leg.ms<0||leg.ms>3600000)return null;
  const done=leg.done===true;
  if(pose.space==='air'){
    if(pose.mounted!==true||done&&pose.arrival?.site!==leg.to)return null;
  }else if(!done||pose.space!=='ground:'+leg.to)return null;
  return {from:leg.from,to:leg.to,run:leg.run,ms:leg.ms,done};
}

function makeDisplay(){
  const make=(tag,parent,id)=>{
    const el=document.createElement(tag);
    if(id)el.id=id;
    parent.append(el);
    return el;
  };
  const hud=make('section',document.getElementById('trail'),'flight-team');
  const line=make('div',hud),rank=make('b',line),gap=make('span',line);
  const hint=make('div',hud),boost=make('b',hint),effect=make('span',hint);
  const result=make('section',document.body,'flight-finish');
  result.setAttribute('role','status');
  const title=make('b',result),times=make('div',result);
  hud.hidden=result.hidden=true;
  const write=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
  return {
    clear(){hud.hidden=result.hidden=true;},
    live({count,place,lead,meters,formation,draft,shield,parcel}){
      result.hidden=true;
      hud.hidden=false;
      hud.dataset.riders=count;
      hud.dataset.drafting=String(draft);
      hud.dataset.escort=String(formation>=FORMATION_SECONDS);
      write(rank,'竞速 '+place+' / '+count);
      write(gap,lead+' · '+meters);
      write(boost,draft?'借风 +12%':parcel?'共同护送':'结伴飞行');
      write(effect,formation<FORMATION_SECONDS?
        (formation>0?'并飞 '+formation.toFixed(1)+' / 1.5 秒':'靠近并飞 1.5 秒'):
        (shield?'能量 +20 · 护盾 ×1':'已补给 · 能量 +20'));
    },
    finish({place,count,ms,first,waiting}){
      hud.hidden=true;
      result.hidden=false;
      result.dataset.rank=place;
      write(title,waiting?'已冲线 · 等待伙伴':'航程计时 · 第 '+place+' / '+count+' 名');
      write(times,'你 '+(ms/1000).toFixed(2)+' 秒'+(first?'　'+first.name+' '+(first.ms/1000).toFixed(2)+' 秒':''));
    },
  };
}

export function createFlightTeam(display=makeDisplay()){
  let leg=null,run=0,others=[],motion=null;
  function clear(){
    if(leg)leg.ride.teamDraft=false;
    leg=null;
    display.clear();
  }
  function update(ride,mode,blocked,now){
    motion=mode==='ride'?ride:null;
    if(leg&&(ride&&ride!==leg.ride||!leg.done&&(!ride||ride.finished)||
      leg.done&&now-leg.end>FINISH_WINDOW))clear();
    if(!leg){
      // Changing destinations midair must not enter the race halfway along.
      if(!motion||ride.finished||ride.arrived||airDistance(ride.origin,atlas[ride.from])>1)return;
      leg={ride,start:now,last:now,run:++run,ms:0,done:false,players:new Map(),formation:0};
    }
    const g=leg.ride;
    const step=Math.min(.15,Math.max(0,(now-leg.last)/1000));
    leg.last=now;
    if(!leg.done){
      leg.ms=Math.round(now-leg.start);
      if(g.arrived){leg.done=true;leg.end=now;}
    }
    g.teamDraft=false;
    let close=false,parcel=!!g.order;
    for(const {id,name,pose} of others){
      const remote=pose?.leg;
      if(!remote||remote.from!==g.from||remote.to!==g.to)continue;
      let p=leg.players.get(id);
      if(p?.done)continue;
      if(!p||p.run!==remote.run){
        // Only count runs seen in progress while we were flying too.
        if(remote.done||leg.done)continue;
        p={run:remote.run,name};
        leg.players.set(id,p);
      }
      if(p.ms!==remote.ms)p.last=now;
      if(remote.done){p.done=true;p.ms=remote.ms;p.left=0;continue;}
      p.ms=remote.ms;
      p.left=airDistance(pose,g.target);
      parcel||=pose.parcel;
      if(blocked||leg.done||now-p.last>500||g.speed<4||pose.speed<4||Math.cos(g.yaw-pose.yaw)<.6)continue;
      const dx=pose.x-g.x,dz=pose.z-g.z;
      if(Math.hypot(dx,dz,pose.y-g.y)>18)continue;
      close=true;
      if(dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw)>1.5)g.teamDraft=true;
    }
    for(const [id,p] of leg.players){
      if(!p.done&&!others.some(o=>o.id===id&&o.pose?.leg?.run===p.run))leg.players.delete(id);
    }
    if(leg.formation<FORMATION_SECONDS&&close){
      leg.formation=Math.min(FORMATION_SECONDS,leg.formation+step);
      if(leg.formation===FORMATION_SECONDS){
        g.energy=Math.min(100,g.energy+20);
        if(g.order)g.teamShield=true;
      }
    }
    // A host may relay an unchanged snapshot for several seconds after packet
    // loss. Remember its timestamp so it cannot keep rejoining as a fresh run.
    const players=[...leg.players.values()].filter(p=>p.done||now-p.last<=1800);
    if(!players.length||blocked){display.clear();return;}
    const count=players.length+1;
    if(leg.done){
      const waiting=players.some(p=>!p.done);
      if(!waiting)leg.resultAt??=now;
      if(leg.resultAt!=null&&now-leg.resultAt>6000){display.clear();return;}
      const place=1+players.filter(p=>p.done&&p.ms<leg.ms).length;
      const first=players.filter(p=>p.done).sort((a,b)=>a.ms-b.ms)[0];
      display.finish({count,place,ms:leg.ms,first,waiting});
      return;
    }
    const place=1+players.filter(p=>p.done||p.left<g.left).length;
    const nearest=players.sort((a,b)=>Math.abs(g.left-a.left)-Math.abs(g.left-b.left))[0];
    const delta=Math.round(g.left-nearest.left);
    const meters=nearest.done?'已冲线':!delta?'并驾齐驱':(delta>0?'领先 ':'落后 ')+Math.abs(delta)+' m';
    display.live({count,place,lead:nearest.name,meters,formation:leg.formation,
      draft:g.teamDraft,shield:g.teamShield,parcel});
  }
  function pose(raw){
    if(!raw)return null;
    if(motion&&raw.space==='air'){
      raw.dodgeLean=motion.dodgeLean;raw.diving=motion.diving;
      raw.boosting=motion.boosting;raw.momentum=motion.momentum;
    }
    if(leg){
      const {ride:{from,to},run,ms,done}=leg;
      raw.leg={from,to,run,ms,done};
    }
    return raw;
  }
  return {update,pose,peers(list){others=list;},reset(){others=[];motion=null;clear();}};
}
