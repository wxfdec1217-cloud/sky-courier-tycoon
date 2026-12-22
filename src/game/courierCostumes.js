import * as THREE from 'three';
import {material} from '../models.js';

const {sin,cos,PI}=Math;
const gold='#f3bb64',cream='#fff2ce',white='#fffaf0',ink='#1c3454';
const azure='#367cc6',sea='#72d9dc',strap='#754134';
const berry='#c62f4a',wine='#76213c',scarlet='#ee4961',pine='#26725b',leaf='#83b251';

// Each pattern is cut directly on the existing rider's joints before mesh batching.
export const courierCostumes=Object.freeze({
  outfit_bloom:{coat:'#bc576c',fit:florist},
  outfit_sail:{coat:'#236698',fit:sailor},
  outfit_bunny:{coat:'#859fce',fit:bunny},
  outfit_moon:{coat:'#554285',fit:moonMage},
  outfit_sky:{coat:azure,fit:aviator},
  outfit_red:{coat:berry,fit:berryMantle,hooded:true},
});

// Curved cloth sections use the same indexed attributes as the rest of the rig.
function fabric(columns,rows,point){
  const vertices=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    vertices.push(...point(i/columns,j/rows));
    if(i&&j){
      const a=(columns+1)*(j-1)+i-1,b=a+columns+1;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function boot(shin,color){
  const toe=shin.children.find(node=>node.geometry?.type==='SphereGeometry');
  toe.material=material(color);
  toe.scale.set(.101,.064,.133);
  toe.position.y=-.165;
}

function aviator({body,headwear:cap,arms,legs},{add,oval,block,turned,cord}){
  // A cropped, double-breasted jacket over a dark riding tunic.
  turned(body,ink,[[.01,.25],[.284,.25],[.302,.282],[.23,.531],[.206,.78],[.01,.805]],.88,.014);
  turned(body,cream,[[.312,.294],[.319,.32],[.297,.365]],.88,.017);
  turned(body,azure,[[.324,.326],[.314,.393],[.24,.505],[.246,.668],[.282,.772],[.12,.854]],.88,.011);
  turned(body,ink,[[.247,.49],[.266,.544],[.259,.591],[.253,.608]],.91);
  turned(body,gold,[[.268,.546],[.269,.559]],.921);
  block(body,strap,0,.55,.247,.155,.097,.046);
  block(body,gold,0,.55,.274,.119,.071,.016);
  block(body,ink,0,.55,.285,.081,.037,.016);
  // Gold frogging and a layered scarf. The insignia is legible from the chase camera.
  for(const s of [-1,1]){
    cord(body,cream,[[s*.155,.764,.214],[s*.092,.68,.213],[s*.068,.6,.214]],.015);
    cord(body,ink,[[s*.022,.505,.23],[s*.116,.426,.23],[s*.177,.33,.243]],.019);
    for(let i=0;i<3;i++){
      const x=s*(.067+.021*i),y=.613+i*.053;
      oval(body,gold,x,y,.221,.026,.026,.022);
      cord(body,gold,[[x,y,.221],[s*.033,y-.009,.228],[0,y-.01,.23]],.007);
    }
    oval(body,ink,s*.204,.773,.121,.174,.078,.115,s*.12);
    oval(body,white,s*.146,.798,.221,.186,.069,.087,s*.271);
    for(let i=0;i<3;i++)oval(body,cream,s*(.126+i*.038),.421-i*.018,.24-i*.022,.047,.012,.014,-s*.8);
  }
  oval(body,sea,0,.803,.278,.082,.054,.058);
  oval(body,ink,0,.564,-.211,.263,.201,.081);
  for(const s of [-1,1])for(let i=0;i<3;i++){
    oval(body,i===1?cream:white,s*(.176-i*.024),.612-i*.055,-.273,.145-.019*i,.036,.022,s*(.475-.073*i));
  }
  const crest=add(body,new THREE.TorusGeometry(.089,.015,7,26),gold,0,.563,-.299);
  crest.scale.y=1.12;
  for(const s of [-1,1])block(body,gold,0,.564,-.31,.034,.153,.016,s*.786);
  oval(body,sea,0,.564,-.324,.041,.053,.017);
  for(const [i,arm] of arms.entries()){
    const s=i?1:-1;
    oval(arm,ink,s*.072,.004,.003,.157,.116,.171,s*.31);
    oval(arm,gold,s*.079,-.031,.013,.166,.052,.177,s*.3);
    oval(arm,azure,s*.097,-.081,.011,.159,.123,.16,s*.32);
    oval(arm,ink,s*.148,-.211,.019,.126,.056,.136,s*.24);
    oval(arm,white,s*.158,-.241,.026,.139,.046,.142,s*.24);
    oval(arm,strap,s*.166,-.305,.067,.094,.094,.103,s*.24);
  }
  for(const {shin,side} of legs){
    block(shin,gold,side*.082,-.083,0,.029,.05,.079);
    boot(shin,ink);
  }

  // Leather flight helmet, brass goggles above the brow, swept feather ear pieces.
  turned(cap,azure,[[.488,1.445],[.51,1.505],[.502,1.568],[.471,1.65],[.384,1.754],[.227,1.815],[.005,1.839]],.971).position.z=-.043;
  turned(cap,strap,[[.505,1.478],[.523,1.51],[.511,1.597]],.979).position.z=-.043;
  turned(cap,gold,[[.512,1.59],[.511,1.603]],.99).position.z=-.043;
  cord(cap,cream,[[0,1.592,.45],[0,1.766,.303],[0,1.844,-.041],[0,1.766,-.39],[0,1.592,-.54]],.016);
  block(cap,gold,0,1.544,.484,.123,.046,.028);
  for(const s of [-1,1]){
    const x=.176*s;
    oval(cap,ink,x,1.559,.429,.177,.154,.078);
    oval(cap,'#185679',x,1.559,.465,.147,.126,.076);
    const rim=add(cap,new THREE.TorusGeometry(.139,.023,8,32),gold,x,1.559,.502);
    rim.scale.y=.876;
    oval(cap,sea,x-.04,1.601,.539,.062,.019,.013,.78);
    oval(cap,white,x+.017,1.607,.542,.018,.015,.011);
    oval(cap,ink,s*.464,1.329,-.046,.078,.221,.207,-s*.12);
    oval(cap,gold,s*.474,1.363,.009,.112,.157,.161);
    oval(cap,azure,s*.514,1.373,.021,.092,.129,.135);
    for(let i=0;i<3;i++){
      const plume=oval(cap,i===1?cream:white,s*(.602-.013*i),1.51-i*.071,-.053-i*.038,
        .054,.216-.034*i,.072,-s*(.65+.144*i));
      plume.rotation.x=-.24;
    }
    oval(cap,gold,s*.542,1.38,.115,.076,.074,.058);
    oval(cap,sea,s*.546,1.388,.151,.051,.049,.038);
  }
  // Rear goggle clasp, visible even with the reins in both hands.
  block(cap,gold,0,1.538,-.554,.17,.1,.025);
  block(cap,strap,0,1.538,-.574,.129,.063,.013);
  block(cap,gold,0,1.538,-.59,.021,.071,.013);
}

function berryMantle({body,headwear:hood,arms,legs},{add,oval,turned,cord}){
  // Cream overskirt with a two-tone petticoat below the front opening of the cape.
  turned(body,wine,[[.01,.219],[.327,.219],[.333,.27],[.232,.55],[.223,.79],[.02,.815]],.864,.054);
  turned(body,cream,[[.354,.254],[.337,.329],[.236,.522],[.244,.741],[.186,.794]],.88,.066);
  turned(body,gold,[[.355,.268],[.349,.284]],.89,.066);
  turned(body,pine,[[.257,.497],[.243,.58]],.943);
  for(let i=-3;i<=3;i++){
    const a=i*.272;
    oval(body,berry,.322*sin(a),.336,.302*cos(a),.016,.03,.015,-a);
  }
  function berries(parent,x,y,z,size,sign=1){
    for(const s of [-1,1]){
      oval(parent,s===1?pine:leaf,x+s*.047*size,y+.059*size,z,.04*size,.087*size,.018*size,-s*.86);
    }
    for(const [px,py,pz] of [[-.046,0,0],[.042,.003,0],[0,-.049,.041]]){
      const cx=x+px*size,cy=y+py*size,cz=z+pz*size*sign;
      oval(parent,wine,cx,cy,cz,.053*size,.057*size,.043*size);
      oval(parent,scarlet,cx,cy+.007*size,cz+sign*.018*size,.045*size,.048*size,.039*size);
      oval(parent,cream,cx-.012*size,cy+.023*size,cz+sign*.055*size,.011*size,.009*size,.006*size);
    }
  }

  // Bias-cut cape, higher across the saddle than at the side seams.
  function cloak(u,v,piping=0){
    const open=.52-.38*v;
    const a=open+(PI-open)*2*u;
    const r=.411-.119*v+.023*sin(PI*v)+.021*cos(10*a)*(1-v)+piping;
    const hem=.272+.064*cos(a)**2+.019*cos(10*a);
    return [r*sin(a),hem+(.803-hem)*v,r*cos(a)*.91-.018];
  }
  add(body,fabric(72,8,(u,v)=>cloak(u,v)),berry,0,0,0);
  for(const [a,b,color] of [[0,.08,wine],[.078,.106,gold],[.12,.155,cream]]){
    add(body,fabric(72,2,(u,v)=>cloak(u,a+(b-a)*v,.005)),color,0,0,0);
  }
  for(const end of [0,1]){
    cord(body,cream,Array.from({length:9},(_,i)=>cloak(end,i/8,.005)),.022);
  }
  // Raised vine embroidery and the large velvet bow on the back.
  for(const s of [-1,1]){
    cord(body,gold,[[0,.45,-.393],[s*.112,.435,-.354],[s*.235,.495,-.306],[s*.284,.551,-.226]],.009);
    for(let i=0;i<3;i++)oval(body,cream,s*(.119+.05*i),.454+.018*i,-.36+.022*i,.014,.034,.013,s*.55);
    oval(body,wine,s*.107,.577,-.361,.148,.09,.052,s*.384);
    oval(body,scarlet,s*.103,.59,-.384,.142,.073,.052,s*.384);
    oval(body,pine,s*.135,.728,.269,.156,.055,.051,s*.43);
  }
  berries(body,0,.584,-.43,.989,-1);
  berries(body,0,.653,.291,.83);
  for(const [i,arm] of arms.entries()){
    const s=i?1:-1;
    oval(arm,scarlet,s*.095,-.078,.018,.157,.16,.161,s*.3);
    oval(arm,wine,s*.137,-.186,.015,.127,.071,.128,s*.26);
    oval(arm,gold,s*.147,-.216,.021,.122,.036,.131,s*.26);
    for(let j=0;j<8;j++){
      const a=j*PI/4;
      oval(arm,cream,s*.158+.088*sin(a),-.24,.022+.086*cos(a),.054,.049,.054);
    }
  }
  for(const {shin} of legs)boot(shin,berry);

  // The rim lies in front of the fringe. The hood wraps around the hair and
  // closes behind the head instead of sitting on it like the starter caps.
  const rings=[
    [.473,.426,.43],[.527,.478,.345],[.574,.539,.156],[.583,.589,-.066],
    [.539,.543,-.305],[.437,.462,-.484],[.302,.342,-.592],[.155,.184,-.657],[.001,.001,-.679]
  ];
  function panel(a,i,scale=1){
    const [w,h,z]=rings[i],lift=i/8;
    return [sin(a)*w*scale,1.202+.097*lift+cos(a)*h*scale,z-.043*Math.max(0,-cos(a))*(1-lift)];
  }
  add(hood,fabric(56,8,(u,v)=>panel(2*PI*u,Math.round(v*8))),berry,0,0,0);
  add(hood,fabric(56,8,(u,v)=>panel(-2*PI*u,Math.round(v*8),.981)),wine,0,0,0);
  const rim=Array.from({length:33},(_,i)=>panel(PI*i/16,0));
  for(let i=0;i<4;i++)cord(hood,cream,rim.slice(i*8,i*8+9),.034);
  for(let i=-9;i<=9;i++){
    const [x,y,z]=panel(i*.209,0,1.062);
    oval(hood,gold,x,y,z-.005,.017,.017,.017);
  }
  for(const s of [-1,1]){
    cord(hood,wine,rings.map((_,i)=>panel(.785*s,i,1.003)),.01);
    oval(hood,s>0?pine:leaf,.099*s,1.788,.018,.055,.149,.069,-s*1.18);
  }
  oval(hood,pine,.013,1.838,-.031,.034,.079,.036,-.27);
  berries(hood,.379,1.514,.428,1.1);
  berries(hood,0,1.36,-.672,1.34,-1);
}

function trimSleeves({arms,legs},{oval},cloth,trim,boots){
  for(const [i,arm] of arms.entries()){
    const s=i?1:-1;
    oval(arm,cloth,s*.083,-.038,.004,.157,.139,.172,s*.4);
    oval(arm,trim,s*.15,-.216,.019,.131,.051,.141,s*.26);
  }
  for(const {shin} of legs){
    boot(shin,boots);
    oval(shin,trim,0,-.071,.007,.094,.035,.091);
  }
}
function knot(oval,root,x,y,z,color,scale=1){
  for(const s of [-1,1]){
    oval(root,color,x+s*.078*scale,y+.016*scale,z,.092*scale,.064*scale,.037*scale,s*.3);
    oval(root,color,x+s*.052*scale,y-.054*scale,z,.033*scale,.079*scale,.022*scale,s*.52);
  }
  oval(root,gold,x,y,z+.03*scale,.038*scale,.04*scale,.038*scale);
}
function florist(rig,tools){
  const {body,headwear:hat}=rig,{oval,turned,cord}=tools;
  const blush='#ef8a85',straw='#e9b255';
  trimSleeves(rig,tools,blush,cream,strap);
  turned(body,wine,[[.01,.23],[.354,.231],[.362,.26],[.24,.55],[.233,.76],[.125,.83]],.9,.035);
  turned(body,cream,[[.364,.254],[.372,.29],[.358,.32]],.9,.035);
  turned(body,blush,[[.383,.306],[.341,.393],[.252,.509],[.245,.72],[.153,.839]],.9,.035);
  turned(body,berry,[[.364,.374],[.301,.464],[.263,.515],[.255,.716],[.202,.817]],.9,.027);
  oval(body,cream,0,.473,.214,.209,.184,.09);
  oval(body,white,0,.672,.204,.132,.145,.039);
  turned(body,pine,[[.282,.507],[.267,.568]],.955);
  for(const s of [-1,1])cord(body,cream,[[.192*s,.793,.147],[.129*s,.655,.208],[.104*s,.568,.224]],.025);
  knot(oval,body,0,.559,-.245,cream);
  const bloom=(root,x,y,z,r,color)=>{
    for(let i=0;i<5;i++){
      const a=i*PI*.4;
      oval(root,color,x+r*.62*cos(a),y+r*.62*sin(a),z,r*.58,r*.6,r*.5);
    }
    oval(root,gold,x,y,z+.36*r,.42*r,.42*r,.42*r);
  };
  bloom(body,0,.442,.305,.055,berry);
  turned(hat,straw,[[.01,1.473],[.652,1.464],[.681,1.501],[.622,1.531],[.469,1.552],[.425,1.681],[.322,1.745],[.01,1.759]],.95,.012).position.z=-.034;
  turned(hat,cream,[[.672,1.49],[.688,1.502],[.657,1.52]],.95,.012).position.z=-.034;
  turned(hat,berry,[[.486,1.541],[.475,1.59],[.455,1.641]],.97).position.z=-.034;
  for(let i=-4;i<=4;i++){
    const a=i*.251;
    oval(hat,leaf,.468*sin(a+.12),1.614,.454*cos(a+.12)-.036,.049,.091,.033,-.52+i*.11);
    bloom(hat,.485*sin(a),1.616,.469*cos(a)-.035,.069+.012*cos(i*PI),i%3===0?scarlet:i%2?white:blush);
  }
  knot(oval,hat,0,1.607,-.517,berry,1.23);
}

function sailor(rig,tools){
  const {body,headwear:hat}=rig,{oval,turned,block,add,cord}=tools;
  const navy='#236698';
  trimSleeves(rig,tools,white,navy,ink);
  for(const {thigh} of rig.legs){
    oval(thigh,ink,0,-.04,0,.139,.141,.139);
    for(const y of [-.079,-.107])oval(thigh,white,0,y,0,.138,.013,.136);
  }
  turned(body,ink,[[.004,.304],[.258,.309],[.27,.39],[.226,.521],[.193,.66]],.87);
  turned(body,white,[[.276,.409],[.284,.451],[.222,.555],[.265,.716],[.211,.803],[.043,.838]],.89);
  for(const y of [.418,.449])turned(body,navy,[[.284,y],[.289,y+.014]],.905);
  block(body,navy,0,.674,-.176,.443,.262,.103);
  for(const y of [.575,.608])block(body,cream,0,y,-.232,.404,.018,.01);
  for(const s of [-1,1]){
    oval(body,navy,s*.123,.754,.17,.18,.064,.075,s*.512);
    cord(body,cream,[[.225*s,.777,.224],[.118*s,.706,.243],[0,.653,.243]],.011);
    oval(body,berry,s*.039,.585,.237,.034,.104,.036,s*.36);
  }
  oval(body,scarlet,0,.665,.248,.056,.045,.045);
  turned(hat,white,[[.45,1.482],[.508,1.504],[.563,1.675],[.517,1.743],[.292,1.777],[.004,1.794]],.943).position.z=-.043;
  turned(hat,navy,[[.509,1.485],[.527,1.58]],.946).position.z=-.043;
  turned(hat,gold,[[.527,1.576],[.536,1.593]],.961).position.z=-.043;
  oval(hat,ink,0,1.51,.354,.346,.038,.195);
  oval(hat,scarlet,0,1.814,-.039,.093,.054,.089);
  oval(hat,ink,0,1.656,.472,.117,.117,.039);
  add(hat,new THREE.TorusGeometry(.019,.007,6,14),gold,0,1.718,.51);
  block(hat,gold,0,1.65,.518,.016,.112,.019);
  block(hat,gold,0,1.677,.518,.091,.015,.019);
  cord(hat,gold,[[-.069,1.642,.509],[0,1.59,.518],[.069,1.642,.509]],.011);
  for(const s of [-1,1])block(hat,navy,.073*s,1.386,-.488,.078,.34,.041,s*.35);
}

function bunny(rig,tools){
  const {body,headwear:hat,arms}=rig,{oval,turned,cord}=tools;
  const ice='#859fce',pink='#ffb4bf',scarf='#d14e66';
  trimSleeves(rig,tools,ice,white,ice);
  turned(body,ice,[[.004,.245],[.321,.246],[.333,.332],[.248,.596],[.267,.752],[.054,.851]],.89);
  for(let i=0;i<24;i++){
    const a=i*PI/12;
    oval(body,white,.318*sin(a),.291,.284*cos(a),.065,.054,.061);
    oval(hat,white,.485*sin(a),1.512,.462*cos(a)-.039,.099,.075,.078);
  }
  for(const [i,arm] of arms.entries())oval(arm,white,(i?1:-1)*.171,-.298,.046,.099,.106,.11);
  for(let i=0;i<3;i++)oval(body,white,0,.373+i*.105,.281-i*.027,.038,.038,.034);
  oval(body,white,0,.416,-.285,.107,.102,.101);
  oval(body,scarf,0,.751,0,.336,.111,.291);
  oval(body,pink,0,.795,.018,.319,.082,.301);
  for(const s of [-1,1]){
    const y=s<0?.443:.528;
    cord(body,scarf,[[0,.756,.258],[s*.085,.651,.264],[s*.143,y,.267]],.048);
    oval(body,white,s*.143,y,.267,.066,.064,.068);
    oval(hat,white,s*.237,1.891,-.074,.113,.325,.095,-s*.261);
    oval(hat,pink,s*.237,1.903,.004,.068,.223,.027,-s*.261);
    oval(hat,white,s*.478,1.329,-.013,.104,.158,.159);
  }
  oval(hat,ice,0,1.523,-.054,.512,.245,.477);
  knot(oval,hat,.334,1.637,.315,scarf,.76);
}

function moonMage(rig,tools){
  const {body,headwear:hat}=rig,{oval,turned,block,add,cord}=tools;
  const night='#312853',violet='#554285',mist='#a798ee';
  trimSleeves(rig,tools,night,gold,night);
  turned(body,night,[[.002,.212],[.369,.212],[.378,.25],[.213,.545],[.21,.74],[.125,.84]],.91,.033);
  turned(body,gold,[[.387,.24],[.387,.264]],.91,.033);
  turned(body,violet,[[.39,.266],[.357,.355],[.261,.507],[.256,.681],[.249,.751],[.02,.849]],.846,.035);
  for(const s of [-1,1])cord(body,gold,[[s*.052,.552,.235],[s*.122,.395,.29],[s*.235,.269,.295]],.011);
  turned(body,gold,[[.272,.51],[.264,.556]],.946);
  turned(body,night,[[.409,.615],[.371,.694],[.281,.81],[.042,.851]],.811,.023);
  turned(body,gold,[[.413,.614],[.412,.634]],.824,.025);
  oval(body,mist,0,.692,.336,.062,.072,.034);
  const star=(root,x,y,z,r)=>{
    for(const s of [-1,1])block(root,gold,x,y,z,.022,.141*r,.013,s*.79);
    oval(root,cream,x,y,z,.024,.024,.024);
  };
  for(let i=0;i<10;i++)star(body,.346*sin(i*.628),.326,.317*cos(i*.628),.51);
  turned(hat,night,[[.265,1.445],[.681,1.456],[.702,1.505],[.439,1.567]],.957).position.z=-.034;
  turned(hat,gold,[[.701,1.488],[.706,1.505]],.963).position.z=-.034;
  const cone=turned(hat,violet,[[.518,1.532],[.434,1.668],[.295,1.841],[.184,1.982],[.122,2.032],[.052,2.019],[.002,1.951]],.959,.016);
  const pos=cone.geometry.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setX(i,pos.getX(i)+[0,0,.04,.108,.231,.355,.431][i%7]);
  cone.geometry.computeVertexNormals();cone.position.z=-.032;
  turned(hat,night,[[.519,1.55],[.45,1.66]],.965).position.z=-.03;
  turned(hat,gold,[[.461,1.654],[.45,1.675]],.97).position.z=-.03;
  add(hat,new THREE.TorusGeometry(.088,.022,7,24,4.8),gold,0,1.642,.446).rotation.z=1.06;
  star(hat,.034,1.665,.466,.675);
  cord(hat,gold,[[.422,1.981,0],[.469,1.905,.023],[.499,1.824,.04]],.011);
  star(hat,.501,1.794,.046,1.25);
  for(const s of [-1,1])for(let i=0;i<3;i++)star(hat,s*(.163+i*.096),1.596,.419-.062*i,.455);
}
