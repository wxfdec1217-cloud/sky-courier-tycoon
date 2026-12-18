import * as THREE from 'three';
import {plazaActor} from './bellTravellers.js';
import {createMasonry, bronze, gold, iron, timber, wood, tau} from './mysteryMasonry.js';

const rose='#ca4553', red='#9c2f45', cream='#fff1cd', green='#22645c', plank='#bf8050';

function parcel(p, color, w, h, d) {
  p.box(color,0,h/2,0,w,h,d);
  p.box(cream,0,h/2,0,w+.009,.031,d+.009);
  p.box(cream,0,h/2,0,.034,h+.01,d+.01);
  for(const s of [-1,1]) p.form('ring',cream,[s*.042,h+.025,.006],[.045,.028,.079],[0,0,s*.52]);
  p.form('ball',red,[0,h/2,d/2+.01],[.037,.037,.01]);
}

function bouquet(p) {
  p.form('taper',green,[0,.127,0],[.144,.254,.144],[Math.PI,0,0]);
  for(const h of [.067,.249]) p.post(gold,0,h,0,h>.1?.151:.116,.022);
  for(let i=0;i<9;i++) {
    const a=i*2.4, x=.194*Math.cos(a), z=.169*Math.sin(a), y=.417+.116*Math.sin(i*1.617);
    p.beam('#397443',[0,.217,0],[x,y,z],.018);
    p.form('leaf','#70963f',[x*.68,.299,z*.67],[.055,.144,.071],[.85*Math.sin(a),0,-.85*Math.cos(a)]);
    const q=p.at(x,y,z,Math.PI/2-a);
    q.form('bloom',[cream,rose,'#ffc15b'][i%3],[0,0,0],[.102,.102,.031],[-.641,0,.307*i]);
    q.form('ball',gold,[0,.025,.022],[.037,.037,.031]);
  }
}

function counter(p) {
  for(const s of [-1,1]) {
    const wheel=p.at(s*1.193,.369,.33,s*Math.PI/2);
    wheel.form('ring',timber,[0,0,0],[.359,.359,1.021]);
    wheel.form('ring',gold,[0,0,.048],[.343,.343,.236]);
    for(let i=0;i<5;i++) {
      const x=.342*Math.cos(i*tau/10), y=.342*Math.sin(i*tau/10);
      wheel.beam(plank,[x,y,0],[-x,-y,0],.043);
    }
    wheel.form('ball',bronze,[0,0,.032],[.092,.092,.083]);
    wheel.form('ball',gold,[0,0,.086],[.054,.054,.043]);
    for(const z of [-.693,.593]) {
      p.post(timber,s*1.123,1.393,z,.054,2.834);
      for(const h of [.156,.845,1.862,2.397]) p.post(gold,s*1.123,h,z,.068,.061);
    }
    p.beam(wood,[s*1.124,1.951,.607],[s*.818,2.431,.607],.068);
    p.box(cream,s*1.12,.153,-.19,.125,.163,1.09);
  }
  p.box(plank,0,.124,-.254,2.171,.167,.996);
  p.box(wood,0,.5,.539,2.181,.555,.588);
  for(let i=-6;i<=6;i++) p.box(i%2 ? '#377568' : green,i*.163,.473,.845,.157,.494,.048);
  for(const y of [.229,.733]) p.box(gold,0,y,.873,2.224,.038,.049);
  p.box(timber,0,.784,.536,2.497,.085,.763);
  p.box(plank,0,.834,.536,2.514,.038,.775);
  // Hand-painted wax-sealed envelope on both the cart and the valance.
  for(const [y,z] of [[.481,.88],[2.674,.895]]) {
    const sign=p.at(0,y,z);
    sign.form('ball',gold,[0,0,0],[.368,.228,.04]);
    sign.form('ball',green,[0,0,.019],[.34,.206,.04]);
    sign.box(cream,0,0,.064,.435,.229,.025);
    for(const s of [-1,1]) {
      sign.beam(bronze,[0,-.027,.087],[s*.216,.112,.087],.017);
      for(let i=0;i<3;i++) sign.form('ball',gold,[s*(.348+.031*i),-.066+i*.055,.039],[.104,.029,.017],[0,0,s*(.07+i*.14)]);
    }
    sign.form('ball',rose,[0,-.018,.093],[.044,.044,.018]);
  }
}

