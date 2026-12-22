import {fairOn,fairs,upcomingFairs,todayRecord} from '../story/courierFestival.mjs';
import './courierAlmanac.css';

export function fairNote(state){
  const record=todayRecord(state),event=fairOn(record.day);
  if(!event){
    const next=upcomingFairs(record.day)[0];
    return '第 '+next.day+' 天 · '+next.name;
  }
  const suffix=record.claimed?'已盖戳':record.progress===event.goal?'可领奖':record.progress+'/'+event.goal;
  return event.icon+' '+event.name+'　'+suffix;
}

export function fairPanel(state,booth){
  const record=todayRecord(state),schedule=upcomingFairs(record.day);
  const current=fairOn(record.day),first=schedule[0];
  const active=!!current,won=active&&record.progress>=current.goal;
  const status=!active?'第 '+first.day+' 天开放':record.claimed?'已领 '+first.prize+' 金币，纪念邮戳已入册':
    won?'已完成 · 到广场摊位领取奖励':'已完成 '+record.progress+' / '+first.goal+' '+first.unit;
  const hint=active&&!record.claimed?'活动当天有效，落地后在广场右前方的摊位按 E 领奖。':'每隔三天举办一次，每场持续一个游戏日。';
  return `<small>云上小镇　·　第 ${record.day} 天</small>
    <h2 id="panel-title">${active?first.name:'小镇活动日历'}</h2>
    <section class="festival-sheet ${first.kind}">
      <div class="fest-stamp">${first.icon}</div>
      <div><strong>${active?'今日活动':'下场预告'} · ${first.name}</strong>
      <p>${first.task}</p><b>${status}</b></div>
    </section>
    <p>${hint}</p>
    <div class="festival-calendar">${schedule.map(s=>`<article class="${s.kind}"><small>${s.day===record.day?'今天':'第 '+s.day+' 天'}</small>
      <strong>${s.name}</strong><span>◈ ${s.prize} 金币</span></article>`).join('')}</div>
    <div class="festival-book"><strong>纪念邮戳</strong>${fairs.map(f=>`<span class="${record.stamps.includes(f.kind)?'inked':''}">${f.icon} ${f.stamp}</span>`).join('')}</div>
    <div class="foot">${active&&!record.claimed&&booth?
      `<button class="primary" data-do="claim-fair" ${won?'':'disabled'}>领取 ${first.prize} 金币和${first.stamp}</button>`:
      active&&state.place!=='plaza'&&!record.claimed?'<button class="primary" data-do="to-fair">打开广场航图</button>':''}
      <button data-do="close">合上日历</button></div>`;
}
