import * as THREE from 'three';

const up = new THREE.Vector3(0, 1, 0);
const vertical = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
export const tau = Math.PI * 2;
export const gold = '#e5b76d', bronze = '#ac7046', ink = '#282239', iron = '#353245';
export const marble = '#ebd6b6', limestone = '#b9a39a', baseStone = '#6a6472';
export const wood = '#754036', timber = '#482d32', slate = '#384467';

function relief(points) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, {depth: 1, bevelEnabled: false}).translate(0, 0, -.5);
}

function primitives() {
  const round = new THREE.Shape();
  round.absarc(0, 0, 1, 0, Math.PI, false);
  round.closePath();
  return {
    moon: relief(Array.from({length:66},(_,i)=>{
      const edge=Math.acos(.235),inside=i>32;
      const a=inside?edge-Math.PI-2*edge*(i-33)/32:edge+(tau-2*edge)*i/32;
      return [Math.cos(a)+(inside?.47:0),Math.sin(a)];
    })),
    ...Object.fromEntries(Array.from({length:5},(_,i)=>['roof'+i,new THREE.CylinderGeometry((5-i)/(6-i)*.9,1,1,10)])),
    box: new THREE.BoxGeometry(),
    post: new THREE.CylinderGeometry(1, 1, 1, 10),
    disc: new THREE.CylinderGeometry(1, 1, 1, 48),
    taper: new THREE.CylinderGeometry(.65, 1, 1, 10),
    spire: new THREE.ConeGeometry(1, 1, 10),
    ball: new THREE.SphereGeometry(1, 7, 5),
    leaf: new THREE.IcosahedronGeometry(1, 0),
    bloom: relief(Array.from({length: 10}, (_, i) => {
      const theta = i * tau / 10;
      return [Math.sin(theta) * (i % 2 ? .61 : 1), Math.cos(theta) * (i % 2 ? .61 : 1)];
    })),
    rock: new THREE.DodecahedronGeometry(1),
    glass: new THREE.ExtrudeGeometry(round, {depth: 1, bevelEnabled: false, curveSegments: 8}).translate(0, 0, -.5),
    arch: new THREE.TorusGeometry(1, .078, 5, 18, Math.PI),
    ring: new THREE.TorusGeometry(1, .065, 5, 24),
    gable: relief([[-.5, 0], [0, 1], [.5, 0]]),
    star: relief(Array.from({length: 16}, (_, i) => {
      const theta = i * tau / 16, r = i % 2 ? .24 : i % 4 ? .57 : 1;
      return [Math.sin(theta) * r, Math.cos(theta) * r];
    })),
  };
}

