import {atlas} from '../story/skyRoutes.mjs';
import {defaultLook,normalizeCourierName} from '../story/courierRun.mjs';
import './courierOnline.css';

// State-sync: the room host relays latest player poses at 15 Hz via the
// official SDK. All delivery rewards, purchases and days stay in local saves.
const WORK='mist-town',VERSION=1,MAX_PLAYERS=4,HZ=15;
const INTERVAL=1000/HZ,STALE_MS=10000;
const SDK_URL='https://gamesvibe.app/sdk/v3/vibehub.js';
const ROOM_META={open:true,listed:false,max:MAX_PLAYERS,game:'sky-courier',protocol:VERSION};
const validId=id=>typeof id==='string'&&id.length>0&&id.length<=128;
const validSequence=n=>Number.isSafeInteger(n)&&n>=0;
const object=value=>value!=null&&typeof value==='object'&&!Array.isArray(value);
const validCode=code=>typeof code==='string'&&/^\d{6}$/.test(code);
const roomId=code=>'courier-'+code;
const now=()=>performance.now();
const safeName=value=>normalizeCourierName(typeof value==='string'?value.slice(0,64):'')||'小邮差';
function randomCode(){
  const random=new Uint32Array(1);
  globalThis.crypto.getRandomValues(random);
  return String(100000+random[0]%900000);
}
function peerId(){
  const random=new Uint32Array(3);
  globalThis.crypto.getRandomValues(random);
  return 'local-'+Array.from(random,n=>n.toString(36)).join('-');
}
function validSpace(space){
  if(space==='air')return true;
  if(typeof space!=='string'||space.length>50)return false;
  const i=space.indexOf(':');
  const kind=space.slice(0,i),id=space.slice(i+1);
  return ['ground','room'].includes(kind)&&Object.hasOwn(atlas,id);
}
const validPoint=value=>object(value)&&['x','y','z','yaw'].every(k=>Number.isFinite(value[k]))&&
  Math.abs(value.x)<=650&&Math.abs(value.z)<=650&&Math.abs(value.y)<=150;
const numberIn=(value,min,max,fallback=0)=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):fallback;

