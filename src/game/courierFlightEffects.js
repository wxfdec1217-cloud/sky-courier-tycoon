import {LANE_HALF_WIDTH,encounterLabels} from '../story/skyRoutes.mjs';
import './courierFlightEffects.css';

// One filtered noise source for the breeze and a second, lower band for thunder.
// Start only from a player gesture; a muted browser can run the same flight.
function flightSound(){
  const context=new AudioContext();
  const noise=context.createBufferSource();
  const buffer=context.createBuffer(1,context.sampleRate*3,context.sampleRate);
  const channel=buffer.getChannelData(0);
  for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
  noise.buffer=buffer;noise.loop=true;
  function band(hz){
    const filter=context.createBiquadFilter(),volume=context.createGain();
    filter.type='lowpass';filter.frequency.value=hz;volume.gain.value=0;
    noise.connect(filter).connect(volume).connect(context.destination);
    return {filter,volume};
  }
  const wind=band(410),thunder=band(100);
  noise.start();
  return {
    resume(){if(context.state==='suspended')context.resume().catch(()=>{});},
    play(g){
      const now=context.currentTime;
      const speed=g?Math.min(1,g.speed/30):0;
      const storm=g?.warning;
      wind.filter.frequency.setTargetAtTime(310+speed*560+Math.abs(g?.dodgeLean||0)*650,now,.1);
      wind.volume.gain.setTargetAtTime(speed*.062+(g?.diving?.035:0),now,.085);
      const intensity=g?.stun?1:storm?storm.charge*(storm.risk?.66:.24):0;
      thunder.volume.gain.setTargetAtTime(intensity*(.36+.09*Math.sin(now*18)),now,.095);
    }
  };
}
export function createFlightEffects(){
  const mist=document.createElement('div');
  mist.id='flight-mist';
  const sign=document.createElement('div');
  sign.id='sky-signal';
  const instruments=document.createElement('div');
  instruments.id='flight-instruments';
  instruments.innerHTML='<div><span></span><b></b></div><div><span></span><b></b></div>';
  const [flightStatus,speed,dash,earnings]=instruments.querySelectorAll('span,b');
  const lane=document.createElement('div');
  lane.className='flight-lane';
  lane.setAttribute('aria-hidden','true');
  lane.innerHTML='<i></i>';
  instruments.append(lane);
  const soundToggle=document.createElement('button');
  soundToggle.type='button';soundToggle.id='flight-audio';
  soundToggle.setAttribute('aria-label','飞行音效');
  let enabled=true,sound=null,active=false;
  function soundLabel(){
    soundToggle.textContent=enabled?'♫ 音效开':'♫ 音效关';
    soundToggle.setAttribute('aria-pressed',String(enabled));
  }
  soundLabel();
  function start(){
    if(!enabled||!window.AudioContext)return;
    try{sound??=flightSound();sound.resume();}catch{soundToggle.hidden=true;}
  }
  soundToggle.onclick=()=>{enabled=!enabled;soundLabel();if(enabled)start();else sound?.play(null);soundToggle.blur();};
  document.getElementById('trail').append(instruments,soundToggle);
  document.body.append(mist,sign);
  mist.hidden=sign.hidden=instruments.hidden=soundToggle.hidden=true;
  const write=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
  function update(g){
    if(!active&&!g)return;
    active=!!g;
    if(enabled)sound?.play(g);
    instruments.hidden=!g;soundToggle.hidden=!g||!sound;
    if(!g){mist.hidden=sign.hidden=true;return;}
    mist.hidden=g.cloudMist<.015;
    if(!mist.hidden)mist.style.opacity=String(g.cloudMist);
    write(flightStatus,g.tailwind>0?'顺风 '+g.tailwind.toFixed(1)+' s':g.boosting?'冲刺中':'巡航中');
    lane.firstElementChild.style.left=(50-g.offset/LANE_HALF_WIDTH*50)+'%';
    const bank=g.warning?(g.warning.side>0?'right':'left'):'';
    if(lane.dataset.bank!==bank)lane.dataset.bank=bank;
    write(speed,Math.round(g.speed)+' m/s');
    write(dash,g.dodgeCooldown>0?'闪避 '+g.dodgeCooldown.toFixed(1)+' s':'闪避就绪');
    write(earnings,'奖金 +'+g.bonus);
    const warn=g.warning;
    let label='',tone='discovery';
    if(g.dodgeTime>0){
      tone='edge';label=g.dodgeSide>0?'← 向左闪避':'向右闪避 →';
    }else if(warn?.risk){
      tone='danger';
      label='ϟ 雷暴 '+Math.ceil(warn.forward)+' m　'+(warn.side>0?'← 双击 A':'双击 D →');
    }else if(warn){
      tone='edge';label='已避开雷暴核心 · 保持位置';
    }else{
      let nearest=58;
      for(const item of g.encounters){
        if(item.taken)continue;
        const dx=item.x-g.x,dz=item.z-g.z;
        const ahead=dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw);
        const side=dx*Math.cos(g.yaw)-dz*Math.sin(g.yaw);
        const dist=Math.hypot(dx,dz,item.y-g.y);
        if(ahead<2||dist>=nearest||Math.abs(side)>ahead*1.1+6)continue;
        nearest=dist;
        const name=encounterLabels[item.kind];
        const arrow=side>item.radius?'↖ ':side<-item.radius?'↗ ':item.y>g.y+item.radius?'↑ ':item.y<g.y-item.radius?'↓ ':'✦ ';
        label=arrow+name+'　'+Math.ceil(dist)+' m';
      }
    }
    sign.hidden=!label;
    const evade=warn?.risk?(warn.side>0?'A':'D'):'';
    if(sign.dataset.evade!==evade)sign.dataset.evade=evade;
    if(!sign.hidden){write(sign,label);if(sign.dataset.tone!==tone)sign.dataset.tone=tone;}
  }
  return {start,update};
}
