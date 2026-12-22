import * as THREE from 'three';
import {bronze, gold, marble, timber, wood, tau} from './mysteryMasonry.js';

// All parts use the receiving island's existing instanced batches. The front
// doorstep stays at the local origin, with the ridge centred 1.65 m behind it.
const ivory='#fff0cd', snow='#edf8ff', lamp='#ffdf92', sea='#236078', navy='#333552';
const sides=[-1,1];
const tint=(c,value)=>new THREE.Color(c).multiplyScalar(value);
const paints={
  mill:   ['#f9d399',wood,'#844333'],
  glass:  ['#f3e4ba','#2d695f','#78b29a'],
  ridge:  ['#aa6541','#533136','#773e34'],
  stars:  ['#d7b99c',navy,'#59436c'],
  beacon: ['#fff1d3',sea,'#b54339'],
  prism:  ['#dbecff','#555688','#796aa0'],
  whale:  ['#fff5db','#347984','#478bb0'],
};

function blossom(p,x,y,z,color,size){
  p.form('bloom',color,[x,y,z],[size,size,size*.44],[-.54,0,x]);
  p.form('ball',gold,[x,y+.026,z+.042],[.04,.04,.032]);
}

function oculus(p,frame,r,glow=lamp){
  p.form('ball',glow,[0,0,.025],[r,r,.063],null,true);
  p.form('ring',frame,[0,0,.091],[r,r,1]);
  p.form('ring',gold,[0,0,.11],[r*.87,r*.87,.4]);
  for(let i=0;i<2;i++)p.box(frame,0,0,.127,.049,r*1.74,.053,[0,0,i*Math.PI/2]);
}

function windowBay(p,frame,frameAccent,flower,arched,awning){
  p.box(frame,0,0,.049,1.09,1.18,.121);
  p.form('box',lamp,[0,0,.119],[.93,1.035,.045],null,true);
  if(arched){
    p.form('glass',lamp,[0,.525,.118],[.47,.414,.053],null,true);
    p.form('arch',frame,[0,.525,.145],[.507,.455,.79]);
    for(const s of sides)p.beam(frame,[0,.52,.161],[s*.32,.826,.161],.039);
  }
  for(const s of sides){
    p.box(frame,s*.142,0,.154,.048,1.054,.06);
    if(frameAccent){
      p.box(frameAccent,s*.656,0,.056,.196,1.18,.086);
      for(let i=-2;i<=2;i++)p.box(tint(frameAccent,.73),s*.656,i*.211,.114,.184,.041,.042);
    }
  }
  p.box(frame,0,.172,.152,1.052,.062,.062);
  p.box(marble,0,-.614,.115,1.26,.094,.322);
  if(awning){
    for(let i=-3;i<=3;i++){
      const c=i%2?ivory:'#d96a3d';
      p.box(c,i*.19,.724,.262,.191,.055,.65,[.39,0,0]);
      p.form('ball',c,[i*.19,.581,.565],[.095,.129,.041]);
    }
    // The display shelf projects slightly beyond the jambs.
    p.box(wood,0,-.554,.256,1.24,.146,.422);
    for(let i=-1;i<=1;i++){
      const x=i*.35;
      p.form('ball','#db8739',[x,-.397,.339],[.173,.13,.145]);
      for(const s of sides)p.box('#ffe0a3',x+s*.063,-.302,.415,.034,.046,.11,[.48,0,-.42]);
    }
  }else if(flower){
    p.box(frame,0,-.635,.237,1.18,.238,.274);
    p.box(gold,0,-.553,.39,1.21,.038,.037);
    for(let i=-3;i<=3;i++){
      p.form('ball','#52824d',[i*.155,-.491,.269],[.174,.121,.153]);
      blossom(p,i*.155,-.398+.052*(i%2),.38,i%2?flower:ivory,.134);
    }
  }
}

