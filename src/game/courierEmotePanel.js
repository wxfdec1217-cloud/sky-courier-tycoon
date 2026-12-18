import {EMOTES} from './courierEmotes.js';
import './courierEmotePanel.css';

export function createEmotePanel({onPlay,onClose,notify=()=>{}}){
  const panel=document.createElement('dialog');
  panel.id='courier-emote-panel';
  panel.className='courier-emote-panel';
  panel.setAttribute('aria-labelledby','emote-title');
  panel.innerHTML=`
    <div class="emote-heading">
      <div><div class="emote-kicker">邮差日常</div><h2 id="emote-title">人物动作</h2></div>
      <button type="button" id="emote-close" class="emote-x" aria-label="关闭人物动作">×</button>
    </div>
    <p class="emote-intro">选择一个动作和朋友互动。开始移动时会自动恢复站立，联机好友也能看到你的动作。</p>
    <div class="emote-choices">
      ${EMOTES.map(emote=>`<button type="button" class="emote-choice" data-emote-id="${emote.id}">
        <span class="emote-symbol" aria-hidden="true">${emote.symbol}</span>
        <span><strong>${emote.name}</strong><small>${emote.description}</small></span>
      </button>`).join('')}
    </div>
    <button type="button" id="emote-cancel">停止当前动作</button>
  `;
  document.body.append(panel);
  function open(){if(!panel.open)panel.showModal();}
  function close(){
    if(!panel.open)return;
    panel.close();
    onClose?.();
  }
  function play(id){
    close();
    if(onPlay?.(id)===false)notify('请在地面或房间里使用动作。');
  }
  panel.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button||!panel.contains(button))return;
    if(button.id==='emote-close')close();
    else if(button.id==='emote-cancel')play(null);
    else if(button.dataset.emoteId)play(button.dataset.emoteId);
  });
  panel.addEventListener('cancel',event=>{event.preventDefault();close();});
  panel.addEventListener('keydown',event=>{
    if(event.code==='KeyG'){event.preventDefault();close();}
  });
  return {open,close,get active(){return panel.open;}};
}
