import {flightPlan} from '../story/skyRoutes.mjs';
import {upgradeGarden,setScenery} from '../story/courierRun.mjs';
import {atlasPage,services} from './courierAtlas.js';
import {plantBeds,choosePet,petName,petItems,YARD_SLOTS,setExterior,DELIVERY_ROUTES as routes,DELIVERY_ITEMS as items,canBuyDeliveryItem,buyDeliveryItem,selectDeliveryOutfit,wealthProgress} from '../story/delivery.mjs';
import {gear} from '../story/courierRun.mjs';
import {courierRecipient} from './courierIsles.js';
import {claimFair,fairOn,todayRecord} from '../story/courierFestival.mjs';
import {fairPanel} from './courierAlmanac.js';

const palette={
  skin:['肤色','#ffebd4','#ffdab6','#e5ae86','#ba7859','#834e43'],
  hair:['发色','#392436','#663948','#c47846','#ebbc77','#f4dcd1','#44577a'],
  eye:['瞳色','#633534','#457871','#4979a4','#885a99','#ca8230'],
  coat:['衣色','#227e79','#823752','#886ba8','#2e5181','#ca6f3d','#647c39'],
};
const choices={style:['发型','短卷','双辫','短发'],face:['脸型','圆脸','窄脸','尖脸'],eyes:['眼型','杏眼','圆眼','凤眼'],hat:['头饰','羽帽','星帽','宝石','礼帽','学士帽','船帽','花帽']};
const categories={goods:['cargo','supply'],fashion:['outfit'],furniture:['house','furniture'],stable:['pegasus','route'],lesson:['courier']};
const collectionGroups=[
  {name:'恬恬商店',types:[...categories.goods,'pet'],island:'风铃街市'},
  {name:'绮梦服装店',types:categories.fashion,island:'风铃街市'},
  {name:'橡木家具店',types:[...categories.furniture,'yard'],island:'风铃街市'},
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
export function makePanels({state,onStart,onLook,onYard,onEndPreview,onClose,onSave,onNext,onQuit,onHome,onExplore,onDepart,getFlight,nearShop}){
  const dialog=document.getElementById('panel'),d=state.delivery;
  let page='',category='goods',pin='market',look,outfit,angle=0,result,shopNote='';
  let onlineSetup=null,useForSaved=false;
  const showroom=()=>['yard','estate','fitting','pet-shop','pets'].includes(page);
  const originals={house:'蘑菇屋',fence:'原木围栏',mail:'木制信箱',garden:'自然草坪'};
  let slot='house',selected='';
  function show(next,{onOnlineLook}={}){
    if(showroom())onEndPreview();
    if(next==='yard'||next==='estate'||next==='fashion'){
      angle=0;slot='house';shopNote='';
      if(next==='fashion'){next='fitting';selected='outfit_bloom';}
      else selected=next==='yard'?d.yard.equipped.house:'house_pine';
    }
    if(next==='pet-shop'||next==='pets'){
      angle=0;shopNote='';selected=d.pet||petItems[0].id;
    }
    if(next==='closet'&&page!=='closet'){
      onlineSetup=onOnlineLook;
      useForSaved=false;
      look={...state.look};outfit=d.outfit;angle=0;
      onLook({look,delivery:{outfit,outfits:d.outfits}},angle);
    }
    if(next==='map')pin=state.place==='market'?'home':'market';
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
    return `<div class="order-grid">${d.orders.map((o,i)=>{
      const plan=flightPlan(state,state.place,o.destination,o),here=state.place===o.destination;
      const stocked=d.cargoStock[o.cargoId]>0,done=o.status==='delivered';
      return `<article class="order ${o.routeId} ${done?'completed':''}">
        <div class="postmark"><span>0${i+1}</span><span>${routes[o.routeId].name}</span></div>
        <h3>${escape(o.destination)}</h3><p>${courierRecipient(o)} 收 · ${Math.round(plan.distance)} 米</p>
        <div class="cargo">${escape(o.good)}<small>${done?'签收完毕':stocked?'已备货 × '+d.cargoStock[o.cargoId]:'待进货'}</small></div>
        <p class="terms"><b>${plan.timeLimit} 秒</b><b>◈ ${o.reward+d.houseLevel*2} 金币</b></p>
        ${button(done?'已送达':here?'请从其他岛出发':stocked?o.status==='failed'?'重新出发':'接单上马':state.place==='market'?'寻找恬恬':'飞往街市',stocked?'ride':'market',o.id,stocked?'primary':'',done||here)}
      </article>`;
    }).join('')}</div>
    <div class="foot"><span>起飞后自动前进。A / D 横移，双击闪避。穿过金环可加时，靠近收件人按 E 交货。</span>
    ${state.place==='home'?button('结束今天','next','','subtle'):button('群岛航图','map')}</div>`;
  }
  function shop(){
    const cat=categories[category];
    return `
    ${category==='goods'?'<div class="store-entry"><b>宠物小屋</b>　小猫、小狗与小兔 '+button('挑选伙伴 ›','pet-shop','','primary')+'</div>':''}
    ${category==='furniture'?'<div class="store-entry"><b>住宅与庭院</b>　从松木山居到星月城堡 '+button('看房、种花与装饰 ›','estate','','primary')+'</div><p>在家按 H 更换庭院外观，进屋按 H 摆放家具。扩建单独提升室内等级。</p>':''}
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
  function displayItems(){
    if(page==='fitting')return items.filter(i=>i.type==='outfit');
    const tab=plantBeds[slot]?'plant':slot;
    return [{id:'',name:tab==='plant'?'留空':originals[slot],description:'小岛原有的模样，随时可以免费换回。'},
      ...items.filter(i=>i.slot===tab)];
  }
  function petRoom(){
    const market=page==='pet-shop',item=petItems.find(i=>i.id===selected);
    const owned=d.pets.includes(selected),active=d.pet===selected;
    onYard({pet:selected},'pet',angle);
    const label=owned?active?'保存名字':'带回小窝':market?state.coins<item.price?'还差 '+(item.price-state.coins)+' 金币':'买下伙伴 · '+item.price+' 金币':'前往街市';
    return title(market?'恬恬的宠物小屋':'我的小伙伴','◈ '+state.coins+' 金币')+
      '<div class="turn">'+button('↶ 左转','rotate','left')+button('右转 ↷','rotate','right')+'</div>'+
      '<div class="estate-grid">'+petItems.map(i=>button('<b>'+i.name+'</b><small>'+(i.id===d.pet?'陪伴中':d.pets.includes(i.id)?'已拥有':'◈ '+i.price+' 金币')+'</small>','try',i.id,i.id===selected?'active':'')).join('')+'</div>'+
      '<div class="estate-info"><strong>'+item.name+'</strong><p>'+item.description+'</p></div>'+
      (market||owned?'<label class="pet-name">伙伴名字<input id="pet-name" maxlength="10" placeholder="'+item.name+'" value="'+escape(d.petNames[selected]||'')+'"></label>':'')+
      '<p role="status">'+(shopNote||(owned||market?'一次带一只回家。你出门送货时，它会在床边的小窝里等你。':'在风铃街市的恬恬商店购买。'))+'</p>'+
      '<div class="foot">'+(market?button('返回商店','back-goods'):button('关闭','close'))+button(label,market||owned?'pick-pet':'market',selected,'primary',market&&!owned&&state.coins<item.price)+'</div>';
  }
  function displayRoom(){
    const clothes=page==='fitting',home=page==='yard',options=displayItems();
    const owned=id=>!id||(clothes?d.outfits:d.yard.owned).includes(id);
    const current=clothes?d.outfit:d.yard.equipped[slot];
    const item=options.find(i=>i.id===selected);
    if(clothes)onLook({look:state.look,delivery:{outfit:selected,outfits:[selected]}},angle);
    else onYard({...d.yard.equipped,[slot]:selected},slot,angle);
    const missing=item.price-state.coins;
    const action=current===selected?'使用中':owned(selected)?(plantBeds[slot]?(selected?'种下'+item.name:'移除植物'):'换上'+item.name):home?'去风铃街市购买':missing>0?'还差 '+missing+' 金币':(plantBeds[slot]?'购买并种下 · ':'购买并换上 · ')+item.price+' 金币';
    return title(clothes?'绮梦服装店':'住宅与庭院',(home?'我的小岛':clothes?'风铃街市':'橡木家具店')+'　 ·　◈ '+state.coins+' 金币')+
      '<div class="turn">'+button('↶ 向左转','rotate','left')+button('正面','rotate','reset')+button('向右转 ↷','rotate','right')+'</div>'+
      (clothes?'':'<div class="estate-tabs">'+Object.entries(YARD_SLOTS).map(([k,name])=>button(name,'section',k,k===(plantBeds[slot]?'plant':slot)?'active':'')).join('')+'</div>')+
      (!clothes&&plantBeds[slot]?'<div class="estate-tabs beds">'+Object.entries(plantBeds).map(([k,name])=>button(name,'section',k,k===slot?'active':'')).join('')+'</div>':'')+
      '<div class="estate-grid">'+options.map(({id,name,price,coat})=>{
        const status=current===id?'使用中':owned(id)?'已拥有':'◈ '+price+' 金币';
        const color=coat||({house_pine:'#34745d',house_star:'#364a79',house_rose:'#b9536d'})[id]||(id.endsWith('star')?'#364a79':id?'#b9536d':'#ab7842');
        return button('<b style="--accent:'+color+'">'+name+'</b><small>'+status+'</small>','try',id,id===selected?'active':'');
      }).join('')+'</div><div class="estate-info"><strong>'+item.name+'</strong><p>'+item.description+'</p></div>'+
      '<p role="status">'+(shopNote||(home&&!owned(selected)?'在风铃街市的橡木家具店解锁，买过就能随时换。':missing>0&&!owned(selected)?'送货赚够金币再来，试穿和看房都免费。':clothes?'购买后可在衣橱里自由搭换。':plantBeds[slot]?'买一次就能在三个位置反复种植，选择留空可移除。':slot==='house'?'更换外观会保留室内的扩建等级和家具布局。':'买过的款式可在自家庭院按 H 自由搭配。'))+'</p>'+
      '<div class="foot">'+(page==='estate'?button('室内家具','indoors'):button('返回','close'))+button(action,home&&!owned(selected)?'market':'apply-item',selected,'primary',current===selected||(!home&&!owned(selected)&&missing>0))+'</div>';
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
      <p>宠物　${d.pet?escape(petName(d)):'未购买'}　${button('查看伙伴','pets')}</p>
      <p>小屋扩建　${d.houseLevel}/3　 ·　${names.join('、')||'还没有添置新家具'}</p><p>庭院已收集 ${d.yard.owned.length} 款。到风铃街市的橡木家具店购买，回家按 H 换外观，进屋按 H 摆家具。</p>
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
    if(page==='pet-shop'||page==='pets')body=petRoom();
    else if(showroom())body=displayRoom();
    else if(page==='map')body=atlasPage(state,pin);
    else if(page==='calendar'||page==='fair')body=fairPanel(state,page==='fair');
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
        (fairOn(d.day)&&!todayRecord(state).claimed?'<p>今晚休息后，今天的'+fairOn(d.day).name+'会结束，未领取的奖励不会保留。</p>':'')+
        (fairOn(d.day+1)?'<p>明日活动 · '+fairOn(d.day+1).name+'。'+fairOn(d.day+1).task+'</p>':'')+
        (Number.isFinite(state.roomMinute)?'<p>在共同小屋确认休息，等待所有在线伙伴也确认后，一起迎接明早。</p>':'')+
        '<div class="foot">'+button('再等等','close')+button(Number.isFinite(state.roomMinute)?'确认一起休息':'睡到明天','sleep','','primary')+'</div>';
    }
    if(page==='pause')body=title('暂歇片刻',getFlight()?.order?'计时已暂停':'自由旅行')+
      '<p>飞马自动向前，镜头和目的地固定。按 A / D 左右移动，双击同一方向键闪避雷云。</p><p>W 加速，S 减速，Shift 冲刺。空格和 Q 可小幅升降，雷云需要从侧面绕开。</p><p>穿过金环可加时。与好友同行 1.5 秒可获补给，配送时还能获得护盾。</p><div class="foot">'+button(getFlight()?.order?'放弃并退货':'返回出发岛','quit')+button('继续骑行','close','','primary')+'</div>';
    if(page==='result'){
      const {ride,receipt,who,line}=result;
      body=title(receipt.success?who+' 已签收':({damaged:'包裹损坏了',late:'超出送达时间',quit:'已取消本次配送'})[ride.finished],escape(ride.order.destination)+'　·　'+escape(ride.order.good))+
      (receipt.success?`<p>“${line}”</p><p class="pay">◈ +${receipt.reward} 金币</p>${receipt.bonus?`<p>含飞行奖金 ${receipt.bonus} 金币${ride.recovered?'，遗失包裹已转交':''}。</p>`:''}<p>收集 ${receipt.stamps} 枚邮戳，剩余 ${ride.remaining.toFixed(1)} 秒。</p>`:
      '<p>货物已退回背包，可以免费重试。看到雷云时双击 A 或 D 向左右闪避，穿过金环可加时。</p>')+
      '<div class="foot">'+(receipt.success?button('岛上逛逛','explore'):button('再试一次','ride',ride.order.id))+button(receipt.success?'飞回小院':'返回出发岛','home','','primary')+'</div>';
    }
    const previousName=dialog.querySelector('#pet-name');
    const keepName=previousName&&previousName.dataset.pet===selected;
    dialog.className=showroom()?'closet showroom '+page:page+(list?' wide':'');
    dialog.innerHTML=x+body;
    const nameInput=dialog.querySelector('#pet-name');
    if(nameInput){
      nameInput.dataset.pet=selected;
      if(keepName)nameInput.value=previousName.value;
    }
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
    if(cmd==='pet-shop'&&page==='shop'&&category==='goods')return show('pet-shop');
    if(cmd==='pets'&&page==='bag')return show('pets');
    if(page==='pets'||page==='pet-shop'){
      if(cmd==='back-goods'&&page==='pet-shop')return show('goods');
      if(cmd==='try'&&petItems.some(i=>i.id===id)){selected=id;shopNote='';return render();}
      if(cmd==='pick-pet'&&selected===id){
        const had=wealthProgress(d).unlocked;
        if(!d.pets.includes(id)&&(page!=='pet-shop'||!buyDeliveryItem(d,state,id)))return;
        choosePet(d,id,dialog.querySelector('#pet-name')?.value);
        dialog.querySelector('#pet-name').value=d.petNames[id];
        shopNote=escape(petName(d))+' 的小窝已安置在床边。';
        onSave();
        if(!had&&wealthProgress(d).unlocked)return show('award');
        return render();
      }
    }
    if(cmd==='estate'&&page==='shop'&&category==='furniture')return show('estate');
    if(showroom()&&cmd!=='market'){
      if(cmd==='indoors'&&page==='estate')return show('furniture');
      if(cmd==='section'&&(Object.hasOwn(YARD_SLOTS,id)||Object.hasOwn(plantBeds,id))){
        slot=id;selected=d.yard.equipped[slot];angle=0;shopNote='';
      }else if(cmd==='try'&&displayItems().some(i=>i.id===id)){
        selected=id;shopNote='';
      }else if(cmd==='rotate'){
        angle=id==='reset'?(page==='fitting'?-.08:slot==='mail'?-.45:-.245):angle+(id==='left'?-1:1)*Math.PI/6;
      }else if(cmd==='apply-item'&&id===selected){
        const item=displayItems().find(i=>i.id===id);
        if(!item)return;
        const had=wealthProgress(d).unlocked,clothes=page==='fitting';
        if(id&&!(clothes?d.outfits:d.yard.owned).includes(id)){
          if(page==='yard'||!buyDeliveryItem(d,state,id))return;
        }
        if(clothes)selectDeliveryOutfit(d,id);
        else if(!setExterior(d,slot,id))return;
        shopNote=plantBeds[slot]?plantBeds[slot]+(id?'种下了'+item.name:'已清空')+'。':'已换上'+item.name+'。';
        onSave();
        if(!had&&wealthProgress(d).unlocked)return show('award');
      }else return;
      return render();
    }
    if(cmd==='claim-fair'&&page==='fair'){
      if(claimFair(state)){onSave();render();}
      return;
    }
    if(cmd==='to-fair'){
      show('map');pin='plaza';render();return;
    }
    if(['orders','map','next','bag','collection'].includes(cmd))return show(cmd);
    if(cmd==='market'){
      if(state.place==='market'){close();nearShop();return;}
      show('map');pin='market';render();return;
    }
    if(cmd==='pin'){pin=id;render();return;}
    if(cmd==='depart'){close();onDepart(id);return;}
    if(cmd==='weather'||cmd==='upgrade'){
      if(cmd==='weather'?setScenery(state,id):upgradeGarden(state)){onSave();render();}
      return;
    }
    if(cmd==='ride'){close();onStart(id);return;}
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
  return {show,close,refresh(){if(showroom()||page==='collection')render();},get page(){return page;},result(value){result=value;show('result');}};
}
