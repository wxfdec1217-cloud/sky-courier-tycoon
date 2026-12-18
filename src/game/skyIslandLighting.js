import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {sunDirection} from './skyIslandSun.js';

class IslandGTAOPass extends GTAOPass {
  _overrideVisibility(){
    super._overrideVisibility();
    // The normal-only pass treats cutout cards as solid rectangles.
    this.scene.traverseVisible(object=>{
      if(!object.isSprite&&!object.userData.skipIslandAO)return;
      object.visible=false;
      this._visibilityCache.push(object);
    });
  }
}

// Bake a broad sky and warm cloud bounce for the PBR materials.
export function makeSkyEnvironment(renderer){
  const width=128,height=64;
  const data=new Float32Array(width*height*4);
  const sky=new THREE.Color('#d2e8ff'),horizon=new THREE.Color('#fff2df');
  const bounce=new THREE.Color('#d8c8ad'),softbox=new THREE.Color('#fff0d6'),color=new THREE.Color();
  const lightDirection=sunDirection;
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const latitude=Math.PI*((j+.5)/height-.5),longitude=2*Math.PI*((i+.5)/width-.5);
    const y=Math.sin(latitude),r=Math.cos(latitude);
    const alignment=lightDirection.x*r*Math.cos(longitude)+lightDirection.y*y+lightDirection.z*r*Math.sin(longitude);
    color.copy(horizon).lerp(sky,THREE.MathUtils.smoothstep(y,0,.85));
    color.lerp(bounce,1-THREE.MathUtils.smoothstep(y,-.78,0));
    color.multiplyScalar(y>0?.74:.43);
    const lobe=.65*Math.pow(Math.max(alignment,0),9);
    const offset=(j*width+i)*4;
    data[offset]=color.r+softbox.r*lobe;
    data[offset+1]=color.g+softbox.g*lobe;
    data[offset+2]=color.b+softbox.b*lobe;
    data[offset+3]=1;
  }
  const panorama=new THREE.DataTexture(data,width,height,THREE.RGBAFormat,THREE.FloatType);
  panorama.mapping=THREE.EquirectangularReflectionMapping;
  panorama.needsUpdate=true;
  const pmrem=new THREE.PMREMGenerator(renderer);
  const environment=pmrem.fromEquirectangular(panorama);
  panorama.dispose();
  pmrem.dispose();
  return environment.texture;
}

export function makeIslandLighting(renderer, scene, camera){
  scene.environment=makeSkyEnvironment(renderer);
  scene.environmentIntensity=1.02;
  const target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4});
  const composer=new EffectComposer(renderer,target);
  const ao=new IslandGTAOPass(scene,camera);
  ao.blendIntensity=.26;
  ao.updateGtaoMaterial({radius:.48,distanceExponent:1.25,thickness:.65,distanceFallOff:.85,samples:12,scale:1});
  ao.updatePdMaterial({radius:4,samples:12});
  composer.addPass(new RenderPass(scene,camera));
  composer.addPass(ao);
  composer.addPass(new OutputPass());

  const sun=new THREE.DirectionalLight('#fff1dc',2.75);
  sun.position.copy(sunDirection).multiplyScalar(23);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-11,right:11,bottom:-11,top:11,near:.5,far:48});
  sun.shadow.bias=-.00025;
  sun.shadow.normalBias=.021;
  sun.shadow.radius=5.3;
  sun.shadow.intensity=.64;
  const ambient=new THREE.HemisphereLight('#e7edfc','#e6cfb6',.35);
  scene.add(sun,sun.target,ambient);

  return {
    resize(w,h){composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(w,h);},
    setNight(night,brightNight=false){
      sun.intensity=night?(brightNight?.47:.26):2.75;
      sun.color.set(night?(brightNight?'#c5d6ff':'#a5b6ff'):'#fff1dc');
      ambient.color.set(night?'#9fb4f7':'#e7edfc');
      ambient.intensity=night?(brightNight?.40:.22):.35;
      scene.environmentIntensity=night?(brightNight?.32:.17):1.02;
    },
    render(){composer.render();},
  };
}