function entry(p,frame,paint){
  p.box(paint,0,.895,.077,1.19,1.79,.129);
  for(let i=-3;i<=3;i++)p.box(tint(paint,.67),i*.17,.916,.148,.015,1.75,.018);
  p.form('glass',lamp,[0,1.786,.116],[.586,.558,.067],null,true);
  p.form('arch',frame,[0,1.786,.151],[.645,.609,1.29]);
  for(const s of sides){
    p.box(frame,s*.638,.9,.147,.119,1.8,.174);
    p.beam(frame,[0,1.796,.18],[s*.406,2.196,.18],.042);
    p.box(marble,s*.644,.177,.145,.186,.354,.231);
    p.box(gold,s*.644,1.781,.15,.17,.074,.227);
  }
  p.box(frame,0,1.79,.164,1.253,.091,.116);
  p.box(bronze,0,1.122,.169,.41,.122,.058);
  p.box(timber,0,1.135,.204,.332,.044,.022);
  p.form('ball',gold,[.433,.847,.194],[.084,.084,.084]);
  p.box(marble,0,.056,.24,1.618,.112,.614);
}

function walls(p,kind,frame,paint,plaster,flower){
  p.box(plaster,0,1.312,-1.65,4.54,2.624,3.3);
  for(const y of [.139,2.565])p.box(frame,0,y,-1.65,4.664,.188,3.444);
  if(kind==='ridge'||kind==='beacon'){
    for(let i=0;i<10;i++)p.box(tint(plaster,.87+i%2*.13),0,.355+i*.222,-1.65,4.592,.211,3.374);
  }
  entry(p,frame,paint);
  const arched=['glass','stars','whale','prism'].includes(kind);
  for(const s of sides){
    const side=p.at(s*2.283,0,-1.65,s*Math.PI/2);
    for(const sign of sides){
      side.box(frame,sign*1.591,1.35,0,.151,2.655,.178);
      side.beam(frame,[sign*1.527,2.022,.061],[sign*.942,2.559,.061],.108);
    }
    windowBay(side.at(0,1.391,.028),frame,paint,null,arched,false);
    if(!arched)side.box(frame,0,2.145,.174,1.677,.119,.592,[.284,0,0]);
    if(kind==='whale'){
      oculus(p.at(1.454*s,1.488,.06),frame,.487,'#ffecac');
      p.box(frame,s*1.454,.904,.162,1.199,.134,.376);
    }else{
      windowBay(p.at(1.46*s,1.392,.058),frame,kind==='prism'?null:paint,flower,arched,kind==='mill');
    }
  }
  const back=p.at(0,0,-3.312,Math.PI);
  for(const s of sides)windowBay(back.at(s*1.139,1.368,.036),frame,paint,null,arched,false);
}

// A pair of overlapping gables supports each slope change. Tiles are laid
// along the actual pitch, from ridge to eaves, including the overhang.
function pitched(p,roof,frame,wall,peak,shoulder,edge,cap){
  p.form('gable',wall,[0,2.61,-1.65],[4.54,(shoulder-2.61)*2,3.3]);
  p.form('gable',wall,[0,shoulder,-1.65],[2.27,peak-shoulder,3.336]);
  for(const s of sides){
    const profile=[[0,peak],[1.135,shoulder],[2.27,2.61],[2.683,edge]];
    for(let i=1;i<profile.length;i++){
      const [u,h]=profile[i-1],[v,k]=profile[i];
      const angle=Math.atan2(k-h,v-u)*s,len=Math.hypot(v-u,k-h);
      const x=s*(u+v)/2,y=(h+k)/2+.093;
      const roll=[0,0,angle];
      p.box(frame,x,y,-1.65,len+.08,.145,4.182,roll);
      p.box(ivory,x,y,.49,len+.07,.151,.118,roll);
      p.box(gold,x,y+.046,.557,len+.064,.045,.031,roll);
      const rows=Math.ceil(len/.55);
      for(let j=0;j<rows;j++)for(let l=0;l<10;l++){
        const f=(j+.5)/rows;
        const shade=.88+.14*Math.sin(j*7.4+l*83.12+i);
        const tile=cap||roof;
        p.box(tint(tile,shade),s*(u+(v-u)*f)-Math.sin(angle)*.111,
          h+(k-h)*f+.093+Math.cos(angle)*.111,.236-l*.42,len/rows+.037,.097,.417,roll);
      }
    }
    for(let j=0;j<10;j++){
      p.form('ball',cap||roof,[2.702*s,edge+.181,.242-j*.42],[.154,.129,.207]);
    }
  }
  p.box(cap||roof,0,peak+.24,-1.65,.308,.205,4.394);
}

