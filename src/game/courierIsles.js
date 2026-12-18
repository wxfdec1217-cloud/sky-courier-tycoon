import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {plazaActor} from './bellTravellers.js';
import {createMasonry, bronze, gold, marble, timber, wood, lamp, tau} from './mysteryMasonry.js';
import {addCourierGarden} from './courierGarden.js';
import {createNoise} from './vendor/rock-cliff-lab/landscaping-field.mjs';

// Seeds belong to addresses, not orders: repeat customers keep the same garden.
const addresses = {
  风车小屋: ['麦穗', 'resident2', 'mill', '#bd5643', 79, '风车刚转完第一圈，你就到啦！留块刚出炉的面包给你。'],
  茶田邮亭: ['青叶', 'resident3', 'tea', '#36776b', 231, '正赶上新茶出炉。闻到了吗？刚才那阵风里全是茶香。'],
  玻璃温室: ['露露', 'resident4', 'glass', '#347e8b', 149, '收到啦！下次再来，门口的云莓就该熟了。'],
  山顶信箱: ['岩松', 'resident5', 'ridge', '#466c98', 331, '山口的风那么大，辛苦你跑这一趟了！'],
  月铃邮亭: ['铃音', 'resident6', 'bell', '#8263a5', 137, '你还在云里的时候，我的铃铛就响起来了。'],
  雾顶观测台: ['瑄瑄', 'librarian', 'stars', '#3d508a', 73, '望远镜里那颗会拐弯的星，原来是你呀。'],
  银叶苗圃: ['芽芽', 'resident7', 'silver', '#477c7f', 519, '银叶树又长高了。谢谢你还认得来我家的路。'],
  北光信塔: ['汐汐', 'captain', 'beacon', '#b2464c', 277, '收到！回去的时候看着塔灯，别跟着流星跑。'],
  极光温室: ['绮绮', 'resident1', 'prism', '#5362a7', 197, '刚好赶上花开。瞧，连花瓣上都有极光呢。'],
  白鲸观景台: ['森森', 'principal', 'whale', '#217180', 97, '收到啦。小声些，那头白鲸正做着美梦呢。'],
};
const address = order => Object.hasOwn(addresses, order.destination) ? addresses[order.destination] : addresses.茶田邮亭;
export const courierRecipient = order => address(order)[0];
const atelier = createMasonry();
const cream = '#fff1d1', amber = '#ffdf80', sky = '#9ce1df';
const seasons = {
  meadow: ['#8bad53', '#427348', '#7da448', '#b4c95e', '#ff707c'],
  moon: ['#729c83', '#495d83', '#9f7db5', '#e6b0d6', '#ffd4b0'],
  aurora: ['#72aaa0', '#205c66', '#45857c', '#a3dcd0', '#ff91ad'],
};

