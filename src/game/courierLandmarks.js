import * as THREE from 'three';
import {createMasonry, bronze, gold, marble, timber, wood, ink, tau, clock} from './mysteryMasonry.js';

const ivory='#fff1d1', butter='#ffe39c', jade='#4d9374', rose='#f98086', opal='#91f8fa';
const atelier=createMasonry();
const sin=Math.sin, cos=Math.cos;
const pair=[-1,1];

// Curved objects use corresponding UVs for polished spun metal and sloping glass.
// The small repeatable maps are shared between islands, including the offline build.
const maps=new Map();
function surface(kind){
  if(maps.has(kind))return maps.get(kind);
  const n=128,bytes=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n, v=j/n;
    const grain=sin(i*93.21+j*78.09)*.5+sin(j*35.2-i*3.84)*.5;
    const sheen=.5+.5*cos(tau*(u+.18*v));
    const streak=(u-.46*v+1)%1;
    const reflection=streak<.026||streak>.058&&streak<.16;
    let base=240+grain*9,alpha=255;
    if(kind==='brass')base=212+grain*6+25*sheen+8*sin(v*49*tau);
    if(kind==='glaze')base=224+grain*5+24*sheen+5*sin(v*22*tau);
    if(kind==='glass'){
      base=223+25*sheen;
      alpha=reflection?168:68+29*sheen+24*v;
    }
    bytes.set([base,base,base,alpha],4*(i+j*n));
  }
  const map=new THREE.DataTexture(bytes,n,n);
  map.colorSpace=THREE.SRGBColorSpace;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.wrapS=THREE.RepeatWrapping;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  map.repeat.x=kind==='glass'?10:1;
  maps.set(kind,map);
  return map;
}
function lathe(parent,profile,color,finish='glaze',segments=32){
  const shape=new THREE.LatheGeometry(profile.map(pt=>new THREE.Vector2(...pt)),segments);
  const glass=finish==='glass';
  const material=new THREE.MeshStandardMaterial({
    color,map:surface(finish),roughness:glass ? .18 : .45,metalness:finish==='brass' ? .38 : .04,
    transparent:glass,depthWrite:!glass,side:glass?THREE.DoubleSide:THREE.FrontSide,
    emissive:glass?color:0,emissiveIntensity:glass ? .32 : 0,
  });
  const mesh=new THREE.Mesh(shape,material);
  mesh.castShadow=mesh.receiveShadow=!glass;
  parent.add(mesh);
  return mesh;
}
function curve(parent,points,r,color){
  const path=new THREE.CatmullRomCurve3(points.map(pt=>new THREE.Vector3(...pt)));
  const tube=new THREE.Mesh(new THREE.TubeGeometry(path,20,r,8,false),
    new THREE.MeshStandardMaterial({color,roughness:.45,map:surface('glaze')}));
  parent.add(tube);
  return tube;
}
function mobile(parent,x,y,z){
  const pivot=new THREE.Group();
  pivot.position.set(x,y,z);parent.add(pivot);
  return pivot;
}
function flower(p,x,y,z,color,size){
  p.form('bloom',color,[x,y,z],[size,size,.29*size],[-.65,0,.32]);
  p.form('ball',butter,[x,y+.2*size,z+.2*size],[.38*size,.31*size,.35*size]);
}
function domeCap(p,r,y,color){
  p.post(color,0,y,0,r,.16);
  p.post(gold,0,y+.1,0,r*.89,.064);
}
function dial(p,y,z,r){
  p.form('disc',wood,[0,y,z],[r,.13,r],[Math.PI/2,0,0]);
  p.form('disc',butter,[0,y,z+.076],[r*.87,.034,r*.87],[Math.PI/2,0,0],true);
  p.form('ring',gold,[0,y,z+.092],[r*.92,r*.92,r]);
  p.box(wood,0,y,z+.118,1.72*r,.05,.05);
  p.box(wood,0,y,z+.118,.05,1.72*r,.05);
}
function balcony(p,y,r,count=12){
  for(let i=0;i<count;i++){
    const q=p.at(0,y,0,i*tau/count);
    q.post(wood,0,.287,r,.05,.574);
    q.post(gold,0,.574,r,.066,.084);
    const edge=q.at(0,0,0,tau/count/2);
    edge.box(wood,0,.542,r*cos(Math.PI/count),2*r*sin(Math.PI/count),.084,.074);
  }
}