function chimney(p,x,y,z,c,cap){
  p.box(c,x,y-.831,z,.554,1.662,.552);
  p.box(marble,x,y-.321,z,.61,.105,.609);
  p.box(cap,x,y,z,.708,.158,.711);
  p.box(timber,x,y+.084,z,.419,.026,.416);
}

function bakery(p,roof,frame){
  pitched(p,roof,frame,ivory,4.962,3.599,2.423);
  chimney(p,-1.001,4.925,-2.807,bronze,roof);
  for(const s of sides){
    p.beam(frame,[s*1.88,2.677,.039],[s*.701,3.815,.038],.118);
    p.box(frame,s*.686,3.235,.041,.103,1.293,.119);
  }
  oculus(p.at(0,3.377,.073),wood,.506);
  // Golden wheat sheaves crown the bakery's gable.
  for(const s of sides){
    p.beam(bronze,[0,2.816,.231],[s*.922,3.428,.231],.036);
    for(let i=0;i<5;i++)p.form('leaf',gold,[s*(.327+i*.153),2.913+i*.121,.25],[.089,.149,.054],[0,0,-s*(i%2?.37:1.48)]);
  }
}

function chalet(p,roof,frame){
  pitched(p,roof,frame,'#c4895a',5.48,3.995,2.254,snow);
  chimney(p,.937,5.116,-2.27,'#8b7577',snow);
  for(const s of sides){
    p.beam(frame,[s*1.593,2.612,.055],[s*.331,4.569,.066],.151);
    for(let i=0;i<6;i++){
      const x=1.36+.234*i,h=3.997-(x-1.135)*1.179;
      p.form('spire','#d5f6ff',[x*s,h+.027,.433],[.088,.206+.211*Math.cos(i*2.52)**2,.094],[Math.PI,0,0]);
    }
    p.box(frame,s*.421,2.87,.321,1.174,.156,.763,[0,0,-s*.475]);
    p.box(snow,s*.449,2.991,.35,1.186,.102,.844,[0,0,-s*.475]);
  }
  p.form('ring',frame,[0,3.883,.088],[.433,.433,1]);
  p.form('star',ivory,[0,3.883,.154],[.54,.54,.089]);
  p.form('ball',roof,[0,3.883,.205],[.103,.103,.063]);
}

function conservatory(p,frame,flower){
  // Barrel vault and fanlight, with projecting gilded leadwork.
  p.form('glass','#87c8b6',[0,2.61,-1.65],[2.333,1.598,3.536]);
  for(let j=0;j<=6;j++){
    const z=.257-j*.64;
    p.form('arch',frame,[0,2.61,z],[2.353,1.611,.85]);
    if(j===0)p.form('arch',gold,[0,2.61,.327],[2.353,1.611,.29]);
  }
  for(let k=0;k<=12;k++){
    const a=Math.PI*k/12,x=Math.cos(a)*2.337,y=Math.sin(a)*1.598;
    p.box(frame,x,2.61+y,-1.65,.055,.067,3.81);
    p.beam(ivory,[0,2.609,.178],[x,2.61+y,.181],.056);
  }
  p.box(gold,0,4.276,-1.65,.142,.196,3.933);
  for(let j=0;j<8;j++)p.form('leaf',gold,[0,4.487,.184-.521*j],[.122,.24,.175]);
  p.form('glass',lamp,[0,2.61,.24],[.804,.77,.067],null,true);
  p.form('arch',gold,[0,2.61,.28],[.822,.793,.74]);
  for(const s of sides)for(let j=0;j<=12;j++){
    const a=j*.081;
    const x=s*(2.3*Math.cos(a)),y=2.624+1.56*Math.sin(a);
    p.form('ball','#417958',[x,y,.368],[.203,.156,.142]);
    blossom(p,x,y+.064,.476,j%3?flower:'#fff9df',.148);
  }
}

