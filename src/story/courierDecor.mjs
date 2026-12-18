// Decoration is cosmetic. Ownership, expansions and rewards live in delivery.mjs.
export const DECOR_THEMES = Object.freeze([
  Object.freeze({
    id:'wood', name:'原木小屋', description:'暖木地板与奶茶色墙壁，保留小屋最初的温暖。',
    wall:'#e4cbaa', floor:'#b07d59', bed:'#668476', textile:'#276067', trim:'#593335',
    swatches:Object.freeze(['#e4cbaa','#b07d59','#276067']),
  }),
  Object.freeze({
    id:'forest', name:'花园小屋', description:'浅绿色墙壁搭配蜜色木地板与森系织物。',
    wall:'#dbe7ca', floor:'#b99061', bed:'#87a77a', textile:'#467254', trim:'#74553d',
    swatches:Object.freeze(['#dbe7ca','#b99061','#467254']),
  }),
  Object.freeze({
    id:'sky', name:'云海小屋', description:'晨雾蓝色墙壁、浅木色地板和蓝紫色织物。',
    wall:'#dce8f2', floor:'#c29e83', bed:'#7b9cbc', textile:'#49658b', trim:'#76566c',
    swatches:Object.freeze(['#dce8f2','#c29e83','#49658b']),
  }),
]);

const styles = Object.freeze(['原版','奶油玫瑰','星夜蓝']);
export const DECOR_FURNITURE = Object.freeze([
  Object.freeze({
    id:'lamp', name:'云朵台灯', styles,
    slots:Object.freeze(['床头边','书桌右侧']),
    swatches:Object.freeze(['#ffedc9','#f0a9a2','#a7c9f5']),
  }),
  Object.freeze({
    id:'rug', name:'星星地毯', styles,
    slots:Object.freeze(['门口中央','书桌前']),
    swatches:Object.freeze(['#276067','#b76d83','#415e9a']),
  }),
  Object.freeze({
    id:'shelf', name:'包裹置物架', styles,
    slots:Object.freeze(['左侧墙边','门右侧墙边']),
    swatches:Object.freeze(['#a76540','#c59178','#778db0']),
  }),
]);

function validIndex(value, options) {
  return Number.isInteger(value) && value>=0 && value<options.length;
}
export const DECOR_GRID = .25;
export function normalizeFurniturePosition(value,houseLevel=3){
  if(!value||!['x','z','yaw'].every(key=>Number.isFinite(value[key])))return null;
  const level=Number.isFinite(houseLevel)?Math.min(3,Math.max(0,Math.floor(houseLevel))):0;
  const position=snapDecorPosition(value.x,value.z,value.yaw);
  const {x,z}=position;
  if(x< -3.07||x>3.07+level*2.6||Math.abs(z)>2.7)return null;
  return position;
}
export function snapDecorPosition(x,z,yaw=0){
  return {
    x:Math.round(x/DECOR_GRID)*DECOR_GRID,
    z:Math.round(z/DECOR_GRID)*DECOR_GRID,
    yaw:((Math.round(yaw/(Math.PI/2))%4)+4)%4*Math.PI/2,
  };
}
function samePosition(a,b){
  return a===b||!!a&&!!b&&a.x===b.x&&a.z===b.z&&a.yaw===b.yaw;
}

export function normalizeDecor(raw, owned, houseLevel=3) {
  const theme = DECOR_THEMES.find(option=>option.id===raw?.theme)?.id ?? DECOR_THEMES[0].id;
  const furniture = {};
  for(const item of DECOR_FURNITURE){
    // With ownership supplied, old or unowned items begin in their defaults.
    // Once bought, this default places them immediately in the room.
    const saved = owned !== undefined && (!Array.isArray(owned) || !owned.includes(item.id)) ? null : raw?.furniture?.[item.id];
    furniture[item.id] = {
      placed:typeof saved?.placed==='boolean' ? saved.placed : true,
      slot:validIndex(saved?.slot,item.slots) ? saved.slot : 0,
      style:validIndex(saved?.style,item.styles) ? saved.style : 0,
      position:normalizeFurniturePosition(saved?.position,houseLevel),
    };
  }
  return {theme,furniture};
}

export function setDecorTheme(state,id){
  if(!state || !DECOR_THEMES.some(theme=>theme.id===id))return false;
  const decor = normalizeDecor(state.decor,state.delivery?.furniture,state.delivery?.houseLevel);
  if(decor.theme===id)return false;
  state.decor = {...decor,theme:id};
  return true;
}

export function setFurnitureOption(state,id,field,value){
  const item = DECOR_FURNITURE.find(furniture=>furniture.id===id);
  if(!item || !Array.isArray(state?.delivery?.furniture) || !state.delivery.furniture.includes(id))return false;
  const level=state.delivery.houseLevel;
  const position=field==='position'?normalizeFurniturePosition(value,level):null;
  const valid = field==='placed' ? typeof value==='boolean' :
    field==='slot' ? validIndex(value,item.slots) :
    field==='style' ? validIndex(value,item.styles) :
    field==='position' && (value===null||!!position);
  if(!valid)return false;
  const decor = normalizeDecor(state.decor,state.delivery.furniture,level);
  const selected=decor.furniture[id];
  if(field==='position'){
    if(samePosition(selected.position,position))return false;
    selected.position=position;
  }else if(field==='slot'){
    if(selected.slot===value&&!selected.position)return false;
    selected.slot=value;
    selected.position=null;
  }else{
    if(selected[field]===value)return false;
    selected[field]=value;
  }
  state.decor = decor;
  return true;
}
