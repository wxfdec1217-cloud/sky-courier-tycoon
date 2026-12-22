export const DELIVERY_ROUTES = Object.freeze({
  meadow: Object.freeze({name: '春风坡', arrival: '风车小屋', distance: 180, time: 25, reward: 10, colors: ['#8fd2d0', '#6aa86c']}),
  moon: Object.freeze({name: '月铃高地', arrival: '月铃邮亭', distance: 220, time: 29, reward: 15, colors: ['#354a67', '#9374a3']}),
  aurora: Object.freeze({name: '极光峡湾', arrival: '北光信塔', distance: 260, time: 32, reward: 20, colors: ['#286d83', '#d68a52']}),
});

export const DELIVERY_ITEMS = Object.freeze([
  {id: 'parcel_sugar', name: '风糖补给', price: 4, type: 'supply', description: '出发时额外获得 24 点冲刺能量。'},
  {id: 'cargo_cake', name: '云莓奶油卷', price: 3, type: 'cargo', description: '一份轻软的云莓奶油卷。'},
  {id: 'cargo_flower', name: '会打喷嚏的花盆', price: 4, type: 'cargo', description: '花盆每隔几秒就会打一个小喷嚏。'},
  {id: 'cargo_seed', name: '会唱歌的种子', price: 3, type: 'cargo', description: '里面装着一颗爱唱歌的云种子。'},
  {id: 'cargo_hat', name: '超大号帽子', price: 5, type: 'cargo', description: '镇长订的帽子，尺寸大得能遮住路标。'},
  {id: 'house_upgrade', name: '小屋扩建', price: 26, type: 'house', description: '扩建房屋，每级提高送货报酬。最多 3 级。'},
  {id: 'courier_upgrade', name: '轻羽训练', price: 18, type: 'courier', description: '提升路线速度和包裹耐久。最多 3 级。'},
  {id: 'pegasus', name: '白羽飞马', price: 42, type: 'pegasus', description: '送达 4 单后可购买，飞行速度提高 19%，冲刺消耗降低。'},
  {id: 'moon_route', name: '月铃航线图', price: 28, type: 'route', routeId: 'moon', description: '拥有飞马后可购买，解锁月铃高地。'},
  {id: 'aurora_route', name: '极光航线图', price: 36, type: 'route', routeId: 'aurora', description: '累计送达 12 单、拥有飞马与月铃航线后可购买。'},
  {id: 'lamp', name: '云朵台灯', price: 12, type: 'furniture', description: '给小屋添一盏暖灯。'},
  {id: 'rug', name: '星星地毯', price: 14, type: 'furniture', description: '软乎乎的星星图案地毯。'},
  {id: 'shelf', name: '包裹置物架', price: 16, type: 'furniture', description: '把每日送货纪念章摆出来。'},
  {id: 'outfit_sky', name: '晴空外套', price: 10, type: 'outfit', coat:'#387bbc', description: '配铜框飞行护目镜、羽翼耳罩和双排扣骑手外套。'},
  {id: 'outfit_red', name: '红莓斗篷', price: 13, type: 'outfit', coat:'#ac2544', description: '莓果兜帽、绣边大披风与蝴蝶结蓬裙。'},
  {id:'outfit_bloom',name:'蔷薇花匠',price:16,type:'outfit',coat:'#bc576c',description:'花环草帽、奶油围裙和层叠的玫瑰裙摆。'},
  {id:'outfit_sail',name:'海盐水手',price:18,type:'outfit',coat:'#236698',description:'白色海军帽、方领短衫和红领巾，搭配条纹短裤。'},
  {id:'outfit_bunny',name:'初雪绒兔',price:22,type:'outfit',coat:'#859fce',description:'一对长兔耳，配雪绒帽、毛球围巾和短靴。'},
  {id:'outfit_moon',name:'月夜占星师',price:28,type:'outfit',coat:'#554285',description:'弯尖巫帽、星轨披肩和金边夜空长裙。'},
  {id:'house_pine',name:'松木山居',price:36,type:'yard',slot:'house',description:'青瓦尖顶、壁炉烟囱和木梁山墙，窗边开着小雏菊。'},
  {id:'house_rose',name:'蔷薇庄园',price:88,type:'yard',slot:'house',description:'粉瓦双翼、拱窗、花藤露台和玫瑰窗。'},
  {id:'house_star',name:'星月城堡',price:168,type:'yard',slot:'house',description:'金边蓝顶、星盘、月牙尖塔与悬挂星灯。'},
  {id:'fence_rose',name:'白露花篱',price:12,type:'yard',slot:'fence',description:'奶油白尖桩和粉色蔷薇，院门也一起更换。'},
  {id:'fence_star',name:'鎏金星栏',price:20,type:'yard',slot:'fence',description:'靛青护栏、金色尖饰和发光的门柱灯。'},
  {id:'mail_rose',name:'花鸟信箱',price:8,type:'yard',slot:'mail',description:'红色小屋信箱，屋顶停着一只小鸟。'},
  {id:'mail_star',name:'羽翼信箱',price:14,type:'yard',slot:'mail',description:'一双白羽托住夜蓝邮筒，正面有金色星章。'},
  {id:'garden_rose',name:'蔷薇花架',price:18,type:'yard',slot:'garden',description:'鲜花沿拱架盛开，成簇的蔷薇从花坛探出头来。'},
  {id:'plant_tulip',name:'彩虹郁金香',price:6,type:'yard',slot:'plant',description:'一篮红、黄、粉色球根。在院子里选块地种下，随时可以移栽。'},
  {id:'plant_cherry',name:'春樱树',price:20,type:'yard',slot:'plant',description:'满枝浅粉樱花，树下落着零星的花瓣。'},
  {id:'plant_lemon',name:'柠檬树',price:15,type:'yard',slot:'plant',description:'常青的小果树，枝叶间结着金黄的柠檬。'},
  {id:'pet_cat',name:'奶糖小猫',price:18,type:'pet',description:'虎斑小猫，喜欢举着尾巴散步。在床边按 E 可以给它取名。'},
  {id:'pet_dog',name:'可可小狗',price:18,type:'pet',description:'垂耳小狗，脖子上系着红领巾。在床边按 E 可以给它取名。'},
  {id:'pet_bunny',name:'奶油小兔',price:18,type:'pet',description:'粉耳朵的小白兔，一蹦一跳地在家等你。在床边按 E 可以给它取名。'},
  {id:'garden_star',name:'月光许愿池',price:32,type:'yard',slot:'garden',description:'新月与星芒倒映在水中，晶簇围着石砌小水池。'},
]);