// The sails are a timber lattice with two bands of heavy red sailcloth.
function mill(frame,p,roof,ticks){
  lathe(frame,[[1.54,0],[1.49,.3],[1.02,4.65],[1.16,4.8]],ivory);
  p.post(wood,0,.25,0,1.58,.5);
  p.post(bronze,0,.53,0,1.51,.1);
  domeCap(p,1.49,3.29,wood);
  balcony(p,3.32,1.42);
  domeCap(p,1.34,4.74,timber);
  lathe(frame,[[1.44,4.79],[1.5,4.98],[1.24,5.17],[.86,5.73],[.16,6.56],[0,6.68]],roof);
  for(let i=0;i<10;i++){
    const q=p.at(0,0,0,i*tau/10);
    q.beam(bronze,[0,5,1.51],[0,5.71,.88],.054);
    q.beam(bronze,[0,5.71,.88],[0,6.58,.16],.042);
    q.beam(timber,[0,2.72,1.18],[0,3.24,1.46],.088);
    if(i%2===0)dial(q,1.88,1.35,.38);
  }
  p.post(gold,0,6.65,0,.043,.65);
  p.form('ball',gold,[0,6.92,0],[.115,.13,.115]);
  p.form('post',wood,[0,4.65,1.37],[.158,.96,.158],[Math.PI/2,0,0]);
  const hub=mobile(frame,0,4.65,1.77), rotor=atelier(hub);
  for(let i=0;i<4;i++){
    const a=i*tau/4;
    const pt=(r,s,z=0)=>[cos(a)*r-sin(a)*s,sin(a)*r+cos(a)*s,z];
    rotor.beam(wood,pt(0,0),pt(3.11,0),.112);
    rotor.beam(wood,pt(.85,.34),pt(3.1,.78),.062);
    for(let k=0;k<8;k++){
      const r=.94+k*.28,w=.35+k*.054;
      rotor.box(k===5||k===7?roof:ivory,...pt(r,w*.5),.293,w,.044,[0,0,a]);
      rotor.beam(bronze,pt(r+.139,0,.035),pt(r+.139,w+.025,.035),.038);
    }
    rotor.beam(timber,pt(.84,.31),pt(.36,0),.044);
  }
  rotor.form('ball',gold,[0,0,0],[.29,.29,.26]);
  rotor.form('star',roof,[0,0,.26],[.175,.175,.048]);
  rotor.finish();
  ticks.push(t=>{hub.rotation.z=t*.47+.39;});
}

