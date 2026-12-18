import {normalizeCourierName} from '../story/courierRun.mjs';

export function createStartScreen({state,onStart}) {
  const loading = document.getElementById('loading');
  const progress = document.getElementById('loading-progress');
  const loadingStatus = document.getElementById('loading-status');
  const loadingPercent = document.getElementById('loading-percent');
  const startScreen = document.getElementById('start-screen');
  const startKicker = document.getElementById('start-kicker');
  const saveSummary = document.getElementById('start-save');
  const form = document.getElementById('start-form');
  const nameInput = document.getElementById('start-name');
  const soloButton = document.getElementById('start-solo');
  const onlineButton = document.getElementById('start-online');
  let percent = 0;
  let loaded = false;
  let active = true;

  // The caller advances these milestones only as loading work finishes.
  function step(value, label) {
    if (loaded || !Number.isFinite(value)) return;
    percent = Math.max(percent,Math.min(100,Math.round(value)));
    progress.value = percent;
    loadingPercent.textContent = percent + '%';
    if (label) loadingStatus.textContent = label;
  }

  function show() {
    if (!loaded) return;
    active = true;
    nameInput.value = normalizeCourierName(state.name);
    startKicker.textContent = state.created ? '小镇邮政社 · 欢迎归来' : '小镇邮政社 · 新邮差任命书';
    soloButton.textContent = state.created ? '继续旅程' : '开始旅程';
    saveSummary.hidden = !state.created;
    if (state.created) {
      saveSummary.textContent = '第 ' + state.delivery.day + ' 天　·　' + state.coins + ' 金币　·　已投递 ' + state.delivery.delivered + ' 单';
    }
    startScreen.hidden = false;
  }

  function ready() {
    if (loaded) return;
    step(100,'加载完成');
    loaded = true;
    loading.setAttribute('aria-busy','false');
    loading.hidden = true;
    show();
  }

  function fail(message) {
    loading.classList.add('loading-failed');
    loading.setAttribute('aria-busy','false');
    loadingStatus.textContent = message || '加载失败，请刷新页面重试。';
    loading.hidden = false;
    startScreen.hidden = true;
    loaded = false;
    active = true;
  }

  function enter(mode) {
    if (!loaded || !active) return;
    const name = normalizeCourierName(nameInput.value) || '小邮差';
    nameInput.value = name;
    active = false;
    startScreen.hidden = true;
    onStart(name,mode);
  }

  function resetName() {
    nameInput.value = normalizeCourierName(nameInput.value);
  }
  nameInput.addEventListener('change',resetName);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    enter('solo');
  });
  onlineButton.addEventListener('click',()=>enter('online'));

  return {step,ready,fail,show,get active(){return active;}};
}