// Author details in the local coordinates of each façade, then batch by shape.
export function createMasonry() {
  const shapes = primitives();
  const stone = new THREE.MeshStandardMaterial({roughness: .84});
  const light = new THREE.MeshBasicMaterial();
  const grain = stoneGrain();
  // Shared world-scale grain keeps the plaster texture aligned across adjacent pieces.
  stone.onBeforeCompile = shader => {
    shader.uniforms.grain = {value: grain};
    shader.vertexShader = 'varying vec3 vMasonry;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vMasonry = (instanceMatrix * vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader = 'varying vec3 vMasonry; uniform sampler2D grain;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 plane = vMasonry.xz + vMasonry.y * vec2(.76,-.65);
      float hue = texture2D(grain,plane * .29).r + .42*texture2D(grain,plane * 1.73).r;
      diffuseColor.rgb *= .745 + hue * .36;
    `);
  };
  light.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vGlass;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vGlass = position;
    `);
    shader.fragmentShader = 'varying vec3 vGlass;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 p = vGlass.xy;
      float shade = smoothstep(.0,.62,abs(p.x));
      diffuseColor.rgb *= mix(vec3(1.,.66,.43),vec3(1.24,1.09,.87),smoothstep(-.5,.1,p.y));
      diffuseColor.rgb *= 1.15 - shade * .26;
    `);
  };
  const soft = glowTexture();
  function atelier(parent) {
    const batches = new Map();
    function station(basis) {
      function at(x, y, z, yaw = 0) {
        const transform = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
        return station(transform.premultiply(basis));
      }
      function form(shape, color, [x, y, z], scale, angle, lit = false) {
        const rotation = angle?.isQuaternion ? angle : new THREE.Quaternion().setFromEuler(new THREE.Euler(...(angle || [])));
        const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), rotation, new THREE.Vector3(...scale));
        const key = lit ? shape + '-lit' : shape;
        if (!batches.has(key)) batches.set(key, {shape, lit, items: []});
        batches.get(key).items.push({matrix: matrix.premultiply(basis), color: new THREE.Color(color)});
      }
      function box(color, x, y, z, w, h, d, rotation) {
        form('box', color, [x, y, z], [w, h, d], rotation);
      }
      function post(color, x, y, z, r, h, shape = 'post') {
        form(shape, color, [x, y, z], [r, h, r]);
      }
      function beam(color, a, b, width, depth = width) {
        const start = new THREE.Vector3(...a);
        const axis = new THREE.Vector3(...b).sub(start);
        const mid = start.addScaledVector(axis, .5);
        const height = axis.length();
        const q = new THREE.Quaternion().setFromUnitVectors(up, axis.normalize());
        form('box', color, mid.toArray(), [width, height, depth], q);
      }
      function glow(color, x, y, z, size, opacity, floor = false) {
        const appearance = {
          map: soft, color, transparent: true, opacity,
          blending: THREE.AdditiveBlending, depthWrite: false,
        };
        let halo;
        if (floor) {
          halo = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial(appearance));
          halo.rotation.x = -Math.PI / 2;
        } else {
          halo = new THREE.Sprite(new THREE.SpriteMaterial(appearance));
          halo.scale.set(size, size, 1);
        }
        halo.userData.skipIslandAO = true;
        halo.position.set(x, y, z).applyMatrix4(basis);
        parent.add(halo);
      }
      return {at, form, box, post, beam, glow};
    }
    function finish() {
      for (const {shape, lit, items} of batches.values()) {
        const mesh = new THREE.InstancedMesh(shapes[shape], lit ? light : stone, items.length);
        mesh.userData.masonryShape=shape;
        mesh.receiveShadow = !lit;
        for (const [i, item] of items.entries()) {
          mesh.setMatrixAt(i, item.matrix);
          mesh.setColorAt(i, item.color);
        }
        parent.add(mesh);
      }
      batches.clear();
    }
    return {...station(new THREE.Matrix4()), finish};
  }
  return atelier;
}

function stoneGrain() {
  const size = 128;
  const pixels = new Uint8Array(size * size);
  let seed = 423;
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  const texture = new THREE.DataTexture(pixels, size, size, THREE.RedFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function glowTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot((x + .5) / size - .5, (y + .5) / size - .5);
      data.set([255, 255, 255, 255 * Math.max(0, 1 - d * 2) ** 2.3], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.needsUpdate = true;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

export function lamp(p, h, standing = false) {
  if (standing) {
    p.post(iron, 0, (h - .21) / 2, 0, .076, h - .21, 'taper');
    p.post(iron, 0, .24, 0, .19, .48, 'taper');
    p.post(bronze, 0, .08, 0, .22, .1);
    p.post(gold, 0, .5, 0, .116, .05);
  }
  p.post(bronze, 0, h - .23, 0, .225, .08);
  p.form('post', '#fff1ac', [0, h, 0], [.16, .42, .16], null, true);
  for (const dx of [-.124, .124]) for (const dz of [-.124, .124]) {
    p.box(iron, dx, h, dz, .025, .43, .025);
  }
  p.post(gold, 0, h + .227, 0, .245, .05);
  p.post(iron, 0, h + .336, 0, .26, .19, 'spire');
  p.post(gold, 0, h + .44, 0, .058, .12);
  p.glow('#ffac43', 0, h, 0, 2.8, .54);
  if (standing) p.glow('#ffa456', 0, .022, 0, 6, .4, true);
}

export function clock(p, r) {
  p.form('post', ink, [0, 0, 0], [r, .075, r], vertical);
  p.form('ring', bronze, [0, 0, .042], [r, r, r]);
  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12;
    p.form('box', gold, [.79 * r * Math.sin(a), .79 * r * Math.cos(a), .046], [.048 * r, (i % 3 ? .12 : .21) * r, .04], [0, 0, -a], true);
  }
  p.beam(gold, [0, 0, .09], [-.41 * r, .4 * r, .09], .067);
  p.beam(gold, [0, 0, .09], [.27 * r, .64 * r, .09], .048);
  p.form('star', '#ffe6ab', [0, 0, .15], [.23 * r, .23 * r, .042], null, true);
}
