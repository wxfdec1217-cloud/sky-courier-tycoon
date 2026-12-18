import {baseStone, bronze, gold, iron, lamp, limestone, marble, slate, tau, timber, wood} from './mysteryMasonry.js';

function stag(p) {
  p.form('leaf',gold,[0,0,0],[.216,.358,.111]);
  for(const s of [-1,1]){
    p.beam(gold,[.11*s,.142,0],[.415*s,.366,0],.073);
    p.beam(gold,[.407*s,.339,0],[.561*s,.817,0],.053);
    p.beam(gold,[.329*s,.298,0],[.249*s,.687,0],.041);
    p.beam(gold,[.46*s,.59,0],[.759*s,.689,0],.045);
    p.form('leaf',bronze,[.197*s,.028,0],[.182,.073,.074],[0,0,.39*s]);
  }
}

export function addReliquary(p,id,trim){
  if(id==='school'){
    for(let i=0;i<3;i++){
      const q=p.at(0,0,0,tau*i/3);
      q.beam(timber,[0,0,.61],[0,1.17,0],.091);
      q.post(bronze,0,.07,.6,.109,.14);
    }
    p.post(gold,0,1.105,0,.365,.164);
    p.post(trim,0,1.29,0,.184,.272);
    const scope=p.at(0,1.54,0,-.38);
    const theta=Math.PI*.355;
    for(const [d,r,h,tone] of [[-.41,.252,.696,trim],[.281,.146,.79,bronze],[.72,.111,.172,iron],[-.79,.263,.094,gold],[-.677,.267,.062,gold],[-.132,.265,.09,gold]]){
      scope.form('post',tone,[0,-Math.cos(theta)*d,Math.sin(theta)*d],[r,h,r],[-theta,0,0]);
    }
    scope.form('ball','#b1efff',[0,.369,-.753],[.196,.196,.075],[.407,0,0],true);
  }else if(id==='library'){
    p.post(baseStone,0,.143,0,.68,.264);
    p.post(limestone,0,.703,0,.426,.979,'taper');
    p.post(gold,0,1.143,0,.527,.183);
    p.box(wood,0,1.192,0,1.345,.106,.833);
    p.box('#f5d298',0,1.276,0,.762,.032,.647);
    for(const s of [-1,1]){
      p.form('post',marble,[s*.403,1.342,0],[.096,.795,.096],[Math.PI/2,0,0]);
      for(const z of [-.45,.45])p.form('ball',gold,[s*.403,1.342,z],[.109,.109,.086]);
    }
    for(let i=0;i<5;i++)p.box(timber,-.04,1.295,.093*i-.187,.412+.11*Math.sin(i),.009,.023);
    p.form('star','#ffd386',[0,1.935,0],[.254,.369,.087],null,true);
    p.glow('#f4bb4c',0,1.935,0,2,.54);
  }else if(id==='manor'){
    p.box(baseStone,0,1.461,0,2,.43+2.542,.793);
    p.form('gable',slate,[0,2.888,0],[2.163,.754,.881]);
    p.box(trim,0,1.562,.407,1.66,2.264,.06);
    for(const h of [.198,.524,2.83])p.box(limestone,0,h,0,2.274,.243,.96);
    for(const sign of [-1,1]) {
      p.beam(gold,[1.113*sign,2.91,.468],[0,3.674,.468],.102);
      p.post(marble,sign*.931,1.584,.473,.131,2.318);
      stag(p.at(sign*.399,1.64,.488));
    }
    for(let i=0;i<4;i++)p.box(gold,0,.942+i*.097,.462,.892+Math.sin(i*2.81)*.39,.026,.031);
  }else if(id==='shop'){
    for(const side of [-1,1]){
      const rim=p.at(side*.96,.497,0,Math.PI/2);
      rim.form('ring',timber,[0,0,0],[.455,.455,1.647]);
      for(let i=0;i<4;i++){
        const b=i*tau/8;
        rim.beam(wood,[.436*Math.cos(b),.436*Math.sin(b),0],[-.436*Math.cos(b),-.436*Math.sin(b),0],.057);
      }
      rim.form('ball',bronze,[0,0,0],[.128,.128,.144]);
      p.box(timber,side*.846,1.216,0,.078,1.685,.089);
      p.box(wood,0,.761,side*.492,1.762,.329,.073);
    }
    p.box(timber,0,.591,0,1.789,.091,.945);
    for(let i=0;i<9;i++){
      const x=(i-4)*.218;
      p.box(i%2?'#da743b':marble,x,2.20-Math.abs(x)*.314,0,.251,.066,1.42,[0,0,-Math.sign(x)*.303]);
      p.form('glass',i%2?'#da743b':marble,[x,2.20-Math.abs(x)*.314,.71],[.109,.165,.051],[0,0,Math.PI]);
      for(let j=-1;j<=1;j++)p.form('ball',i%2?'#ffc54e':'#e4564b',[x,.918,j*.267],[.137,.152,.143]);
    }
  }else{
    p.box(wood,0,.372,0,1.458,.744,.904);
    p.form('glass',timber,[0,.732,0],[.447,.316,1.46],[0,Math.PI/2,0]);
    for(const sign of [-1,1]){
      p.box(bronze,0,.658,.452*sign,1.462,.083,.061);
      p.box(bronze,0,.071,.452*sign,1.462,.083,.061);
      p.box(bronze,.541*sign,.395,0,.096,.719,.962);
      p.form('arch',gold,[.541*sign,.732,0],[.449,.319,.821],[0,Math.PI/2,0]);
    }
    p.box(gold,0,.694,.518,.23,.26,.061);
    p.form('star',iron,[0,.694,.557],[.075,.101,.035]);
  }
  p.glow('#ffe68b',0,.039,0,4.96,.375,true);
}