function mailbox(p,paint){
  p.post(wood,0,.64,0,.143,1.28);
  p.post(gold,0,.91,0,.176,.106);
  p.box(timber,0,1.104,0,1.15,.16,1.08);
  p.box(paint,0,1.54,0,1.037,.77,.98);
  p.form('glass',paint,[0,1.92,0],[.52,.406,.98]);
  p.form('arch',gold,[0,1.92,.5],[.465,.35,.45]);
  p.box(timber,0,1.921,.502,.757,.112,.054);
  p.box(gold,0,1.99,.544,.785,.052,.114);
  p.box(ivory,0,1.548,.51,.5,.29,.046);
  for(const s of pair)p.beam(bronze,[0,1.504,.54],[s*.246,1.688,.54],.022);
  p.box(gold,.563,1.96,.181,.042,.775,.071);
  p.box(rose,.583,2.259,.012,.064,.201,.355);
}
function tea(frame,p,green,bright,ticks){
  // Stagger the tea bushes so the top rows catch sunlight over the lower tiers.
  for(let i=0;i<3;i++){
    const z=.99-i*.82;
    const r=i===1?1.72:1.46;
    p.form('rock',green,[0,.32+i*.325,z],[r+.08,.699,.663]);
    for(let j=-5;j<=5;j++){
      const x=j*r*.172,y=.96+.326*i-.021*j*j;
      const q=p.at(x,y,z+.05*sin(8*j+i),.16*cos(j*13));
      q.form('ball',jade,[0,0,0],[.38,.31,.48]);
      for(const s of pair)q.form('leaf',s===1?bright:'#93c255',[s*.106,.19,.225],[.18,.297,.13],[.49,.3,-s*.79]);
      if((j+i)%3===0)flower(q,0,.15,.402,ivory,.133);
    }
  }
  mailbox(p.at(0,0,2.25),'#bc4540');
  const pot=mobile(frame,0,1.72,-.5);
  lathe(pot,[[0,0],[.56,0],[.59,.14],[.91,.297],[1.02,.65],[.93,1.014],[.66,1.236],[.66,1.31],[0,1.31]],'#5fb28e');
  lathe(pot,[[.66,1.284],[.71,1.344],[.675,1.417],[.42,1.479],[.225,1.518],[0,1.525]],ivory);
  curve(pot,[[-.7,1.104,0],[-1.31,1.246,0],[-1.425,.824,0],[-.81,.414,0]],.105,ivory);
  curve(pot,[[.745,.463,0],[1.185,.774,0],[1.421,1.251,0],[1.733,1.423,0]],.178,ivory);
  const top=p.at(0,1.72,-.5);
  top.post(gold,0,1.35,0,.728,.058,'disc');
  top.form('ball',gold,[0,1.614,0],[.152,.139,.155]);
  for(const s of pair)top.form('leaf',ivory,[s*.179,.73,.983],[.168,.312,.068],[0,0,-s*.728]);
  const steam=mobile(pot,1.722,1.37,0);
  curve(steam,[[0,.09,0],[-.134,.49,0],[.139,.94,0],[0,1.32,0]],.043,ivory);
  ticks.push(t=>{steam.rotation.y=t*.88;steam.scale.y=.88+.117*sin(1.65*t);});
}

function ridge(p){
  for(const [x,z,h,w] of [[-.61,-.39,4.23,.96],[.57,-.22,3.09,1.06],[0,.69,1.85,1.1],[-.87,.73,1.29,.76]]){
    const q=p.at(x,0,z,x);
    q.form('rock','#8a92a1',[0,.72,0],[w,.91,w]);
    q.post('#6b7996',0,h*.5+.79,0,w,h,'spire');
    q.post('#edfaff',0,h*.81+.83,0,w*.408,h*.395,'spire');
    q.form('rock','#f4fbff',[0,1.189,0],[w*.924,.38,w*.96]);
    for(const s of pair)q.form('rock','#b9e5fa',[s*w*.58,.676,.34],[.24,.665,.296],[.17,.26,-s*.294]);
  }
  const peak=p.at(-.61,4.741,-.39);
  peak.post(timber,0,.79,0,.051,1.58);
  peak.form('ball',gold,[0,1.57,0],[.091,.091,.091]);
  for(let i=0;i<8;i++){
    const x=.107+i*.171;
    peak.box(i%3===2?ivory:'#df5744',x,1.239+.117*sin(3*x),.163*sin(4*x),.207,.528-.035*i,.079,[0,-.46*cos(4*x),.25*cos(3*x)]);
  }
  mailbox(p.at(0,0,2.25),'#b33a2b');
  p.form('ball','#effcff',[0,2.26,2.25],[.51,.141,.56]);
}

