import * as THREE from 'three';
import {addLandmark} from './courierLandmarks.js';
import {buildCourierCottage} from './courierCottages.js';
import {islandGroundMaterial,finishDistrict,dressGarden} from './courierSurfaces.js';
import {biomes,addOrchard} from './courierBiomes.js';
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
  prism:   [-1.36,5.02,-.14, 4.82,3.17],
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

// The couriers walk on a level centre. Beyond the landing lane the turf
// curls down over a closed sandstone shell, with a separate seed per home.
const smooth=THREE.MathUtils.smoothstep;

function rimRadius(a,seed,kind){
  const {lobes}=biomes[kind];
  return 10.66+.69*Math.sin(lobes*a+seed)+.27*Math.cos((lobes+3)*a-seed)+.14*Math.sin(14*a+seed);
}
const hill=(x,z)=>-.22*smooth(Math.hypot(x,z),8.85,10.48);
function landscape(root,seed,kind){
  const noise=createNoise(seed),positions=[],colors=[],indices=[];
  const {blades,shore}=biomes[kind];
  const [rock,shade]=shore.map(t=>new THREE.Color(t));
  const [low,grass,moss]=blades.map(t=>new THREE.Color(t)),tone=new THREE.Color();
  const sides=144,top=26,layers=42,maxDepth=biomes[kind].depth;
  for(let i=0;i<=top+layers;i++)for(let j=0;j<sides;j++){
    const a=tau*j/sides,cos=Math.cos(a),sin=Math.sin(a);
    const rim=rimRadius(a,seed,kind);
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
  const earth=new THREE.Mesh(geometry,islandGroundMaterial());
  earth.name='庭院草坡与砂岩岛岸';
  earth.receiveShadow=earth.castShadow=true;
  root.add(earth);
}

function garden(root,p,kind,seed,random,block){
  const [hx,hz,,fx,fz]=homesteads[kind];
  const {blades,canopy,cart,flowers}=biomes[kind];
  const trees=[],bushes=[],firs=[];
  if(cart)block(cart[0],cart[1],1.19);
  // A grove behind the porch, a pair framing each approach and two roses
  // beside the post lamps. No painted fallback grass or placeholder pines.
  for(const [x0,z0] of [[-7.28,.72],[7.56,.31],[-5.8,-5.29],[6.02,-5.21],[-.19,8.66],[-6.54,5.48],[6.44,5.27]]){
    const x=x0+(random()-.5)*.92,z=z0+(random()-.5)*.98;
    if(Math.hypot(x-fx,z-fz)<2.76||Math.hypot(x-hx,z-hz-1.42)<3.65)continue;
    const h=3.65+random()*2.29;
    const alpine=kind==='ridge'||kind==='stars'||kind==='prism'&&x<0;
    (alpine?firs:trees).push([x,z,h,random()*tau]);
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
    const a=i*tau/32,rim=rimRadius(Math.PI/2-a,seed,kind),x=(rim-.8)*Math.sin(a),z=(rim-.8)*Math.cos(a);
    if(Math.abs(x)<2.93&&z<0)continue;
    const size=.38+random()*.68;
    p.form('rock',biomes[kind].shore[+(i%4===0)],[x,hill(x,z)+.1,z],[size,size*.63,size*.87],[.16,a,.14]);
    if(i%3===0)bushes.push([x*.933,z*.933,.73+random()*.56,a,i%2===0]);
    const length=.74+random()*1.28;
    const vine=p.at(Math.sin(a)*rim,-.12,Math.cos(a)*rim,a);
    for(let j=0;j<12;j++){
      const tip=vine.at(.11*Math.sin(j*.72),-length*j/12,.16*Math.sin(j*.39)-j*j*.001);
      tip.form('leaf',blades[j%2],[0,0,0],[.115,.19,.088],[.2,0,j%2?.39:-.42]);
      if(j%3===0)bouquet(tip,.098,0,.078,j%2?'#ffe6a9':canopy[1],.131);
    }
  }
  const waypoints=[];
  for(let i=0;i<6;i++){
    const t=i/5;
    const x=t*hx,z=2.58+(hz-2.58)*t;
    waypoints.push([x,z]);
    p.form('rock',i%2?'#cda677':'#edd3a2',[x,.013,z],[.51,.055,.368],[0,.23*Math.cos(i),0]);
  }
  const garden=addCourierGarden(root,{
    blades,canopy,flowerChance:flowers,
    bounds:[-10,10,-10,10],height:hill,trees,bushes,
    coverage(x,z){
      const r=Math.hypot(x,z);
      if(r>9.28&&r>rimRadius(Math.atan2(z,x),seed,kind)-.12)return 0;
      if(cart&&Math.hypot(x-cart[0],z-cart[1])<1.24)return 0;
      const laneDistance=Math.max(Math.abs(x)-1.56,z-2.89);
      if(laneDistance<-.18)return 0;
      const wall=Math.min(Math.hypot(x-hx,z-hz-1.6)-2.21,Math.hypot(x-fx,z-fz)-1.54);
      if(wall<-.32)return 0;
      const path=waypoints.some(([px,pz])=>(x-px)**2+(z-pz)**2<.211);
      return path?0:smooth(wall,-.32,.14)*smooth(laneDistance,-.15,.27);
    },
  });
  return {...garden,ready:Promise.all([garden.ready,dressGarden(root,firs,kind,cart)]).then(([counts])=>counts)};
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
  landscape(root,seed,kind);
  lane(p,kind,roof,random,block);
  addOrchard(root,p,kind,random,block,ticks);
  const [hx,hz,turn,fx,fz,tint]=homesteads[kind];
  const yaw=Math.PI+turn;
  const porch=p.at(hx,0,hz,yaw);
  let houseReady;
  if(tint) {
    houseReady=capHouse(root,hx,hz,yaw,tint).catch(error=>{
      console.warn('蘑菇住宅资源无法使用，改用木屋',error);
      const fallback=atelier(root);
      buildCourierCottage(fallback.at(hx,0,hz,yaw),kind,roof,palette[4]);
      fallback.finish();
    });
  }else buildCourierCottage(porch,kind,roof,palette[4]);
  const footprint=(x,z,r)=>block(hx+x*Math.cos(yaw)+z*Math.sin(yaw),hz+z*Math.cos(yaw)-x*Math.sin(yaw),r);
  if(tint){
    footprint(.24,-1.58,1.51);
    footprint(1.85,-1.38,1.01);
    footprint(0,-.37,.53);
  }else for(const x of [-1.32,0,1.32])for(const z of [-1,-2.35])footprint(x,z,1.112);
  addLandmark(root,p.at(fx,0,fz,Math.PI),kind,roof,palette,ticks,fx,fz);
  block(fx,fz,1.74);
  if(kind==='tea'||kind==='ridge')block(fx,fz-2.25,.739);
  const plants=garden(root,p,kind,seed,random,block);
  const ready=Promise.all([plants.ready,houseReady]).then(([counts])=>counts);
  ready.catch(error=>console.warn(name+'的庭院未能全部加载',error));
  p.finish();
  finishDistrict(root);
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
  return {root,resident,name,greeting,kind,tick,obstacles,garden:plants,ready};
}