// Only transmit appearance features and a bounded pose. Never deserialize
// arbitrary remote objects into the economy, player save or Three.js scene.
export function sanitizeNetworkPose(raw){
  if(!validPoint(raw)||!validSpace(raw.space))return null;
  const look={...defaultLook};
  if(object(raw.look)){
    for(const [key,fallback] of Object.entries(defaultLook)){
      const value=raw.look[key];
      if(typeof fallback==='string'){
        if(typeof value==='string'&&/^#[a-f\d]{6}$/i.test(value))look[key]=value;
      }else if(Number.isInteger(value)&&value>=0&&value<=(key==='hat'?6:2))look[key]=value;
    }
    if(['outfit_sky','outfit_red'].includes(raw.look.costume))look.costume=raw.look.costume;
  }
  const quantize=v=>Math.round(v*100)/100;
  const point=v=>({x:quantize(v.x),y:quantize(v.y),z:quantize(v.z),
    yaw:quantize(Math.atan2(Math.sin(v.yaw),Math.cos(v.yaw)))});
  const arrival=raw.space==='air'&&validPoint(raw.arrival)&&typeof raw.arrival.site==='string'&&Object.hasOwn(atlas,raw.arrival.site)?
    {site:raw.arrival.site,...point(raw.arrival)}:null;
  return {space:raw.space,...point(raw),
    mounted:raw.mounted===true,air:quantize(numberIn(typeof raw.air==='boolean'?Number(raw.air):raw.air,0,1,raw.space==='air'?1:0)),
    pitch:quantize(numberIn(raw.pitch,-.8,.8)),lean:quantize(numberIn(raw.lean,-1,1)),
    speed:quantize(numberIn(raw.speed,0,48)),arrival,
    pegasus:raw.pegasus===true,parcel:raw.parcel===true,look};
}
function readProfile(id,raw){
  if(!validId(id)||!object(raw)||typeof raw.name!=='string'||raw.name.length>64)return null;
  const pose=raw.pose===null?null:sanitizeNetworkPose(raw.pose);
  if(!pose&&raw.pose!==null)return null;
  return {id,name:safeName(raw.name),pose};
}
function profile(id,getName,getPose){
  return {id,name:safeName(getName()),pose:sanitizeNetworkPose(getPose())};
}
function emitPeers(records,selfId,callbacks){
  const list=records.filter(record=>record.id!==selfId);
  callbacks.onPeers(list.filter(record=>record.pose).map(({id,name,pose})=>({id,name,pose})));
  callbacks.onMembers(list.map(({id,name})=>({id,name})));
}
function wait(ms){
  return new Promise(resolve=>setTimeout(resolve,ms));
}
function sdkWork(){
  // The old Vibe Hub play URL is canonical. A separately hosted official
  // release with its own known slug must use that exact work scope.
  const url=globalThis.location;
  const first=url?.pathname?.split('/').filter(Boolean)[0];
  return url?.hostname==='apps.gamesvibe.app'&&first==='sky-courier-tycoon'?first:WORK;
}
let sdkPromise;
function loadSDK(){
  if(globalThis.VibeHub?.init)return Promise.resolve(globalThis.VibeHub);
  if(sdkPromise)return sdkPromise;
  sdkPromise=new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src=SDK_URL;tag.async=true;
    const timeout=setTimeout(()=>fail('Vibe Hub 网络加载超时。请检查网络后重试。'),15000);
    function fail(message){
      clearTimeout(timeout);tag.remove();
      reject(new Error(message));
    }
    tag.onload=()=>{
      clearTimeout(timeout);
      if(globalThis.VibeHub?.init)resolve(globalThis.VibeHub);
      else fail('联机 SDK 加载失败。');
    };
    tag.onerror=()=>fail('无法连接 Vibe Hub 联机服务。');
    document.head.append(tag);
  }).catch(error=>{sdkPromise=null;throw error;});
  return sdkPromise;
}