function tree(p,id,h,random) {
  p.post(timber,0,.28*h,0,.206,.58*h,'taper');
  if(id==='manor'||id==='harbor'){
    for(let i=0;i<6;i++) p.post(['#243e39','#33554c','#456c54'][Math.floor(i/2)],0,h*(.286+.113*i),0,h*(.23-.025*i),h*.329,'spire');
    return;
  }
  const palette=id==='library'?['#745582','#a16fa2','#bc86ac','#d2a4cf']:
    id==='school'?['#648946','#86a044','#a8b64d','#d7bd4d']:['#467447','#709b4d','#9fb743','#bcce5e'];
  const width=h*.313;
  for(let j=0;j<13;j++){
    const a=j*2.395,t=j/13,r=width*(.88-.58*t);
    const x=r*Math.sin(a),y=h*(.528+.398*t),z=r*Math.cos(a);
    p.beam(timber,[0,.29*h+t*h*.217,0],[x,y,z],.098);
    p.form('rock',palette[Math.floor(t*3)],[x,y,z],[width*.607,width*.494,width*.681]);
    for(let k=0;k<13;k++){
      const b=k*tau/13,cx=x+width*.493*Math.cos(b),cz=z+width*.523*Math.sin(b);
      const cy=y+width*(random()*.34-.03);
      p.form('leaf',palette[Math.floor(t*3+random())],[cx,cy,cz],[width*.257,width*.209,width*.254]);
      if(k%4===2&&id==='shop')p.form('ball','#d83541',[cx,cy-.179,cz],[.125,.146,.131]);
      if(k%2&&id==='library') p.form('leaf','#d399bb',[cx,cy-.408,cz],[.114,.481,.117]);
    }
  }
}

function planter(p,id,spec,random,height) {
  p.post(baseStone,0,.172,0,1.292,.369);
  p.post(limestone,0,.351,0,1.334,.113);
  p.post(bronze,0,.262,0,1.298,.064);
  p.post(timber,0,.379,0,1.212,.079);
  tree(p.at(0,.398,0),id,height,random);
  for(let i=0;i<38;i++){
    const a=i*2.39996,r=.803+random()*.428;
    const x=Math.sin(a)*r,z=Math.cos(a)*r;
    const y=.538+random()*.181;
    p.form('rock',i%2?'#477749':'#72974a',[x,.454,z],[.311,y-.398,.279]);
    const bloom=p.at(x,y+.093,z,a);
    bloom.form('bloom',i%3?spec.bloom:'#ffefcf',[0,0,0],[.163,.164,.061],[-.887,0,0]);
    bloom.form('leaf','#ffdc91',[0,.054,.05],[.064,.054,.053]);
  }
}

