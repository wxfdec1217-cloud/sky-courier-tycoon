import * as THREE from 'three';
import {sphere} from '../models.js';

const cream='#fff2da',dark='#382239',pink='#ff99a1',gold='#ffc152';
const oval=(root,c,x,y,z,w,h,d,a=0)=>{
  const part=sphere(root,[w,h,d],[x,y,z],c);
  part.rotation.z=a;
  return part;
};
function animal(id){
  const cat=id==='pet_cat',rabbit=id==='pet_bunny';
  const fur=cat?'#efaa58':rabbit?'#fff9ed':'#cb8354',spot=cat?'#ae5b2f':rabbit?'#ffb8b9':'#78402c';
  const body=new THREE.Group(),head=new THREE.Group(),tail=new THREE.Group(),eyes=[];
  body.add(head,tail);
  head.position.set(0,.481,.019);
  tail.position.set(.127,.156,-.133);
  oval(body,fur,0,.23,0,.179,.204,.16);
  oval(body,cream,0,.199,.073,.138,.165,.093);
  oval(body,cat?'#159591':rabbit?'#ef7c88':'#b82639',0,.326,0,.19,.045,.169);
  oval(body,gold,0,.284,.18,.037,.04,.034);
  oval(head,fur,0,.035,0,.265,.224,.216);
  oval(head,cream,0,-.044,.157,.124,.078,.061);
  for(const s of [-1,1]){
    oval(body,fur,s*.157,.124,-.022,.085,.113,.114);
    oval(body,cream,s*.077,.061,.111,.064,.071,.077);
    if(cat){
      const ear=(c,x,y,z,r,h)=>{
        const mesh=new THREE.Mesh(new THREE.ConeGeometry(r,h,12),c);
        mesh.position.set(x,y,z);mesh.rotation.z=-s*.32;head.add(mesh);
      };
      ear(new THREE.MeshStandardMaterial({color:fur}),s*.175,.228,0,.119,.248);
      ear(new THREE.MeshStandardMaterial({color:pink}),s*.178,.229,.041,.078,.174);
      oval(head,spot,s*.215,-.006,.094,.052,.012,.049,s*.33);
      oval(head,spot,s*.214,-.047,.078,.045,.011,.042,s*.33);
    }else if(rabbit){
      oval(head,fur,s*.112,.316,-.032,.076,.202,.073,-s*.315);
      oval(head,pink,s*.121,.347,.024,.046,.14,.024,-s*.315);
    }else{
      oval(head,spot,s*.228,.05,.031,.091,.158,.121,s*.26);
      oval(head,cream,0,.086,.17,.059,.122,.037);
    }
    const eye=new THREE.Group();head.add(eye);eye.position.set(s*.115,.046,.192);
    oval(eye,dark,0,0,0,.026,.039,.018);
    oval(eye,'#ffffff',-.006,.013,.015,.008,.009,.006);eyes.push(eye);
    oval(head,'#ff9082',s*.16,-.007,.162,.033,.014,.011);
    oval(head,dark,s*.019,-.057,.217,.022,.006,.005,s*.27);
  }
  oval(head,cat||rabbit?pink:dark,0,-.028,.219,.023,.016,.013);
  if(cat)for(let i=-1;i<=1;i++)oval(head,spot,.049*i,.205,.117,.016,.057,.037,.16*i);
  oval(tail,rabbit?cream:fur,.102,.078,0,.053,.157,.059,-.63);
  oval(tail,cream,.176,.201,0,.061,.073,.059);
  if(rabbit)tail.scale.setScalar(.54);
  return {body,tick(time,asleep){
    head.rotation.y=.24*Math.sin(time*1.59);
    head.rotation.z=.078*Math.sin(time*2.23);
    head.position.y=.481+.009*Math.sin(time*3)-(asleep?.085:0);
    for(const eye of eyes)eye.scale.y=asleep||time%3.3<.121?.115:1;
    tail.rotation.z=.4*Math.sin(time*(cat?2.7:8));
  }};
}
export function makeCompanion(room,nestOffset={x:0,z:0}){
  const nest=new THREE.Group(),models=new Map();
  nest.name='courier-pet-nest';
  room.scene.add(nest);
  nest.position.set(room.nest.x+(nestOffset.x||0),.045,room.nest.z+(nestOffset.z||0));
  oval(nest,'#a75538',0,.074,0,.436,.13,.397);
  oval(nest,'#e5a54b',0,.111,0,.445,.109,.402);
  oval(nest,cream,0,.145,0,.419,.106,.363);
  oval(nest,'#e58775',0,.167,0,.341,.102,.31);
  for(let i=0;i<17;i++){
    const a=i*Math.PI*2/17;
    oval(nest,cream,.388*Math.sin(a),.173,.339*Math.cos(a),.088,.076,.076);
  }
  let current;
  function update(id,time,asleep=false){
    nest.visible=!!id;
    nest.position.set(room.nest.x+(nestOffset.x||0),.045,room.nest.z+(nestOffset.z||0));
    if(current&&current!==models.get(id))current.body.removeFromParent();
    if(!id){current=null;return;}
    if(!models.has(id))models.set(id,animal(id));
    current=models.get(id);
    const {body}=current;
    if(body.parent!==nest){
      nest.add(body);
      body.rotation.y=.44;
      body.position.set(0,.215,0);
    }
    current.tick(time,asleep);
  }
  function dispose(){
    nest.removeFromParent();
    for(const model of models.values())model.body.removeFromParent();
    const roots=[nest,...[...models.values()].map(model=>model.body)];
    for(const root of roots)root.traverse(node=>node.geometry?.dispose());
    models.clear();current=null;
  }
  return {update,nest,dispose};
}
