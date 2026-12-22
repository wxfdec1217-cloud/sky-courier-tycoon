// Preserve the silhouette of fine cutout leaves as mipmaps average the alpha
// channel at a distance. Keep the original cutout for close ground views.
import {Color} from 'three';

export function islandFoliage(material,canopy){
  if(!/leaf|leaves|bush|rose/i.test(material.name))return;
  if(material.transparent){
    material.alphaTest=Math.max(.42,material.alphaTest);
    material.transparent=false;
  }
  const rose=/rose/i.test(material.name);
  const grade=rose?'':`
    float leafTone=smoothstep(.03,.66,max(diffuseColor.g,diffuseColor.r));
    diffuseColor.rgb=mix(leafShade,leafSun,leafTone);`;
  material.onBeforeCompile=shader=>{
    shader.uniforms.leafShade={value:canopy?new Color(canopy[0]):new Color(.11,.17,.035)};
    shader.uniforms.leafSun={value:canopy?new Color(canopy[1]):new Color(.48,.53,.13)};
    shader.fragmentShader='uniform vec3 leafShade,leafSun;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      ${grade}
      diffuseColor.a=min(1.,diffuseColor.a*(1.+2.15*smoothstep(7.,46.,vViewPosition.z)));
    `);
  };
  material.customProgramCacheKey=()=>rose?'island-rose-coverage':'island-leaf-coverage';
}
