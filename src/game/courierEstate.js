import * as THREE from 'three';
import {createMasonry,wood,bronze,gold,marble,tau} from './mysteryMasonry.js';
import {finishDistrict} from './courierSurfaces.js';
import {islandHeight,islandCottage} from './skyIslandTerrain.js';
import {yardKeys} from '../story/delivery.mjs';

const cream='#fff0cf',blue='#284877',sky='#5382ac',rose='#b9435b',green='#296755';
const sides=[-1,1];
function flower(p,x,y,z,r,daisy=false){
  for(const s of sides)p.form('leaf',s<0?'#517b43':'#77a54c',[x+s*r*.78,y-r*.4,z],[r,.5*r,r*.63],[0,0,s*.55]);
  for(let i=0;i<5;i++){
    const a=tau*i/5;
    p.form('ball',daisy?cream:i%2?'#ff92a0':'#e85074',[x+r*.56*Math.cos(a),y+r*.56*Math.sin(a),z+.03],[r*.55,r*.55,r*.56]);
  }
  p.form('ball','#ffd063',[x,y,z+r*.5+.03],[r*.38,r*.38,r*.32]);
}
function moon(p,r){
  p.form('moon',gold,[0,0,0],[r*1.19,r*1.19,.105],[0,0,.43]);
  p.form('star','#ffde83',[r*.4,r*.25,0],[r*.77,r*.77,.06]);
}
function opening(p,r,h,trim,door=false){
  const pane=door?wood:'#ffdf98';
  for(const [rad,color,z] of [[r+.087,trim,.028],[r,'#664444',.074],[r-.047,pane,.103]]){
    p.box(color,0,h/2,z,rad*2,h,.065);
    p.form('glass',color,[0,h,z],[rad,rad,.065]);
  }
  p.form('arch',gold,[0,h,.152],[r,r,.45]);
  p.box(trim,0,h,.156,r*2,.055,.046);
  p.box(trim,0,.015,.092,r*2+.32,.095,.26);
  if(door){
    for(let i=-2;i<=2;i++)p.box('#9b5b39',i*r*.33,h/2,.146,.024,h,.023);
    p.form('star',gold,[0,h+.21,.17],[.17,.17,.04]);
    p.form('ball',gold,[r*.62,.74,.21],[.073,.073,.074]);
    for(const y of [.26,1.22])p.box(bronze,-r*.63,y,.17,.36,.065,.04);
  }else{
    p.box(trim,0,h/2+r*.42,.145,.045,h+r*.84,.055);
    p.box(trim,0,h*.48,.145,r*2,.043,.054);
  }
}
function rosette(p,r,star){
  p.form('disc',star?blue:'#89ccd3',[0,0,0],[r,.12,r],[Math.PI/2,0,0]);
  for(const k of [.76,1])p.form('ring',gold,[0,0,.072],[r*k,r*k,.63]);
  if(star)p.form('star',gold,[0,0,.09],[r*.91,r*.91,.07]);
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    if(!star)p.form('ring',cream,[r*.4*Math.sin(a),r*.4*Math.cos(a),.09],[r*.168,r*.39,.42],[0,0,-a]);
    else p.form('ball',cream,[r*.86*Math.sin(a),r*.86*Math.cos(a),.092],[.033,.033,.033]);
  }
}
// Separate stepped eaves keep the roof silhouette readable from horseback.
function gable(p,w,d,h,wall,tiles,trim){
  p.form('gable',wall,[0,0,0],[w,h,d]);
  const rows=Math.ceil(h/.26);
  for(const s of sides){
    for(let i=0;i<rows;i++){
      const f=(i+.5)/rows;
      p.box(tiles[i%tiles.length],s*(1-f)*w*.5,f*h,0,Math.hypot(w*.5,h)/rows+.12,.118,d+.45,[0,0,-s*Math.atan2(h,w*.5)]);
    }
    for(const t of sides)p.beam(trim,[s*(w*.5+.09),-.09,t*(d/2+.23)],[0,h+.07,t*(d/2+.23)],.138,.12);
  }
  p.box(trim,0,h+.04,0,.15,.14,d+.59);
}
function tower(p,r,h,spire,side){
  p.post(cream,0,h/2,0,r,h);
  for(const y of [.18,h*.51,h-.21,h])p.post(y===h?gold:marble,0,y,0,r+.083,.16);
  for(const i of [0,1,2,3,4]){
    const t=p.at(0,0,0,(i+.5)*side*tau/10);
    for(const f of [.18,.64])opening(t.at(0,f*h,r*.948),.184,h*.16,blue);
    t.post(gold,0,h+.04,r+.05,.044,.43);
    t.post(gold,0,h+.33,r+.05,.082,.21,'spire');
  }
  for(let i=0;i<6;i++){
    const height=spire/6,base=h+i*height,radius=(r+.21)*(1-i/6);
    p.post(i%2?blue:'#376298',0,base+height/2,0,radius,height+.012,i===5?'spire':'roof'+i);
    if(i%2===0)p.post(gold,0,base,0,radius+.013,.047);
  }
  p.post(gold,0,h+spire,0,.038,.5);
  p.form('ball',gold,[0,h+spire+.25,0],[.112,.112,.112]);
}
function residence(p,id){
  const pine=id==='house_pine',star=id==='house_star',w=pine?3.94:star?4.28:3.12;
  const h=pine?2.56:star?4.55:4.05,wall=pine?'#ffdfad':star?'#f3e5cd':'#ffd7c4';
  const trim=pine?wood:star?gold:cream,tiles=pine?[green,'#357968']:star?[blue,sky]:[rose,'#d6586b'];
  p.box(wall,0,h/2-.08,-.44,w,h+.16,3);
  for(const y of [.14,2.25,h-.05])p.box(y===.14?marble:trim,0,y,-.44,w+.15,.18,3.15);
  gable(p.at(0,h,-.44),w+.32,3.06,pine?1.85:1.39,wall,tiles,trim);
  opening(p.at(0,0,1.09),.565,1.47,trim,true);
  for(const s of sides){
    const end=p.at(0,0,-.44,s<0?Math.PI:0).at(0,0,1.5);
    for(const t of sides){
      end.box(trim,t*(w/2-.07),h/2,.046,.16,h,.125);
      if(pine){
        end.beam(wood,[t*1.68,2.59,.065],[t*.72,3.47,.065],.092);
        end.box(wood,t*.59,3.17,.06,.1,1.16,.12);
      }
      if(pine||star){
        const win=end.at(t*1.27,.75,0);
        opening(win,.31,.77,trim);
        if(pine){
          win.box(wood,0,0,.24,1,.25,.31);
          for(let i=-2;i<=2;i++)flower(win,i*.19,.18+.05*(i%2),.32,.111,true);
        }
      }
      if(pine)opening(p.at(s*1.97,.78,t*.86-.44,s*Math.PI/2),.29,.72,wood);
    }
    rosette(end.at(0,pine?3.11:h-.43,.114),pine?.39:star?.75:.556,star);
    if(!pine&&!star){
      const wing=p.at(s*2.17,0,-.57);
      wing.box(wall,0,1.47,0,1.53,3.14,2.6);
      gable(wing.at(0,3.04,0),1.79,2.71,1.06,wall,tiles,cream);
      for(const t of sides){
        wing.box(cream,t*.71,1.5,1.31,.155,3.14,.175);
        for(const y of [.43,1.85])opening(wing.at(0,y,0,t<0?Math.PI:0).at(0,0,1.3),.31,.66,cream);
        opening(wing.at(.765*s,.79,t*.62,Math.PI/2*s),.315,.87,cream);
      }
      for(const y of [.17,1.67,3])wing.box(cream,0,y,0,1.64,.14,2.75);
      for(let j=0;j<14;j++)flower(wing,s*(.62-.036*j+.11*Math.sin(j)),3.06-j*.119,1.49,.124,j%5===0);
      p.post(cream,s*.96,1.15,1.41,.115,2.3);
      p.post(gold,s*.96,2.22,1.41,.17,.19);
      for(let j=0;j<8;j++){
        const a=j*.178;
        p.post(cream,s*1.33*Math.sin(a),2.64,1.16+.68*Math.cos(a),.04,.58);
        flower(p,s*1.33*Math.sin(a),2.93+.066*Math.sin(j),1.23+.68*Math.cos(a),.141);
      }
    }
    if(star){
      tower(p.at(s*2.24,0,.488),.716,4.04,2.11,s);
      tower(p.at(s*1.83,0,-1.33),.6,4.9,1.96,s);
      p.post(blue,s*.79,1.23,1.17,.095,2.51);
      for(const y of [.19,2.33])p.post(gold,s*.79,y,1.17,.143,.16);
      p.box(blue,s*1.251,3.673,1.115,.415,1.544,.067);
      p.form('gable',blue,[s*1.251,2.912,1.115],[.415,.205,.068],[0,0,Math.PI]);
      for(const dx of [-.183,.183])p.box(gold,s*1.251+dx,3.673,1.16,.02,1.54,.036);
      p.post(gold,s*1.251,3.77,1.19,.012,1.42);
      p.form('star','#ffdc7f',[s*1.251,3.213,1.202],[.194,.248,.045],null,true);
    }
  }
  if(pine){
    p.box('#a45b41',1.23,3.53,-.88,.54,1.84,.55);
    for(const y of [4.19,4.45])p.box(wood,1.23,y,-.88,.64,.115,.64);
  }else if(star){
    for(let i=-2;i<=2;i++){
      const height=.4-.057*i*i;
      opening(p.at(.337*i,4.73,1.126),.085,height,bronze);
    }
    p.post(gold,0,6.17,0,.053,.63);
    moon(p.at(0,6.85,0),.47);
    for(let i=0;i<3;i++)p.box(i%2?blue:gold,0,2.36+i*.1,1.23,1.97-.22*i,.106,.6);
  }else{
    for(const y of [2.35,2.91])p.form('disc',cream,[0,y,1.09],[1.42,y===2.35?.15:.074,.77]);
    for(const s of sides){
      p.beam(cream,[0,5.202,1.124],[s*1.19,4.134,1.124],.062);
      p.form('arch',cream,[s*.684,3.628,1.22],[.236,.287,.345]);
    }
    p.form('bloom',gold,[0,5.56,1.38],[.226,.226,.061]);
  }
}

