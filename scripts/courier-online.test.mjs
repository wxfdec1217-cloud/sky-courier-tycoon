import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import * as THREE from 'three';

// Load the actual browser module, including its CSS dependency, through Vite.
// No network authorization or real VibeHub room is needed for these tests.
const server=await createServer({
  root:fileURLToPath(new URL('../',import.meta.url)),
  configFile:false,
  server:{middlewareMode:true,watch:null,hmr:false},
});
after(()=>server.close());
const {sanitizeNetworkPose,createLocalSync,createVibeSync,mergeRoomHistory}=await server.ssrLoadModule('/src/game/courierOnline.js');
const {sanitizeCourierPose,createCourierPeers}=await server.ssrLoadModule('/src/game/courierPeers.js');
const {createRoomWorldSession,ROOM_START_MINUTE,ROOM_END_MINUTE,ROOM_SLEEP_MS}=await server.ssrLoadModule('/src/story/courierRoomState.mjs');

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,message,timeout=4000){
  const deadline=performance.now()+timeout;
  while(performance.now()<deadline){
    if(check())return;
    await wait(20);
  }
  assert.fail(message);
}
function flight(x=7){
  return {
    space:'air',x,y:10,z:8,yaw:1,air:.54,pitch:.1,lean:.3,speed:8,mounted:true,
    arrival:{site:'home',x:1,y:2,z:3,yaw:4},
  };
}
function player(name){
  const view={peers:[],members:[],chat:[],x:7,room:null};
  return Object.assign(view,{
    getName:()=>name,getPose:()=>view.pose??flight(view.x),
    onPeers:peers=>{view.peers=peers;},
    onMembers:members=>{view.members=members;},
    onChat:message=>view.chat.push(message),
    onMessage:()=>{},
    onRoomState:room=>{view.room=room;},
  });
}

test('Network poses retain the actual flight and arrival state, while malformed input is rejected',()=>{
  const pose=sanitizeNetworkPose(flight());
  assert.equal(pose.air,.54);
  assert.equal(pose.pitch,.1);
  assert.equal(pose.lean,.3);
  assert.equal(pose.arrival.site,'home');
  assert.equal(pose.arrival.x,1);
  const styled=sanitizeNetworkPose({...flight(),look:{coat:'#123456',style:2,costume:'outfit_red',hat:999}});
  assert.equal(styled.look.coat,'#123456');
  assert.equal(styled.look.style,2);
  assert.equal(styled.look.costume,'outfit_red');
  assert.ok(styled.look.hat<7);
  for(const sanitize of [sanitizeNetworkPose,sanitizeCourierPose]){
    for(const pet of ['pet_cat','pet_dog','pet_bunny']){
      const petFlight=sanitize({...flight(),pet,parcel:true,petAboard:true});
      assert.equal(petFlight.pet,pet);
      assert.equal(Object.hasOwn(petFlight,'petAboard'),false);
    }
    assert.equal(sanitize({...flight(),pet:'invalid',parcel:true,petAboard:true}).pet,'');
  }
  assert.equal(sanitizeNetworkPose({...flight(),x:Infinity}),null);
  assert.equal(sanitizeNetworkPose({...flight(),space:'ground:unknown'}),null);
  assert.equal(sanitizeNetworkPose({...flight(),arrival:{site:'invalid',x:0,y:0,z:0,yaw:0}}).arrival,null);
  assert.equal(sanitizeNetworkPose({...flight(),arrival:{site:{},x:0,y:0,z:0,yaw:0}}).arrival,null);
  const limited=sanitizeNetworkPose({...flight(),air:50,speed:500,pitch:50,lean:-50});
  assert.equal(limited.air,1);assert.equal(limited.speed,48);
  assert.equal(limited.pitch,.8);assert.equal(limited.lean,-1);
  const bed=sanitizeNetworkPose({...flight(),space:'room:home',mounted:false,sleeping:true,emote:{id:'wave',elapsed:0}});
  assert.equal(bed.sleeping,true);assert.equal(bed.emote,null);
  assert.equal(sanitizeNetworkPose({...flight(),sleeping:true}).sleeping,false);
});