// SDK callbacks refer to a room instance, so a delayed callback from a
// previously closed room cannot affect a newly joined one.
export function createVibeSync(room,callbacks){
  const self=room.peerId,members=new Map();
  let active=true,sequence=0,snapshotSequence=0,lastSnapshot=-1,lastHost=room.hostId;
  let remoteSnapshot=[],ticker,lastSnapshotAt=now(),errorAt=0;
  const publish=()=>emitPeers(room.isHost?[...members.values()]:remoteSnapshot,self,callbacks);
  function hostChanged(){
    lastSnapshot=-1;lastHost=room.hostId;remoteSnapshot=[];members.clear();
    publish();
    if(active){
      callbacks.onMessage('房主已接替，正在同步伙伴位置。');
      if(room.isHost)room.announce(ROOM_META).catch(()=>{if(active)callbacks.onMessage('已接任房主，房间暂时无法邀请新伙伴。');});
    }
  }
  room.onHostChange(()=>{if(active)hostChanged();});
  room.onPeer(event=>{
    if(!active)return;
    if(event.type==='leave'){
      members.delete(event.id);
      remoteSnapshot=remoteSnapshot.filter(item=>item.id!==event.id);
      publish();
    }else if(event.type==='join'){
      callbacks.onMessage('伙伴已连接，正在同步位置。');
    }else if(event.type==='reconnecting'){
      callbacks.onMessage('伙伴连接中断，正在自动重连。');
    }else if(event.type==='error'){
      callbacks.onMessage('联机连接遇到问题。若未恢复，请重新加入房间。');
    }
  });
  room.onMessage((message,from)=>{
    if(!active||!validId(from)||from===self||!object(message)||message.v!==VERSION)return;
    if(room.isHost&&message.t==='pose'&&validSequence(message.n)){
      const previous=members.get(from);
      if(previous&&previous.sequence>=message.n)return;
      if(!previous&&members.size>=MAX_PLAYERS-1)return;
      const player=readProfile(from,message);
      if(!player)return;
      members.set(from,{...player,sequence:message.n,seen:now()});
    }else if(!room.isHost&&message.t==='snapshot'&&from===room.hostId&&validSequence(message.n)){
      if(from!==lastHost){lastHost=from;lastSnapshot=-1;}
      if(message.n<=lastSnapshot||!Array.isArray(message.players)||message.players.length>MAX_PLAYERS)return;
      const next=[],ids=new Set();
      for(const entry of message.players){
        if(!object(entry))continue;
        const player=readProfile(entry.id,entry);
        if(!player||ids.has(player.id))continue;
        ids.add(player.id);next.push(player);
      }
      lastSnapshot=message.n;
      remoteSnapshot=next;
      publish();
      lastSnapshotAt=now();
    }
  });
  function tick(){
    if(!active)return;
    const local=profile(self,callbacks.getName,callbacks.getPose);
    try{
      if(room.isHost){
        const time=now();
        for(const [id,record] of members)if(time-record.seen>STALE_MS)members.delete(id);
        const players=[local,...[...members.values()].map(({id,name,pose})=>({id,name,pose}))];
        room.sendRealtime({v:VERSION,t:'snapshot',n:++snapshotSequence,players});
        publish();
      }else{
        room.sendRealtimeToHost({v:VERSION,t:'pose',n:++sequence,name:local.name,pose:local.pose});
        if(remoteSnapshot.length&&now()-lastSnapshotAt>STALE_MS){remoteSnapshot=[];publish();}
      }
    }catch{
      if(now()-errorAt>3000){
        errorAt=now();callbacks.onMessage('位置同步暂时中断，正在等待连接恢复。');
      }
    }
  }
  ticker=room.createTicker(HZ,tick);
  tick();
  return {
    update(){},
    leave(){
      if(!active)return;
      active=false;ticker?.stop();
      members.clear();remoteSnapshot=[];
      try{room.leave();}catch{}
      emitPeers([],self,callbacks);
    }
  };
}

// Local test mode uses browser IPC only. Its room code works in a second
// window under the same browser origin, never across different devices.
export async function createLocalSync(code,creating,callbacks){
  if(!globalThis.BroadcastChannel)throw new Error('此浏览器不支持同设备双窗口测试。');
  const self=peerId(),channel=new BroadcastChannel('sky-courier-local-v1:'+code);
  const members=new Map();
  let active=true,sequence=0,lastSend=-Infinity,accepted=creating,full=false,timer;
  const send=(type,to)=>channel.postMessage({v:VERSION,t:type,n:++sequence,
    ...profile(self,callbacks.getName,callbacks.getPose),to});
  const publish=()=>emitPeers([...members.values()],self,callbacks);
  channel.onmessage=event=>{
    const msg=event.data;
    if(!active||!object(msg)||msg.v!==VERSION||!validSequence(msg.n)||
      !validId(msg.id)||msg.id===self||(msg.to&&msg.to!==self))return;
    if(msg.t==='full'){if(!accepted)full=true;return;}
    if(msg.t==='bye'){
      members.delete(msg.id);publish();return;
    }
    if(!['hello','welcome','pose'].includes(msg.t))return;
    const old=members.get(msg.id);
    if(old&&old.sequence>=msg.n)return;
    const record=readProfile(msg.id,msg);
    if(!record)return;
    if(!old&&members.size>=MAX_PLAYERS-1){
      if(msg.t==='hello')send('full',msg.id);
      return;
    }
    if(!accepted&&msg.t==='welcome')accepted=true;
    if(!accepted)return;
    members.set(msg.id,{...record,sequence:msg.n,seen:now()});
    if(msg.t==='hello')send('welcome',msg.id);
    publish();
  };
  if(!creating){
    send('hello');
    await wait(650);
    if(!accepted&&!full){send('hello');await wait(950);}
    if(!accepted){
      active=false;channel.close();
      throw new Error(full?'本地房间人数已满。':'没有找到本地房间，请先在另一窗口创建。');
    }
  }else send('hello');
  function tick(time=now()){
    if(!active||time-lastSend<INTERVAL)return;
    lastSend=time;
    let changed=false;
    for(const [id,record] of members)if(time-record.seen>STALE_MS){members.delete(id);changed=true;}
    if(changed)publish();
    try{send('pose');}catch{callbacks.onMessage('本地房间连接已断开。');}
  }
  // The low-rate fallback keeps a background tab discoverable when rAF stops.
  timer=setInterval(()=>tick(),1000);
  return {update:tick,leave(){
    if(!active)return;
    active=false;clearInterval(timer);
    try{send('bye');}catch{}
    channel.close();members.clear();publish();
  }};
}