export const YARD_SLOTS=Object.freeze({house:'住宅',fence:'围栏',mail:'信箱',garden:'花园',plant:'种植'});
export const plantBeds={plant:'左后院',plantFront:'门前',plantRight:'右花圃'};
export const yardKeys=[...Object.keys(YARD_SLOTS),'plantFront','plantRight'];
const matchesSlot=(item,slot)=>item.slot===(Object.hasOwn(plantBeds,slot)?'plant':slot);
export const petItems=DELIVERY_ITEMS.filter(i=>i.type==='pet');
export const validPet=id=>petItems.some(p=>p.id===id)?id:'';
export function cleanPetName(name){
  return typeof name==='string'?Array.from(name.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,'').trim()).slice(0,10).join(''):'';
}
export function petName(d,id=d.pet){
  return d.petNames?.[id]||petItems.find(i=>i.id===id)?.name||'';
}
export function choosePet(d,id,name){
  if(!d.pets.includes(id))return false;
  d.pet=id;
  if(name!==undefined)d.petNames[id]=cleanPetName(name);
  return true;
}
export const yardItems=DELIVERY_ITEMS.filter(item=>item.type==='yard');
export function normalizeYard(raw){
  const owned=yardItems.filter(item=>Array.isArray(raw?.owned)&&raw.owned.includes(item.id)).map(item=>item.id);
  const equipped={};
  for(const slot of yardKeys){
    const id=raw?.equipped?.[slot];
    equipped[slot]=owned.includes(id)&&yardItems.some(item=>item.id===id&&matchesSlot(item,slot))?id:'';
  }
  return {owned,equipped};
}
export function setExterior(state,slot,id){
  if(!yardKeys.includes(slot))return false;
  if(id!==''&&(!state.yard.owned.includes(id)||!yardItems.some(item=>matchesSlot(item,slot)&&item.id===id)))return false;
  state.yard.equipped[slot]=id;
  return true;
}