function dome(p,r,h,roof,trim){
  p.form('ball',roof,[0,0,0],[r,h,r]);
  p.post(trim,0,.02,0,r+.04,.106,'disc');
  for(let i=0;i<10;i++){
    const q=p.at(0,0,0,i*tau/10);
    for(let j=0;j<5;j++){
      const a=j*Math.PI/10,b=(j+1)*Math.PI/10;
      q.beam(trim,[0,h*Math.sin(a),r*Math.cos(a)],[0,h*Math.sin(b),r*Math.cos(b)],.041);
    }
  }
  p.post(trim,0,h+.056,0,r*.139,.128);
}

function observatory(p,roof,frame){
  p.box(frame,0,2.764,-1.65,4.864,.305,3.747);
  p.box(gold,0,2.927,-1.65,4.892,.078,3.832);
  for(let i=-6;i<=6;i++)p.form('star',ivory,[i*.355,2.756,.237],[.099,.103,.029]);
  p.post(frame,0,3.107,-1.65,1.728,.41,'disc');
  p.post(gold,0,3.175,-1.65,1.751,.065,'disc');
  dome(p.at(0,3.322,-1.65),1.735,1.725,roof,gold);
  const finial=p.at(0,5.149,-1.65);
  finial.post(bronze,0,.194,0,.039,.388);
  for(const s of sides)finial.form('ring',gold,[0,.481,0],[.405,.405,.55],[s*.395,s*.586,0]);
  finial.form('star',lamp,[0,.478,0],[.307,.344,.126],null,true);
  for(const s of sides){
    const books=p.at(s*1.457,.486,.491);
    books.box(frame,0,0,0,1.26,.092,.323);
    for(let i=0;i<8;i++){
      const h=.185+.113*Math.cos(i*2)**2;
      books.box([bronze,frame,'#57848d','#87507b'][i%4],(i-3.5)*.146,.05+h/2,0,.139,h,.27);
      books.box(gold,(i-3.5)*.146,.121,.141,.126,.029,.015);
    }
  }
}

function signalHouse(p,roof,frame){
  // The signal house has its ridge parallel to the street and a tiled dormer.
  const side=p.at(0,0,-1.65,Math.PI/2);
  side.form('gable',ivory,[0,2.61,0],[3.317,1.38,4.538]);
  for(const s of sides){
    const slope=[0,0,-s*.695];
    side.box(frame,s*1.01,3.18,0,2.664,.153,5.033,slope);
    for(let j=0;j<5;j++)for(let i=0;i<11;i++){
      const x=.211+j*.401;
      side.box(tint(roof,.84+.092*Math.sin(j*7+i*13)),s*x,4.212-.834*x,2.26-i*.453,.554,.112,.447,slope);
    }
    p.box(ivory,s*.473,3.638,.233,1.223,.141,.827,[0,0,-s*.608]);
    p.box(roof,s*.521,3.737,.194,1.308,.107,.979,[0,0,-s*.608]);
  }
  p.box(roof,0,4.184,-1.65,5.116,.178,.274);
  p.box(ivory,0,2.947,.026,1.493,.679,.768);
  p.form('gable',ivory,[0,3.275,.026],[1.494,.583,.767]);
  const ring=p.at(0,3.131,.464);
  ring.form('ring',roof,[0,0,0],[.354,.354,1.448]);
  for(const s of sides){
    ring.box(ivory,.353*s,0,.048,.121,.166,.176);
    ring.box(ivory,0,.353*s,.048,.166,.121,.176);
  }
  // Mast and pennants.
  p.post(frame,-1.297,4.596,-1.68,.053,1.17);
  for(let i=0;i<5;i++)p.box(i<3?ivory:roof,-1.18+i*.172,4.9,-1.68+.09*Math.sin(i),.185,.479-.088*i,.066);
}

