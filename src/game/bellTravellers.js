import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeCharacter, material} from '../models.js';
import {dressCourier} from './courierUniform.js';
import {styleHair} from './courierPortrait.js';
import {courierCostumes} from './courierCostumes.js';

// The same articulated rig carries the islander's travel clothes, the cast's
// individual costumes and the player portrait. All dimensions are in metres.
const roles={
  mayor:    ['#ecc1a2','#d4c7ab','#49234b','#a05831',2,1,3,2,1.08],
  principal:['#c88559','#dedad9','#24554f','#274c4c',2,0,4,0,1.01],
  captain:  ['#d69b70','#393159','#284363','#2a807f',1,2,5,2,1.00],
  shop:     ['#ffcb9c','#ab4926','#d55158','#637832',1,0,6,1,.96],
  librarian:['#ffe2bf','#464c6c','#54448e','#277484',0,1,1,0,.99],
  warden:   ['#233242','#142432','#274861','#83ffff',2,1,7,2,.99],
};
const townsfolk=[
  ['#ffd5b0','#432a27','#517684','#26495b',2,1,2,2],
  ['#e9a275','#613644','#b9664a','#48293c',1,0,0,1],
  ['#d99571','#bfa794','#64753e','#30513f',2,1,0,0],
  ['#fee7c6','#ab6b3e','#875692','#773f51',0,0,6,1],
  ['#c27b49','#3d2922','#be8238','#805436',1,2,2,2],
  ['#ffd4ac','#80412b','#8a414b','#504e3d',2,0,2,0],
  ['#ffddb7','#575774','#385e98','#345774',0,2,0,1],
];

export function plazaActor(id) {
  const [skin,hair,coat,eye,style,face,hat,eyes,size=1]=roles[id]||townsfolk[Number(id.slice(8))-1]||townsfolk[0];
  const rig=tailor({skin,hair,coat,eye,style,face,hat,eyes},id);
  rig.scale.setScalar(size);
  rig.name=id;
  return rig;
}
export const createWarden=()=>plazaActor('warden');
export function traveller(companion=false,look={}) {
  return tailor(companion?{coat:'#266565',hair:'#563233',eye:'#376570'}:look,companion?'lin':'hero');
}

const brass='#ebb861',pearl='#fff1ca',leather='#613843',iron='#273044';
const surface=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.73});
const warmLight=new THREE.Color('#ffe2b2'), blushColor=new THREE.Color('#e98c7d');
const irisLight=new THREE.Color('#ffdda0');
function skinShade(color,x,y,z){
  color.multiplyScalar(.95+.05*Math.max(0,y+.2));
  color.lerp(warmLight,.045*Math.max(0,y+.2));
  const cheek=Math.exp(-((Math.abs(x)-.54)**2/.034+(y+.22)**2/.036));
  color.lerp(blushColor,cheek*Math.max(0,z)*.31);
}
function irisShade(color,x,y,z){
  color.multiplyScalar(.86+.14*(1-y)*.5);
  color.lerp(irisLight,.13*Math.max(0,-y)*Math.max(0,z));
}
function clothShade(color,x,y,z){
  const fold=.91+.09*Math.cos(Math.atan2(x,z)*12);
  color.multiplyScalar(fold);
  color.lerp(warmLight,.024*Math.max(0,y));
}
// Bake every unarticulated piece attached to a joint into one indexed mesh.
// A preview can safely dispose its own geometry and material.
function batch(root){
  const parts=[];
  for(const mesh of root.children.filter(child=>child.isMesh)){
    mesh.updateMatrix();
    const geo=mesh.geometry;
    geo.deleteAttribute('uv');
    const positions=geo.attributes.position;
    const colors=new Float32Array(positions.count*3), color=new THREE.Color();
    for(let i=0;i<positions.count;i++){
      color.copy(mesh.material.color);
      mesh.userData.tint?.(color,positions.getX(i),positions.getY(i),positions.getZ(i),i);
      color.toArray(colors,3*i);
    }
    geo.applyMatrix4(mesh.matrix);
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
    parts.push(geo);
    mesh.removeFromParent();
  }
  if(!parts.length)return;
  const merged=new THREE.Mesh(mergeGeometries(parts),surface.clone());
  merged.castShadow=merged.receiveShadow=true;
  root.add(merged);
  parts.forEach(part=>part.dispose());
}