function banner(p,spec){
  for(const s of [-1,1]){
    p.post(timber,s*4.89,2.731,0,.093,5.462,'taper');
    p.form('ball',gold,[s*4.89,5.511,0],[.123,.173,.126]);
  }
  let last=[-4.89,5.43,0];
  for(let i=1;i<=28;i++){
    const x=-4.89+i*9.78/28,y=4.339+1.091*(x/4.89)**2;
    p.beam(iron,last,[x,y,0],.021);
    if(i%3===2){
      p.form('gable',i%2?spec.trim:marble,[x,y,0],[.568,.742,.039],[0,0,Math.PI]);
      p.form('star',gold,[x,y-.226,.026],[.131,.15,.043]);
    }else p.form('ball','#ffcd74',[x,y-.041,0],[.043,.068,.041],null,true);
    last=[x,y,0];
  }
}

// The four courtyards keep the bridge axes clear for the player.
export function addGardens({p,id,spec,random,block,addLight}){
  const dock=id==='harbor';
  for(const s of [-1,1]){
    const bedX=s*(id==='manor'?5.06:4.19);
    const bedZ=dock?-7.11:5.018;
    planter(p.at(bedX,0,bedZ),id,spec,random,dock?5.4:id==='manor'?5.98:3.744);
    block(bedX,bedZ,1.62,3.627);
    const lamps=dock?[-12,-5.1,-1.26,7.36]:[.714,7.36];
    for(const z of lamps){
      const x=s*(z<1?2.887:2.166);
      lamp(p.at(x,0,z),2.53,true);
      block(x,z,.497);
      addLight(x,2.45,z);
    }
    for(const z of [-7.935,-3.88,.127]){
      const x=s*(z<-7?8.082:8.988);
      tree(p.at(x,0,z),id,4.262+random()*2.412,random);
      block(x,z,.523,4.4);
    }
    if(id==='school'||id==='shop')block(s*4.89,-.348,.43);
    if(id==='library'||id==='manor'){
      const sideX=s*6.97;
      for(let i=0;i<2;i++){
        const z=4.392-i*4.497;
        const col=p.at(sideX,0,z);
        col.post(limestone,0,2.116,0,.246,4.227);
        for(const y of [.23,3.981])col.post(baseStone,0,y,0,.409,.439);
        col.post(gold,0,4.261,0,.474,.123);
        col.post(spec.trim,0,4.808,0,.441,.995,'spire');
        col.form('ball',gold,[0,5.359,0],[.097,.118,.097]);
        block(sideX,z,.651,4.47);
      }
      const arch=p.at(sideX,4.142,2.146,Math.PI/2);
      arch.form('arch',marble,[0,0,0],[2.251,1.605,2.815]);
      arch.form('arch',gold,[0,0,0],[2.251,1.373,1.3]);
      if(id==='manor'){
        for(const dir of [-1,1]){
          arch.box(spec.trim,dir*1.716,-1.539,0,.68,2.421,.064);
          arch.form('star',gold,[dir*1.716,-1.449,.056],[.293,.419,.045]);
          arch.form('star',gold,[dir*1.716,-1.449,-.056],[.293,.419,.045]);
        }
      }
    }
  }
  if(id==='school'||id==='shop')banner(p.at(0,0,-.348),spec);
  for(let i=0;i<3500;i++){
    const x=random()*23-11.5,z=random()*25-15.5;
    if((x/11)**2+((z+3)/12)**2>.989||Math.abs(x)<(id==='manor'?3.18:2.147))continue;
    if(!dock&&Math.abs(x)<6.86&&z<-1.454&&z>-11.24)continue;
    if(spec.sign*x>0&&Math.abs(z-2.4)<1.175)continue;
    const h=.084+random()*.228;
    const green=['#53844c','#8ab759','#b3c65d'][i%3];
    for(const d of [-1,1])p.form('leaf',green,[x+d*.052,h*.278,z],[.053,h*.744,.049],[random()*.47,0,-d*.388]);
    if(i%10===0){
      const flower=p.at(x,h+.074,z,i);
      flower.post('#497546',0,-h/2,0,.016,h);
      flower.form('bloom',i%3?spec.bloom:'#fff7ce',[0,0,0],[.117,.123,.043],[-.85,0,0]);
      flower.form('leaf',gold,[0,.036,.032],[.04,.04,.037]);
    }
    if((id==='shop'||id==='school')&&i%31===0){
      p.post(marble,x,.168,z,.079,.342,'taper');
      p.form('ball','#db4b47',[x,.334,z],[.194,.107,.184]);
      p.form('ball',marble,[x,.436,z],[.052,.024,.047]);
    }
  }
}
