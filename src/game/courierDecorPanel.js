import {DECOR_THEMES,DECOR_FURNITURE,setDecorTheme,setFurnitureOption} from '../story/courierDecor.mjs';
import {DELIVERY_ITEMS} from '../story/delivery.mjs';
import './courierDecorPanel.css';

const expansionNames = ['包裹分拣间','温馨茶歇角','星图观测区'];
const catalog = new Map(DELIVERY_ITEMS.map(item=>[item.id,item]));
const swatch = color=>`<span class="decor-swatch" style="--swatch:${color}" aria-hidden="true"></span>`;

function themeCard(theme){
  return `<button type="button" class="decor-theme" data-decor-action="theme" data-theme="${theme.id}" aria-pressed="false"
    title="${theme.description||theme.name}">
    <span class="decor-theme-colors">${theme.swatches.map(swatch).join('')}</span>
    <span class="decor-theme-label">${theme.name}</span>
    <span class="decor-theme-selected" aria-hidden="true">✓</span>
  </button>`;
}

function furnitureCard(item){
  const product=catalog.get(item.id);
  return `<article class="decor-item" data-decor-card="${item.id}">
    <div class="decor-item-head">
      <div>
        <h3>${item.name}</h3>
        <small class="decor-item-status"></small>
      </div>
      <div class="decor-item-actions">
        <button type="button" class="decor-drag-handle" data-decor-drag="${item.id}" aria-label="拖动${item.name}到房间">⠿ 拖放</button>
        <button type="button" class="decor-place-button" data-decor-action="placed" data-item="${item.id}" data-value="false"></button>
      </div>
      <span class="decor-price" hidden>◈ ${product.price} 金币</span>
    </div>
    <div class="decor-item-options">
      <div class="decor-option-row">
        <span>位置</span>
        <div class="decor-option-buttons">${item.slots.map((slot,i)=>
          `<button type="button" data-decor-action="slot" data-item="${item.id}" data-value="${i}" aria-pressed="false">${slot}</button>`
        ).join('')}</div>
      </div>
      <div class="decor-option-row">
        <span>配色</span>
        <div class="decor-option-buttons decor-style-buttons">${item.styles.map((style,i)=>
          `<button type="button" data-decor-action="style" data-item="${item.id}" data-value="${i}" aria-pressed="false">
            ${swatch(item.swatches[i])}<span>${style}</span>
          </button>`
        ).join('')}</div>
      </div>
    </div>
  </article>`;
}

