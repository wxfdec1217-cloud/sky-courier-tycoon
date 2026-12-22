import * as THREE from 'three';

const {PI,sin,cos,abs,exp,max,pow}=Math;
const c=hex=>new THREE.Color(hex);

// Tapered sections follow the direction of the hair, with a brushed ribbon
// of lighter colour across the crown and darker seams between locks.
const up=new THREE.Vector3(0,1,0);
function ribbon(points,width,depth,normal,rounds=12,steps=13,ends=.06){
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  const geo=new THREE.BufferGeometry(),verts=[],triangles=[];
  const n=new THREE.Vector3(...normal),v=new THREE.Vector3();
  for(let j=0;j<=steps;j++){
    const t=j/steps,p=path.getPoint(t),tangent=path.getTangent(t);
    const side=new THREE.Vector3().crossVectors(tangent,n);
    if(side.lengthSq()<.001)side.crossVectors(tangent,up);
    side.normalize();
    const out=new THREE.Vector3().crossVectors(side,tangent);
    const thick=ends+(1-ends)*pow(sin(PI*pow(t,.95)),.79)*(1.18-t*.28);
    for(let k=0;k<rounds;k++){
      const a=k*PI*2/rounds;
      v.copy(p).addScaledVector(out,thick*depth*cos(a)).addScaledVector(side,thick*width*sin(a));
      verts.push(v.x,v.y,v.z);
      if(j){
        const left=(j-1)*rounds+k,right=(j-1)*rounds+(k+1)%rounds;
        triangles.push(left,right,left+rounds,right,right+rounds,left+rounds);
      }
    }
  }
  geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geo.setIndex(triangles);geo.computeVertexNormals();
  return geo;
}