const CARGO_IDS = ['cargo_letter', 'cargo_cake', 'cargo_flower', 'cargo_seed', 'cargo_hat'];
const FURNITURE_IDS = ['lamp', 'rug', 'shelf'];
export const OUTFIT_IDS = DELIVERY_ITEMS.filter(item=>item.type==='outfit').map(item=>item.id);
const ROUTE_IDS = new Set(Object.keys(DELIVERY_ROUTES));
const ITEMS_BY_ID = new Map(DELIVERY_ITEMS.map(item => [item.id, item]));
const safeCount = (value, max = 100000) => Number.isSafeInteger(value) && value >= 0 ? Math.min(value, max) : 0;
const has = (list, value) => Array.isArray(list) && list.includes(value);

const DESTINATIONS = ['风车小屋', '茶田邮亭', '玻璃温室', '山顶信箱'];
const MOON_DESTINATIONS = ['月铃邮亭', '雾顶观测台', '银叶苗圃'];
const AURORA_DESTINATIONS = ['北光信塔', '极光温室', '白鲸观景台'];
const GOODS = [
  {id: 'cargo_letter', name: '晨风明信片'},
  {id: 'cargo_cake', name: '云莓奶油卷'},
  {id: 'cargo_flower', name: '会打喷嚏的花盆'},
  {id: 'cargo_seed', name: '会唱歌的种子'},
  {id: 'cargo_hat', name: '镇长订的超大号帽子'},
];

function routeForOrder(day, index, routes) {
  if (index === 0 || routes.length === 1) return 'meadow';
  return routes[(day + index - 1) % routes.length] || 'meadow';
}

function makeOrders(day, routes) {
  return Array.from({length: 3}, (_, index) => {
    const routeId = routeForOrder(day, index, routes);
    const route = DELIVERY_ROUTES[routeId];
    const cargo = index === 0 ? GOODS[0] : index === 1 ? GOODS[1] : GOODS[(day - 1) % 3 + 2];
    const routeTier = routes.indexOf(routeId);
    const urgency = index;
    const distance = route.distance + [0, 20, 35][index] + routeTier * 5;
    const timeLimit = route.time + (index > 0 ? 1 : 0) - routeTier;
    const destination = routeId === 'moon'
      ? MOON_DESTINATIONS[(day + index) % MOON_DESTINATIONS.length]
      : routeId === 'aurora'
        ? AURORA_DESTINATIONS[(day + index) % AURORA_DESTINATIONS.length]
        : DESTINATIONS[(day + index) % DESTINATIONS.length];
    return {
      id: `${day}-${index + 1}`,
      routeId,
      cargoId: cargo.id,
      good: cargo.name,
      destination,
      distance,
      timeLimit,
      reward: route.reward + urgency * 2,
      status: 'open',
      attempts: 0,
    };
  });
}

function makeStock() {
  // Permanent items stay visible every day. Their remaining count is cosmetic
  // and ownership/progression is checked by canBuyDeliveryItem.
  return [
    {itemId: 'cargo_cake', remaining: 2},
    {itemId: 'cargo_flower', remaining: 2},
    {itemId: 'cargo_seed', remaining: 2},
    {itemId: 'cargo_hat', remaining: 2},
    {itemId: 'parcel_sugar', remaining: 3},
    ...DELIVERY_ITEMS.filter(item => item.type !== 'cargo' && item.type !== 'supply')
      .map(item => ({itemId: item.id, remaining: 1})),
  ];
}

function normalizeRoutes(rawRoutes, pegasus) {
  const routes = Array.isArray(rawRoutes) ? [...new Set(rawRoutes.filter(id => ROUTE_IDS.has(id)))] : ['meadow'];
  if (!routes.includes('meadow')) routes.unshift('meadow');
  if (!pegasus) return ['meadow'];
  return routes;
}