test('Room pet models stay in spaced home nests during flights and clean up after peers leave',()=>{
  const previousDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
  const context={measureText:text=>({width:Array.from(text).length*14}),beginPath(){},roundRect(){},fill(){},stroke(){},
    moveTo(){},lineTo(){},fillText(){},scale(){}};
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({width:0,height:0,getContext:()=>context})}});
  const roomScene=new THREE.Scene(),flightScene=new THREE.Scene();
  const room={scene:roomScene,nest:{x:0,z:0}};
  const peers=createCourierPeers(flightScene,pose=>({x:pose.x,y:pose.y,z:pose.z,yaw:pose.yaw}),()=>{},room);
  const camera=new THREE.PerspectiveCamera();camera.position.set(0,1.6,8);
  const idle=(id,x)=>({id,name:id,pose:{space:'room:home',x,y:0,z:0,yaw:0,mounted:false,pet:id==='A'?'pet_cat':'pet_dog'}});
  try{
    peers.setPeers([idle('A',0),idle('B',1)]);
    peers.update(.016,1,camera,null,roomScene);
    assert.equal(peers.visibleNestPetCount,2);
    const nests=roomScene.children.filter(node=>node.name==='courier-pet-nest');
    const nestXs=nests.map(nest=>nest.position.x).sort((a,b)=>a-b);
    assert.deepEqual(nestXs,[.98,1.96]);

    peers.setPeers([{id:'A',name:'A',pose:{...flight(),pet:'pet_cat',parcel:true,petAboard:true}}]);
    peers.update(.016,2,camera,null,flightScene);
    assert.equal(peers.visibleNestPetCount,0);
    assert.equal(nests[0].parent,roomScene);
    assert.equal(nests[0].visible,true);

    peers.setPeers([idle('A',0)]);
    peers.update(.016,3,camera,null,roomScene);
    assert.equal(peers.visibleNestPetCount,1);

    peers.setPeers([]);
    assert.equal(peers.size,0);
    assert.equal(peers.visibleNestPetCount,0);
    assert.equal(nests.every(nest=>nest.parent===null),true);
    assert.equal(roomScene.children.some(node=>node.name==='online-courier'),false);
    assert.equal(flightScene.children.some(node=>node.name==='online-courier'),false);
  }finally{
    peers.dispose();
    if(previousDocument)Object.defineProperty(globalThis,'document',previousDocument);else delete globalThis.document;
  }
});

test('The room host synchronizes time and advances only when every member confirms sleep',()=>{
  const records=[{id:'A',name:'甲'},{id:'B',name:'乙'}];
  const checkpoints=[];
  let a,b;
  a=createRoomWorldSession({self:'A',sendAction(){},broadcast:payload=>b.receiveState(payload),
    onCheckpoint:state=>checkpoints.push(structuredClone(state))});
  b=createRoomWorldSession({self:'B',sendAction:command=>a.receiveAction('B',command),broadcast(){}});
  a.activateHost(null,records,1000);
  assert.equal(a.snapshot.day,1);
  assert.equal(b.snapshot.minute,ROOM_START_MINUTE);
  a.tick(6000);b.receiveState(a.payload());
  assert.equal(a.snapshot.minute,ROOM_START_MINUTE+5);
  assert.equal(b.snapshot.minute,a.snapshot.minute);
  a.tick(1e8);b.receiveState(a.payload());
  assert.equal(b.snapshot.minute,ROOM_END_MINUTE);
  assert.equal(a.requestSleep(),true);
  assert.equal(a.snapshot.day,1);
  assert.deepEqual(b.snapshot.sleeping,['A']);
  assert.equal(b.requestSleep(),true);
  assert.equal(a.snapshot.day,1);
  assert.equal(b.snapshot.sleepTransition,true);
  assert.deepEqual(b.snapshot.sleeping,['A','B']);
  assert.equal(a.cancelSleep(),false);
  a.tick(1e8+ROOM_SLEEP_MS-1);
  assert.equal(a.snapshot.day,1);
  a.tick(1e8+ROOM_SLEEP_MS);
  assert.equal(a.snapshot.day,2);
  assert.equal(b.snapshot.day,2);
  assert.equal(b.snapshot.minute,ROOM_START_MINUTE);
  assert.deepEqual(b.snapshot.sleeping,[]);
  assert.equal(b.snapshot.sleepTransition,false);
  assert.equal(checkpoints.at(-1).day,2);
  // A duplicate reliable sleep message from the previous night is harmless.
  assert.equal(a.receiveAction('B',{action:'sleep',ready:true,day:1,number:1}),false);
  assert.equal(a.snapshot.day,2);
  a.requestSleep();b.requestSleep();
  assert.equal(a.snapshot.sleepTransition,true);
  a.setParticipants(records.slice(0,1));
  assert.deepEqual(a.snapshot.sleeping,[]);
  assert.equal(a.snapshot.sleepTransition,false);
  a.tick(1e8+2*ROOM_SLEEP_MS);
  assert.equal(a.snapshot.day,2);
});