export function styleHair(skull,{style,hair,hat,costume,tucked,coat,brass,guard},{add,oval}){
  const braided=style===1,short=style===2,loose=!short&&!braided;
  const gold=c('#ffd8ae'),base=c(hair),shadow=base.clone().multiplyScalar(.78).getHex();
  const sheen=base.clone().lerp(gold,.32);
  const cap=hat!==2||!!costume;
  const rows=12;
  function lock(points,w,d,normal=[0,0,1],value=1,steps=12,ends=.06){
    const mesh=add(skull,ribbon(points,w,d,normal,rows,steps,ends),hair,0,0,0);
    mesh.userData.tint=(col,x,y,z,i)=>{
      const u=i%rows/rows*PI*2,t=Math.floor(i/rows)/steps;
      const ridge=max(0,cos(u)),gleam=exp(-(((y-1.347+.05*x)/.029)**2));
      col.multiplyScalar(value*(.57+ridge*.43)*(.75+.28*sin(PI*t)+.068*cos(3*u)));
      col.lerp(sheen,ridge*(.29*gleam+.052*max(0,sin(u*3))+.033));
    };
    return mesh;
  }
  const skullcap=oval(skull,hair,0,1.30,-.08,.463,.355,.412);
  skullcap.geometry.dispose();skullcap.geometry=new THREE.SphereGeometry(1,32,20);
  skullcap.userData.tint=(col,x,y)=>col.multiplyScalar(.85+.15*y);
  oval(skull,shadow,0,1.141,-.152,.411,.347,.306);
  // Sides sweep behind the ears. Hair at the nape is short under a hood.
  for(const s of [-1,1]){
    lock([[.13*s,1.576,.078],[.327*s,1.425,.034],[.401*s,1.22,.013],[.38*s,1.061,-.068],[.319*s,.91,-.166]],.197,.078,[s,0,0]);
    lock([[.163*s,1.528,.117],[.326*s,1.39,.191],[.358*s,1.223,.202],
      [.331*s,1.082,.223],[.311*s,short?1.045:.984,.197]],.077,.051,[s*.52,0,1],1.06);
    lock([[.322*s,1.38,.208],[.36*s,1.244,.233],[.337*s,1.147,.23],
      [.326*s,short?1.101:1.044,.197]],.021,.016,[s*.38,0,1],1.24,9);
  }
  if(!tucked){
    for(const s of [-1,1]){
      for(let j=0;j<5;j++){
        const a=.13+j*.295,dx=s*sin(a),dz=-cos(a);
        const r=loose?.448:short?.427:.423;
        const end=loose?.697+.12*abs(dx):short?.88+.081*abs(dx):.809+.066*abs(dx);
        const wiggle=loose?.08:short?-.027:.004;
        const turn=braided?(1-abs(dx))*.067:.011;
        lock([[dx*.15,1.578,-.064+dz*.207],[dx*.388,1.421,-.079+dz*.409],
          [dx*.431+s*turn*.36,1.231,-.066+dz*.445],
          [dx*r+s*turn*.72,1.07,-.051+dz*(r-turn*.21)],
          [dx*(r+.005)+s*turn,end+.082,-.032+dz*(r-turn*.49-.032)],
          [dx*(r+wiggle)+s*(turn+.023),end+.028*cos(j*3+s*.9),dz*(r+wiggle*.16-turn*.82-.075)]],
          .115,.064,[dx,0,dz],j%2?1.09:.95,15);
      }
    }
  }
  // Three separate cuts. The tips sit just above the brows, with a part
  // left of centre on the braided style, and a swept fringe on short hair.
  const direction=short?-1:1;
  for(let j=-3;j<=3;j++){
    const x=j*.098,edge=abs(j)/3;
    const part=braided?(j<0?-.076:.096):short?.094:.109;
    const tip=short?1.298+edge*.055+.028*cos(j*1.9):
      braided?1.305+.036*edge+.018*sin(j*1.76):1.30+.018*cos(j*1.84)+.019*edge;
    const z=.35-x*x*.98;
    const pts=[
      [x*.46-part*.56,1.607,.112],
      [x*.88-part,1.474,z-.067],
      [x-part*.32,1.411,z+.002],
      [x+part*.46,tip+.044,z+.026],
      [x+part*.82,tip,z+.018]
    ].map(([cx,cy,cz])=>[direction*cx,cy,cz-(cx*cx-x*x)*.89]);
    lock(pts,.079-edge*.009,.034,[direction*x*1.4,0,1],j%2?.95:1.14,13);
  }
  if(!cap){
    // A curved forelock and two small flyaways at the part.
    for(const s of [-1,1])lock([[-.066,1.556,.087],[-.042,1.67,.117],[s*.035,1.71,.116],[s*.118,1.669,.132]],.032,.024,[0,0,1],1.12);
  }
  if(!tucked)for(const s of [-1,1]){
    // A few finer flyaway strands to break up the contour at the temples.
    lock([[s*.327,1.381,.144],[s*.411,1.27,.126],[s*.435,1.176,.094],
      [s*.428,1.094,.035],[s*.459,1.046,.031]],.021,.014,[s,0,.42],1.24);
    lock([[s*.32,1.361,.222],[s*.299,1.212,.246],[s*.302,1.135,.267],
      [s*.292,1.056,.267]],.019,.015,[s*.48,0,1],1.21);
  }
  if(braided&&!guard)for(const s of [-1,1]){
    // Three interwoven strands wind around one axis from behind the ear.
    const braid=(u,phase)=>{
      const f=tucked?.85+.15*u:1;
      const radius=.052-.016*u;
      return [s*(f*(.376+.053*sin(u*PI)-.04*u)+radius*sin(phase+u*4.2*PI)),
        1.084-.42*u,.003+.253*u+radius*cos(phase+u*4.2*PI)];
    };
    for(let strand=0;strand<3;strand++){
      const pts=Array.from({length:15},(_,i)=>braid(i/14,strand*2*PI/3));
      lock(pts,.049,.049,[0,0,1],.93+.124*strand,34,.91);
    }
    const x=.344*s;
    lock([[x,.705,.228],[x,.637,.269],[x-.011*s,.575,.274],[x+.023*s,.526,.269]],.056,.053,[0,0,1],1.14);
    oval(skull,coat,x,.658,.255,.08,.026,.073);
    for(const dir of [-1,1]){
      oval(skull,coat,x+dir*.05,.655,.314,.054,.031,.023,dir*.36);
      oval(skull,coat,x+dir*.034,.611,.305,.019,.046,.012,dir*.459);
    }
    oval(skull,brass,x,.655,.334,.024,.024,.012);
    oval(skull,'#fff0b7',x-.005,.662,.344,.008,.008,.004);
  }
}
