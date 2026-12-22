import * as THREE from 'three';

const {sin,cos,PI,abs}=Math;
const {lerp}=THREE.MathUtils;
const hide='#8c462c',saddle='#bb6535',edge='#e49b53',welt='#532c2b';

// Closed rows share the first vertex at the seam. All the pieces stay on
// the body joint, including the bag, so the traveller can batch them together.
function fabric(columns,rows,point,closed=false){
  const vertices=[],indices=[],stride=closed?columns:columns+1;
  for(let j=0;j<=rows;j++)for(let i=0;i<stride;i++){
    vertices.push(...point(i/columns,j/rows,j,i));
    if(j && i<columns){
      const a=(j-1)*stride+i,b=(j-1)*stride+(i+1)%stride;
      indices.push(a,b,a+stride,b,b+stride,a+stride);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Rounded leather panels, rolled into a bevel on both faces. Bend the whole
// panel (including its piping) before computing normals.
function panel(w,h,d,r,bend=(x,y,z)=>[x,y,z]){
  const points=[],indices=[],b=Math.min(d*.36,r*.79);
  const rings=[[b,0],[0,b],[0,d-b],[b,d]];
  const count=20;
  for(const [inset,z] of rings){
    for(let k=0;k<4;k++){
      const cx=(k===0||k===3?1:-1)*(w/2-r),cy=(k<2?1:-1)*(h/2-r);
      for(let i=0;i<4;i++){
        const a=(k+i/3)*PI/2;
        points.push(...bend(cx+(r-inset)*cos(a),cy+(r-inset)*sin(a),z));
      }
      const a=(k+1)*PI/2;
      points.push(...bend((w/2-inset)*cos(a),(h/2-inset)*sin(a),z));
    }
  }
  const front=3*count,backCentre=4*count;
  points.push(...bend(0,0,0),...bend(0,0,d));
  for(let i=0;i<count;i++){
    const next=(i+1)%count;
    indices.push(backCentre,next,i,backCentre+1,front+i,front+next);
    for(let j=0;j<front;j+=count){
      const a=j+i,c=j+next;
      indices.push(a,c,a+count,c,c+count,a+count);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function dressCourier({body,coat,shade,brass,pearl,leather,jade},{add,oval,cord,clothShade}){
  const piece=(color,geo)=>add(body,geo,color,0,0,0);
  // Cut a shallow arch into the front hem. Ease out the pleats above the
  // pockets, leaving a smooth fitted waist and a slightly fuller chest.
  function cut(a,y,r,pleat){
    const f=r*(1+pleat*cos(12*a));
    const lift=.038*Math.max(0,cos(a))**48*Math.max(0,(.482-y)/.23)*Math.min(r/.25,1);
    return [f*sin(a),y+lift,.899*f*cos(a)];
  }
  function band(color,profile){
    return piece(color,fabric(48,profile.length-1,(u,v,j)=>cut(2*PI*u,...profile[j]),true));
  }
  band(shade,[[.211,.001,0],[.211,.31,.032],[.225,.332,.032],[.269,.329,.03],[.342,.304,.02]]);
  band(coat,[
    [.25,.342,.031],[.27,.348,.031],[.314,.331,.026],[.402,.289,.015],
    [.485,.251,.004],[.556,.229,0],[.66,.243,0],[.755,.254,0],
    [.785,.242,0],[.835,.086,0],
  ]).userData.tint=clothShade;
  band(brass,[[.253,.345,.031],[.264,.349,.031],[.272,.35,.031]]);
  band(pearl,[[.282,.346,.03],[.297,.34,.028]]);

  // Two front seams and slanted pocket welts follow the same fitted skirt.
  function skirt(a,t,extra){
    return cut(a,.314+.171*t,.331-.08*t+extra,.026-.022*t);
  }
  for(const s of [-1,1]){
    for(const [color,width,lift] of [[shade,.072,.003],[brass,.027,.005]]){
      piece(color,fabric(1,6,(u,v)=>{
        const t=lerp(-.10,1,v);
        return skirt(s*(.436-.103*t)+width*(u-.5),t,lift);
      }));
    }
    for(const [color,start,end,offset] of [[shade,0,.16,.005],[brass,.114,.16,.008]]){
      piece(color,fabric(7,1,(u,v)=>{
        const p=s>0?u:1-u;
        return skirt(s*(.56+.53*p),.35+.21*p+lerp(start,end,v),offset);
      }));
    }
    oval(body,brass,...skirt(.8*s,.489,.009),.012,.012,.012);
  }
  band(leather,[[.481,.255,0],[.493,.259,0],[.562,.24,0],[.569,.234,0]]);
  band(hide,[[.493,.261,0],[.557,.244,0]]);
  band(brass,[[.492,.262,0],[.501,.26,0]]);
  const buckle=(color,w,h,z,d,r)=>add(body,panel(w,h,d,r),color,0,.523,z);
  buckle(welt,.137,.093,.211,.025,.023);
  buckle(brass,.122,.08,.233,.015,.019);
  buckle(hide,.087,.046,.245,.008,.009);
  buckle(brass,.014,.055,.251,.007,.005);

  // Turned-down collar with two ivory leaves framing the enamel brooch.
  const nape=(u,v)=>cut(PI*(.5+u),.782-.041*sin(PI*u)+.071*v,.261+.018*sin(PI*v)-.024*v,0);
  piece(pearl,fabric(24,4,nape));
  piece(brass,fabric(24,1,(u,v)=>{
    const [x,y,z]=nape(u,.13*v);
    return [x*1.008,y-.004,z*1.008];
  }));
  for(const s of [-1,1]){
    const leaf=(u,v)=>{
      const p=s>0?u:1-u;
      const y=.762+.044*p-.057*sin(PI*p)+v*(.067+.037*sin(PI*p));
      return [s*(.01+.247*p-.021*v),y,.243-.104*p*p+.029*sin(PI*v)-.023*v];
    };
    piece(pearl,fabric(12,4,leaf));
    cord(body,brass,[0,.22,.48,.72,1].map(t=>leaf(t,0)),.008);
    const button=oval(body,brass,s*.114,s<0?.669:.606,.196,.019,.019,.012);
    button.rotation.y=s*.48;
  }
  oval(body,brass,0,.757,.252,.05,.058,.023);
  oval(body,jade,0,.757,.27,.035,.044,.021);
  oval(body,pearl,-.01,.775,.288,.009,.011,.005);

  const satchel=new THREE.Group();
  body.add(satchel);
  fitSatchel(satchel,brass,pearl,{add,oval,cord});
  return satchel;
}

function fitSatchel(body,brass,pearl,{add,oval,cord}){
  const piece=(color,geo)=>add(body,geo,color,0,0,0);
  // A continuous rolled strap, from the low gusset around the ribs, over
  // the opposite shoulder and down to the high corner of the satchel.
  const strap=new THREE.CatmullRomCurve3([
    [-.248,.526,-.239],[-.245,.532,-.102],[-.26,.534,.002],[-.226,.548,.124],
    [-.158,.569,.184],[-.067,.601,.215],[.041,.646,.227],[.138,.697,.199],
    [.192,.771,.146],[.207,.823,.063],[.207,.825,-.067],[.183,.783,-.156],
    [.129,.723,-.212],[.082,.636,-.255],
  ].map(p=>new THREE.Vector3(...p)));
  const sections=36;
  const frames=Array.from({length:sections+1},(_,i)=>{
    const t=i/sections,p=strap.getPoint(t),along=strap.getTangent(t);
    const out=new THREE.Vector3(p.x*.64,Math.max(0,p.y-.749)*4,p.z);
    const across=out.cross(along).normalize();
    const normal=along.cross(across);
    return (w,h)=>p.clone().addScaledVector(across,w).addScaledVector(normal,h).toArray();
  });
  const rim=[[.031,-.007],[.031,.005],[.026,.01],[-.026,.01],[-.031,.005],[-.031,-.007]];
  piece(welt,fabric(rim.length,sections,(u,t,j,i)=>frames[j](...rim[i]),true));
  piece(saddle,fabric(1,sections,(u,t,j)=>frames[j](.048*(.5-u),.011)));
  oval(body,brass,...frames[19](0,.012),.012,.012,.012);

  // Keep the top below the longest hair and cant the satchel to match
  // the pull of the strap. The padded back follows the curve of the coat.
  const frame=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.194,PI+.18,-.102,'YXZ'));
  frame.setPosition(-.055,.526,-.29);
  function onBag(mesh){
    mesh.applyMatrix4(frame);
    return mesh;
  }
  function pad(color,y,z,w,h,d,r,bend){
    return onBag(add(body,panel(w,h,d,r,bend),color,0,y,z));
  }
  pad(welt,0,-.082,.43,.256,.135,.047,(x,y,z)=>[x,y,z-.8*x*x*(1-z/.135)]);
  pad(edge,-.003,.041,.424,.248,.023,.042);
  pad(hide,-.004,.048,.411,.238,.024,.039);
  const flap=(x,y,z)=>[x,y-.052*(1-abs(x)/.216)*(.5-y/.137),z];
  pad(welt,.062,.047,.436,.143,.037,.03,flap);
  pad(saddle,.065,.057,.432,.137,.035,.028,flap);
  const detail=(color,points,r)=>onBag(cord(body,color,points,r));
  detail(edge,[-.202,-.112,0,.112,.202].map(x=>[x,.011-.052*(1-abs(x)/.216),.093]),.004);
  for(const s of [-1,1]){
    onBag(oval(body,brass,s*.173,.066,.093,.015,.015,.01));
  }
  // A wax-sealed letter and a brass plate with an inset keyhole.
  pad(pearl,.062,.089,.192,.098,.012,.01);
  detail('#bc7047',[[-.091,.103,.102],[0,.053,.103],[.091,.103,.102]],.0045);
  onBag(oval(body,'#ba3541',0,.052,.104,.02,.019,.008));
  onBag(oval(body,'#fb7b57',-.005,.058,.111,.007,.005,.002));
  pad(welt,-.06,.067,.104,.097,.03,.023);
  pad(brass,-.059,.093,.082,.075,.013,.017);
  onBag(oval(body,welt,0,-.054,.107,.012,.012,.004));
  pad(welt,-.066,.106,.01,.021,.003,.003);
}