function conservatory(frame,p,roof,flowerColor,prism,ticks){
  const columns=10;
  const profile=prism?[[1.43,.52],[1.6,2.31],[.78,4.66],[.03,5.88]]
    :[[1.49,.52],[1.49,2.87],[1.41,3.4],[1.15,3.88],[.686,4.24],[.03,4.36]];
  const tip=profile.at(-1)[1];
  p.post(marble,0,.22,0,1.73,.44);
  p.post(roof,0,.45,0,1.69,.146);
  p.post(gold,0,.554,0,1.59,.069);
  lathe(frame,profile,prism?'#98aaff':'#96eddc','glass',columns);
  // The ten meridians line up with the flat panes. Leaves and crystals
  // remain three dimensional even from behind the greenhouse.
  for(let i=0;i<columns;i++){
    const angle=i*tau/columns;
    const q=p.at(0,0,0,angle),pane=q.at(0,0,0,Math.PI/columns);
    for(let k=1;k<profile.length;k++){
      const [r0,y0]=profile[k-1],[r,y]=profile[k];
      q.beam(k>1?gold:ivory,[0,y0,r0],[0,y,r],k===1?.108:.067);
      if(k<profile.length-1)pane.box(k===1?roof:gold,0,y,r*cos(Math.PI/columns),2*r*sin(Math.PI/columns),k===1?.115:.048,.087);
    }
    q.post(bronze,0,.74,profile[0][0],.109,.367);
    const r=prism?1.43:1.419, h=profile[1][1];
    if(prism){
      const c=i%2?'#cc96ff':'#6fddd8';
      for(const s of pair)pane.beam(c,[0,.53,1.38],[s*.476,1.637,r+.02],.039);
      pane.form('leaf',c,[0,h-.08,r+.143],[.096,.205,.096],null,true);
    }else{
      pane.form('arch',roof,[0,h-.44,r+.025],[.434,.42,.63]);
      pane.box(ivory,0,h-.438,r+.025,.932,.054,.068);
      pane.box(roof,0,1.124,r+.024,.951,.068,.047);
      pane.box(ivory,0,1.778,r+.042,.042,1.28,.05);
    }
    pane.form('ball',jade,[0,.54,1.542],[.531,.271,.237]);
    flower(pane,0,.729,1.673,i%2?flowerColor:ivory,.184);
    const plant=q.at(0,.5,1);
    if(prism){
      plant.form('leaf',i%2?'#aab5ff':'#b888ce',[0,.37,0],[.33,.73,.291],[.228,0,i*.051]);
    }else{
      for(const s of pair)plant.form('leaf',s>0?'#45a368':'#a8d158',[s*.152,.542,.055],[.312,.733,.181],[-.327,0,-s*.48]);
      flower(plant,0,1.035,0,i%2?'#ff7085':butter,.29);
    }
  }
  if(prism){
    const core=mobile(frame,0,2.47,0),m=atelier(core);
    m.form('leaf','#efa5ff',[0,0,0],[.77,1.475,.714],null,true);
    m.form('ring',gold,[0,0,0],[1.12,1.12,.77],[.695,.49,.12]);
    m.form('ring',opal,[0,0,0],[1.08,1.08,.74],[-.519,0,0],true);
    m.finish();
    p.glow('#ad77ec',0,2.4,.1,4.31,.47);
    ticks.push(t=>{core.rotation.y=t*.45;core.position.y=2.47+.16*sin(1.39*t);});
  }else{
    p.post(jade,0,1.75,0,.129,2.5);
    for(let i=0;i<7;i++){
      const q=p.at(0,2.8,0,i*tau/7);
      q.form('ball','#ff869b',[0,.26,.48],[.39,.26,.595],[-.5,0,0]);
      q.form('leaf','#8fbd61',[0,-.5,.49],[.31,.78,.25],[.555,0,0]);
    }
    p.form('ball',butter,[0,3.17,0],[.456,.271,.456]);
  }
  p.post(gold,0,tip+.01,0,.112,.392);
  p.form(prism?'leaf':'ball',prism?opal:butter,[0,tip+.368,0],[.22,.297,.22],null,true);
}

