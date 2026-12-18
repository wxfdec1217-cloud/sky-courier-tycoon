import * as THREE from 'three';

// All dimensions in metres. A wall or piece of furniture faces local +Z.
export function group(parent, x = 0, y = 0, z = 0, yaw = 0) {
  const node = new THREE.Group();
  node.position.set(x, y, z);
  node.rotation.y = yaw;
  parent.add(node);
  return node;
}

const cube = new THREE.BoxGeometry();
const globe = new THREE.SphereGeometry(1, 12, 8);
const hoop = new THREE.TorusGeometry(1, .032, 5, 40);
const disc = new THREE.CircleGeometry(1, 32);
const round = new THREE.CylinderGeometry(1, 1, 1, 12);
const tapered = new THREE.CylinderGeometry(.64, 1, 1, 12);
const timber = new THREE.MeshStandardMaterial({roughness: .76});
const enamel = new THREE.MeshBasicMaterial({toneMapped: false});
const axis = new THREE.Vector3(0, 1, 0);

// A subtle, tileable grain catches the light across broad planks and panelling.
function grainMap() {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const cycle = Math.PI * 2 / size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const wave = cycle * y + .013 * Math.cos(cycle * x) + .012 * Math.cos(cycle * 3 * x + cycle * y);
    const grain = 234 + 9 * Math.sin(11 * wave) + 6 * Math.cos(26 * wave) + 5 * Math.cos(37 * wave);
    data.set([grain, grain, grain, 255], (x + y * size) * 4);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.generateMipmaps = true;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}
const boards = new THREE.MeshStandardMaterial({map: grainMap(), roughness: .8});

function piece(parent, shape, color, x, y, z, width, height, depth, lit) {
  const node = new THREE.Object3D();
  node.position.set(x, y, z);
  node.scale.set(width, height, depth);
  const surface = shape === cube ? boards : timber;
  node.userData = {shape, color, material: lit ? enamel : surface};
  parent.add(node);
  return node;
}

export function block(parent, color, x, y, z, width, height, depth, lit = false) {
  return piece(parent, cube, color, x, y, z, width, height, depth, lit);
}

export function oval(parent, color, x, y, z, a, b = a, c = a, lit = false) {
  return piece(parent, globe, color, x, y, z, a, b, c, lit);
}

export function post(parent, color, x, y, z, radius, height, taper = false) {
  return piece(parent, taper ? tapered : round, color, x, y, z, radius, height, radius);
}

export function ring(parent, color, x, y, z, radius, lit = false) {
  return piece(parent, hoop, color, x, y, z, radius, radius, radius, lit);
}

export function disk(parent, color, x, y, z, radius, lit = false) {
  return piece(parent, disc, color, x, y, z, radius, radius, 1, lit);
}

export function rod(parent, color, from, to, radius, lit = false) {
  const a = new THREE.Vector3(...from);
  const direction = new THREE.Vector3(...to).sub(a);
  const middle = a.addScaledVector(direction, .5);
  const part = piece(parent, round, color, ...middle, radius, direction.length(), radius, lit);
  part.quaternion.setFromUnitVectors(axis, direction.normalize());
  return part;
}

// Batch each wall independently so that orbiting the camera can hide a whole
// section, including all of its window tracery and shelf contents, in one step.
export function finish(section, castShadow = false) {
  const batches = new Map();
  const flares = [];
  section.updateWorldMatrix(true, true);
  const inverse = section.matrixWorld.clone().invert();
  section.traverse(node => {
    if (node.isSprite) flares.push(node);
    const {shape, material} = node.userData;
    if (!shape) return;
    const key = shape.id + '/' + material.id;
    if (!batches.has(key)) batches.set(key, {shape, material, parts: []});
    batches.get(key).parts.push(node);
  });
  for (const flare of flares) section.attach(flare);
  section.clear();
  for (const flare of flares) section.add(flare);
  const transform = new THREE.Matrix4();
  const color = new THREE.Color();
  for (const {shape, material, parts} of batches.values()) {
    const mesh = new THREE.InstancedMesh(shape, material, parts.length);
    mesh.castShadow = castShadow && material !== enamel;
    mesh.receiveShadow = material !== enamel;
    parts.forEach((node, index) => {
      mesh.setMatrixAt(index, transform.multiplyMatrices(inverse, node.matrixWorld));
      mesh.setColorAt(index, color.set(node.userData.color));
    });
    section.add(mesh);
  }
}

// Soft light around the candle flames without allocating a light per wick.
function falloff() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(x - 31.5, y - 31.5) / 32;
      data.set([255, 255, 255, 255 * Math.max(0, 1 - distance) ** 3], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const glowMap = falloff();
const haloMaterial = new THREE.SpriteMaterial({
  map: glowMap, color: '#ffb460', opacity: .67, blending: THREE.AdditiveBlending,
  transparent: true, depthWrite: false,
});
export function glow(parent, x, y, z, size) {
  const halo = new THREE.Sprite(haloMaterial);
  halo.position.set(x,y,z);
  halo.scale.set(size,size,1);
  parent.add(halo);
}
export function light(parent, color, x, y, z, power, distance) {
  const source = new THREE.PointLight(color, power, distance);
  source.position.set(x, y, z);
  parent.add(source);
  return source;
}