async function joinVibeRoom(client,code,creating,callbacks){
  if(!client.isLoggedIn())throw new Error('请先登录并授权 Vibe Hub 账号。');
  const id=roomId(code);
  const meta=await client.rooms.get(id);
  if(creating&&meta&&meta.players>0)throw new Error('房号已被使用，请重新创建。');
  if(!creating){
    if(!meta||meta.open===false||meta.game!=='sky-courier'||meta.protocol!==VERSION)
      throw new Error('没有找到此邮差房间，请核对六位房号及游戏版本。');
    if(meta.players>=(meta.max||MAX_PLAYERS))throw new Error('房间已满，请选择其他房间。');
  }
  const room=await client.room.join(id,{topology:'host',forwardClientBroadcasts:false,
    migrateOnBackgroundMs:15000,realtime:{enabled:true}});
  try{
    if(creating&&!room.isHost)throw new Error('房号刚被他人创建，请重试。');
    if(room.isHost){
      await room.announce(ROOM_META);
    }
    return createVibeSync(room,callbacks);
  }catch(error){room.leave();throw error;}
}

function friendlyError(error,fallback){
  const detail=typeof error?.message==='string'?error.message:'';
  if(/AUTH_EXPIRED|UNAUTHORIZED|401/i.test(detail))return '授权已过期，请重新登录 Vibe Hub。';
  if(/^[\u3000-\u9fff]/u.test(detail))return detail.slice(0,120);
  return fallback;
}

