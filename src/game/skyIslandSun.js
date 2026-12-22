import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';

export const sunDirection=new THREE.Vector3(-.55,.095,-.83).normalize();

export function addIslandSky(scene){
  const sky=new Sky();
  sky.scale.setScalar(150);
  sky.frustumCulled=false;
  sky.material.depthWrite=false;
  sky.userData.skipIslandAO=true;
  const uniforms=sky.material.uniforms;
  uniforms.sunPosition.value.copy(sunDirection);
  uniforms.turbidity.value=2.1;
  uniforms.rayleigh.value=1.9;
  uniforms.mieCoefficient.value=.004;
  uniforms.mieDirectionalG.value=.79;
  uniforms.cloudCoverage.value=0;
  uniforms.islandNight={value:0};
  uniforms.auroraTime={value:-1};
  // Make the disc readable at the game's overview scale.
  sky.material.fragmentShader=sky.material.fragmentShader.replace(
    /const float sunAngularDiameterCos = [^;]+;/,
    'const float sunAngularDiameterCos = 0.99982;',
  ).replace('void main() {','uniform float islandNight,auroraTime;\nvoid main() {').replace('gl_FragColor = vec4( texColor, 1.0 );',`
    float zenith = smoothstep(-0.48, 0.47, direction.y);
    vec3 daylight = mix(vec3(0.68, 0.73, 0.86), vec3(0.21, 0.45, 0.79), zenith);
    float halo = pow(max(cosTheta, 0.0), 95.0);
    vec3 skyColor = mix(daylight, min(texColor, vec3(1.0)), 0.12);
    skyColor += vec3(0.35, 0.22, 0.10) * halo + vec3(6.0, 5.1, 4.0) * sundisc;
    vec3 nightColor = mix(vec3(0.060, 0.085, 0.17), vec3(0.008, 0.014, 0.055), zenith);
    vec2 starUV = vec2(atan(direction.z,direction.x),asin(clamp(direction.y,-1.0,1.0))) * 55.0;
    vec2 starCell = floor(starUV);
    float starSeed = fract(sin(dot(starCell,vec2(127.1,311.7))) * 43758.5453);
    vec2 starOffset = vec2(starSeed,fract(starSeed*31.73)) - 0.5;
    float star = (1.0-smoothstep(0.012,0.077,length(fract(starUV)-0.5-starOffset*0.66)));
    nightColor += vec3(0.53,0.65,0.9)*star*step(0.83,starSeed)*smoothstep(0.005,0.29,direction.y);
    float moon = smoothstep(0.9991, 0.9995, dot(direction, normalize(vec3(0.28, 0.32, -0.85))));
    nightColor += moon * vec3(1.2, 1.3, 1.5);
    if(auroraTime>=0.){
      float a=atan(direction.z,direction.x),t=auroraTime*.13;
      float wave=.112*sin(4.*a+t)+.057*cos(7.*a-.76*t)+.021*sin(13.*a+2.*t);
      float h=direction.y-.125-wave;
      float glow=smoothstep(-.06,.022,h)*exp(-max(0.,h)*6.1);
      float threads=.80+.13*sin(128.*a+7.*wave)+.06*cos(327.*a+t);
      nightColor+=mix(vec3(.025,.58,.44),vec3(.42,.12,.75),smoothstep(.02,.28,h))*glow*threads;
    }
    gl_FragColor = vec4(mix(skyColor, nightColor, islandNight), 1.0);
  `);
  scene.add(sky);
  return (night,aurora=-1)=>{uniforms.islandNight.value=Number(night);uniforms.auroraTime.value=aurora;};
}

// PCSS uses raw shadow depth to estimate how far the caster is from the receiver.
export function installIslandSoftShadows(){
  const chunk=THREE.ShaderChunk.shadowmap_pars_fragment;
  const basic=chunk.indexOf('#else // SHADOWMAP_TYPE_BASIC');
  const body=/float depth = texture2D\( shadowMap, shadowCoord.xy \)\.r;[\s\S]*?#endif/;
  THREE.ShaderChunk.shadowmap_pars_fragment=chunk.slice(0,basic)+chunk.slice(basic).replace(body,`
    vec2 texel = 1.0 / shadowMapSize;
    float depthSum = 0.0;
    float blockers = 0.0;
    for (int i = 0; i < 12; i++) {
      float angle = float(i) * 2.39996;
      vec2 offset = vec2(cos(angle), sin(angle)) * sqrt((float(i)+0.5)/12.0);
      float depth = texture2D(shadowMap, shadowCoord.xy + offset * texel * shadowRadius * 1.85).r;
      if (depth < shadowCoord.z) { depthSum += depth; blockers += 1.0; }
    }
    if (blockers > 0.0) {
      float gap = max(0.0, shadowCoord.z - depthSum/blockers);
      float radius = clamp(1.3 + gap * 125.0, 1.3, shadowRadius * 2.2);
      shadow = 0.0;
      for (int i = 0; i < 16; i++) {
        float angle = float(i) * 2.39996 + 0.71;
        vec2 offset = vec2(cos(angle), sin(angle)) * sqrt((float(i)+0.5)/16.0);
        float depth = texture2D(shadowMap, shadowCoord.xy + offset * texel * radius).r;
        shadow += step(shadowCoord.z, depth);
      }
      shadow *= 0.0625;
    }`);
}