export function createDecorPanel({state,onChange,onClose,onShop,onView,onPick,onDragStart,onDragMove,onDragRotate,onDragHide,onDrop,onDragEnd,canApplyFurnitureOption}){
  const panel=document.createElement('dialog');
  panel.id='courier-decor-panel';
  panel.className='courier-decor-panel';
  panel.setAttribute('aria-labelledby','decor-title');
  panel.innerHTML=`
    <header class="decor-panel-head">
      <div>
        <span class="decor-kicker">云上小院 · 家居布置</span>
        <h2 id="decor-title">装修小屋</h2>
      </div>
      <span class="decor-wallet"></span>
    </header>
    <div class="decor-scroll">
      <div class="decor-preview-bar">
        <span><i aria-hidden="true"></i> 实时房间预览</span>
        <div class="decor-view-buttons">
          <button type="button" data-decor-action="view" data-value="-1" aria-label="向左旋转房间">↶ 左转</button>
          <button type="button" data-decor-action="view" data-value="1" aria-label="向右旋转房间">右转 ↷</button>
        </div>
      </div>
      <section class="decor-section" aria-labelledby="decor-themes-title">
        <div class="decor-section-heading">
          <h3 id="decor-themes-title">整体风格</h3>
          <span class="decor-free">免费切换</span>
        </div>
        <div class="decor-themes">${DECOR_THEMES.map(themeCard).join('')}</div>
        <p class="decor-theme-description" aria-live="polite"></p>
      </section>
      <section class="decor-section" aria-labelledby="decor-furniture-title">
        <div class="decor-section-heading">
          <h3 id="decor-furniture-title">家具背包</h3>
          <span class="decor-owned-count"></span>
        </div>
        <p class="decor-drag-help">拖入房间即可摆放，拖回背包即可收纳。拖动时按 R 旋转。</p>
        <div class="decor-furniture-list">${DECOR_FURNITURE.map(furnitureCard).join('')}</div>
      </section>
      <section class="decor-expansion">
        <div class="decor-section-heading"><h3>房屋扩建</h3><strong class="decor-level"></strong></div>
        <div class="decor-level-track" aria-label="扩建进度">${expansionNames.map(name=>`<span title="${name}"></span>`).join('')}</div>
        <p class="decor-next-space"></p>
      </section>
    </div>
    <footer class="decor-panel-footer">
      <p class="decor-shop-guide">在风铃街市 · 橡木家具店购买家具和扩建服务。</p>
      <p class="decor-drag-status" aria-live="polite" hidden></p>
      <div>
        <button type="button" id="decor-shop" data-decor-action="shop">寻找家具店</button>
        <button type="button" id="decor-close" data-decor-action="close" class="primary">完成装修</button>
      </div>
    </footer>`;
  document.body.append(panel);
  const dragLabel=document.createElement('div');
  dragLabel.className='decor-drag-label';dragLabel.hidden=true;document.body.append(dragLabel);
  let dragging=null;

  const $=selector=>panel.querySelector(selector);
  const $$=selector=>panel.querySelectorAll(selector);
  function render(){
    const decor=state.decor;
    const delivery=state.delivery;
    $('.decor-wallet').textContent='◈ '+state.coins+' 金币';
    for(const button of $$('[data-decor-action="theme"]')){
      button.setAttribute('aria-pressed',String(button.dataset.theme===decor.theme));
    }
    const current=DECOR_THEMES.find(theme=>theme.id===decor.theme);
    $('.decor-theme-description').textContent=current?.description||'所选风格会立即应用到房间。';
    let ownedCount=0;
    for(const item of DECOR_FURNITURE){
      const card=$(`[data-decor-card="${item.id}"]`);
      const owned=delivery.furniture.includes(item.id);
      if(owned)ownedCount++;
      const setting=decor.furniture[item.id];
      const placed=owned&&setting.placed;
      card.classList.toggle('is-unowned',!owned);
      card.querySelector('.decor-item-status').textContent=owned?(placed?(setting.position?'已自由摆放':'已摆放'):'已收纳'):'尚未购买';
      card.querySelector('.decor-drag-handle').hidden=!owned;
      card.querySelector('.decor-item-actions').hidden=!owned;
      const toggle=card.querySelector('[data-decor-action="placed"]');
      toggle.hidden=!owned;
      toggle.textContent=placed?'收纳':'摆出';
      toggle.dataset.value=String(!placed);
      toggle.setAttribute('aria-pressed',String(placed));
      card.querySelector('.decor-price').hidden=owned;
      card.querySelector('.decor-item-options').hidden=!placed;
      for(const button of card.querySelectorAll('[data-decor-action="slot"],[data-decor-action="style"]')){
        const selected=Number(button.dataset.value)===setting[button.dataset.decorAction]&&
          (button.dataset.decorAction!=='slot'||!setting.position);
        button.setAttribute('aria-pressed',String(selected));
      }
    }
    $('.decor-owned-count').textContent=ownedCount+' / '+DECOR_FURNITURE.length+' 件';
    const level=delivery.houseLevel;
    $('.decor-level').textContent='Lv. '+level+' / 3';
    $$('.decor-level-track span').forEach((el,i)=>el.classList.toggle('completed',i<level));
    const expansionPrice=catalog.get('house_upgrade').price;
    $('.decor-next-space').textContent=level>=3?'房屋已扩建完成 · 已开放全部区域。':
      '下一级 · '+expansionNames[level]+' · '+expansionPrice+' 金币';
  }
  function status(message){
    const notice=$('.decor-drag-status');
    notice.hidden=!message;
    notice.textContent=message;
  }
  function inBackpack(x,y){
    const rect=panel.getBoundingClientRect();
    return x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom;
  }
  function endDrag(){
    if(!dragging)return;
    dragging=null;
    dragLabel.hidden=true;
    panel.classList.remove('decor-dragging','decor-drop-back');
    onDragEnd?.();
  }
  function dragAt(x,y){
    if(!dragging)return;
    dragging.x=x;dragging.y=y;
    const overBag=inBackpack(x,y);
    panel.classList.toggle('decor-drop-back',overBag&&dragging.fromRoom);
    const preview=overBag?(onDragHide?.(),null):onDragMove?.(x,y);
    dragLabel.dataset.valid=String(!!preview?.valid||overBag&&dragging.fromRoom);
    dragLabel.textContent=dragging.name+' · '+(overBag?(dragging.fromRoom?'松手收回背包':'拖向房间'):
      preview?.valid?'松手摆放 · R 旋转':'这里不能摆放');
    dragLabel.hidden=false;
    dragLabel.style.left=Math.max(4,Math.min(innerWidth-196,x+14))+'px';
    dragLabel.style.top=Math.max(4,Math.min(innerHeight-50,y+13))+'px';
  }
  function beginPointer(event,id,fromRoom){
    if(!id||!state.delivery.furniture.includes(id)||!onDragStart?.(id))return;
    event.preventDefault();
    dragging={id,name:catalog.get(id).name,fromRoom,pointerId:event.pointerId,x:event.clientX,y:event.clientY,
      startX:event.clientX,startY:event.clientY,moved:false};
    panel.classList.add('decor-dragging');
    status('');
    event.target.setPointerCapture?.(event.pointerId);
    dragAt(event.clientX,event.clientY);
  }
  window.addEventListener('pointerdown',event=>{
    if(!panel.open||dragging||event.button!==0)return;
    const handle=event.target.closest?.('[data-decor-drag]');
    if(handle&&!handle.hidden&&!handle.disabled)beginPointer(event,handle.dataset.decorDrag,false);
    else if(event.target.closest?.('.decor-item-head')&&!event.target.closest('button')){
      beginPointer(event,event.target.closest('[data-decor-card]')?.dataset.decorCard,false);
    }
    else if(event.target.matches?.('#island canvas')){
      beginPointer(event,onPick?.(event.clientX,event.clientY),true);
    }
  },true);
  window.addEventListener('pointermove',event=>{
    if(!dragging||event.pointerId!==dragging.pointerId)return;
    if(Math.hypot(event.clientX-dragging.startX,event.clientY-dragging.startY)>5)dragging.moved=true;
    dragAt(event.clientX,event.clientY);
  },true);
  window.addEventListener('pointerup',event=>{
    if(!dragging||event.pointerId!==dragging.pointerId)return;
    const drag=dragging;
    if(drag.moved){
      if(inBackpack(event.clientX,event.clientY)){
        if(drag.fromRoom&&setFurnitureOption(state,drag.id,'placed',false)){
          onChange?.();render();status('已收回 '+drag.name);
        }
      }else if(onDrop?.(event.clientX,event.clientY)){
        onChange?.();render();status('已摆放 '+drag.name);
      }else status('该位置有遮挡或超出了房间，请换一处地面。');
    }
    endDrag();
  },true);
  window.addEventListener('pointercancel',endDrag);
  window.addEventListener('keydown',event=>{
    if(!panel.open)return;
    if(event.code==='Escape'){
      event.preventDefault();
      if(dragging)endDrag();else close();
    }else if(dragging&&event.code==='KeyR'&&!event.repeat){
      event.preventDefault();
      onDragRotate?.();
      dragAt(dragging.x,dragging.y);
    }
  });
  function close(){
    if(!panel.open)return;
    endDrag();
    panel.close();
    onClose?.();
  }
  panel.addEventListener('cancel',event=>{
    event.preventDefault();
    close();
  });
  panel.addEventListener('click',event=>{
    const button=event.target.closest('[data-decor-action]');
    if(!button||button.disabled)return;
    const {decorAction:action,theme,item,value}=button.dataset;
    if(action==='view'){onView?.(Number(value));return;}
    if(action==='close'){close();return;}
    if(action==='shop'){close();onShop?.();return;}
    const option=action==='placed'?value==='true':Number(value);
    if(action!=='theme'&&canApplyFurnitureOption?.(item,action,option)===false){
      status('这个位置已经没有足够空间，请将家具拖到其他位置。');
      return;
    }
    const changed=action==='theme'?setDecorTheme(state,theme):setFurnitureOption(state,item,action,option);
    if(changed){onChange?.();render();status('');}
  });
  return {
    refresh:render,
    open(){
      render();
      if(panel.open)return;
      panel.show();
      status('');
      $('.decor-scroll').scrollTop=0;
    },
    close,
    get active(){return panel.open;}
  };
}