function railings(p,yard,star){
  const color=star?blue:cream;
  for(const {x,z,mx,mz,angle,length} of yard.spans){
    const a=p.at(x,islandHeight(x,z),z),b=p.at(mx,islandHeight(mx,mz),mz,angle);
    a.box(color,0,.41,0,.134,.9,.134);
    a.post(star?gold:cream,0,.94,0,.115,.22,'spire');
    for(const h of [.28,.69])b.box(star?gold:marble,0,h,0,.093,.081,length+.075);
    for(const t of [-.25,0,.25]){
      b.box(color,0,.43,t*length,.073,.74,star?.056:.123);
      b.post(star?gold:cream,0,.838,t*length,.077,.14,'spire');
    }
    if(!star)flower(b,0,.743,0,.136);
  }
  for(const s of sides){
    const post=p.at(s*yard.half,islandHeight(s*yard.half,yard.gateZ),yard.gateZ);
    post.box(color,0,.56,0,.204,1.13,.204);
    for(const h of [.18,1.1,1.42])post.box(star?gold:marble,0,h,0,.283,.08,.283);
    post.form('ball','#ffe49b',[0,1.266,0],[.128,.175,.128],null,true);
    post.post(star?gold:rose,0,1.54,0,.19,.214,'spire');
    if(!star)flower(post,0,1,.127,.174);
    const leaf=post.at(0,0,0,s*1.49);
    for(const y of [.3,.79])leaf.box(star?gold:cream,-s*.53,y,0,1.07,.086,.09);
    for(let j=1;j<=6;j++)leaf.box(color,-s*j*.163,.51,0,.1,.82+.03*j,.09);
  }
}
function postbox(p,star){
  const color=star?blue:rose;
  p.post(wood,0,.42,0,.092,.85);
  for(const y of [.16,.65,1.146])p.box(gold,0,y,0,.59,.076,.481);
  p.box(color,0,.914,0,.53,.488,.453);
  p.box(cream,0,1.01,.229,.395,.091,.024);
  p.box('#472f37',0,1.01,.242,.363,.06,.024);
  p.form(star?'star':'bloom',gold,[0,.814,.254],[.107,.107,.027]);
  if(star){
    p.form('glass',blue,[0,1.178,0],[.27,.23,.44]);
    p.form('arch',gold,[0,1.178,.224],[.269,.23,.26]);
    for(const s of sides)for(let i=0;i<3;i++)p.form('ball',cream,[s*(.304+i*.045),.847+i*.113,0],[.167+i*.037,.075,.067],[0,0,s*.59]);
  }else{
    gable(p.at(0,1.17,0),.587,.354,.253,cream,[rose],wood);
    p.form('ball','#74c1dc',[0,1.594,0],[.144,.141,.133]);
    p.form('ball',cream,[0,1.552,.067],[.101,.081,.075]);
    p.form('leaf',gold,[0,1.609,.139],[.04,.032,.068]);
    for(const s of sides)p.form('ball','#2c3149',[s*.067,1.651,.108],[.021,.023,.021]);
  }
}
const gardenX=-4.34,gardenZ=.56;
function garden(p,star){
  if(star){
    for(const [r,y,h,color] of [[1,.13,.25,marble],[.96,.28,.062,gold],[.93,.348,.088,cream],[.841,.405,.036,'#51c2ce'],[.265,.55,.29,marble],[.306,.713,.07,gold]])p.post(color,0,y,0,r,h,'disc');
    moon(p.at(0,1.33,0),.505);
    for(let j=0;j<10;j++){
      const t=p.at(0,.43,0,j*tau/10);
      t.form('leaf',j%2?'#93ecf2':'#9b98fa',[0,.106,.73],[.089,.177,.093],[.44,0,0]);
      for(let i=0;i<8;i++)t.form('ball','#c2fcff',[0,.31*Math.sin(i*.37)+.044,.22+i*.058],[.023,.037,.023],null,true);
    }
  }else{
    for(const s of sides){
      p.post(cream,s*.87,.8,0,.093,1.63);
      p.box(wood,s*.846,.26,0,.61,.48,.69);
      p.box(bronze,s*.846,.51,0,.68,.115,.74);
      for(let i=0;i<9;i++)flower(p,s*(.847+.118*Math.sin(i)),.61+i*.125,.088,.15,i%3===0);
    }
    p.form('arch',cream,[0,1.61,0],[.876,.876,1.48]);
    for(let j=0;j<19;j++)flower(p,.88*Math.cos(j*Math.PI/18),1.611+.88*Math.sin(j*Math.PI/18),.084,.124+.041*Math.sin(j),j%4===0);
    for(const y of [.57,.87,1.02])p.box(wood,0,y,0,1.45,.114,y===.57?.5:.122);
  }
}