function wares(p) {
  const shelf=p.at(0,.923,-.692);
  shelf.box(wood,0,0,0,2.282,.079,.356);
  for(const s of [-1,1]) {
    for(let i=0;i<3;i++) {
      const jar=shelf.at(s*(.556+i*.224),.042,0);
      jar.post([rose,'#e78e45','#9a5368'][i],0,.141,0,.094,.282);
      jar.post(cream,0,.158,0,.098,.098);
      jar.post(wood,0,.299,0,.107,.05);
    }
    parcel(shelf.at(s*.893,-.724,0),'#d68a4f',.342,.26,.334);
  }
  const top=p.at(0,.851,.571);
  bouquet(top.at(-.874,0,0));
  parcel(top.at(.77,0,0,.084),'#e0985a',.412,.237,.358);
  parcel(top.at(.782,.239,0,-.131),'#db7372',.337,.179,.288);
  const cake=top.at(-.298,0,.039);
  cake.post(cream,0,.021,0,.276,.044);
  for(let i=0;i<4;i++)cake.post(i%2?cream:'#da8b46',0,.067+.043*i,0,.207,.045);
  for(let i=0;i<7;i++){
    const x=.132*Math.cos(i*tau/7), z=.132*Math.sin(i*tau/7);
    cake.form('ball',i%2 ? rose : cream,[x,.243,z],[.049,.065,.049]);
  }
  const basket=top.at(.242,.031,.066);
  basket.box(wood,0,.029,0,.451,.081,.379);
  for(let i=-1;i<=1;i++) {
    const roll=basket.at(.107*i,.101,0,.136*i);
    roll.form('ball','#efae57',[0,0,0],[.076,.074,.168]);
    for(const z of [-.076,0,.076])roll.form('ball','#ffe9a2',[0,.063,z],[.047,.009,.015],[0,.573,0]);
  }
}

function awning(p) {
  const seam=[[-.847,2.648],[-.467,2.891],[0,2.983],[.448,2.834],[.864,2.532]];
  for(let i=-5;i<=5;i++) {
    const x=i*.245, cloth=i%2 ? rose : cream;
    for(let j=1;j<seam.length;j++){
      const [z0,y0]=seam[j-1], [z1,y1]=seam[j];
      p.box(cloth,x,(y0+y1)/2,(z0+z1)/2,.245,.055,Math.hypot(z1-z0,y1-y0)+.017,[Math.atan2(y0-y1,z1-z0),0,0]);
    }
    p.form('glass',cloth,[x,2.537,.861],[.122,.176,.042],[0,0,Math.PI]);
  }
  p.box(gold,0,2.529,.894,2.717,.026,.024);
  p.box(timber,0,2.452,.647,2.449,.068,.081);
  for(const s of [-1,1]) {
    const hang=p.at(s*.974,2.082,.691);
    hang.post(bronze,0,.244,0,.017,.233);
    hang.form('ball','#ffe48e',[0,0,0],[.091,.136,.091],null,true);
    hang.post(iron,0,.136,0,.119,.063,'taper');
    hang.post(gold,0,-.115,0,.086,.04);
    hang.glow('#ffd093',0,0,.03,.517,.36);
  }
}

export function makeTiantianStall() {
  const root=new THREE.Group();
  root.name='恬恬的流动商店';
  const batch=createMasonry()(root);
  const p=batch.at(-.06,0,0,Math.PI/2);
  counter(p);
  wares(p);
  awning(p);
  batch.finish();
  for(const mesh of root.children) if(mesh.isInstancedMesh&&mesh.receiveShadow) mesh.castShadow=true;
  const keeper=plazaActor('shop');
  keeper.position.set(-.248,.206,0);
  keeper.rotation.y=Math.PI/2;
  root.add(keeper);
  const {body,arms,eyes}=keeper.userData;
  function tick(time) {
    body.position.y=.06+.011*Math.sin(time*3);
    for(const eye of eyes) eye.scale.y=time%3.981<.104?.011:.085;
    arms[0].rotation.z=-.816-.362*Math.sin(time*5);
    arms[1].rotation.x=-.37+.129*Math.cos(time*2.3);
  }
  return {root,keeper,tick};
}