test('Room house commands merge independently and guest previews wait for authoritative acknowledgment',()=>{
  const members=[{id:'A',name:'甲'},{id:'B',name:'乙'}];
  let a,b,commands=[];
  a=createRoomWorldSession({self:'A',sendAction(){},broadcast:payload=>b.receiveState(payload)});
  b=createRoomWorldSession({self:'B',sendAction:command=>commands.push(command),broadcast(){}});
  a.activateHost(null,members,0);
  b.submitShared({furniture:['rug'],decor:{furniture:{rug:{style:2}}}});
  assert.equal(b.snapshot.pending,true);
  assert.deepEqual(b.snapshot.furniture,['rug']);
  a.submitShared({houseLevel:1,furniture:['lamp'],decor:{theme:'sky'}});
  assert.equal(b.snapshot.pending,true);
  assert.deepEqual(b.snapshot.furniture,['lamp','rug']);
  assert.equal(b.snapshot.decor.theme,'sky');
  a.receiveAction('B',commands.shift());
  assert.equal(b.snapshot.pending,false);
  assert.equal(a.snapshot.houseLevel,1);
  assert.deepEqual(a.snapshot.furniture,['lamp','rug']);
  assert.equal(a.snapshot.decor.furniture.rug.style,2);
  assert.equal(b.snapshot.revision,a.snapshot.revision);
});

test('Local room history preserves each player slot while network history merges by room number',()=>{
  const first={code:'123456',identity:'local-first',name:'甲',day:2,minute:720,updatedAt:100,created:true};
  const second={code:'123456',identity:'local-second',name:'乙',day:3,minute:600,updatedAt:200};
  const third={code:'654321',identity:'local-first',name:'甲',day:1,minute:420,updatedAt:300};
  const current=mergeRoomHistory('local',[first,second],[third,{...first,day:4,updatedAt:400,created:false}]);
  assert.equal(current.length,3);
  assert.deepEqual(current.map(entry=>entry.identity+':'+entry.code),['local-first:123456','local-first:654321','local-second:123456']);
  assert.equal(current[0].created,true);
  assert.equal(current[0].day,4);
  const cloud=mergeRoomHistory('network',[{...first,identity:'account-a'}],[{...second,identity:'account-a'}]);
  assert.equal(cloud.length,1);
  assert.equal(cloud[0].day,3);
  assert.equal(cloud[0].created,true);
});

test('Local roommates reload their shared checkpoint, preserving the day, furniture and common time',async()=>{
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const storage=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),
  }});
  const random=new Uint32Array(1);crypto.getRandomValues(random);
  const code=String(100000+random[0]%900000);
  const first=player('甲'),second=player('乙');
  let a,b,reopened;
  try{
    a=await createLocalSync(code,true,first);
    b=await createLocalSync(code,false,second);
    const tick=()=>{const time=performance.now();a.update(time);b.update(time);};
    await until(()=>{tick();return first.room?.participants.length===2&&second.room?.participants.length===2;},'Room roster not synchronized');
    a.submitShared({furniture:['rug'],decor:{theme:'forest'}});
    a.requestSleep();
    await until(()=>{tick();return second.room?.sleeping.length===1;},'Sleep vote was not shared');
    assert.equal(first.room.day,1);
    b.requestSleep();
    await until(()=>{tick();return first.room.sleepTransition&&second.room.sleepTransition;},'Sleep transition not synchronized');
    assert.equal(first.room.day,1);
    await until(()=>{tick();return first.room.day===2&&second.room.day===2;},'Shared day never advanced',8000);
    assert.equal(first.room.minute,second.room.minute);
    b.leave();a.leave();
    reopened=await createLocalSync(code,false,player('甲'));
    assert.equal(reopened.roomState.day,2);
    assert.equal(reopened.roomState.decor.theme,'forest');
    assert.deepEqual(reopened.roomState.furniture,['rug']);
    assert.deepEqual(reopened.roomState.sleeping,[]);
  }finally{
    reopened?.leave();b?.leave();a?.leave();
    if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);else delete globalThis.localStorage;
  }
});