// Door x/z, yaw toward the forecourt, landmark x/z and cap colour. The
// landing strip stays clear on every island, including on approach by horse.
const homesteads={
  mill:    [ 1.25,4.33, .29,-4.29,3.82],
  tea:     [ 1.96,4.48, .41,-4.22,4.64,'#b64633'],
  glass:   [-2.35,3.83,-.52, 4.33,2.74],
  ridge:   [-1.43,4.29,-.28, 4.88,3.71],
  bell:    [-1.92,4.80,-.32, 4.48,4.33,'#655588'],
  stars:   [ 2.46,3.84, .46,-3.45,3.77],
  silver:  [ 1.37,4.67, .16,-4.82,3.22,'#4b877a'],
  beacon:  [-2.47,3.75,-.66, 4.42,4.98],
  prism:   [-1.36,5.02,-.14, 4.82,3.17,'#635486'],
  whale:   [ 1.86,4.15, .57,-4.63,3.48],
};
let mushroomTemplate;
function capHouse(root,x,z,yaw,tint){
  const name='fantasy-mushroom-house.glb';
  const url=globalThis.skyIslandAssets?.[name]??import.meta.env.BASE_URL+'models/'+name;
  mushroomTemplate??=new GLTFLoader().loadAsync(url).catch(error=>{mushroomTemplate=null;throw error;});
  return mushroomTemplate.then(({scene})=>{
    const model=scene.clone();
    // Anchor the hinged front door, not the off-centre footprint.
    model.position.set(.408,.012,-1.21).multiplyScalar(.93);
    model.scale.setScalar(.93);
    model.traverse(node=>{
      if(!node.isMesh)return;
      node.castShadow=!node.name.includes('window_glow');
      node.receiveShadow=true;
      if(!node.name.includes('house_body')||tint==='#b64633')return;
      node.material=node.material.clone();
      node.material.onBeforeCompile=shader=>{
        shader.uniforms.capHue={value:new THREE.Color(tint)};
        shader.fragmentShader='uniform vec3 capHue;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          float mask=smoothstep(.07,.31,diffuseColor.r-1.8*max(diffuseColor.g,diffuseColor.b));
          diffuseColor.rgb=mix(diffuseColor.rgb,capHue*(.48+diffuseColor.r),mask);
        `);
      };
      node.material.customProgramCacheKey=()=> 'courier-cap-hue';
    });
    const group=new THREE.Group();
    group.position.set(x,0,z);
    group.rotation.y=yaw;
    group.add(model);
    root.add(group);
  });
}

function bouquet(p, x, y, z, color, r) {
  p.form('bloom', color, [x,y,z], [r,r,r*.32], [-.92,0,0]);
  p.form('ball', amber, [x,y+r*.18,z+r*.18], [r*.37,r*.27,r*.37]);
}

// The façade is modelled towards local +Z and turned to face the landing lane.
function cottage(p, roof, flower) {
  const trim = new THREE.Color(roof).multiplyScalar(.52);
  p.box('#f7d8a8', 0,1.33,-1.65, 4.6,2.66,3.3);
  p.form('gable', cream, [0,2.64,-1.65], [4.6,2.18,3.3]);
  for (const y of [.15,2.58]) p.box(wood, 0,y,-1.65, 4.73,.18,3.43);
  p.box(timber, 0,2.74,.087, 4.62,.095,.115);
  for (const s of [-1,1]) {
    p.box(wood, s*2.24,1.38,0, .16,2.76,.2);
    p.beam(wood, [s*1.05,2.68,.065], [s*.52,3.44,.065], .09);
    for (let i=0;i<6;i++) {
      const x0=i*.45, x1=x0+.45;
      const curve=x=>4.99-1.05*x+.061*x*x;
      const y0=curve(x0),y1=curve(x1);
      p.beam(i%2 ? roof : trim, [s*x0,y0,-1.65], [s*x1,y1,-1.65], .21,4.32);
      p.beam(cream, [s*x0,y0,.53], [s*x1,y1,.53], .14);
      p.beam(gold, [s*x0,y0+.08,.59], [s*x1,y1+.08,.59], .055);
    }
    for(let i=0;i<14;i++) p.form('ball',roof,[2.68*s,2.59,.36-i*.305],[.17,.125,.174]);
    // Separate courses of slate, a brass ridge cap and leaded side windows
    // keep the roof and side walls legible from the air.
    for(let i=0;i<6;i++)for(let j=0;j<12;j++){
      const x=.24+i*.45;
      const tile=new THREE.Color(roof).multiplyScalar(.84+.20*Math.cos(i*1.36+j*3.84));
      p.box(tile,s*x,5.16-1.05*x+.061*x*x,.31-j*.35,.64,.08,.347,[0,0,-s*Math.atan(1.15-.122*x)]);
    }
    const side=p.at(2.31*s,0,-1.62,Math.PI/2*s);
    side.box(wood,0,1.38,.02,1.34,1.26,.13);
    side.form('box',amber,[0,1.38,.097],[1.16,1.12,.044],null,true);
    for(const j of [-1,0,1])side.box(wood,j*.31,1.38,.135,.047,1.12,.045);
    side.box(wood,0,1.47,.135,1.19,.065,.045);
    side.box(marble,0,.73,.08,1.54,.105,.32);
    side.box(wood,0,2.19,.21,1.63,.13,.57,[.29,0,0]);
    for(const j of [-1,1]){
      side.box(wood,1.54*j,1.38,0,.13,2.69,.13);
      side.beam(wood,[1.53*j,1.92,.066],[j,2.59,.066],.101);
    }
    const w=p.at(s*1.46,1.44,.07);
    w.box(timber,0,0,0,1.03,1.08,.12);
    w.form('box',amber,[0,0,.06],[.87,.95,.045],null,true);
    for (const j of [-1,1]) {
      w.box(roof,.607*j,0,0,.18,1.086,.158);
      w.box(wood,.149*j,0,.103,.047,.96,.08);
    }
    w.box(wood,0,.15,.094,.93,.065,.08);
    w.box(wood,0,-.618,.18,1.182,.275,.36);
    for (let i=-3;i<=3;i++) {
      w.form('ball','#508044',[i*.155,-.421,.211],[.169,.147,.154]);
      bouquet(w,i*.155,-.344+.046*(i%2),.315,i%2 ? cream : flower,.107);
    }
  }
  p.box('#b27649',0,.9,.073,1.21,1.8,.129);
  for (let i=-3;i<=3;i++) p.box(wood,i*.166,.898,.142,.013,1.79,.018);
  p.form('glass',amber,[0,1.8,.096],[.58,.58,.073],null,true);
  p.form('arch',timber,[0,1.8,.14],[.64,.64,1.39]);
  for (const s of [-1,1]) {
    p.box(timber,.634*s,.9,.14,.113,1.8,.186);
    p.beam(wood,[0,1.8,.176],[s*.4,2.2,.176],.042);
  }
  p.box(timber,0,1.8,.144,1.23,.096,.128);
  p.form('ball',gold,[.426,.86,.192],[.078,.078,.078]);
  p.box(marble,0,.057,.25,1.69,.114,.644);
  p.form('ball',amber,[0,3.47,.057],[.43,.43,.052],null,true);
  p.form('ring',wood,[0,3.47,.103],[.45,.45,1.35]);
  p.form('star',roof,[0,3.47,.119],[.41,.41,.061]);
  p.box(wood,0,4.22,-2.72,.61,1.85,.58);
  p.box(marble,0,5.13,-2.72,.75,.21,.72);
  for(let i=0;i<14;i++)p.form('ball',bronze,[0,5.105,.44-i*.304],[.128,.105,.195]);
  p.box(bronze,0,5.31,-2.72,.57,.23,.45);
  p.box(marble,0,5.45,-2.72,.66,.13,.58);
  for(const s of [-1,1]){
    p.post(marble,s*.861,.144,.62,.218,.276);
    p.post(bronze,s*.861,.318,.62,.183,.168,'taper');
    for(let j=0;j<7;j++){
      const a=tau*j/7;
      bouquet(p,s*.861+.14*Math.sin(a),.446+.072*Math.cos(a*2),.62+.122*Math.cos(a),j%2?cream:flower,.099);
    }
  }
}

function greenhouse(p, roof, foliage, flower, prism) {
  p.post(marble,0,.164,0,1.68,.33);
  p.post(roof,0,.35,0,1.71,.093);
  p.post(prism?'#74bbb8':'#a5cdd2',0,1.38,0,1.49,2.15);
  p.post(roof,0,2.48,0,1.65,.145);
  p.post('#93dccc',0,3.32,0,1.61,1.67,'spire');
  p.post(gold,0,4.24,0,.085,.6);
  p.form('leaf',prism?'#fe94eb':amber,[0,4.56,0],[.235,.401,.235],null,true);
  for (let i=0;i<10;i++) {
    const q=p.at(0,0,0,i*tau/10);
    q.post(cream,0,1.43,1.498,.071,2.11);
    q.beam(gold,[0,2.52,1.61],[0,4.18,0],.061);
    const b=q.at(0,0,0,tau/20);
    for(const h of [.98,1.98]) b.box(cream,0,h,1.447,.94,.063,.067);
    b.form('ball',foliage,[0,.52,1.6],[.66,.35,.313]);
    bouquet(b,.04,.83,1.72,flower,.237);
  }
}

function feature(root, p, kind, roof, palette, ticks, x, z) {
  const [,,green,,flower]=palette;
  if (['glass','prism','silver'].includes(kind)) {
    greenhouse(p,roof,green,flower,kind==='prism');
    return;
  }
  if (kind==='tea'||kind==='ridge') {
    for (let i=0;i<3;i++) {
      const y=i*.25;
      p.form('rock',green,[0,y,1-i],[2.14,.72,.77]);
      for(let j=-5;j<=5;j++) {
        p.form('leaf',palette[3],[j*.33,y+.625,1-i],[.275,.23,.33],[0,.33,.73]);
        if (j%3===0) bouquet(p,j*.33,y+.78,1-i,cream,.144);
      }
    }
    const post=p.at(0,0,2.25);
    post.post(wood,0,.61,0,.162,1.22);
    post.box('#b83539',0,1.62,0,1.17,.9,1.26);
    post.form('glass','#dc5240',[0,2.07,0],[.585,.499,1.26]);
    post.box(timber,0,1.99,.641,.87,.134,.05);
    post.box(gold,0,1.861,.684,.907,.099,.16);
    post.box(cream,0,1.543,.636,.541,.311,.059);
    for (const s of [-1,1]) post.beam(bronze,[0,1.514,.674],[.248*s,1.684,.674],.031);
    return;
  }
  const h=kind==='mill'?4.84:kind==='beacon'?6.34:3.82;
  p.post(cream,0,h/2,0,1.54,h,'taper');
  for (const y of [.19,h*.51,h-.133]) p.post(kind==='beacon'?roof:wood,0,y,0,1.631-y*.113,kind==='beacon'?.677:.192);
  for (let i=0;i<7;i++) {
    const w=p.at(0,0,0,i*tau/7);
    w.box(timber,0,h-.98,1.134,.426,.85,.18);
    w.form('box',amber,[0,h-.98,1.231],[.301,.677,.03],null,true);
  }
  p.post(bronze,0,h,0,1.48,.14);
  if (kind==='stars') {
    p.form('ball',roof,[0,h,0],[1.391,1.61,1.391]);
    const scope=p.at(0,h+1.23,0,.65);
    for (const [r,len,z,c] of [[.289,2,.92,bronze],[.368,.83,1.6,timber],[.43,.156,2.05,gold],[.356,.062,2.156,sky]]) {
      scope.form('post',c,[0,z*.49,z],[r,len,r],[1.115,0,0]);
    }
    p.form('ring',gold,[0,h+1.25,0],[2.133,2.133,.65],[-1.24,.48,.36]);
  } else {
    const bell=kind==='bell', beacon=kind==='beacon';
    for (const x of [-.685,.685]) for (const z of [-.685,.685]) p.post(timber,x,h+.82,z,.108,1.64);
    if (bell) {
      p.post(gold,0,h+.956,0,.494,.848,'taper');
      p.post(gold,0,h+.55,0,.611,.131);
      p.form('ball',bronze,[0,h+.39,0],[.153,.185,.153]);
    } else {
      p.form('post',beacon?'#c1fffd':amber,[0,h+.82,0],[.824,1.56,.824],null,true);
      if(beacon) p.glow(sky,0,h+.84,1.1,5,.8);
    }
    p.post(roof,0,h+2.54,0,1.612,2.11,'spire');
    p.post(gold,0,h+3.762,0,.053,.86);
    p.form('star',gold,[0,h+4.165,0],[.343,.411,.128]);
  }
  if (kind==='mill') {
    const rotor=new THREE.Group();
    root.add(rotor);
    rotor.position.set(x,h-.1,z-1.62);
    const sails=atelier(rotor);
    for(let i=0;i<4;i++) {
      const a=i*tau/4, c=Math.cos(a), s=Math.sin(a);
      sails.beam(timber,[0,0,0],[c*3.063,s*3.063,0],.135);
      for(let k=0;k<7;k++){
        const r=1.01+k*.31;
        sails.box(k===5?roof:cream,c*r-.39*s,s*r+.39*c,0,.291,.723,.083,[0,0,a]);
      }
    }
    sails.form('ball',gold,[0,0,0],[.302,.302,.281]);
    sails.finish();
    ticks.push(t=>{rotor.rotation.z=t*.49;});
  }
  if (kind==='whale') {
    const whale=new THREE.Group();
    root.add(whale);
    const q=atelier(whale);
    q.form('ball',cream,[0,0,0],[2.1,.959,.905]);
    q.form('ball','#b0ebef',[1.6,0,0],[1.36,.549,.618]);
    q.form('ball',timber,[-1.11,.19,-.742],[.121,.129,.13]);
    for(const s of [-1,1]) {
      q.form('ball',cream,[2.91,.13,s*.617],[.59,.18,1.022],[0,.612*s,0]);
      q.form('ball',sky,[.222,-.439,s*.932],[.413,.24,.883],[0,s*.63,0]);
    }
    q.finish();
    ticks.push(t=>{
      whale.position.set(x-2.5+Math.sin(t*.4),9.65+.409*Math.sin(t*1.21),z-1.5);
      whale.rotation.set(.072,.46,.12*Math.cos(t*1.21));
    });
  }
}

// The couriers walk on a level centre. Beyond the landing lane the turf
// curls down over a closed sandstone shell, with a separate seed per home.
const smooth=THREE.MathUtils.smoothstep;
const grassFloor=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96});
const hill=(x,z)=>-.22*smooth(Math.hypot(x,z),8.85,10.48);
function landscape(root,seed){
  const noise=createNoise(seed),positions=[],colors=[],indices=[];
  const rock=new THREE.Color('#b69b82'),shade=new THREE.Color('#857381');
  const moss=new THREE.Color('#759551'),grass=new THREE.Color('#a4b567');
  const low=new THREE.Color('#718e51'),tone=new THREE.Color();
  const sides=144,top=26,layers=42,maxDepth=5.6+(seed%37)*.072;
  for(let i=0;i<=top+layers;i++)for(let j=0;j<sides;j++){
    const a=tau*j/sides,cos=Math.cos(a),sin=Math.sin(a);
    const rim=10.42+.29*Math.sin(3*a+seed)+.14*Math.cos(5*a-seed);
    const t=Math.max(0,(i-top)/layers);
    const depth=t*maxDepth,relief=smooth(t,0,.25);
    let r=rim*Math.min(i/top,1);
    if(t>0){
      const ridge=.41*Math.sin(a*15+depth*.44)+.27*Math.sin(a*23-depth*.51);
      const fracture=noise.fbm3(5*cos,depth*.41,5*sin,3)*.59;
      r=(rim-.37*smooth(t,0,.16)+(ridge+fracture)*relief)*Math.sqrt(1-t*t);
    }
    const x=r*cos,z=r*sin;
    const slope=t===0?hill(x,z):THREE.MathUtils.lerp(hill(rim*cos,rim*sin),-.22,t);
    positions.push(x,slope-depth,z);
    if(i<=top){
      const pattern=.52+.24*Math.sin(x*.66+Math.cos(z*.41)*1.8)+.15*Math.sin(z*.84+x*.13);
      tone.copy(low).lerp(grass,pattern).lerp(moss,smooth(r,9,10.3));
    }else{
      const grain=noise.fbm3(x*.85,depth*.75,z*.85,3);
      const seam=smooth(Math.abs(grain+.06*Math.sin(depth*1.5)),.025,.12);
      tone.copy(rock).lerp(shade,depth*.057+(1-seam)*.14).multiplyScalar(1+grain*.23);
      tone.lerp(moss,1-smooth(depth,.04,.39+grain*.15));
    }
    colors.push(tone.r,tone.g,tone.b);
    if(i===0)continue;
    const next=i*sides+(j+1)%sides,v=i*sides+j;
    if(i<top+layers)indices.push(v-sides,next,v);
    if(i>1)indices.push(v-sides,next-sides,next);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const earth=new THREE.Mesh(geometry,grassFloor);
  earth.name='庭院草坡与砂岩岛岸';
  earth.receiveShadow=earth.castShadow=true;
  root.add(earth);
}

function garden(root,p,kind,seed,random,block){
  const [hx,hz,,fx,fz]=homesteads[kind];
  const trees=[],bushes=[];
  // A grove behind the porch, a pair framing each approach and two roses
  // beside the post lamps. No painted fallback grass or placeholder pines.
  for(const [x0,z0] of [[-7.28,.72],[7.56,.31],[-5.8,-5.29],[6.02,-5.21],[-.19,8.66],[-6.54,5.48],[6.44,5.27]]){
    const x=x0+(random()-.5)*.92,z=z0+(random()-.5)*.98;
    if(Math.hypot(x-fx,z-fz)<2.76||Math.hypot(x-hx,z-hz-1.42)<3.65)continue;
    const h=3.65+random()*2.29;
    trees.push([x,z,h,random()*tau]);
    block(x,z,h*.084);
    bushes.push([x*.89,z*.89,.63+random()*.31,random()*tau]);
  }
  for(const side of [-1,1]){
    for(const z of [-6.82,2.69]){
      bushes.push([2.84*side,z+.21,.77,random()*tau,true],[3.55*side,z-.34,.68,random()*tau]);
    }
    bushes.push([5.12*side,-.11,.81,random()*tau,true]);
  }
  for(let i=0;i<32;i++){
    const a=i*tau/32,x=9.42*Math.sin(a),z=9.42*Math.cos(a);
    if(Math.abs(x)<2.93&&z<0)continue;
    const size=.38+random()*.68;
    p.form('rock',i%3?'#a88f75':'#ac9b84',[x,hill(x,z)+.1,z],[size,size*.63,size*.87],[.16,a,.14]);
    if(i%3===0)bushes.push([x*.933,z*.933,.73+random()*.56,a,i%2===0]);
    const length=.74+random()*1.28;
    const rim=10.42+.29*Math.sin(3*(Math.PI/2-a)+seed)+.14*Math.cos(5*(Math.PI/2-a)-seed);
    const vine=p.at(Math.sin(a)*rim,-.12,Math.cos(a)*rim,a);
    for(let j=0;j<12;j++){
      const tip=vine.at(.11*Math.sin(j*.72),-length*j/12,.16*Math.sin(j*.39)-j*j*.001);
      tip.form('leaf',j%2?'#71a047':'#9bb952',[0,0,0],[.115,.19,.088],[.2,0,j%2?.39:-.42]);
      if(j%3===0)bouquet(tip,.098,0,.078,j%2?'#ffe6a9':'#f194a7',.131);
    }
  }
  const waypoints=[];
  for(let i=0;i<6;i++){
    const t=i/5;
    const x=t*hx,z=2.58+(hz-2.58)*t;
    waypoints.push([x,z]);
    p.form('rock',i%2?'#cda677':'#edd3a2',[x,.013,z],[.51,.055,.368],[0,.23*Math.cos(i),0]);
  }
  return addCourierGarden(root,{
    bounds:[-10,10,-10,10],height:hill,trees,bushes,
    coverage(x,z){
      const r=Math.hypot(x,z);
      if(r>9.96)return 0;
      const laneDistance=Math.max(Math.abs(x)-1.56,z-2.89);
      if(laneDistance<-.18)return 0;
      const wall=Math.min(Math.hypot(x-hx,z-hz-1.6)-2.21,Math.hypot(x-fx,z-fz)-1.54);
      if(wall<-.32)return 0;
      const path=waypoints.some(([px,pz])=>(x-px)**2+(z-pz)**2<.211);
      return path?0:smooth(wall,-.32,.14)*smooth(laneDistance,-.15,.27);
    },
  });
}

function lane(p, kind, roof, random, block) {
  const harbour=['whale','beacon'].includes(kind);
  const arcane=['bell','stars','prism'].includes(kind);
  const rustic=['tea','mill','silver'].includes(kind);
  const paving=harbour?'#b27c55':arcane?'#beaec3':rustic?'#d9b48e':'#d0c6ad';
  const posts=arcane?marble:wood;
  p.box(harbour?timber:'#b59577',0,-.187,-9.22,3.077,.318,1.41);
  for(let i=0;i<23;i++){
    const z=i*.566-9.64;
    if(harbour){
      for(const dz of [-.14,.14]){
        const tint=new THREE.Color(paving).multiplyScalar(.73+random()*.48);
        p.box(tint,0,-.06,z+dz,3,.132,.273);
        for(const sign of [-1,1])p.post(bronze,sign*1.3,.007,z+dz,.032,.016);
      }
    }else for(let j=-2;j<=2;j++){
      const tint=new THREE.Color(paving).multiplyScalar(.85+random()*.217);
      p.box(arcane&&Math.abs(j)===2&&i%2===0?roof:tint,j*.603,-.06,z,.6,.132,.563);
    }
    for(const sign of [-1,1]){
      p.box(harbour?wood:marble,sign*1.536,-.049,z,.136,.149,.556);
      if(arcane&&i%2===0)p.form('star',cream,[sign*1.206,.012,z],[.227,.227,.01],[-Math.PI/2,0,0]);
    }
  }
  p.post(roof,0,.012,-6.51,1.46,.026,'disc');
  p.form('ring',gold,[0,.036,-6.51],[1.348,1.348,.151],[-Math.PI/2,0,0]);
  p.form('star',cream,[0,.044,-6.51],[1.197,1.197,.028],[-Math.PI/2,0,0]);
  for(const s of [-1,1]) {
    const x=s*2.233;
    for(const z of [-6.825,2.759]) {
      lamp(p.at(x,0,z),1.86,true);
      block(x,z,.219);
    }
    const count=rustic?3:5;
    for(let k=0;k<count;k++){
      const z=k*1.149-6.222;
      p.post(posts,x,.39,z,.082,.78);
      p.post(gold,x,.808,z,.108,.083);
      if(k<count-1){
        if(harbour){
          p.beam(cream,[x,.731,z],[x,.465,z+.575],.064);
          p.beam(cream,[x,.465,z+.575],[x,.731,z+1.149],.064);
        }else for(const y of [.274,.623])p.box(arcane?marble:'#ba8057',x,y,z+.571,.079,.103,1.15);
        block(x,z+.571,.154);
      }
      if(arcane)p.form('leaf',sky,[x,1.031,z],[.136,.206,.136],null,true);
      block(x,z,.154);
    }
  }
}

export function createCourierIsle(order){
  const [name,role,kind,roof,seed,greeting]=address(order);
  const palette=seasons[order.routeId] || seasons.meadow;
  const root=new THREE.Group(), p=atelier(root), obstacles=[], ticks=[];
  root.name='收件岛 · '+order.destination;
  const block=(x,z,radius)=>obstacles.push({x,z,radius});
  let state=seed;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  landscape(root,seed);
  lane(p,kind,roof,random,block);
  const [hx,hz,turn,fx,fz,tint]=homesteads[kind];
  const yaw=Math.PI+turn;
  const porch=p.at(hx,0,hz,yaw);
  let houseReady;
  if(tint) {
    houseReady=capHouse(root,hx,hz,yaw,tint).catch(error=>{
      console.warn('蘑菇住宅资源无法使用，改用木屋',error);
      const fallback=atelier(root);
      cottage(fallback.at(hx,0,hz,yaw),roof,palette[4]);
      fallback.finish();
    });
  }else cottage(porch,roof,palette[4]);
  const footprint=(x,z,r)=>block(hx+x*Math.cos(yaw)+z*Math.sin(yaw),hz+z*Math.cos(yaw)-x*Math.sin(yaw),r);
  if(tint){
    footprint(.24,-1.58,1.51);
    footprint(1.85,-1.38,1.01);
    footprint(0,-.37,.53);
  }else for(const x of [-1.32,0,1.32])for(const z of [-1,-2.35])footprint(x,z,1.112);
  feature(root,p.at(fx,0,fz,Math.PI),kind,roof,palette,ticks,fx,fz);
  block(fx,fz,1.74);
  if(kind==='tea'||kind==='ridge')block(fx,fz-2.25,.739);
  const plants=garden(root,p,kind,seed,random,block);
  const ready=Promise.all([plants.ready,houseReady]).then(([counts])=>counts);
  ready.catch(error=>console.warn(name+'的庭院未能全部加载',error));
  p.finish();
  for(const mesh of root.children) if(mesh.isInstancedMesh&&mesh.receiveShadow) mesh.castShadow=true;
  const resident=plazaActor(role);
  resident.position.set(1,.014,2.05);
  resident.rotation.y=Math.PI;
  root.add(resident);
  const {body,eyes,arms}=resident.userData;
  function tick(time,position=resident.position) {
    plants.update(time,position);
    for(const animate of ticks) animate(time);
    body.position.y=.06+.012*Math.sin(time*2.95);
    for(const eye of eyes) eye.scale.y=(time+seed)%3.41<.113?.012:.085;
    const wave=1-THREE.MathUtils.smoothstep((time+seed)%4,1.15,2.1);
    arms[1].rotation.z=wave*(1.13+.172*Math.sin(time*9));
  }
  tick(0);
  return {root,resident,name,greeting,tick,obstacles,garden:plants,ready};
}