export const plots={plant:[-4.66,-2.21],plantFront:[-2.83,1.94],plantRight:[3.45,.54]};
function grow(p,id){
  if(id==='plant_tulip'){
    p.post('#96553b',0,.078,0,.566,.16);
    p.post('#704437',0,.162,0,.495,.03);
    for(let i=0;i<12;i++){
      const t=p.at(0,0,0,i*2.4).at(0,0,Math.sqrt(i)*.137),h=.62+.14*Math.sin(i*7);
      t.post(green,0,h/2,0,.018,h);
      for(const s of sides)t.form('leaf','#76ac49',[s*.07,h*.626,0],[.05,.175,.067],[0,0,-s*.515]);
      for(let j=0;j<5;j++)t.at(0,h,0,tau*j/5).form('ball',['#ee5665','#ffcf45','#ff99ae'][i%3],[0,0,.052],[.057,.114,.04],[.2,0,0]);
      t.form('ball',gold,[0,h,0],[.056,.065,.056]);
    }
    return;
  }
  const pink=id==='plant_cherry',colors=pink?['#ffaaba','#ffcede','#ef809c']:['#8aad49','#609448','#a6bf4d'];
  p.post(wood,0,.75,0,.133,1.6,'taper');
  for(let j=0;j<6;j++){
    const t=p.at(0,0,0,j*tau/6),h=1.52+.25*(j%2);
    t.beam(wood,[0,.73,0],[0,h,.528],.086);
    t.form('rock',colors[j%3],[0,h,.48],[.545,.45,.51]);
    for(let i=0;i<5;i++){
      const a=tau*i/5,x=.344*Math.cos(a),y=h+.229*Math.sin(a);
      if(pink)flower(t,x,y,.812,.108,i%2);
      else t.form('ball','#ffcb33',[x,y-.119,.832],[.087,.124,.092],[0,0,.29]);
      if(pink)t.form('ball','#ffc9d9',[x,.082,.94+.097*i],[.039,.019,.056]);
    }
  }
  p.form('rock',colors[0],[0,2.015,0],[.744,.56,.664]);
  p.form('rock',colors[1],[.32,2.2,.039],[.464,.419,.474]);
}

