import {atlas,flightPlan,forecasts} from '../story/skyRoutes.mjs';
import {upgradeGarden,setScenery} from '../story/courierRun.mjs';
import {atlasPage,services} from './courierAtlas.js';
import {DELIVERY_ROUTES as routes,DELIVERY_ITEMS as items,canBuyDeliveryItem,buyDeliveryItem,selectDeliveryOutfit,wealthProgress} from '../story/delivery.mjs';
import {gear} from '../story/courierRun.mjs';
import {courierRecipient} from './courierIsles.js';

const palette={
  skin:['肤色','#ffebd4','#ffdab6','#e5ae86','#ba7859','#834e43'],
  hair:['发色','#392436','#663948','#c47846','#ebbc77','#f4dcd1','#44577a'],
  eye:['瞳色','#633534','#457871','#4979a4','#885a99','#ca8230'],
  coat:['衣色','#227e79','#823752','#886ba8','#2e5181','#ca6f3d','#647c39'],
};
const choices={style:['发型','短卷','双辫','短发'],face:['脸型','圆脸','窄脸','尖脸'],eyes:['眼型','杏眼','圆眼','凤眼'],hat:['头饰','羽帽','星帽','宝石','礼帽','学士帽','船帽','花帽']};
const categories={goods:['cargo','supply'],fashion:['outfit'],furniture:['house','furniture'],stable:['pegasus','route'],lesson:['courier']};
const collectionGroups=[
  {name:'恬恬商店',types:categories.goods,island:'风铃街市'},
  {name:'绮梦服装店',types:categories.fashion,island:'风铃街市'},
  {name:'橡木家具店',types:categories.furniture,island:'风铃街市'},
  {name:'白羽飞马店',types:categories.stable,island:'风铃街市'},
  {name:'星风飞行学校',types:categories.lesson,island:'学校岛'},
];
const noteFor=id=>({
  pegasus:'送达 4 单后可领养',moon_route:'先领养飞马',aurora_route:'需送达 12 单并解锁月铃',
  house_upgrade:'已扩建到顶级',courier_upgrade:'训练已满级',
}[id]||'已拥有');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const button=(text,key,value='',style='',disabled=false)=>`<button data-do="${key}" data-id="${escape(value)}" class="${style}" ${disabled?'disabled':''}>${text}</button>`;
const title=(text,small)=>`<small>${small}</small><h2 id="panel-title">${text}</h2>`;
export function makePanels({state,onStart,onLook,onClose,onSave,onNext,onQuit,onHome,onExplore,onDepart,getFlight,nearShop}){
  const dialog=document.getElementById('panel'),d=state.delivery;
  let page='',category='goods',pin='market',selected,look,outfit,angle=0,result,shopNote='';
  let onlineSetup=null,useForSaved=false;
  let forecast='cloud';
  function routePicker(){
    return '<div class="wind-chart" role="group" aria-label="选择航线">'+Object.entries(forecasts).map(([id,v])=>
      `<button data-do="forecast" data-id="${id}" aria-pressed="${id===forecast}">
        <span aria-hidden="true">${{breeze:'☀',cloud:'☁',tempest:'ϟ'}[id]}</span>
        <strong>${v.name}</strong><small>${v.info}</small></button>`).join('')+'</div>';
  }
  function show(next,{onOnlineLook}={}){
    if(next==='closet'&&page!=='closet'){
      onlineSetup=onOnlineLook;
      useForSaved=false;
      look={...state.look};outfit=d.outfit;angle=0;
      onLook({look,delivery:{outfit,outfits:d.outfits}},angle);
    }
    if(next==='map')pin=getFlight()?.to||(state.place==='market'?'home':'market');
    if(categories[next]){category=next;shopNote='';next='shop';}
    page=next;
    render();
    if(!dialog.open)dialog.showModal();
  }
  function close(draft=null){
    if(!state.created&&!onlineSetup)return;
    const last=page;
    const finish=onlineSetup;
    onlineSetup=null;
    page='';
    dialog.close();
    onClose(last,draft);
    finish?.(draft);
  }
  function cards(){
    return routePicker()+`<div class="order-grid">${d.orders.map((o,i)=>{
      const plan=flightPlan(state,state.place,o.destination,o,forecast),here=state.place===o.destination;
      const stocked=d.cargoStock[o.cargoId]>0,done=o.status==='delivered';
      return `<article class="order ${o.routeId} ${done?'completed':''}">
        <div class="postmark"><span>0${i+1}</span><span>${routes[o.routeId].name}</span></div>
        <h3>${escape(o.destination)}</h3><p>${courierRecipient(o)} 收 · ${Math.round(plan.distance)} 米</p>
        <div class="cargo">${escape(o.good)}<small>${done?'签收完毕':stocked?'已备货 × '+d.cargoStock[o.cargoId]:'待进货'}</small></div>
        <p class="terms"><b>${plan.timeLimit} 秒</b><b>◈ ${o.reward+d.houseLevel*2} 金币</b></p>
        ${button(done?'已送达':here?'请从其他岛出发':stocked?o.status==='failed'?'重新出发':'接单上马':state.place==='market'?'寻找恬恬':'飞往街市',stocked?'ride':'market',o.id,stocked?'primary':'',done||here)}
      </article>`;
    }).join('')}</div>
    <div class="foot"><span>金环加时，飞行奖金在签收后结算。双击 A 或 D 闪避，靠近收件人按 E 交货。</span>
    ${state.place==='home'?button('结束今天','next','','subtle'):button('群岛航图','map')}</div>`;
  }
  function shop(){
    const cat=categories[category];
    return `
    ${category==='furniture'?'<p>购买家具或扩建后回到小院，进屋按 H 打开装修界面，可切换风格、摆放或收纳已买家具。</p>':''}
    <div class="product-grid">${items.filter(i=>cat.includes(i.type)).map(item=>{
      const id=item.id,available=canBuyDeliveryItem(d,id),afford=state.coins>=item.price;
      const count=d.stock.find(s=>s.itemId===id).remaining;
      const owned=d.outfits.includes(id)||d.furniture.includes(id)||d.routes.includes(item.routeId)||(id==='pegasus'&&d.pegasus);
      const need=d.orders.some(o=>o.cargoId===id&&o.status!=='delivered'&&!d.cargoStock[id]);
      const tier=item.type==='house'?d.houseLevel:item.type==='courier'?d.courierLevel:null;
      const label=owned?'已拥有':tier===3?'已满级':count===0?'明日补货':!available?noteFor(id):('◈ '+item.price+(afford?' 购买':' · 金币不足'));
      return `<article><h3>${item.name} ${need?'<em>订单需要</em>':''}</h3>
        <p>${item.description}</p>
        <div class="terms"><small>${item.type==='cargo'?'背包 × '+d.cargoStock[id]:tier!==null?'等级 '+tier+'/3':item.type==='supply'?'背包 × '+d.supplies:'◈ '+item.price+' 金币'}</small>
        ${button(label,'buy',id,'',!available||!afford)}</div></article>`;
    }).join('')}</div><div class="foot"><span role="status">${shopNote||'航线图从次日接单起生效。每天第一封明信片免费。'}</span>${button('查看订单','orders','','primary')}</div>`;
  }
  function wardrobe(){
    const first=!state.created;
    const rows=Object.entries(choices).map(([key,[label,...options]])=>`<div class="row"><b>${label}</b>
      <div>${options.map((name,i)=>button(name,'set',key+'-'+i,look[key]===i?'active':'')).join('')}</div></div>`);
    const shades=Object.entries(palette).map(([key,[label,...hexes]])=>`<div class="row"><b>${label}</b><div>${hexes.map((hex,i)=>
      `<button class="swatch ${look[key]===hex?'selected':''}" aria-label="${label}${i+1}" data-do="paint" data-id="${key}-${i}" style="--color:${hex}"></button>`).join('')}</div></div>`);
    return `${onlineSetup?title('联机装扮','第一步 · 创建邮差'):title(first?'初次启程':'旅行衣橱','从小镇邮差到世界首富')}
      <div class="turn">${button('↶ 向左转','left')}${button('向右转 ↷','right')}</div>
      <section class="edit">${rows.slice(0,3).join('')}${shades.slice(0,3).join('')}${outfit==='courier'?rows[3]+shades[3]:'<p>专属套装 · '+gear[outfit]+'　头饰与服装成套穿戴。</p>'}</section>
      ${d.outfits.length>1?`<div class="row"><b>套装</b><div>${d.outfits.map(id=>button(gear[id],'wear',id,outfit===id?'active':'')).join('')}</div></div>`:''}
      ${onlineSetup?`<label class="apply-look"><input type="checkbox" id="apply-room-look" ${useForSaved?'checked':''}>继续旧房间时也换成这套装扮</label>
        <div class="foot online-actions">${button('返回主菜单','close')}${button('下一步 · 选择房间','saveLook','','primary')}</div>`:
        `<div class="foot">${button(first?'穿好啦，回到小院':'保存装扮','saveLook','','primary')}</div>`}`;
  }
  function bag(){
    const stock=[['晨风明信片',d.cargoStock.cargo_letter],...items.filter(i=>i.type==='cargo').map(i=>[i.name,d.cargoStock[i.id]]),['风糖补给',d.supplies]];
    const names=d.furniture.map(id=>items.find(i=>i.id===id).name);
    const progress=wealthProgress(d);
    return `<div class="collector-card ${progress.unlocked?'earned':''}">
      <div><strong>世界首富</strong><small>${progress.unlocked?'第 '+progress.day+' 天已达成':'购齐小镇的所有商品，开启首富称号'}</small></div>
      <span class="collection-count">${progress.completed} / ${progress.total}</span>
      ${button('查看收集清单','collection')}
    </div><div class="track collection-track"><i style="width:${progress.completed/progress.total*100}%"></i></div><div class="stock">${stock.map(([name,n])=>`<article>${name}<b>× ${n}</b></article>`).join('')}</div>
      <p>坐骑　${d.pegasus?'白羽飞马':'借用栗色飞马'}　 ·　轻羽训练 ${d.courierLevel}/3　 ·　穿着 ${gear[d.outfit]}</p>
      <p>小屋扩建　${d.houseLevel}/3　 ·　${names.join('、')||'还没有添置新家具'}</p><p>回家进屋按 H 装修；到风铃街市的橡木家具店购买家具及扩建。</p>
      <p>航线　${d.routes.map(id=>routes[id].name).join('、')}</p><div class="foot"><span>累计送达 ${d.delivered} 单　连续成功 ${d.streak} 单</span>${button('群岛航图','map')}</div>`;
  }
  function collection(){
    const progress=wealthProgress(d);
    return title('世界首富',progress.unlocked?'第 '+progress.day+' 天达成 · 永久成就':'小镇收集清单')+
      `<div class="collector-card ${progress.unlocked?'earned':''}"><div><strong>${progress.unlocked?'世界首富已解锁':'从小镇邮差一步步致富'}</strong><small>${progress.unlocked?'新的订单等你签收，继续自由经营吧。':'每种消耗品买过一次，扩建和骑术训练升至三级。'}</small></div><span class="collection-count">${progress.completed} / ${progress.total}</span></div><div class="track collection-track"><i style="width:${progress.completed/progress.total*100}%"></i></div>
      <div class="collection-grid">${collectionGroups.map(group=>`<article><h3>${group.name}</h3><small>${group.island}</small><ul>${progress.items.filter(item=>group.types.includes(item.type)).map(item=>`<li class="${item.complete?'done':''}"><span>${item.complete?'✓':'○'}　${item.name}</span><b>${item.required>1?item.count+' / '+item.required:item.complete?'已收集':'待购入'}</b></li>`).join('')}</ul></article>`).join('')}</div><div class="foot"><span>购买记录永久保留，日常补货不影响收集进度。</span>${button('返回背包','bag','','primary')}</div>`;
  }
  function award(){
    const progress=wealthProgress(d);
    return `<div class="award-seal" aria-hidden="true">♛</div>
      ${title('世界首富','成就达成 · 第 '+progress.day+' 天')}
      <p>从第一封明信片出发，你已经买齐了小镇所有商品，拥有了属于自己的飞马、航线、衣装与温馨的家。</p>
      <p class="collection-count">${progress.completed} / ${progress.total}　全部收集完成</p>
      <p>云海依旧广阔，还有新的订单、旅途与明天。继续经营你的邮差生活吧！</p>
      <div class="foot">${button('查看收集清单','collection')}${button('继续游戏','continue','','primary')}</div>`;
  }
  function render(){
    const x=state.created&&page!=='result'&&page!=='pause'?button('×','close','','dismiss'):'';
    const list=['orders','shop','bag','map','collection'].includes(page);
    let body='';
    if(page==='map')body=atlasPage(state,pin,getFlight(),getFlight()?.order?'':routePicker(),forecast);
    else if(page==='collection')body=collection();
    else if(page==='award')body=award();
    else if(list)body=title({orders:'今日委托',shop:services[category],bag:'随身背包'}[page],`第 ${d.day} 天　 ·　◈ ${state.coins} 金币　 ·　累计送达 ${d.delivered} 单`)+
      (page==='orders'?cards():page==='shop'?shop():bag());
    if(page==='plaza'){
      const level=state.landscape,need=[1,3][level];
      body=title('四季许愿泉','中心广场　·　景观 '+level+' / 2')+
        '<p>完成首单可升级为繁花季，累计送达 3 单解锁雪天。已解锁的景观可以随时切换，所有空岛同步换季。</p>'+
        '<div class="tabs">'+['晴天','繁花季','雪天'].map((name,i)=>button(name,'weather',['sun','bloom','snow'][i],state.scenery===['sun','bloom','snow'][i]?'active':'',level<i)).join('')+'</div>'+
        (level<2?button('升级景观 · 已送 '+d.delivered+' / '+need+' 单','upgrade','','primary',d.delivered<need):'<p>所有景观已解锁。</p>');
    }
    if(page==='closet')body=wardrobe();
    if(page==='next'){
      const missed=d.orders.filter(o=>o.status!=='delivered').length;
      body=title('休息到明早','第 '+d.day+' 天')+`<p>${missed?'还有 '+missed+' 单未送达，过夜后会换成新订单。':'今天的订单全部完成啦。'}已买的货物、家具和金币都会保留。</p>`+
        (Number.isFinite(state.roomMinute)?'<p>在共同小屋确认休息，等待所有在线伙伴也确认后，一起迎接明早。</p>':'')+
        '<div class="foot">'+button('再等等','close')+button(Number.isFinite(state.roomMinute)?'确认一起休息':'睡到明天','sleep','','primary')+'</div>';
    }
    if(page==='pause')body=title('暂歇片刻',getFlight()?.order?'计时已暂停':'自由旅行')+
      '<p>W 前进，S 悬停，A / D 转向，双击向侧面闪避。空格升高，Q 俯冲蓄速，Shift 冲刺，按住 F 辅助导航。</p><p>白云可以穿过。雷暴核心会损坏包裹，沿发光环擦过外围能赚取奖金。靠近宝岛或商人时按 E 停靠。同行 1.5 秒可获补给，配送时还能获得护盾。</p><div class="foot">'+button(getFlight()?.order?'放弃并退货':'返回出发岛','quit')+button('继续骑行','close','','primary')+'</div>';
    if(page==='air-stop'){
      const trade=getFlight()?.stop?.kind==='merchant';
      body=title(trade?'气球商人':'隐秘宝岛','空中停靠 · 配送计时暂停')+
        (trade?`<p>用 2 金币回满冲刺能量${getFlight().order?'，修补 1 点邮包耐久':''}。现有 ${state.coins} 金币。</p>`:'<p>树下藏着一只宝箱。取出里面的宝藏，抵达目的地可多领 6 金币。</p>')+
        '<div class="foot">'+button('继续飞行','close')+button(trade?'购买补给':'打开宝箱','claim','','primary',trade&&state.coins<2)+'</div>';
    }
    if(page==='result'){
      const {ride,receipt,who,line}=result;
      body=title(receipt.success?who+' 已签收':({damaged:'包裹损坏了',late:'超出送达时间',quit:'已取消本次配送'})[ride.finished],escape(ride.order.destination)+'　·　'+escape(ride.order.good))+
      (receipt.success?`<p>“${line}”</p><p class="pay">◈ +${receipt.reward} 金币</p>${receipt.bonus?`<p>含飞行奖金 ${receipt.bonus} 金币${ride.recovered?'，遗失包裹已转交':''}。</p>`:''}<p>收集 ${receipt.stamps} 枚邮戳，剩余 ${ride.remaining.toFixed(1)} 秒。</p>`:
      '<p>货物已退回背包，可以免费重试。按住 W 前进，按 Shift 冲刺，空格升高避开雷云。</p>')+
      '<div class="foot">'+(receipt.success?button('岛上逛逛','explore'):button('再试一次','ride',ride.order.id))+button(receipt.success?'飞回小院':'返回出发岛','home','','primary')+'</div>';
    }
    dialog.className=page+(list?' wide':'');
    dialog.innerHTML=x+body;
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();if(page!=='result')close();});
  dialog.addEventListener('change',e=>{
    if(e.target.id==='apply-room-look')useForSaved=e.target.checked;
  });
  dialog.addEventListener('click',e=>{
    const el=e.target.closest('button');
    if(!el||el.disabled)return;
    const {do:cmd,id}=el.dataset;
    if(cmd==='close'||cmd==='continue')return close();
    if(cmd==='claim'&&page==='air-stop')return close(true);
    if(cmd==='forecast'&&Object.hasOwn(forecasts,id)){forecast=id;render();return;}
    if(['orders','map','next','bag','collection'].includes(cmd))return show(cmd);
    if(cmd==='market'){
      if(state.place==='market'){close();nearShop();return;}
      show('map');pin='market';render();return;
    }
    if(cmd==='pin'){pin=id;render();return;}
    if(cmd==='depart'){close();onDepart(id,forecast);return;}
    if(cmd==='weather'||cmd==='upgrade'){
      if(cmd==='weather'?setScenery(state,id):upgradeGarden(state)){onSave();render();}
      return;
    }
    if(cmd==='ride'){selected=id;close();onStart(selected,forecast);return;}
    if(cmd==='buy'){
      const hadAchievement=wealthProgress(d).unlocked;
      if(page==='shop'&&categories[category].includes(items.find(i=>i.id===id)?.type)&&buyDeliveryItem(d,state,id)){
        shopNote='已购入'+items.find(i=>i.id===id).name+(['moon_route','aurora_route'].includes(id)?'，明天就有新航线。':id.startsWith('outfit')?'，在衣橱里可以换上。':'。');
        onSave();
        if(!hadAchievement&&wealthProgress(d).unlocked)show('award');
        else render();
      }
      return;
    }
    if(cmd==='sleep'&&state.place==='home'){close();onNext();return;}
    if(cmd==='quit'){close();onQuit();return;}
    if(cmd==='home'){close();onHome();return;}
    if(cmd==='explore'){close();onExplore();return;}
    if(cmd==='saveLook'){
      if(onlineSetup)return close({look,useForSaved});
      state.look=look;
      selectDeliveryOutfit(d,outfit);
      state.created=true;
      onSave();close();return;
    }
    const [key,i]=id.split('-');
    if(cmd==='set'||cmd==='paint'){
      look[key]=cmd==='set'?Number(i):palette[key][1+Number(i)];
      if(key==='coat'||key==='hat')outfit='courier';
    }else if(cmd==='wear')outfit=id;
    else if(cmd==='left'||cmd==='right')angle+=cmd==='left'?-Math.PI/4:Math.PI/4;
    else return;
    onLook({look,delivery:{outfit,outfits:d.outfits}},angle);render();
  });
  return {show,close,get page(){return page;},result(value){result=value;show('result');}};
}
