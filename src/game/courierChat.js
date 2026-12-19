import {CHAT_LIMIT} from './courierOnline.js';
import './courierChat.css';

export function createCourierChat({send,clearKeys}){
  const $=id=>document.getElementById(id);
  const root=$('room-chat'),openButton=$('chat-open'),panel=$('chat-panel');
  const input=$('chat-input'),log=$('chat-log'),note=$('chat-note');
  const badge=$('chat-unread'),preview=$('chat-preview');
  let unread=0,previewTimer,composing=false;

  function updateInput(){
    const value=input.value.trim(),size=Array.from(value).length;
    $('chat-send').disabled=!size||size>CHAT_LIMIT||composing;
    note.textContent=size>CHAT_LIMIT?'最多 '+CHAT_LIMIT+' 个字，当前 '+size+' 个':
      size>=CHAT_LIMIT-20?size+' / '+CHAT_LIMIT:'回车发送 · Esc 收起 · 离开房间后清空';
  }
  function clearPreview(){
    clearTimeout(previewTimer);
    preview.hidden=true;preview.textContent='';
  }
  function clearUnread(){
    unread=0;badge.hidden=true;badge.textContent='';
    clearPreview();
  }
  function open(){
    if(root.hidden)return;
    clearKeys();clearUnread();
    panel.hidden=false;openButton.hidden=true;
    openButton.setAttribute('aria-expanded','true');
    updateInput();
    log.scrollTop=log.scrollHeight;
    input.focus({preventScroll:true});
  }
  function close(){
    if(root.contains(document.activeElement))document.activeElement.blur();
    composing=false;panel.hidden=true;openButton.hidden=false;
    openButton.setAttribute('aria-expanded','false');
  }
  function reset(){
    close();clearUnread();root.hidden=true;
    log.replaceChildren();input.value='';updateInput();
  }
  function receive({name,text,mine}){
    const atEnd=log.scrollHeight-log.scrollTop-log.clientHeight<12;
    const row=document.createElement('div'),sender=document.createElement('bdi');
    const body=document.createElement('span');
    row.className=mine?'chat-line mine':'chat-line';
    sender.textContent=name;
    body.textContent=text;body.dir='auto';
    row.append(sender,body);log.append(row);
    if(log.childElementCount>80)log.firstElementChild.remove();
    if(!panel.hidden){
      if(mine||atEnd)log.scrollTop=log.scrollHeight;
    }else if(!mine){
      badge.hidden=false;badge.textContent=++unread>99?'99+':String(unread);
      clearPreview();
      preview.textContent=name+'　'+text;
      preview.hidden=false;
      previewTimer=setTimeout(clearPreview,6500);
    }
  }
  function submit(){
    if(root.hidden||panel.hidden||composing||!input.value.trim())return;
    updateInput();
    if($('chat-send').disabled)return;
    if(send(input.value.trim())){input.value='';updateInput();}
    else note.textContent='暂时发不出去，请稍后重试。';
    input.focus({preventScroll:true});
  }
  openButton.onclick=preview.onclick=open;
  $('chat-close').onclick=close;
  $('chat-form').onsubmit=e=>{e.preventDefault();submit();};
  input.oninput=updateInput;
  input.oncompositionstart=()=>{composing=true;updateInput();};
  input.oncompositionend=()=>{composing=false;updateInput();};
  root.addEventListener('focusin',clearKeys);
  root.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(composing||e.isComposing||e.keyCode===229)return;
    if(e.key==='Escape'){e.preventDefault();close();}
    if(e.key==='Enter'&&e.target===input){
      e.preventDefault();
      if(!e.repeat)submit();
    }
  });
  document.addEventListener('pointerdown',e=>{
    if(!panel.hidden&&!root.contains(e.target))close();
  },true);
  return {open,receive,reset,
    get visible(){return !root.hidden;},
    get typing(){return root.contains(document.activeElement);},
    update(visible,count,waiting){
      if(root.hidden===visible){
        if(!visible)close();
        root.hidden=!visible;
      }
      if(!visible)return;
      const label=count+' 人在线';
      if($('chat-count').textContent!==label)$('chat-count').textContent=label;
      root.classList.toggle('waiting',waiting);
    }
  };
}
