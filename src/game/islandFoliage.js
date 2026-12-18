// Preserve the silhouette of fine cutout leaves as mipmaps average the alpha
// channel at a distance. Keep the original cutout for close ground views.
export function islandFoliage(material){
  if(!/leaf|leaves|bush|rose/i.test(material.name))return;
  if(material.transparent){
    material.alphaTest=Math.max(.42,material.alphaTest);
    material.transparent=false;
  }
  const rose=/rose/i.test(material.name);
  const grade=rose?'':`
    float leafTone=smoothstep(.03,.66,max(diffuseColor.g,diffuseColor.r));
    diffuseColor.rgb=mix(vec3(.11,.17,.035),vec3(.48,.53,.13),leafTone);`;
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      ${grade}
      diffuseColor.a=min(1.,diffuseColor.a*(1.+2.15*smoothstep(7.,46.,vViewPosition.z)));
    `);
  };
  material.customProgramCacheKey=()=>rose?'island-rose-coverage':'island-leaf-coverage';
}