// Only consumables disappear. For permanent purchases the existing inventory
// and upgrade levels are the source of truth, including on older saves.
const consumable = item => item.type === 'cargo' || item.type === 'supply';

export function wealthProgress(state) {
  const items = DELIVERY_ITEMS.map(({id, name, type, routeId}) => {
    const required = type === 'house' || type === 'courier' ? 3 : 1;
    let count;
    switch (type) {
      case 'house': count = state.houseLevel; break;
      case 'courier': count = state.courierLevel; break;
      case 'pegasus': count = Number(state.pegasus); break;
      case 'route': count = Number(has(state.routes, routeId)); break;
      case 'furniture': count = Number(has(state.furniture, id)); break;
      case 'pet': count=Number(has(state.pets,id));break;
      case 'yard': count = Number(has(state.yard?.owned,id)); break;
      case 'outfit': count = Number(has(state.outfits, id)); break;
      default: count = Number(has(state.purchasedGoods, id));
    }
    return {id, name, type, count, required, complete: count >= required};
  });
  const completed = items.filter(item => item.complete).length;
  const day = state.wealthDay ?? (completed === items.length ? state.day : null);
  return {completed, total: items.length, unlocked: day !== null, day, items};
}

export function freshDelivery() {
  const state = {
    version: 1,
    day: 1,
    delivered: 0,
    failed: 0,
    streak: 0,
    houseLevel: 0,
    courierLevel: 0,
    pegasus: false,
    routes: ['meadow'],
    furniture: [],
    yard: normalizeYard(),pets:[],pet:'',petNames:{},
    outfits: ['courier'],
    outfit: 'courier',
    supplies: 0,
    purchasedGoods: [],
    wealthDay: null,
    cargoStock: {cargo_letter: 1, cargo_cake: 0, cargo_flower: 0, cargo_seed: 0, cargo_hat: 0},
    activeOrderId: null,
  };
  state.orders = makeOrders(state.day, state.routes);
  state.stock = makeStock();
  return state;
}

