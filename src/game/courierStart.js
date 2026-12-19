import {normalizeCourierName} from '../story/courierRun.mjs';
import {readSlot,listSlots} from '../story/courierSlots.mjs';
import {atlas} from '../story/skyRoutes.mjs';

const $=id=>document.getElementById(id);
const number=id=>String(id).padStart(2,'0');
function label(tag,text){
  const el=document.createElement(tag);
  el.textContent=text;
  return el;
}

export function createStartScreen({onSolo,onOnline}){
  const loading=$('loading'),progress=$('loading-progress'),screen=$('start-screen');
  let active=true,loaded=false,selected=null;

  function step(value,text){
    if(loaded||!Number.isFinite(value))return;
    progress.value=Math.max(progress.value,Math.min(100,Math.round(value)));
    loading.style.setProperty('--travel',progress.value+'%');
    $('loading-percent').textContent=progress.value+'%';
    if(text)$('loading-status').textContent=text;
  }
  function page(id){
    for(const item of ['mode-select','save-select','new-save'])$(item).hidden=item!==id;
    screen.dataset.page=id;
    screen.scrollTop=0;
  }
  function show(){
    if(!loaded)return;
    active=true;
    selected=null;
    page('mode-select');
    screen.hidden=false;
  }
  function ready(){
    if(loaded)return;
    step(100,'邮包已装好');
    loaded=true;
    loading.setAttribute('aria-busy','false');
    loading.classList.add('departed');
    setTimeout(()=>{loading.hidden=true;show();},350);
  }
  function fail(message){
    loading.classList.remove('departed');
    loading.classList.add('loading-failed');
    loading.setAttribute('aria-busy','false');
    $('loading-status').textContent=message||'加载失败，请刷新重试。';
    $('loading-retry').hidden=false;
    loading.hidden=false;screen.hidden=true;loaded=false;active=true;
  }
  function play(slot,name){
    active=false;screen.hidden=true;onSolo(slot,name);
  }
  function read(id){
    try{return readSlot(localStorage,id);}
    catch{return {id,empty:true};}
  }
  function choose(id){
    const slot=read(id);
    if(slot.unreadable)return slots();
    if(slot.player?.created)return play(slot);
    selected=slot;
    page('new-save');
    $('start-kicker').textContent='个人存档 '+number(id)+'　/　新邮差报到';
    $('start-name').value=slot.player?.name||'';
    $('start-name').focus();
  }
  function slots(){
    page('save-select');
    let entries;
    try{entries=listSlots(localStorage);}
    catch{entries=listSlots(null);$('warning').hidden=false;}
    $('slot-list').replaceChildren(...entries.map(slot=>{
      const item=document.createElement('button'),info=document.createElement('span');
      item.type='button';item.id='slot-'+slot.id;item.className='post-slot';
      const player=slot.player;
      const stamp=label('b',number(slot.id));
      if(slot.unreadable){
        info.append(label('strong','存档无法读取'),label('small','已保留原始记录，请使用其他存档。'));
        item.disabled=true;
      }else if(player?.created){
        const d=player.delivery;
        const date=new Date(slot.savedAt);
        const time=slot.savedAt&&Number.isFinite(+date)?date.toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
        info.append(label('strong',player.name||'小邮差'),
          label('small',`第 ${d.day} 天 · ${player.coins} 金币 · 已投递 ${d.delivered} 单`),
          label('small',atlas[player.place].name+(time?'　'+time:'')));
        item.style.setProperty('--seal',player.look.coat);
      }else{
        item.classList.add('empty');
        info.append(label('strong',player?.name?'继续创建 '+player.name:'新建游戏'));
      }
      item.append(stamp,info,label('i',player?.created?'继续 ›':slot.unreadable?'':'＋'));
      item.onclick=()=>choose(slot.id);
      return item;
    }));
    $('slot-list').scrollTop=0;
    $('slot-note').textContent='个人进度自动保存在本浏览器，与联机房间分开。';
  }
  $('loading-retry').onclick=()=>location.reload();
  $('start-solo').onclick=slots;
  $('slots-back').onclick=show;
  $('name-back').onclick=slots;
  $('start-online').onclick=()=>{
    active=false;screen.hidden=true;onOnline();
  };
  $('start-name').onchange=()=>{$('start-name').value=normalizeCourierName($('start-name').value);};
  $('start-form').onsubmit=event=>{
    event.preventDefault();
    if(!selected||!active)return;
    const current=read(selected.id);
    if(current.unreadable||current.player?.created){
      slots();$('slot-note').textContent='这个位置刚刚有了存档，请重新选择。';return;
    }
    play(current,normalizeCourierName($('start-name').value));
  };
  addEventListener('keydown',event=>{
    if(!active||!loaded||event.isComposing||event.key!=='Escape')return;
    if(screen.dataset.page==='new-save')slots();
    else if(screen.dataset.page==='save-select')show();
  });
  return {step,ready,fail,show,get active(){return active;}};
}
