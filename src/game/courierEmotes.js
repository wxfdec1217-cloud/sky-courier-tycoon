// Small, deterministic in-place animations for the articulated courier rig.
// They do not move the actor's world-space root, affect collision, or spend energy.
export const EMOTES=Object.freeze([
  Object.freeze({id:'wave',name:'挥手',description:'和附近的朋友打个招呼。',symbol:'☀',duration:3.1}),
  Object.freeze({id:'dance',name:'开心舞步',description:'跳一段轻快的邮差舞。',symbol:'♫',duration:5.4}),
  Object.freeze({id:'bow',name:'鞠躬',description:'礼貌地向朋友致意。',symbol:'❧',duration:2.6}),
  Object.freeze({id:'sit',name:'坐下休息',description:'在原地坐下，移动时站起来。',symbol:'☘',duration:null}),
  Object.freeze({id:'cheer',name:'庆祝欢呼',description:'举起双手，开心地蹦跳。',symbol:'✦',duration:2.7}),
]);
const byId=new Map(EMOTES.map(emote=>[emote.id,emote]));
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const smooth=value=>{const t=clamp(value,0,1);return t*t*(3-2*t);};
const TAU=Math.PI*2;

export function sanitizeEmote(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||typeof raw.id!=='string'||
    !Number.isFinite(raw.time)||raw.time<0)return null;
  const emote=byId.get(raw.id);
  if(!emote||emote.duration!==null&&raw.time>=emote.duration)return null;
  // Sitting is held indefinitely. Only the entry animation needs its timer.
  return {id:emote.id,time:Math.floor(Math.min(raw.time,60)*100)/100};
}

function articulated(actor){
  const rig=actor?.userData;
  if(!rig?.body||!Array.isArray(rig.arms)||rig.arms.length!==2||
    !Array.isArray(rig.legs)||rig.legs.length!==2)return null;
  return rig;
}

// Restore a neutral *local* body pose, without changing the root's position/yaw.
export function resetCourierEmote(actor){
  const rig=articulated(actor);
  if(!rig)return;
  const {body,arms,legs,eyes}=rig;
  body.position.set(0,.06,0);
  body.rotation.set(0,0,0);
  for(const arm of arms)arm.rotation.set(0,0,0);
  for(const {thigh,shin,side} of legs){
    thigh.position.x=side*.15;
    thigh.rotation.set(0,0,0);
    shin.rotation.set(0,0,0);
  }
  for(const eye of eyes||[])eye.scale.y=.085;
}

function bodyBow(rig,angle){
  // Pivot at hip height so the upper body bows, and keep both feet planted.
  const hip=rig.hips??.34;
  rig.body.rotation.x=angle;
  rig.body.position.y=.06+hip*(1-Math.cos(angle));
  rig.body.position.z=-hip*Math.sin(angle);
  for(const {thigh} of rig.legs)thigh.rotation.x=-angle;
}

export function playCourierEmote(actor,id,timeElapsedSeconds){
  const rig=articulated(actor),emote=byId.get(id);
  if(!rig||!emote||!Number.isFinite(timeElapsedSeconds)||timeElapsedSeconds<0){
    if(rig)resetCourierEmote(actor);
    return false;
  }
  const t=timeElapsedSeconds;
  if(emote.duration!==null&&t>=emote.duration){
    resetCourierEmote(actor);return false;
  }
  const {body,arms,legs,eyes}=rig;
  resetCourierEmote(actor);
  const easeIn=smooth(t/.4);
  const weight=emote.duration===null?easeIn:easeIn*smooth((emote.duration-t)/.4);
  switch(id){
    case 'wave': {
      arms[1].rotation.set(-.33*weight,0,(1.84+.27*Math.sin(t*TAU*2))*weight);
      arms[0].rotation.set(.13*weight,0,-.08*weight);
      body.rotation.z=-.046*weight;
      body.rotation.y=.1*Math.sin(t*TAU*.55)*weight;
      break;
    }
    case 'dance': {
      const beat=t*TAU*1.65,swing=Math.sin(beat*.5),bounce=Math.max(0,Math.sin(beat));
      body.position.y=.06+.14*bounce*weight;
      body.rotation.set(.06*Math.cos(beat)*weight,.33*swing*weight,.12*swing*weight);
      arms.forEach((arm,i)=>{
        const side=i?1:-1;
        arm.rotation.set(-.34*Math.sin(beat*.5+side*.9)*weight,0,
          side*(.92+.47*Math.sin(beat*.5+side*.8))*weight);
      });
      for(const {thigh,shin,side} of legs){
        thigh.rotation.x=.55*swing*side*weight;
        thigh.rotation.z=side*.22*bounce*weight;
        shin.rotation.x=.38*Math.max(0,-swing*side)*weight;
      }
      break;
    }
    case 'bow': {
      const bend=smooth((t-.17)/.63)*smooth((2.45-t)/.73);
      bodyBow(rig,.67*bend);
      arms[0].rotation.set(-.32*bend,0,.06*bend);
      arms[1].rotation.set(-.47*bend,0,-.16*bend);
      break;
    }
    case 'sit': {
      // Ground sitting: lower the hip, stretch the thighs forwards and keep
      // the feet above the floor instead of using the horse riding pose.
      const seated=smooth(t/.64);
      body.position.y=.06-.255*seated;
      body.rotation.x=.025*seated;
      for(const {thigh,shin,side} of legs){
        thigh.rotation.set(-1.48*seated,0,side*.08*seated);
        shin.rotation.x=.37*seated;
      }
      arms[0].rotation.set(-.41*seated,0,-.08*seated);
      arms[1].rotation.set(-.41*seated,0,.08*seated);
      break;
    }
    case 'cheer': {
      const bounce=Math.max(0,Math.sin(t*TAU*1.35));
      body.position.y=.06+.21*bounce*weight;
      body.rotation.x=-.075*weight;
      for(let i=0;i<arms.length;i++){
        arms[i].rotation.set(-.22*weight,0,(i?1:-1)*(1.58+.21*bounce)*weight);
      }
      for(const {thigh,shin,side} of legs){
        thigh.rotation.x=-.42*bounce*weight;
        thigh.rotation.z=side*.1*bounce*weight;
        shin.rotation.x=.48*bounce*weight;
      }
      break;
    }
  }
  for(const eye of eyes||[])eye.scale.y=t%4.36<.14?.012:.085;
  return true;
}