export function loadDelivery(raw) {
  if (!raw || raw.version !== 1) return freshDelivery();
  const state = freshDelivery();
  state.day = Math.max(1, safeCount(raw.day));
  state.delivered = safeCount(raw.delivered);
  state.failed = safeCount(raw.failed);
  state.streak = safeCount(raw.streak);
  state.houseLevel = Math.min(3, safeCount(raw.houseLevel, 3));
  state.courierLevel = Math.min(3, safeCount(raw.courierLevel, 3));
  state.pegasus = raw.pegasus === true;
  state.routes = normalizeRoutes(raw.routes, state.pegasus);
  state.furniture = Array.isArray(raw.furniture) ? [...new Set(raw.furniture.filter(id => FURNITURE_IDS.includes(id)))] : [];
  state.yard = normalizeYard(raw.yard);
  state.pets=petItems.filter(i=>Array.isArray(raw.pets)&&raw.pets.includes(i.id)).map(i=>i.id);
  state.pet=state.pets.includes(raw.pet)?raw.pet:state.pets[0]??'';
  state.petNames=Object.fromEntries(state.pets.map(id=>[id,cleanPetName(raw.petNames?.[id])]));
  state.outfits = ['courier', ...(Array.isArray(raw.outfits) ? [...new Set(raw.outfits.filter(id => OUTFIT_IDS.includes(id)))] : [])];
  state.outfit = state.outfits.includes(raw.outfit) ? raw.outfit : 'courier';
  state.supplies = safeCount(raw.supplies, 50);
  for (const id of CARGO_IDS) state.cargoStock[id] = safeCount(raw.cargoStock?.[id], 99);
  const fallback = makeOrders(state.day, state.routes);
  state.orders = fallback.map(order => {
    const saved = Array.isArray(raw.orders) ? raw.orders.find(item => item?.id === order.id) : null;
    const status = ['open', 'active', 'delivered', 'failed'].includes(saved?.status) ? saved.status : 'open';
    const routeId = ROUTE_IDS.has(saved?.routeId) && state.routes.includes(saved.routeId) ? saved.routeId : order.routeId;
    const route = DELIVERY_ROUTES[routeId];
    const cargoId = CARGO_IDS.includes(saved?.cargoId) ? saved.cargoId : order.cargoId;
    const goods = GOODS.find(item => item.id === cargoId);
    const safeString = (value, fallbackValue) => typeof value === 'string' && value.length < 100 ? value : fallbackValue;
    return {
      ...order,
      routeId,
      cargoId,
      good: safeString(saved?.good, goods?.name || order.good),
      destination: safeString(saved?.destination, order.destination),
      distance: Number.isSafeInteger(saved?.distance) && saved.distance > 0 && saved.distance <= 5000 ? saved.distance : route.distance + (order.id.endsWith('-2') ? 20 : order.id.endsWith('-3') ? 35 : 0),
      timeLimit: Number.isSafeInteger(saved?.timeLimit) && saved.timeLimit > 0 && saved.timeLimit <= 300 ? saved.timeLimit : route.time,
      reward: Number.isSafeInteger(saved?.reward) && saved.reward >= 0 && saved.reward <= 10000 ? saved.reward : route.reward,
      status,
      attempts: safeCount(saved?.attempts, 99),
    };
  });
  // Earlier saves have no receipt list. A depleted offer, an item still
  // in the bag or a parcel actually dispatched are each proof of purchase.
  // An expired, never attempted order is not proof.
  const receipts = new Set(Array.isArray(raw.purchasedGoods) ? raw.purchasedGoods : []);
  for (const order of state.orders) {
    if (order.attempts > 0 || order.status === 'delivered' || order.status === 'active') receipts.add(order.cargoId);
  }
  if (Array.isArray(raw.stock)) {
    for (const offer of raw.stock) {
      const item = state.stock.find(entry => entry.itemId === offer?.itemId);
      if (item && Number.isSafeInteger(offer.remaining) && offer.remaining >= 0 && offer.remaining < item.remaining) {
        receipts.add(item.itemId);
        item.remaining = offer.remaining;
      }
    }
  }
  state.purchasedGoods = DELIVERY_ITEMS.filter(item => consumable(item) &&
    (receipts.has(item.id) || (item.type === 'supply' ? state.supplies : state.cargoStock[item.id]) > 0)
  ).map(item => item.id);
  const collection=wealthProgress(state);
  // Carry forward a pre-yard collection even on saves made before the award date was recorded.
  const legacy=!Object.hasOwn(raw,'yard')&&collection.items.filter(i=>!['pet','yard'].includes(i.type)&&
    (i.type!=='outfit'||['outfit_red','outfit_sky'].includes(i.id))).every(i=>i.complete);
  state.wealthDay = safeCount(raw.wealthDay, state.day) || (legacy?state.day:collection.day);
  state.activeOrderId = typeof raw.activeOrderId === 'string' ? raw.activeOrderId : null;
  if (state.activeOrderId) {
    const active = state.orders.find(order => order.id === state.activeOrderId);
    if (active && active.status === 'active') {
      active.status = 'failed';
      active.attempts++;
      state.failed++;
      state.streak = 0;
      state.cargoStock[active.cargoId] = Math.min(99, (state.cargoStock[active.cargoId] || 0) + 1);
    }
    state.activeOrderId = null;
  }
  // Every morning includes a complimentary letter. Purchased goods persist.
  if (state.orders[0].status !== 'delivered') state.cargoStock.cargo_letter = Math.max(1, state.cargoStock.cargo_letter);
  return state;
}

export function beginDelivery(state, id) {
  const order = state.orders.find(item => item.id === id);
  const retryable = order && (order.status === 'open' || order.status === 'failed');
  if (state.activeOrderId || !retryable || !(state.cargoStock?.[order.cargoId] > 0)) return null;
  state.activeOrderId = order.id;
  order.status = 'active';
  order.attempts = safeCount(order.attempts, 99) + 1;
  state.cargoStock[order.cargoId]--;
  const supply = state.supplies > 0;
  if (supply) state.supplies--;
  return {order: {...order}, bonusEnergy: supply ? 24 : 0};
}