function moonTower(frame,p,roof,ticks){
  p.post(marble,0,.19,0,1.65,.38);
  p.post(wood,0,.38,0,1.49,.152);
  p.post('#f4dbbd',0,1.821,0,1.271,2.85);
  for(let i=0;i<10;i++){
    const q=p.at(0,0,0,tau*i/10);
    q.post(timber,0,1.822,1.282,.09,2.853);
    q.beam(wood,[0,2.53,1.231],[0,3.36,1.555],.113);
  }
  clock(p.at(0,1.95,1.332),.73);
  domeCap(p,1.623,3.283,roof);
  for(const s of pair)for(const t of pair){
    p.post(wood,s*.843,4.438,t*.843,.129,2.257);
    p.post(gold,s*.843,3.55,t*.843,.177,.28);
    p.beam(wood,[s*.843,4.86,t*.843],[s*.34,5.403,t*.843],.121);
    p.beam(wood,[s*.843,4.86,t*.843],[s*.843,5.403,t*.34],.121);
  }
  p.box(timber,0,5.398,0,2.27,.224,2.27);
  const chime=mobile(frame,0,5.393,0);
  lathe(chime,[[.541,-1.485],[.728,-1.52],[.727,-1.393],[.602,-1.266],[.444,-.605],[.386,-.389],[.164,-.25],[.093,0]],gold,'brass');
  const m=atelier(chime);
  m.post(bronze,0,-1.298,0,.65,.074);
  m.form('ball',bronze,[0,-1.558,0],[.206,.239,.206]);
  m.finish();
  ticks.push(t=>{chime.rotation.z=.176*sin(t*1.67);});
  lathe(frame,[[1.74,5.407],[1.91,5.531],[1.336,5.663],[.784,6.263],[.16,7.172],[0,7.271]],roof);
  domeCap(p,.647,6.58,gold);
  p.post(gold,0,7.277,0,.067,.89);
  const moon=new THREE.Shape();
  moon.absarc(0,0,.723,Math.PI*.313,Math.PI*1.687,false);
  moon.bezierCurveTo(-.583,-.332,-.583,.332,.4,.603);
  const crescent=new THREE.Mesh(new THREE.ExtrudeGeometry(moon,{depth:.14,bevelSize:.031,bevelThickness:.033,bevelSegments:2}),
    new THREE.MeshStandardMaterial({color:gold,emissive:'#e39036',emissiveIntensity:.36,map:surface('brass')}));
  crescent.position.set(.243,8.036,-.075);frame.add(crescent);
  p.form('star',butter,[.51,8.025,0],[.329,.345,.12],null,true);
}

function nursery(p){
  p.post(marble,0,.19,0,1.726,.38);
  p.post(wood,0,.417,0,1.685,.109);
  p.post('#776263',0,1.764,0,.658,2.954,'taper');
  // Curved silver boughs have a second upper crown and pendant lanterns.
  for(let i=0;i<12;i++){
    const q=p.at(0,0,0,i*tau/12),upper=i%2;
    q.form('rock','#795153',[0,.53,.757],[.194,.257,.815],[-.203,0,0]);
    q.form('ball',jade,[0,.61,1.25],[.53,.411,.479]);
    flower(q,.071,.895,1.528,i%3?ivory:'#fea8b0',.178);
    const y=upper?5.593:4.186+.34*sin(i*2),d=upper?1.136:1.836;
    q.beam('#8f7260',[0,1.33,0],[0,y-.96,d*.41],.338);
    q.beam('#9f7c62',[0,y-1.04,d*.41],[0,y,d],.206);
    q.form('rock',upper?'#bfebe0':'#74b9aa',[0,y,d],[1.143,.926,1.161],[.06,i,.28]);
    for(let j=0;j<18;j++){
      const a=j*2.4,r=Math.sqrt(j/18);
      q.form('leaf',j%3===0?ivory:upper?'#d6f2e7':'#ace6cd',[r*cos(a),y+.49+.363*(1-r*r),d+r*sin(a)],
        [.224,.271,.419],[-.297,a,.197]);
    }
    if(!upper){
      const z=d+.358;
      q.post(gold,0,y-.985,z,.016,1.626);
      q.form('leaf',butter,[0,y-1.861,z],[.13,.233,.13],null,true);
      q.post(bronze,0,y-1.678,z,.103,.044);
    }
  }
  p.form('rock','#defff0',[0,6.229,0],[1.159,.922,1.203]);
}

