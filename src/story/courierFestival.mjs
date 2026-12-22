// The shared calendar is derived from the room day. Each player's signed
// deliveries, flight stamps, festival souvenirs and coins belong to their save.
export const fairs=[
  {kind:'flower',name:'春日花集',stamp:'樱花邮戳',icon:'✿',prize:8,goal:3,unit:'束',task:'去中心广场，在落地平台和台阶旁收集三束花。走近花束按 E 拾取。'},
  {kind:'star',name:'星灯夜市',stamp:'月灯邮戳',icon:'✧',prize:10,goal:3,unit:'环',task:'今天累计穿过三个金环，为星灯充能。抵达目的地或成功签收后计入进度。'},
  {kind:'sail',name:'云帆竞速节',stamp:'风帆邮戳',icon:'⚑',prize:12,goal:1,unit:'单',task:'送达任意一单，签收时至少剩下 5 秒。穿过金环能多争取一点时间。'},
];
export function fairOn(day){
  return Number.isSafeInteger(day)&&day>0&&(day-1)%3===0?fairs[((day-1)/3)%fairs.length]:null;
}
export function upcomingFairs(day){
  const first=day+(3-(day-1)%3)%3;
  return fairs.map((_,i)=>({day:first+i*3,...fairOn(first+i*3)}));
}
export function fairRecord(raw,day){
  const event=fairOn(day);
  const today=event&&raw?.day===day;
  const stamps=fairs.filter(f=>Array.isArray(raw?.stamps)&&raw.stamps.includes(f.kind)).map(f=>f.kind);
  const picked=today&&event.kind==='flower'?[0,1,2].filter(i=>Array.isArray(raw.picked)&&raw.picked.includes(i)):[];
  const count=today&&Number.isSafeInteger(raw.progress)?Math.max(0,Math.min(event.goal,raw.progress)):0;
  const progress=event?.kind==='flower'?picked.length:count;
  return {day,picked,progress,stamps,claimed:!!today&&raw.claimed===true&&progress===event.goal};
}
export function todayRecord(state){
  const day=state.delivery.day;
  if(state.festival?.day!==day)state.festival=fairRecord(state.festival,day);
  return state.festival;
}
export function pickFlower(state,index){
  const f=todayRecord(state);
  if(state.place!=='plaza'||fairOn(f.day)?.kind!=='flower'||f.claimed||![0,1,2].includes(index)||f.picked.includes(index))return false;
  f.picked.push(index);
  f.progress=f.picked.length;
  return true;
}
export function addFairFlight(state,ride){
  if(!ride?.arrived||ride.order&&ride.finished!=='delivered'||ride.fairCounted)return;
  const f=todayRecord(state),event=fairOn(f.day);
  if(!event||f.claimed)return;
  ride.fairCounted=true;
  if(event.kind==='star')f.progress=Math.min(event.goal,f.progress+ride.stamps);
  if(event.kind==='sail'&&ride.order&&ride.remaining>=5)f.progress=1;
}
export function claimFair(state){
  const f=todayRecord(state),event=fairOn(f.day);
  if(!event||state.place!=='plaza'||f.claimed||f.progress<event.goal)return false;
  f.claimed=true;
  if(!f.stamps.includes(event.kind))f.stamps.push(event.kind);
  state.coins+=event.prize;
  return true;
}