export function settleDelivery(state, story, {success = false, stamps = 0} = {}) {
  const order = state.orders.find(item => item.id === state.activeOrderId);
  if (!order || order.status !== 'active') return null;
  state.activeOrderId = null;
  const stampCount = safeCount(stamps, 20);
  if (!success) {
    order.status = 'failed';
    state.failed++;
    state.streak = 0;
    // A failed attempt returns the parcel so the player can try again.
    state.cargoStock[order.cargoId] = Math.min(99, (state.cargoStock[order.cargoId] || 0) + 1);
    return {success: false, reward: 0, stamps: stampCount};
  }
  order.status = 'delivered';
  state.delivered++;
  state.streak++;
  const reward = order.reward + stampCount + state.houseLevel * 2;
  if (story && Number.isFinite(story.coins)) story.coins += reward;
  return {success: true, reward, stamps: stampCount};
}

export function finishDeliveryDay(state) {
  if (state.activeOrderId) return false;
  for (const order of state.orders) {
    if (order.status === 'open') {
      order.status = 'failed';
      state.failed++;
      state.streak = 0;
    }
  }
  state.day++;
  state.cargoStock.cargo_letter = Math.max(1, state.cargoStock.cargo_letter || 0);
  state.orders = makeOrders(state.day, state.routes);
  state.stock = makeStock();
  return true;
}

export function canBuyDeliveryItem(state, itemId) {
  const item = ITEMS_BY_ID.get(itemId);
  const offer = state.stock?.find(entry => entry.itemId === itemId);
  if (!item || !offer || offer.remaining <= 0) return false;
  if (itemId === 'pegasus') return state.delivered >= 4 && !state.pegasus;
  if (itemId === 'moon_route') return state.pegasus && !has(state.routes, 'moon');
  if (itemId === 'aurora_route') return state.pegasus && has(state.routes, 'moon') && state.delivered >= 12 && !has(state.routes, 'aurora');
  if (itemId === 'house_upgrade') return state.houseLevel < 3;
  if (itemId === 'courier_upgrade') return state.courierLevel < 3;
  if(item.type==='pet')return !state.pets.includes(itemId);
  if (item.type==='yard') return !state.yard.owned.includes(itemId);
  if (FURNITURE_IDS.includes(itemId)) return !has(state.furniture, itemId);
  if (itemId.startsWith('outfit_')) return !has(state.outfits, itemId);
  return item.type === 'supply' || item.type === 'cargo';
}

export function buyDeliveryItem(state, story, itemId) {
  const item = ITEMS_BY_ID.get(itemId);
  const offer = state.stock?.find(entry => entry.itemId === itemId);
  if (!item || !offer || !canBuyDeliveryItem(state, itemId) || !story || !Number.isFinite(story.coins) || story.coins < item.price) return false;
  story.coins -= item.price;
  offer.remaining--;
  if (item.type === 'supply') state.supplies++;
  else if (item.type === 'cargo') state.cargoStock[itemId] = Math.min(99, (state.cargoStock[itemId] || 0) + 1);
  else if (item.type === 'house') state.houseLevel++;
  else if (item.type === 'courier') state.courierLevel++;
  else if (item.type === 'pegasus') state.pegasus = true;
  else if (item.type === 'route') state.routes = [...new Set([...state.routes, item.routeId])];
  else if (item.type === 'furniture') state.furniture.push(itemId);
  else if(item.type==='pet'){state.pets.push(itemId);state.pet=itemId;}
  else if (item.type === 'yard') state.yard.owned.push(itemId);
  else if (item.type === 'outfit') state.outfits.push(itemId);
  if (consumable(item) && !has(state.purchasedGoods, itemId)) state.purchasedGoods.push(itemId);
  if (state.wealthDay == null) state.wealthDay = wealthProgress(state).day;
  return true;
}

export function selectDeliveryOutfit(state, id) {
  if (!has(state.outfits, id)) return false;
  state.outfit = id;
  return true;
}
