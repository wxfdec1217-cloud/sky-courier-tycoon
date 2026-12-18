import * as THREE from 'three';
import {material} from '../models.js';

const {sin,cos,PI}=Math;
const gold='#f3bb64',cream='#fff2ce',white='#fffaf0',ink='#1c3454';
const azure='#367cc6',sea='#72d9dc',strap='#754134';
const berry='#c62f4a',wine='#76213c',scarlet='#ee4961',pine='#26725b',leaf='#83b251';

// Each pattern is cut directly on the existing rider's joints before mesh batching.
export const courierCostumes=Object.freeze({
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