export function createCourierOnline({getPose,getName,onPeers,onStatus=()=>{},notify=()=>{}}){
  const dialog=document.createElement('dialog');
  dialog.id='courier-online';dialog.className='online-room';
  dialog.setAttribute('aria-labelledby','online-title');
  dialog.innerHTML=`<div class="online-kicker">云海共同飞行</div><h2 id="online-title">好友房间</h2>
    <button class="dismiss" type="button" data-online-action="close" aria-label="关闭好友房间">×</button>
    <p class="online-description">与好友探索同一片群岛，互相看见彼此的位置和角色。每位邮差独立接单、赚钱和保存进度。</p>
    <div class="online-mode" role="group" aria-label="联机方式">
      <button type="button" id="online-vibe" data-online-action="network">Vibe Hub 联机</button>
      <button type="button" id="online-local" data-online-action="local">本地双窗口测试</button>
    </div>
    <section id="online-auth"></section>
    <div id="online-entry" class="online-entry">
      <button type="button" id="online-create" class="primary" data-online-action="create">创建好友房间</button>
      <form id="online-join-form">
        <label for="online-room-code">好友房号</label>
        <div class="online-input-row"><input id="online-room-code" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="输入六位数字" aria-label="好友房号"><button type="submit" id="online-join">加入房间</button></div>
      </form>
    </div>
    <section id="online-connected" hidden>
      <div class="online-ticket"><small>把房号发给你的好友</small><strong id="online-room-label"></strong><span id="online-member-count"></span></div>
      <ul id="online-members" aria-label="房间成员"></ul>
      <div class="online-connected-actions"><button type="button" data-online-action="copy" id="online-copy">复制房号</button><button type="button" data-online-action="leave" id="online-leave">退出房间</button><button type="button" data-online-action="close" class="primary" id="online-return">返回游戏</button></div>
    </section>
    <p id="online-status" class="online-status" role="status" aria-live="polite"></p>
    <p id="online-hint" class="online-hint"></p>`;
  document.body.append(dialog);
  const $=id=>dialog.querySelector('#'+id);
  const localAddress=location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  let mode=localAddress?'local':'network',client,clientTask,authError='',busy=false,transport=null,code='';
  let message='',members=[],signature='',interfaceSignature='';
  function state(){
    return {connected:!!transport,room:code,transport:mode,count:transport?members.length+1:0,message};
  }
  function updateStatus(force=false){
    const next=state(),key=JSON.stringify(next);
    if(key!==signature){signature=key;onStatus(next);}
    const hud=document.querySelector('[data-page="online"]');
    if(hud){
      const value=transport?'true':'false';
      if(hud.dataset.connected!==value)hud.dataset.connected=value;
      hud.title=transport?`房间 ${code} · ${members.length+1}/${MAX_PLAYERS} 人`:'打开好友房间（N）';
    }
    if(!dialog.open&&!force)return;
    const nextInterface=JSON.stringify([key,members,!!client,!!clientTask,busy,authError,
      client?.isLoggedIn(),client?.user?.name,safeName(getName())]);
    if(force||nextInterface!==interfaceSignature){interfaceSignature=nextInterface;render();}
  }
  function note(text){message=text;updateStatus();}
  function render(){
    const connected=!!transport,network=mode==='network',signedIn=!!client?.isLoggedIn();
    $('online-vibe').setAttribute('aria-pressed',String(network));
    $('online-local').setAttribute('aria-pressed',String(!network));
    $('online-vibe').disabled=busy||connected;
    $('online-local').disabled=busy||connected;
    $('online-auth').hidden=!network;
    const auth=$('online-auth');
    const authKey=network?JSON.stringify([signedIn,client?.user?.name,!!client,!!clientTask,authError,busy]):'local';
    if(auth.dataset.state!==authKey){
      auth.dataset.state=authKey;auth.replaceChildren();
      if(network){
        const status=document.createElement('span');
        status.textContent=signedIn?'已授权：'+safeName(client.user?.name):
          authError||(!client?'连接 Vibe Hub 后即可授权账号。':'请登录 Vibe Hub，才能跨设备联机。');
        const btn=document.createElement('button');
        btn.type='button';btn.dataset.onlineAction=signedIn?'logout':client?'login':'prepare';
        btn.textContent=signedIn?'退出授权':client?'授权登录':clientTask?'正在连接…':'连接 Vibe Hub';
        btn.disabled=busy||!!clientTask;
        auth.append(status,btn);
      }
    }
    $('online-entry').hidden=connected;
    $('online-connected').hidden=!connected;
    $('online-create').disabled=busy||network&&!signedIn;
    $('online-room-code').disabled=busy||network&&!signedIn;
    $('online-join').disabled=busy||network&&!signedIn;
    $('online-room-label').textContent=code;
    $('online-member-count').textContent=(members.length+1)+' / '+MAX_PLAYERS+' 名邮差';
    const list=$('online-members'),listKey=JSON.stringify([safeName(getName()),members]);
    if(list.dataset.members!==listKey){
      list.dataset.members=listKey;list.replaceChildren();
      const own=document.createElement('li');
      own.textContent=safeName(getName())+'（你）';list.append(own);
      for(const member of members){
        const li=document.createElement('li');li.textContent=member.name;list.append(li);
      }
    }
    $('online-status').textContent=message;
    $('online-hint').textContent=network?'跨设备联机请在 Vibe Hub 游玩页授权登录，房间最多 4 人。':
      '只在同一浏览器、同一游戏地址的窗口间通信，用来体验双人同屏；不同设备请选 Vibe Hub 联机。';
  }
  async function prepare(){
    if(client)return client;
    if(clientTask)return clientTask;
    authError='';
    clientTask=(async()=>{
      const sdk=await loadSDK();
      const result=await sdk.init({work:sdkWork()});
      client=result;
      client.onAuthChange(user=>{
        if(!user&&mode==='network'&&transport)leave('账号授权失效，请重新登录和加入。');
        else updateStatus();
      });
      return client;
    })().catch(error=>{
      authError=friendlyError(error,'无法连接 Vibe Hub。可以稍后重试或使用双窗口测试。');
      return null;
    }).finally(()=>{clientTask=null;updateStatus();});
    updateStatus();
    return clientTask;
  }
  function choose(next){
    if(busy||transport)return;
    mode=next;message='';
    updateStatus();
    if(mode==='network'&&location.protocol!=='file:')void prepare();
  }
  async function authenticate(){
    if(!client||busy)return;
    busy=true;note('等待 Vibe Hub 账号授权。');
    try{await client.login();note('授权成功，可以创建或加入好友房间。');}
    catch(error){note(friendlyError(error,'授权未完成。请通过 Vibe Hub 试玩页重试。'));}
    finally{busy=false;updateStatus();}
  }
  function leave(text='已退出房间。'){
    const previous=transport;
    transport=null;code='';members=[];
    previous?.leave();
    onPeers([]);
    note(text);
  }
  async function connect(creating){
    if(busy||transport)return;
    const wanted=creating?randomCode():$('online-room-code').value.trim();
    if(!validCode(wanted)){note('请输入正确的六位数字房号。');return;}
    if(mode==='network'&&!client?.isLoggedIn()){note('请先完成 Vibe Hub 授权。');return;}
    busy=true;note(creating?'正在创建房间…':'正在连接好友房间…');
    const callbacks={getPose,getName,onPeers,onMembers(next){
      members=next;updateStatus();
    },onMessage:note};
    try{
      const connection=mode==='network'?await joinVibeRoom(client,wanted,creating,callbacks):
        await createLocalSync(wanted,creating,callbacks);
      transport=connection;code=wanted;
      note(mode==='network'?'已进入联机房间，可以返回游戏。':'已进入本地双窗口房间。');
      notify('已加入好友房间 · '+code);
    }catch(error){
      members=[];onPeers([]);
      note(friendlyError(error,'未能加入房间，请检查网络、账号和房号后重试。'));
    }finally{busy=false;updateStatus();}
  }
  function close(){
    if(dialog.open)dialog.close();
  }
  async function copyCode(){
    try{await navigator.clipboard.writeText(code);note('房号已复制。');}
    catch{note('你的房号是 '+code+'，可直接告诉好友。');}
  }
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('click',event=>{
    const action=event.target.closest('[data-online-action]')?.dataset.onlineAction;
    if(action==='close')close();
    else if(action==='network'||action==='local')choose(action);
    else if(action==='prepare')void prepare();
    else if(action==='login')void authenticate();
    else if(action==='logout'){if(busy)return;leave('已退出 Vibe Hub 授权。');client?.logout();updateStatus();}
    else if(action==='create')void connect(true);
    else if(action==='leave')leave();
    else if(action==='copy')void copyCode();
  });
  $('online-join-form').addEventListener('submit',event=>{event.preventDefault();void connect(false);});
  globalThis.addEventListener('pagehide',()=>{if(transport)leave();});
  render();
  return {
    open(){
      if(!dialog.open)dialog.showModal();
      updateStatus(true);
      if(mode==='network'&&location.protocol!=='file:')void prepare();
    },
    close,leave,
    update(time){transport?.update(time);},
    get active(){return dialog.open;},
    get connected(){return !!transport;},
    get status(){return state();}
  };
}
