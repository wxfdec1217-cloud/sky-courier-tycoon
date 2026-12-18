import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';

// Load the actual browser module, including its CSS dependency, through Vite.
// No network authorization or real VibeHub room is needed for these tests.
const server=await createServer({
  root:fileURLToPath(new URL('../',import.meta.url)),
  configFile:false,
  server:{middlewareMode:true,watch:null,hmr:false},
});
after(()=>server.close());
const {sanitizeNetworkPose,createLocalSync,createVibeSync}=await server.ssrLoadModule('/src/game/courierOnline.js');

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,message){
  const deadline=performance.now()+4000;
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
  const view={peers:[],members:[],x:7};
  return Object.assign(view,{
    getName:()=>name,getPose:()=>flight(view.x),
    onPeers:peers=>{view.peers=peers;},
    onMembers:members=>{view.members=members;},
    onMessage:()=>{},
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
  assert.equal(sanitizeNetworkPose({...flight(),x:Infinity}),null);
  assert.equal(sanitizeNetworkPose({...flight(),space:'ground:unknown'}),null);
  assert.equal(sanitizeNetworkPose({...flight(),arrival:{site:'invalid',x:0,y:0,z:0,yaw:0}}).arrival,null);
  assert.equal(sanitizeNetworkPose({...flight(),arrival:{site:{},x:0,y:0,z:0,yaw:0}}).arrival,null);
  const limited=sanitizeNetworkPose({...flight(),air:50,speed:500,pitch:50,lean:-50});
  assert.equal(limited.air,1);assert.equal(limited.speed,48);
  assert.equal(limited.pitch,.8);assert.equal(limited.lean,-1);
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
    b.leave();
    await until(()=>first.peers.length===0&&first.members.length===0,'Departing courier was not removed');
  }finally{
    b?.leave();a.leave();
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