// Only build an item on first use. A preview reuses the same meshes as gameplay.
export function buildEstate(home,yard,blockers,weather){
  const cache=new Map(),atelier=createMasonry();
  const original={house:[yard.house],fence:[yard.fence,yard.gate],mail:[yard.mailbox],garden:[]};
  let bounds=yard.houseBounds;
  function make(slot,id){
    const group=new THREE.Group(),p=atelier(group),star=id.endsWith('_star');
    const item={group,slot};
    group.name=id;
    if(slot==='house'){
      // A longer footprint sits inside the fenced rear lawn. Match the entrance to the new doorway.
      group.position.copy(yard.house.position);
      group.position.z=islandCottage.z+.17;
      group.scale.set(1.09,1,1.49);
      residence(p,id);
      item.door={x:0,z:group.position.z+1.24*group.scale.z,w:.616,d:.054};
      item.wall={x:0,z:group.position.z-.44*group.scale.z,w:(id==='house_pine'?1.98:2.944)*group.scale.x,d:1.51*group.scale.z};
      blockers.push(item.door);
    }else if(plots[slot]){
      const [x,z]=plots[slot];
      group.position.set(x,islandHeight(x,z),z);
      grow(p,id);
      item.wall={x,z,radius:id==='plant_tulip'?.51:.158};
    }else if(slot==='fence')railings(p,yard,star);
    else if(slot==='mail'){group.position.copy(yard.mailbox.position);postbox(p,star);}
    else{
      group.position.set(gardenX,islandHeight(gardenX,gardenZ),gardenZ);
      garden(p,star);
      item.wall={x:gardenX,z:gardenZ,w:1.08,d:star?.91:.355};
    }
    if(item.wall)blockers.push(item.wall);
    p.finish();
    finishDistrict(group);
    if(slot==='house')item.bounds=new THREE.Box3().setFromObject(group);
    weather.prepare(group);
    home.add(group);
    item.id=id;
    cache.set(slot+id,item);
  }
  function apply(selection){
    for(const slot of yardKeys){
      const id=selection[slot];
      if(id&&!cache.has(slot+id))make(slot,id);
      for(const obj of original[slot]??[])obj.visible=!id;
    }
    for(const {id,group,slot,wall,door} of cache.values()){
      group.visible=selection[slot]===id;
      if(door)door.disabled=!group.visible;
      if(wall)wall.disabled=!group.visible;
    }
    for(const wall of yard.homeWalls)wall.disabled=!!selection.house;
    yard.doorCollider.disabled=!!selection.house;
    yard.customDoor=cache.get('house'+selection.house)?.door;
    bounds=cache.get('house'+selection.house)?.bounds??yard.houseBounds;
  }
  return {apply,get bounds(){return bounds;}};
}
