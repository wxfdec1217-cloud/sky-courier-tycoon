import * as THREE from 'three';
import {atlas,bearing,airDistance,wrap} from '../story/skyRoutes.mjs';
import {START_Z} from '../story/courierRun.mjs';

const {smoothstep,lerp}=THREE.MathUtils;
const up=new THREE.Vector3(0,1,0);
const vec=p=>new THREE.Vector3(p.x,p.y,p.z);

// One point on the actual walkable surface serves as both the navigation
// beacon and the last frame of the approach. Public squares have local offsets.
export function landingPad(id,area){
  if(id==='home')return {point:new THREE.Vector3(0,area.height(0,START_Z)+.02,START_Z),yaw:Math.PI};
  if(atlas[id].residential)return {point:new THREE.Vector3(0,.022,-7.32),yaw:0};
  const {x,z}=area.spawn;
  return {point:new THREE.Vector3(x,area.height(x,z),z),yaw:area.yaw};
}

// Transform the sky into the destination's coordinates. Ground, NPCs, collision
// and garden stay in their original frame from the first sighting to touchdown.
export function flightSpace(scene,loadSite,launch){
  const skyMap=new THREE.Group(),nearby=new Map(),orientation=new Map();
  scene.add(skyMap);
  let target,pad,area,angle;
  function pose(site){
    const base=loadSite(site.id);
    const dock=landingPad(site.id,base);
    if(!orientation.has(site.id)){
      const heading=site===launch.origin?bearing(launch.target,site):bearing(launch.origin,site);
      orientation.set(site.id,heading-dock.yaw);
    }
    return {base,dock,yaw:orientation.get(site.id)};
  }
  function clear(keepTarget=false){
    if(!keepTarget)area?.root.removeFromParent();
    for(const [id,pivot] of nearby){
      loadSite(id).root.removeFromParent();
      pivot.removeFromParent();
    }
    nearby.clear();
  }
  function aim(g){
    clear();
    target=g.target;
    const {base,dock,yaw}=pose(target);
    area=base;pad=dock;angle=-yaw;
    skyMap.rotation.y=angle;
    skyMap.position.copy(pad.point).sub(vec(target).applyAxisAngle(up,angle));
    skyMap.updateMatrixWorld(true);
    if(area.indoors)area.points.find(pt=>pt.type==='door')?.enter();
    area.root.visible=true;
    scene.add(area.root);
    return {area,pad,angle};
  }
  function update(g,position){
    position.set(g.x,g.y,g.z).applyMatrix4(skyMap.matrixWorld);
    // Preserve the entry side on a straight flight, even if the rider dives
    // below the pad. Give a rider circling in from the back clearance over roofs.
    const front=Math.cos(bearing(g,target)+angle-pad.yaw);
    const lift=1-smoothstep(front,.49,.94);
    const clearance=(1-smoothstep(g.left,18,45))*(3.8+lift*10);
    position.y=lerp(position.y,Math.max(position.y,pad.point.y+clearance),1-smoothstep(g.left,25,48));
    // Free flight can pass close to a different island. Use its cached real
    // geometry too. Hold its pose if the player changes course mid-flight.
    for(const site of Object.values(atlas)){
      if(site===target)continue;
      const d=airDistance(site,g);
      const pivot=nearby.get(site.id);
      if(d>89){
        if(pivot){pivot.removeFromParent();loadSite(site.id).root.removeFromParent();nearby.delete(site.id);}
        continue;
      }
      if(pivot||d>80)continue;
      const {base,dock,yaw}=pose(site);
      const anchor=new THREE.Group();
      anchor.rotation.y=yaw;
      anchor.position.copy(vec(site)).sub(dock.point.clone().applyAxisAngle(up,yaw));
      base.root.visible=true;
      anchor.add(base.root);skyMap.add(anchor);
      nearby.set(site.id,anchor);
    }
  }
  return {skyMap,aim,update,dispose(keepTarget){clear(keepTarget);skyMap.removeFromParent();}};
}

// Interpolate the view about the rider, not through the rider. At t=1 the
// camera and target match the ground orbit exactly, including its field of view.
export function descend({horse,view,pad,saddle,timed,goal,lean}){
  const start=horse.position.clone(),fromYaw=horse.rotation.y,pitch=horse.rotation.x;
  const fromOffset=view.position.clone().sub(start),endOffset=goal.eye.clone().sub(goal.target);
  const yaw=Math.atan2(fromOffset.x,fromOffset.z);
  const turn=wrap(Math.atan2(endOffset.x,endOffset.z)-yaw);
  const radius=p=>Math.hypot(p.x,p.z);
  const focus=new THREE.Vector3();
  view.getWorldDirection(focus);
  focus.multiplyScalar(radius(fromOffset)/Math.hypot(focus.x,focus.z)).add(fromOffset);
  const endFocus=goal.target.clone().sub(pad.point);
  const fov=view.fov,look=new THREE.Vector3();
  let elapsed=0;
  const duration=1.62+Math.max(0,start.y-pad.point.y-5)*.085;
  return (dt,clock)=>{
    elapsed+=dt;
    const u=Math.min(1,elapsed/duration);
    const t=Math.min(1,elapsed/(duration+(timed?0:.78)));
    const travel=1-(1-u)**2;
    const height=smoothstep(u,.032,1);
    horse.position.lerpVectors(start,pad.point,travel);
    horse.position.y=lerp(start.y,pad.point.y,height);
    const straighten=smoothstep(u,0,.9);
    horse.rotation.set(pitch*(1-straighten)+.095*Math.sin(Math.PI*u),
      fromYaw+wrap(pad.yaw-fromYaw)*straighten,0,'YXZ');
    const air=1-smoothstep(u,.57,.99);
    if(!timed&&u>=1)saddle.mount(1-smoothstep(elapsed-duration,0,.78));
    saddle.tick(clock,1-u,air,lean*(1-straighten));
    const k=smoothstep(t,0,1),a=yaw+turn*k;
    const length=lerp(radius(fromOffset),radius(endOffset),k);
    look.lerpVectors(focus,endFocus,k).add(horse.position);
    view.position.set(length*Math.sin(a),lerp(fromOffset.y,endOffset.y,k),length*Math.cos(a))
      .add(horse.position).addScaledVector(endFocus,k);
    view.lookAt(look);
    view.fov=lerp(fov,goal.fov,k);
    view.updateProjectionMatrix();
    return t;
  };
}