test('Two local BroadcastChannel peers discover each other, sync position and remove a departing peer',async()=>{
  const random=new Uint32Array(1);crypto.getRandomValues(random);
  const code=String(100000+random[0]%900000);
  const first=player('邮差甲'),second=player('邮差乙');
  const a=await createLocalSync(code,true,first);
  let b;
  try{
    b=await createLocalSync(code,false,second);
    const tick=()=>{
      const time=performance.now();
      a.update(time);b.update(time);
    };
    await until(()=>{
      tick();
      return first.peers[0]?.name==='邮差乙'&&second.peers[0]?.name==='邮差甲';
    },'Local roommates did not exchange poses');
    assert.equal(first.peers[0].pose.air,.54);
    first.x=19;
    await until(()=>{
      tick();
      return second.peers[0]?.pose.x===19;
    },'Updated position was not received');
    first.pose={...flight(19),pet:'pet_cat',parcel:true,petAboard:true};
    await until(()=>{tick();return second.peers[0]?.pose.parcel===true;},'Delivery pose was not synchronized');
    assert.equal(Object.hasOwn(second.peers[0].pose,'petAboard'),false);
    first.pose={space:'room:home',x:0,y:0,z:0,yaw:0,mounted:false,pet:'pet_cat'};
    await until(()=>{tick();return second.peers[0]?.pose.space==='room:home';},'Home pose was not synchronized');
    assert.equal(second.peers[0].pose.pet,'pet_cat');
    b.leave();
    await until(()=>first.peers.length===0&&first.members.length===0,'Departing courier was not removed');
  }finally{
    b?.leave();a.leave();
  }
});

test('Local chat is confined to the current room, echoes once and stops on leave',async()=>{
  const code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%899999);
  const host=player('甲'),guest=player('乙'),other=player('丙');
  const a=await createLocalSync(code,true,host);
  let b,c;
  try{
    c=await createLocalSync(String(Number(code)+1),true,other);
    b=await createLocalSync(code,false,guest);
    await until(()=>host.members.length===1&&guest.members.length===1,'Missing local roommate');
    assert.equal(b.sendChat('  \t\n '),false);
    assert.equal(b.sendChat('字'.repeat(161)),false);
    const greeting='一起去送信吗？📮';
    assert.equal(b.sendChat(greeting),true);
    await until(()=>host.chat.length>0,'Guest chat did not arrive');
    const reply='🌙'.repeat(160);
    assert.equal(a.sendChat(reply),true);
    await until(()=>guest.chat.length>=2,'Host chat did not arrive');
    const messages=[
      {id:guest.room.selfId,name:'乙',text:greeting,mine:false},
      {id:host.room.selfId,name:'甲',text:reply,mine:true},
    ];
    assert.deepEqual(host.chat,messages);
    assert.deepEqual(guest.chat,messages.map(m=>({...m,mine:!m.mine})));
    assert.deepEqual(other.chat,[]);
    b.leave();
    assert.equal(b.sendChat('已经离开'),false);
    assert.equal(guest.chat.length,2);
  }finally{
    b?.leave();c?.leave();a.leave();
  }
});

function mockNetwork(){
  const rooms=new Map();
  return {
    create(id,host){
      const room={
        peerId:id,isHost:host,hostId:'A',
        announceCount:0,
        onHostChange(fn){this.hostChange=fn;return this;},
        onPeer(fn){this.peer=fn;return this;},
        onMessage(fn){this.receive=fn;return this;},
        createTicker(hz,fn){
          assert.equal(hz,15);
          room.tick=fn;
          return {stop(){room.tick=null;}};
        },
        reliable:[],
        send(msg){
          room.reliable.push(structuredClone(msg));
          for(const peer of rooms.values())if(peer!==room)peer.receive?.(structuredClone(msg),id);
        },
        sendToHost(msg){
          room.reliable.push(structuredClone(msg));
          rooms.get(room.hostId)?.receive?.(structuredClone(msg),id);
        },
        sendRealtime(msg){
          for(const peer of rooms.values())if(peer!==room)peer.receive?.(structuredClone(msg),id);
        },
        sendRealtimeToHost(msg){
          rooms.get(room.hostId)?.receive?.(structuredClone(msg),id);
        },
        announce(meta){
          assert.equal(meta.listed,false);assert.equal(meta.max,4);
          this.announceCount++;
          return Promise.resolve();
        },
        leave(){rooms.delete(id);},
      };
      rooms.set(id,room);
      return room;
    },
    migrate(hostId){
      for(const room of rooms.values()){
        room.isHost=room.peerId===hostId;room.hostId=hostId;
      }
      for(const room of rooms.values())room.hostChange();
    },
  };
}