function telescope(p,size){
  for(const [r,len,z,c] of [[.203,2.01,.522,bronze],[.291,1.346,1.183,wood],[.367,.976,1.99,bronze],[.417,.15,2.41,gold],
    [.351,.061,2.514,opal],[.139,.316,-.547,ink],[.283,.119,.433,gold]]) {
    p.form('post',c,[0,z*.492*size,z*size],[r*size,len*size,r*size],[1.114,0,0]);
  }
}
function observatory(frame,p,roof,ticks){
  p.post('#e8cead',0,1.414,0,1.446,2.828);
  p.post(marble,0,.175,0,1.631,.35);
  p.post(roof,0,.376,0,1.551,.162);
  for(let i=0;i<10;i++){
    const q=p.at(0,1.61,0,tau*(i+.5)/10);
    q.box(roof,0,0,1.386,.623,1.595,.202);
    q.form('box',butter,[0,0,1.496],[.337,1.336,.06],null,true);
    q.box(bronze,0,.24,1.541,.421,.067,.047);
    q.box(gold,0,0,1.549,.049,1.372,.05);
    q.box(marble,0,-.869,1.432,.761,.167,.34);
  }
  domeCap(p,1.779,2.727,roof);
  balcony(p,2.781,1.671);
  lathe(frame,[[1.416,2.756],[1.397,3.622],[1.311,4.09],[.88,4.677],[.354,4.89],[0,4.955]],roof,'brass');
  p.post(bronze,0,3.61,0,1.438,.124,'disc');
  for(let i=0;i<12;i++){
    const q=p.at(0,3.61,0,tau*i/12);
    q.beam(gold,[0,0,1.429],[0,.453,1.33],.051);
    q.beam(gold,[0,.438,1.33],[0,1.082,.88],.051);
    q.beam(gold,[0,1.075,.88],[0,1.424,0],.051);
    q.form('star',butter,[0,-.401,1.388],[.144,.16,.078],null,true);
  }
  telescope(p.at(0,4.473,0,.843),1.05);
  p.post(gold,0,5.55,0,.056,1.463);
  const hub=mobile(frame,0,6.628,0),m=atelier(hub);
  m.form('ball',butter,[0,0,0],[.325,.334,.331],null,true);
  m.form('ring',gold,[0,0,0],[1.16,1.16,.706],[.97,.41,-.27]);
  m.form('ring',bronze,[0,0,0],[1.295,1.295,.621],[-.49,0,0]);
  m.form('ball',opal,[1.289,0,0],[.192,.192,.192]);
  m.form('star',gold,[-1.287,0,0],[.243,.243,.128]);
  m.finish();
  ticks.push(t=>{hub.rotation.y=t*.417;});
}

function lighthouse(frame,p,roof,ticks){
  // Match adjacent taper radii exactly so the banding follows the silhouette.
  p.post(marble,0,.228,0,1.688,.456);
  for(let i=0;i<5;i++){
    const y=.456+i*1.06,r=1.45-.117*i;
    lathe(frame,[[r,y],[r-.117,y+1.06]],i%2?ivory:roof,'glaze',20);
    dial(p.at(0,0,0,(i%2?-.41:.48)),y+.51,r-.039,.279);
  }
  domeCap(p,1.503,5.736,ink);
  balcony(p,5.777,1.425);
  lathe(frame,[[.882,5.821],[.882,7.531]],'#b8f8fd','glass',10);
  for(let i=0;i<10;i++)p.at(0,0,0,tau*i/10).post(ink,0,6.681,.887,.057,1.765);
  p.form('post',butter,[0,6.651,0],[.46,1.48,.46],null,true);
  domeCap(p,1.118,7.543,ink);
  lathe(frame,[[1.174,7.623],[.52,8.16],[.158,8.621],[0,8.66]],roof);
  p.post(gold,0,8.735,0,.048,.687);
  p.form('star',gold,[0,9.14,0],[.32,.416,.125]);
  const light=mobile(frame,0,6.683,0);
  const beam=atelier(light);
  for(const s of pair)beam.glow('#ffe6a1',0,0,1.264*s,4.41,.89);
  ticks.push(t=>{light.rotation.y=.99*t;});
}

