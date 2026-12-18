import * as THREE from 'three';
import {makeIslandPetals} from './skyIslandPetals.js';

export function seasons(scene){
  const frost={value:0},seen=new WeakSet();
  // Tint upward faces, including animated grass and instanced foliage, in their own shader.
  function prepare(root){
    root.traverse(o=>{
      if(!o.isMesh)return;
      for(const mat of Array.isArray(o.material)?o.material:[o.material]){
        if(!mat?.isMeshStandardMaterial||seen.has(mat)||mat.transparent)continue;
        seen.add(mat);
        const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
        mat.customProgramCacheKey=()=>key+'-snow';
        mat.onBeforeCompile=function(s,r){
          compile.call(this,s,r);
          s.uniforms.snowCover=frost;
          s.fragmentShader='uniform float snowCover;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
            float above=dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz));
            float white=smoothstep(.28,.86,above)*snowCover;
            outgoingLight=mix(outgoingLight,vec3(.76,.87,1.0)*(.75+.32*min(1.,length(outgoingLight))),white*.94);
            #include <opaque_fragment>`);
        };
        mat.needsUpdate=true;
      }
    });
  }
  const bloom=new THREE.Group();
  scene.add(bloom);
  const falling=makeIslandPetals(bloom,()=>0,1,.62,{center:p=>p,count:155});
  const coords=new Float32Array(1650*3);
  for(let n=0;n<coords.length;n++)coords[n]=Math.random()*26-13;
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(coords,3));
  const flakes=new THREE.Points(geo,new THREE.ShaderMaterial({
    uniforms:{t:{value:0},rain:{value:0}},
    vertexShader:`uniform float t,rain;
      void main(){
        vec3 p=position;
        p.y=mod(p.y-t*mix(1.65,13.,rain),20.)-8.;
        p.x+=sin(t+p.z)*.63;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((25.+rain*60.)/max(1.,-mv.z),1.,12.);
      }`,
    fragmentShader:`uniform float rain;
      void main(){
        vec2 uv=gl_PointCoord-.5; uv.x*=1.+rain*7.;
        gl_FragColor=vec4(.92,.97,1.,(1.-smoothstep(.17,.48,length(uv)))*.84);
      }`,transparent:true,depthWrite:false
  }));
  scene.add(flakes);
  function update(time,anchor,theme,rain,air){
    frost.value=theme==='snow'?1:0;
    bloom.visible=theme==='bloom'&&!air;
    if(bloom.visible)falling(time,anchor);
    flakes.visible=rain||theme==='snow';
    flakes.material.uniforms.t.value=time;
    flakes.material.uniforms.rain.value=rain?1:0;
    flakes.position.copy(anchor);
  }
  return {prepare,update};
}
