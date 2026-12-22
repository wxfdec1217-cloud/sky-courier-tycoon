import * as THREE from 'three';
import {createMasonry,tau,gold} from './mysteryMasonry.js';
import {addTownFair} from './courierFair.js';
import {fairOn,todayRecord} from '../story/courierFestival.mjs';

const baskets=createMasonry();
function flowerBasket(index){
  const group=new THREE.Group(),p=baskets(group);
  p.post('#bf7448',0,.18,0,.27,.33,'taper');
  for(let i=0;i<5;i++)p.post(i%2?'#f2bc67':'#ac6437',0,.075+.054*i,0,.259-.012*i,.037);
  p.form('arch',gold,[0,.28,0],[.27,.51,.38]);
  const color=['#ff7387','#ffc75b','#ce99ff'][index];
  for(let k=0;k<7;k++){
    const a=tau*k/7,x=.217*Math.sin(a),z=.217*Math.cos(a);
    const q=p.at(x,.4+.084*(k%3),z,a);
    q.form('leaf','#7db951',[0,.014,.069],[.124,.196,.089],[.68,0,0]);
    for(let j=0;j<5;j++){
      const b=tau*j/5;
      q.form('ball',k%3?color:'#fff1dd',[.099*Math.sin(b),.099*Math.cos(b),.126],[.092,.086,.043]);
    }
    q.form('ball','#ffdb64',[0,0,.173],[.061,.061,.036],null,true);
  }
  p.form('ring','#ffd786',[0,.014,0],[.47,.47,.48],[-Math.PI/2,0,0],true);
  p.form('star','#ffdd76',[0,1.23,0],[.145,.24,.051],null,true);
  p.glow('#ffba46',0,1.2,0,1.24,.75);
  p.finish();
  return group;
}

// The plaza is cached between visits. Reconcile it with the current save
// every time it becomes a destination, including a switch between profiles.
export function plazaCalendar(place,setNight){
  let booth,day,activity;
  const flowers=[];
  const points=[];
  function prepare(state){
    const record=todayRecord(state);
    if(day!==record.day){
      for(const point of points)place.points.splice(place.points.indexOf(point),1);
      points.length=0;
      booth?.dispose();
      booth=null;
      day=record.day;
      activity=fairOn(day);
      setNight(activity?.kind==='star');
      if(activity){
        booth=addTownFair(place,activity.kind);
        points.push({x:booth.x,z:booth.z,type:'fair',label:activity.name+' · 活动摊位',radius:2.25});
      }
      if(activity?.kind==='flower'&&!flowers.length){
        for(const [index,[x,z]] of [[8,50.2],[11.35,54.5],[5.8,58.4]].entries()){
          const model=flowerBasket(index);
          model.position.set(x,place.height(x,z)+.074,z);
          place.root.add(model);
          flowers.push({model,x,z,index,radius:1.82,type:'bouquet',label:['拾取粉蔷薇','拾取金盏花','拾取紫罗兰'][index]});
        }
      }
      place.points.push(...points);
    }
    for(const item of flowers){
      const visible=activity?.kind==='flower'&&!record.picked.includes(item.index);
      item.model.visible=visible;
      const at=place.points.indexOf(item);
      if(visible&&at<0)place.points.push(item);
      if(!visible&&at>=0)place.points.splice(at,1);
    }
  }
  return {prepare,update(t,player){
    booth?.update(t,player);
    for(const {model,index} of flowers)if(model.visible){
      model.rotation.y=t*.94+index;
      model.position.y=place.height(model.position.x,model.position.z)+.121+.058*Math.sin(t*2.45+index);
    }
  }};
}