function tailor(look,role) {
  const actor=makeCharacter({articulated:true});
  const {body,arms,legs,head,eyes,mouth}=actor.userData;
  const {skin='#ffdab6',hair='#392436',eye='#633534',style=0,face=0,hat=0,eyes:eyeShape=0}=look;
  const costume=role==='hero'&&Object.hasOwn(courierCostumes,look.costume)?courierCostumes[look.costume]:null;
  const coat=costume?.coat??look.coat??'#892942';
  const tucked=costume?.hooded;
  actor.userData.sleepPadding=tucked?.112:0;
  const shade=new THREE.Color(coat).multiplyScalar(.36).getHex();
  const jade=role==='lin'?'#eeb34e':role==='mayor'?'#dc4935':'#46ccc2';
  const guard=role==='warden', noble=role==='mayor', apron=role==='shop', elder=role==='principal', sea=role==='captain', librarian=role==='librarian';
  const resident=role.startsWith('resident');
  function add(parent,geometry,color,x,y,z){
    const mesh=new THREE.Mesh(geometry,material(color));
    mesh.position.set(x,y,z);parent.add(mesh);
    return mesh;
  }
  function oval(root,color,x,y,z,w,h,d,tilt=0){
    const n=Math.max(w,h,d)>.17?16:10;
    const mesh=add(root,new THREE.SphereGeometry(1,n,n===16?11:7),color,x,y,z);
    mesh.scale.set(w,h,d);mesh.rotation.z=tilt;
    return mesh;
  }
  function block(root,color,x,y,z,w,h,d,tilt=0){
    const mesh=add(root,new THREE.BoxGeometry(w,h,d),color,x,y,z);
    mesh.rotation.z=tilt;return mesh;
  }
  function turned(root,color,profile,zScale=1,folds=0){
    const geo=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),folds?48:32);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const a=Math.atan2(pos.getX(i),pos.getZ(i)),r=1+folds*Math.cos(a*12);
      pos.setXYZ(i,pos.getX(i)*r,pos.getY(i),pos.getZ(i)*r*zScale);
    }
    geo.computeVertexNormals();
    return add(root,geo,color,0,0,0);
  }
  function cord(root,color,points,radius){
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    return add(root,new THREE.TubeGeometry(curve,12,radius,6,false),color,0,0,0);
  }
  function jewel(parent,x,y,z){
    const sign=Math.sign(z);
    oval(parent,brass,x,y,z,.06,.076,.035);
    oval(parent,jade,x,y,z+sign*.022,.042,.054,.026);
    oval(parent,pearl,x-.01,y+.022,z+sign*.046,.009,.011,.005);
  }
  function daisy(parent,x,y,z,color=pearl){
    for(let i=0;i<7;i++){
      const a=i*2*Math.PI/7;
      oval(parent,color,x+Math.sin(a)*.062,y+Math.cos(a)*.062,z,.029,.052,.017,-a);
    }
    oval(parent,brass,x,y,z+.015,.046,.046,.027);
  }

  for(const mesh of body.children.filter(child=>child.isMesh && child!==head)){
    mesh.removeFromParent();mesh.geometry.dispose();
  }
  if(!costume&&role==='hero'){
    actor.userData.satchel=dressCourier({body,coat,shade,brass,pearl,leather,jade},{add,oval,cord,clothShade});
    batch(actor.userData.satchel);
  }else if(!costume){
    turned(body,shade,[[.01,.21],[.327,.21],[.33,.255],[.205,.61],[.19,.82],[.01,.84]],.87,.035);
    turned(body,coat,[[.34,.255],[.345,.29],[.31,.36],[.219,.57],[.235,.78],[.08,.835]],.89,.038).userData.tint=clothShade;
    turned(body,brass,[[.343,.26],[.343,.277]],.9,.038);
    turned(body,pearl,[[.344,.285],[.342,.302]],.897,.038);
    turned(body,leather,[[.267,.488],[.236,.568]],.9,.013);
    turned(body,brass,[[.264,.49],[.261,.502]],.91,.013);
    for(const side of [-1,1]){
      cord(body,pearl,[[side*.101,.723,.177],[side*.076,.533,.209],[side*.122,.28,.301]],.01);
      oval(body,coat,side*.132,.825,.22,.142,.066,.064,side*.38);
      oval(body,pearl,side*.148,.78,.208,.135,.027,.043,side*.29);
      for(let i=0;i<4;i++)oval(body,brass,side*(.05+i*.052),.75-.015*i,.224-i*.016,.014,.014,.014);
      // Fine embroidered lower pockets follow the curve of the jacket.
      cord(body,brass,[[side*.115,.397,.245],[side*.17,.412,.215],[side*.218,.426,.175]],.007);
    }
    for(let i=0;i<3;i++)oval(body,brass,0,.57+.06*i,.221,.019,.019,.013);
    jewel(body,0,.78,.256);
    if(!noble&&!elder&&!sea&&!librarian&&!guard&&!apron){
      // The little enamel envelope marks the postal uniforms.
      block(body,leather,.148,.642,.208,.081,.057,.012,-.1);
      block(body,brass,.148,.642,.22,.069,.045,.012,-.1);
      block(body,pearl,.148,.642,.231,.057,.034,.011,-.1);
      cord(body,leather,[[.12,.657,.24],[.149,.636,.243],[.177,.653,.24]],.0035);
    }
    // Scalloped half cape and embroidered compass rose.
    oval(body,shade,0,.585,-.192,.341,.299,.137);
    for(let i=-2;i<=2;i++)oval(body,coat,i*.107,.582+Math.abs(i)*.027,-.297+i*i*.019,.113,.268-Math.abs(i)*.018,.062,i*.14);
    cord(body,brass,[[-.295,.466,-.241],[-.17,.387,-.311],[0,.34,-.34],[.17,.387,-.311],[.295,.466,-.241]],.012);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      oval(body,brass,Math.sin(a)*.062,.555+Math.cos(a)*.062,-.356,.016,.07,.012,-a);
    }
    jewel(body,0,.555,-.357);
  }

  // The facial plane, side locks and accessories follow a common skull width.
  const skull=new THREE.Group();
  body.add(skull);
  skull.add(head,mouth.parent);
  // Keep the saved face preset's original proportions. Shrink everything
  // together about the centre of the head, including eyes, hair and hats.
  const headScale=.94;
  skull.scale.set(headScale*(face===1?.883:face===2?.981:1),headScale,headScale);
  skull.position.y=(1-headScale)*1.15;
  oval(body,skin,0,.816,0,.115,.088,.121);
  head.material=material(skin);
  head.geometry.dispose();
  head.geometry=new THREE.SphereGeometry(1,32,24);
  head.userData.tint=guard?undefined:skinShade;
  if(face===2){
    const pos=head.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i);
      pos.setX(i,pos.getX(i)*(1+Math.min(0,y+.08)*.31));
    }
    head.geometry.computeVertexNormals();
  }
  mouth.position.z=.005;
  mouth.material=material('#87423a');
  mouth.geometry.dispose();
  mouth.geometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.032,.006,0),new THREE.Vector3(-.017,-.004,.002),
    new THREE.Vector3(0,-.006,.004),new THREE.Vector3(.017,-.004,.002),new THREE.Vector3(.032,.006,0),
  ]),12,.006,6,false);
  if(!guard){
    oval(skull,skin,0,1.111,.376,.025,.022,.017).userData.tint=skinShade;
    oval(skull,new THREE.Color(skin).lerp(warmLight,.32).getHex(),0,1.122,.39,.013,.008,.004);
  }
  if(guard)mouth.visible=false;
  for(const side of [-1,1]){
    oval(skull,skin,side*.392,1.09,.117,.056,.084,.06);
    if(!guard){
      oval(skull,new THREE.Color(skin).lerp(blushColor,.4).getHex(),side*.406,1.09,.16,.031,.048,.027);
      oval(skull,brass,side*.41,1.017,.155,.022,.039,.024);
    }
    const rise=noble||eyeShape===2?.041:0;
    cord(skull,hair,[[side*.084,1.265,.36],[side*.159,1.289,.343],[side*.23,1.27+rise,.30]],.012);
  }
  // Independent blink pivots keep the chosen eye profile during walking.
  eyes.forEach((iris,i)=>{
    const sign=i?1:-1;
    const pivot=new THREE.Group();
    iris.parent.add(pivot);pivot.position.copy(iris.position);pivot.scale.y=.085;
    pivot.rotation.z=eyeShape===2?sign*.32:0;
    pivot.add(iris);iris.position.set(0,0,0);
    const eyeHeight=eyeShape===1?1.09:eyeShape===2?.73:1;
    const eyeWidth=eyeShape===1?.081:eyeShape===2?.078:.065;
    iris.scale.y=eyeHeight*.87;
    iris.scale.x=eyeWidth*.80;
    iris.position.z=.014;
    iris.material=material(eye);
    iris.userData.tint=irisShade;
    const oldGlint=iris.children[0];oldGlint.removeFromParent();oldGlint.geometry.dispose();
    if(!guard){
      oval(pivot,'#59363d',0,.01,-.006,eyeWidth*1.09,eyeHeight*1.025,.018);
      oval(pivot,'#fff5e8',0,-.02,.000,eyeWidth*1.035,eyeHeight*.93,.019);
      oval(pivot,hair,sign*eyeWidth*.24,eyeHeight*.86,.015,eyeWidth*.78,.135,.012);
      oval(pivot,hair,sign*eyeWidth*.88,eyeHeight*.79,.009,.014,.14,.01);
      oval(pivot,hair,sign*eyeWidth*.69,eyeHeight*1.00,.008,.010,.125,.009);
    }
    oval(pivot,guard?'#d9ffff':'#21172a',0,.09,.032,eyeWidth*.46,eyeHeight*.64,.019);
    oval(pivot,'#fff7e6',-.018,.32,.05,.014,.16,.008);
    oval(pivot,'#fff5dc',.022,-.31,.045,.008,.088,.006);
    batch(pivot);
    eyes[i]=pivot;
  });
  styleHair(skull,{style,hair,hat,costume,tucked,coat,brass,guard},{add,oval});
  if(elder||librarian){
    for(const sign of [-1,1]){
      add(skull,new THREE.TorusGeometry(.113,.011,6,24),brass,sign*.153,1.144,.411);
      cord(skull,brass,[[sign*.262,1.156,.42],[sign*.34,1.17,.32],[sign*.41,1.13,.15]],.009);
    }
    cord(skull,brass,[[-.047,1.16,.409],[0,1.181,.418],[.047,1.16,.409]],.013);
  }
  if(elder){
    for(let i=-3;i<=3;i++)oval(skull,i%2?hair:'#f5ebda',i*.073,.92+Math.abs(i)*.024,.264-Math.abs(i)*.032,.109,.25-Math.abs(i)*.035,.092,.19*i);
    for(const s of [-1,1])oval(skull,'#faf1db',s*.08,1.03,.367,.108,.038,.044,-s*.38);
  }
  if(noble){
    const rim=add(skull,new THREE.TorusGeometry(.109,.012,7,28),brass,-.165,1.144,.404);
    rim.rotation.z=.09;
    cord(skull,brass,[[-.27,1.138,.403],[-.388,.96,.32],[-.303,.815,.236]],.008);
    for(let i=0;i<6;i++)oval(skull,'#ead8b2',-.31+.052*i,1.38+.022*i,.28+i*.023,.074,.11,.066,-.68);
  }

  const headwear=new THREE.Group();
  skull.add(headwear);
  if(costume){
    costume.fit({body,headwear,arms,legs},{add,oval,block,turned,cord});
  }else headwear.position.set(0,1.50,-.033);
  // Distinct silhouettes stay readable at the other end of the square.
  switch(costume?null:hat){
    case 0:
      headwear.rotation.z=role==='lin'?.09:-.09;
      turned(headwear,shade,[[.42,-.045],[.487,-.014],[.473,.02],[.4,.066]],.92);
      turned(headwear,brass,[[.488,-.019],[.488,-.004]],.92);
      turned(headwear,coat,[[.44,.003],[.504,.057],[.497,.103],[.407,.186],[.207,.224],[.002,.232]],.93,.014).userData.tint=clothShade;
      turned(headwear,brass,[[.503,.067],[.502,.078]],.93,.014);
      oval(headwear,shade,0,-.006,.395,.232,.028,.128);
      oval(headwear,brass,0,.064,.465,.073,.057,.025);
      block(headwear,pearl,0,.065,.49,.096,.06,.014);
      cord(headwear,shade,[[-.041,.086,.501],[0,.059,.503],[.041,.086,.501]],.004);
      oval(headwear,brass,0,.231,0,.041,.023,.041);
      for(const s of [-1,1]){
        cord(headwear,shade,[[0,.231,-.024],[s*.177,.198,-.215],[s*.253,.145,-.344],[s*.284,.087,-.384]],.003);
        for(let i=0;i<3;i++)oval(headwear,pearl,s*(.047+i*.019),.045+.018*i,-.466,.034-.004*i,.008,.007,s*.34);
      }
      oval(headwear,brass,0,.069,-.477,.019,.028,.008);
      for(let i=0;i<3;i++){
        const x=.407+.034*i,y=.212-.056*i,z=.336-.017*i;
        oval(headwear,i===2?brass:pearl,x,y,z,.043,.17-i*.019,.019,-.44-.415*i);
        cord(headwear,brass,[[.338,.082,.356],[x,y,z+.018],[x+.04,y+.049-i*.016,z+.014]],.0036);
      }
      jewel(headwear,.339,.064,.357);
      for(const s of [-1,1]){
        for(let i=0;i<3;i++)oval(headwear,pearl,s*(.095+i*.025),.065+i*.005,.458-i*.009,.023,.007,.007,s*.51);
      }
      break;
    case 1: {
      headwear.rotation.z=.06;
      turned(headwear,shade,[[.27,-.004],[.676,-.054],[.665,-.019],[.41,.067],[.22,.09]],.91);
      turned(headwear,brass,[[.678,-.054],[.678,-.031]],.91);
      const cone=turned(headwear,coat,[[.41,.026],[.381,.11],[.3,.232],[.231,.334],[.16,.434],[.072,.473],[.002,.451]],.94,.018);
      const pos=cone.geometry.attributes.position;
      for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)-1.35*pos.getY(i)**2);
      cone.geometry.computeVertexNormals();
      turned(headwear,leather,[[.45,.03],[.405,.109]],.93);
      turned(headwear,brass,[[.41,.097],[.407,.11]],.94);
      for(const side of [-1,1])for(let i=0;i<3;i++)oval(headwear,pearl,.094*i*side-.068,.152+.045*i,.32-i*.069,.014,.024,.015,.21);
      const crescent=add(headwear,new THREE.TorusGeometry(.082,.024,7,26,4.72),brass,-.021,.137,.385);
      crescent.rotation.z=.82;
      oval(headwear,pearl,.018,.137,.388,.028,.04,.022);
      cord(headwear,brass,[[-.58,-.036,.25],[-.581,-.145,.25],[-.563,-.233,.25]],.008);
      jewel(headwear,-.563,-.233,.25);
      break;
    }
    case 3:
      turned(headwear,iron,[[.35,.028],[.507,.041],[.50,.073],[.37,.089],[.345,.342],[.389,.393],[.004,.405]],.93);
      turned(headwear,coat,[[.378,.077],[.37,.174]],.96);
      turned(headwear,brass,[[.39,.382],[.39,.396]],.94);
      turned(headwear,brass,[[.381,.079],[.38,.092]],.96);
      jewel(headwear,0,.125,.354);
      for(let i=0;i<3;i++)oval(headwear,i===1?brass:coat,.387+.042*i,.239+i*.016,.169,.038,.194-i*.033,.019,-.43-i*.25);
      break;
    case 4:
      turned(headwear,shade,[[.395,-.018],[.396,.065],[.321,.178]],.94);
      block(headwear,coat,0,.17,0,.828,.076,.828).rotation.y=Math.PI/4;
      block(headwear,brass,0,.134,0,.831,.017,.831).rotation.y=Math.PI/4;
      cord(headwear,brass,[[0,.22,0],[.522,.212,.019],[.599,.159,.028],[.58,.003,.069]],.012);
      oval(headwear,brass,.581,-.066,.068,.041,.116,.038);
      oval(headwear,pearl,0,.219,0,.05,.017,.05);
      break;
    case 5:
      turned(headwear,shade,[[.334,-.044],[.472,-.028],[.469,.006],[.374,.193],[0,.232]],.94);
      for(const side of [-1,1]){
        oval(headwear,coat,side*.244,.061,.298,.362,.112,.088,-side*.26);
        cord(headwear,brass,[[0,.198,.38],[side*.232,.169,.386],[side*.428,.11,.369],[side*.566,.013,.343]],.02);
      }
      oval(headwear,shade,0,.126,.332,.18,.151,.062);
      oval(headwear,pearl,.358,.213,.261,.058,.236,.041,-.68);
      add(headwear,new THREE.TorusGeometry(.031,.012,6,18),brass,0,.206,.409);
      block(headwear,brass,0,.129,.407,.024,.11,.02);
      cord(headwear,brass,[[-.077,.127,.403],[0,.075,.403],[.077,.127,.403]],.013);
      break;
    case 6:
      headwear.rotation.z=-.1;
      turned(headwear,apron?'#fff0d8':coat,[[.394,.008],[.457,.025],[.45,.083],[.367,.196],[.178,.227],[.012,.23]],.93,.052);
      turned(headwear,coat,[[.435,.016],[.447,.064]],.965);
      daisy(headwear,.318,.094,.329);
      daisy(headwear,-.334,.09,.324,'#ffc795');
      break;
    case 7:
      turned(headwear,iron,[[.455,-.176],[.506,-.13],[.49,.06],[.35,.187],[.16,.245],[.005,.266]],.944);
      turned(headwear,brass,[[.503,-.139],[.506,-.113]],.95);
      block(headwear,brass,0,-.093,.448,.088,.088,.036,.785);
      for(const s of [-1,1]){
        oval(headwear,coat,s*.368,.185,.009,.102,.255,.095,-s*.52);
        oval(headwear,brass,s*.389,.24,.064,.035,.185,.041,-s*.52);
        oval(skull,iron,s*.357,1.04,.206,.102,.251,.119,-s*.29);
        oval(skull,'#93f5ff',s*.155,1.174,.38,.117,.021,.026,s*.27);
      }
      oval(skull,iron,0,.96,.27,.281,.147,.123);
      block(skull,brass,0,1.014,.394,.02,.072,.018);
      break;
  }
  if(apron){
    oval(body,'#ffecd9',0,.441,.236,.224,.202,.083);
    for(let i=-2;i<=2;i++)oval(body,pearl,i*.076,.304+i*i*.007,.269,.058,.045,.037);
    block(body,leather,0,.431,.323,.155,.025,.018);
    daisy(body,0,.6,.255);
    for(const side of [-1,1])oval(body,pearl,.084*side,.5,-.352,.124,.054,.051,.25*side);
  }
  if(noble||sea||guard){
    for(const s of [-1,1]){
      for(let i=0;i<6;i++)oval(body,brass,s*(.023+.045*i),.627+i*i*.0048,.241-i*.012,.024,.026,.021);
      oval(body,noble?pearl:brass,.267*s,.763,0,.171,.074,.184,-s*.26);
      if(!guard)for(let i=0;i<5;i++)oval(body,brass,s*(.248+i*.039),.686,.153-i*.016,.018,.069,.02);
    }
  }
  for(const [index,arm] of arms.entries()){
    const sign=index?1:-1;
    if(!costume){
      arm.children[0].scale.set(.128,.188,.134);
      arm.children[0].position.set(.088*sign,-.118,.007);
      arm.children[0].rotation.z=sign*.33;
      arm.children[1].position.set(.151*sign,-.29,.026);
    }
    arm.children[0].material=material(coat);
    arm.children[0].userData.tint=(color,x,y,z)=>color.multiplyScalar(.89+.11*Math.max(0,y));
    arm.children[1].material=material(guard?iron:noble?pearl:skin);
    if(!costume){
      oval(arm,brass,.126*sign,-.221,.017,.121,.032,.132,sign*.36);
      oval(arm,pearl,.135*sign,-.245,.018,.11,.03,.118,sign*.36);
    }
    if(noble&&index){
      // A double stag finial echoes the stamp on the concealed ledger.
      add(arm,new THREE.CylinderGeometry(.021,.017,.9,8),leather,.179,-.36,.102);
      oval(arm,brass,.177,.085,.102,.061,.049,.064);
      for(const s of [-1,1]){
        cord(arm,brass,[[.181,.083,.108],[.183+s*.074,.129,.112],[.18+s*.089,.194,.108]],.014);
        oval(arm,brass,.18+s*.073,.179,.102,.012,.047,.012,s*.5);
      }
    }
    if(librarian&&!index){
      block(arm,leather,-.217,-.288,.131,.095,.31,.245);
      block(arm,pearl,-.218,-.291,.141,.068,.266,.241);
      block(arm,coat,-.268,-.291,.128,.023,.311,.246);
      for(const y of [-.392,-.187])block(arm,brass,-.277,y,.128,.01,.016,.247);
    }
    batch(arm);
  }
  for(const {shin,thigh} of legs){
    if(!costume){
      const boot=shin.children.find(part=>part.geometry?.type==='SphereGeometry');
      boot.scale.set(.103,.071,.143);
      boot.position.set(0,-.149,.031);
      const sole=turned(shin,'#42272e',[[0,-.221],[.088,-.221],[.098,-.208],[.099,-.19],[.092,-.18]],1.36);
      sole.position.z=.032;
    }
    turned(shin,leather,[[.086,-.149],[.087,-.026],[.093,-.014],[.092,.009]]);
    turned(shin,brass,[[.094,-.027],[.094,-.009]]);
    oval(shin,brass,0,-.052,.091,.034,.023,.012);
    oval(shin,leather,0,-.052,.100,.021,.012,.01);
    batch(shin);batch(thigh);
  }
  if(!costume&&!resident&&!noble&&!apron&&!elder&&!sea&&!librarian&&!guard&&hat===2)jewel(skull,.349,1.32,.251);
  batch(headwear);batch(skull);batch(body);
  return actor;
}