function icePalace(p,roof,frame){
  pitched(p,roof,frame,'#e4f4ff',5.41,3.658,2.383);
  p.form('leaf','#99ecff',[0,3.624,.038],[.542,.866,.2]);
  p.form('leaf','#f0eaff',[0,3.624,.194],[.189,.622,.119],null,true);
  for(const s of sides){
    const tower=p.at(s*1.891,0,-.593);
    tower.post('#d9e9fa',0,3.127,0,.635,1.129);
    tower.post(gold,0,3.689,0,.722,.126);
    tower.post('#808ede',0,4.482,0,.777,1.571,'spire');
    tower.post('#89d6e9',0,4.841,0,.446,1.004,'spire');
    tower.form('leaf','#ffdec7',[0,5.359,0],[.14,.293,.14],null,true);
    for(let i=0;i<5;i++){
      const q=tower.at(0,0,0,(i-2)*tau/10);
      q.form('leaf',frame,[0,3.172,.614],[.148,.361,.06]);
      q.form('leaf','#cdf9ff',[0,3.172,.678],[.104,.289,.036],null,true);
    }
  }
  p.form('star',gold,[0,5.855,.318],[.298,.423,.114]);
}

function pearlHouse(p,roof,frame,flower){
  // An offset blue cupola leaves room for a rooftop balcony.
  p.box(ivory,0,2.694,-1.65,4.827,.179,3.684);
  p.box(frame,0,2.802,-1.65,4.877,.082,3.72);
  const upper=p.at(-.932,2.835,-1.624);
  upper.box('#fff7dd',0,.537,0,2.516,1.09,2.777);
  upper.box(ivory,0,1.106,0,2.635,.16,2.88);
  dome(upper.at(0,1.213,0),1.26,1.213,roof,'#4fa7bc');
  for(const s of sides)oculus(upper.at(s*.538,.547,1.393),frame,.319);
  upper.form('ball',gold,[0,2.679,0],[.146,.227,.146]);
  const rail=p.at(1.304,2.84,.085);
  rail.box(roof,0,.657,0,2.089,.115,.167);
  for(let i=-4;i<=4;i++){
    const x=i*.236;
    rail.post(ivory,x,.341,0,.065,.665,'taper');
    rail.form('ball','#468964',[x,.189,0],[.172,.189,.226]);
    blossom(rail,x,.236,.186,i%2?flower:ivory,.149);
  }
  rail.box(roof,.951,.657,-1.736,.17,.115,3.478);
  for(let i=1;i<=11;i++)rail.post(ivory,.951,.341,-i*.303,.067,.665,'taper');
  const canopy=p.at(0,2.471,.112);
  for(let i=-4;i<=4;i++){
    const a=i*.31;
    canopy.form('ball',i%2?ivory:'#90d1da',[Math.sin(a)*.467,.29*Math.cos(a),.175],[.165,.076,.344],[.266,0,-a]);
  }
}

export function buildCourierCottage(p,kind,roof,flower){
  const [plaster,frame,paint]=paints[kind]||paints.mill;
  walls(p,kind,frame,paint,plaster,flower);
  switch(kind){
    case 'mill': bakery(p,roof,frame); break;
    case 'glass': conservatory(p,frame,flower); break;
    case 'ridge': chalet(p,roof,frame); break;
    case 'stars': observatory(p,roof,frame); break;
    case 'beacon': signalHouse(p,roof,frame); break;
    case 'prism': icePalace(p,roof,frame); break;
    case 'whale': pearlHouse(p,roof,frame,flower); break;
    default: pitched(p,roof,frame,ivory,4.962,3.599,2.423);
  }
}