function lookout(frame,p,ticks){
  p.post('#938888',0,.76,0,1.421,1.52,'taper');
  p.post(wood,0,1.593,0,1.749,.273);
  p.post(bronze,0,1.76,0,1.707,.07);
  balcony(p,1.789,1.632);
  for(let i=0;i<8;i++){
    const q=p.at(0,0,0,i*tau/8);
    q.beam(timber,[0,.49,1],[0,1.513,1.566],.135);
    q.form('rock',i%2?'#c3ada0':'#817b8c',[0,.295,1.249],[.531,.525,.451]);
  }
  p.post(bronze,0,2.443,0,.105,1.341);
  p.post(timber,0,2.041,0,.329,.485,'taper');
  p.form('ball',gold,[0,3.114,0],[.273,.273,.273]);
  telescope(p.at(0,3.158,0,-.769),.762);
  const whale=mobile(frame,0,6.246,0),body=atelier(whale);
  body.form('ball','#bbcfdc',[.472,.059,0],[1.869,1.111,1.033]);
  body.form('ball','#fff9e8',[.618,-.275,0],[1.762,.853,1.062]);
  body.form('ball','#b0daea',[-1.147,.121,0],[1.374,.631,.646],[0,0,-.185]);
  body.form('leaf','#8ac7d2',[-.656,.796,0],[.44,.55,.204],[0,0,.624]);
  for(const s of pair){
    body.form('ball',ink,[1.354,.034,.936*s],[.142,.154,.111]);
    body.form('ball',ivory,[1.385,.082,1.033*s],[.041,.047,.039],null,true);
    body.form('ball','#ffaf9d',[1.15,-.179,1.023*s],[.146,.054,.032]);
    body.form('ball','#99d3dc',[-.261,-.586,s*1.044],[.79,.17,.365],[0,s*.48,.517]);
    for(let j=0;j<4;j++)body.form('ball',ivory,[.535-j*.265,.623-.044*j,s*(.917-.018*j*j)],[.092,.076,.043]);
  }
  body.finish();
  const tail=mobile(whale,-2.063,.301,0),fin=atelier(tail);
  for(const s of pair)fin.form('ball','#8ecbdc',[-.566,.118,.51*s],[.449,.164,.862],[0,-s*.611,0]);
  fin.finish();
  ticks.push(t=>{
    whale.position.set(.089+.531*sin(.39*t),6.217+.32*sin(1.032*t),.26*cos(.367*t));
    whale.rotation.set(.03,.319+.204*sin(.42*t),.083*cos(t));
    tail.rotation.z=.32*sin(t*1.37);
  });
}

// p and frame share the same basis. Only moving pieces and curved shells
// need separate objects; the rest joins the island's instanced geometry.
export function addLandmark(root,p,kind,roof,palette,ticks,x,z){
  const frame=mobile(root,x,0,z);
  frame.rotation.y=Math.PI;
  frame.name='驿站地标 · '+kind;
  switch(kind){
    case 'mill': mill(frame,p,roof,ticks);break;
    case 'tea': tea(frame,p,palette[2],palette[3],ticks);break;
    case 'ridge': ridge(p);break;
    case 'glass':
    case 'prism': conservatory(frame,p,roof,palette[4],kind==='prism',ticks);break;
    case 'bell': moonTower(frame,p,roof,ticks);break;
    case 'silver': nursery(p);break;
    case 'stars': observatory(frame,p,roof,ticks);break;
    case 'beacon': lighthouse(frame,p,roof,ticks);break;
    case 'whale': lookout(frame,p,ticks);break;
  }
}