test('Room chat uses reliable host relay, validates the sender and survives a host change',()=>{
  const net=mockNetwork();
  const a=net.create('A',true),b=net.create('B',false),c=net.create('C',false);
  const host=player('甲'),guest=player('乙'),third=player('丙');
  const ta=createVibeSync(a,host),tb=createVibeSync(b,guest),tc=createVibeSync(c,third);
  try{
    b.tick();c.tick();a.tick();
    assert.equal(tb.sendChat('   '),false);
    assert.equal(tb.sendChat('📮'.repeat(161)),false);
    const text='我在风铃街市等你！';
    assert.equal(tb.sendChat(text),true);
    const request=b.reliable.find(msg=>msg.t==='chat-send');
    const relay=a.reliable.find(msg=>msg.t==='chat');
    assert.ok(request&&relay,'Guest messages must travel over both reliable channels');
    assert.equal(relay.id,'B');assert.equal(relay.name,'乙');
    a.receive(request,'B');
    a.receive({...request,n:request.n+1},'outsider');
    c.receive({...relay,n:relay.n+1},'B');
    c.receive(relay,'A');
    for(const viewer of [host,guest,third]){
      assert.deepEqual(viewer.chat,[{id:'B',name:'乙',text,mine:viewer===guest}]);
    }
    // A client cannot choose another participant's identity in its request.
    a.receive({...request,n:1,id:'B',name:'乙',text:'出发啦'},'C');
    assert.deepEqual(guest.chat.at(-1),{id:'C',name:'丙',text:'出发啦',mine:false});
    net.migrate('B');a.tick();c.tick();b.tick();
    assert.equal(ta.sendChat('我到了'),true);
    assert.deepEqual(third.chat.at(-1),{id:'A',name:'甲',text:'我到了',mine:false});
    assert.equal(third.chat.length,3);
    ta.leave();
    assert.equal(ta.sendChat('已离开'),false);
    assert.equal(third.chat.length,3);
  }finally{
    ta.leave();tb.leave();tc.leave();
  }
});

test('SDK state-sync sends poses to the host, relays validated snapshots, and continues after host migration',()=>{
  const net=mockNetwork();
  const a=net.create('A',true),b=net.create('B',false),c=net.create('C',false);
  const first=player('甲'),second=player('乙'),third=player('丙');
  const ta=createVibeSync(a,first),tb=createVibeSync(b,second),tc=createVibeSync(c,third);
  try{
    b.tick();c.tick();a.tick();
    assert.deepEqual(first.peers.map(p=>p.name).sort(),['丙','乙']);
    assert.deepEqual(second.peers.map(p=>p.name).sort(),['丙','甲']);
    assert.deepEqual(third.peers.map(p=>p.name).sort(),['乙','甲']);
    assert.equal(second.peers.find(p=>p.id==='A').pose.air,.54);

    // A malformed update must not erase a valid pose or supersede its sequence.
    a.receive({v:1,t:'pose',n:999,name:'bad',pose:{...flight(),x:NaN}},'B');
    b.receive({v:1,t:'snapshot',n:999,players:[]},'outsider');
    assert.equal(second.peers.length,2);
    second.x=12;b.tick();a.tick();
    assert.equal(first.peers.find(p=>p.id==='B').name,'乙');
    assert.equal(third.peers.find(p=>p.id==='B').pose.x,12);

    // Dropping one connection removes the player from the host's next snapshot.
    a.peer({type:'leave',id:'C'});a.tick();
    assert.equal(first.peers.length,1);
    assert.equal(second.peers.length,1);

    // A new host receives poses from both other participants and rebroadcasts.
    net.migrate('B');
    a.tick();c.tick();b.tick();
    assert.equal(b.announceCount,1);
    assert.deepEqual(first.peers.map(p=>p.name).sort(),['丙','乙']);
    assert.deepEqual(second.peers.map(p=>p.name).sort(),['丙','甲']);
    assert.deepEqual(third.peers.map(p=>p.name).sort(),['乙','甲']);
  }finally{
    ta.leave();tb.leave();tc.leave();
  }
});
