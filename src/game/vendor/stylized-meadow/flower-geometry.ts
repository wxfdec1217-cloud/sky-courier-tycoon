import {
  BufferAttribute,
  Vector3,
  type BufferGeometry,
  type Mesh,
  type Object3D,
} from "three";

export type FlowerGeometryResult = {
  geometry: BufferGeometry | undefined;
  // Height of the tallest flower with the base at y=0, for the wind bend.
  height: number;
};

// Atlas quadrants in three.js UV space (textures loaded with the default
// flipY=true, so v=1 is the TOP row of the source image). The layout must
// match flowers-alpha.png / flowers-color.png:
//   image top-left     = stem/root (solid white alpha, green color)
//   image top-right    = petal shape/color variant 0
//   image bottom-left  = petal shape/color variant 1
//   image bottom-right = petal shape/color variant 2
const STEM_UV: [number, number] = [0.25, 0.75];
const STEM_CELL: [number, number] = [0.0, 0.5];
const PETAL_QUADRANTS: ReadonlyArray<{ u0: number; v0: number }> = [
  { u0: 0.5, v0: 0.5 }, // image top-right
  { u0: 0.0, v0: 0.0 }, // image bottom-left
  { u0: 0.5, v0: 0.0 }, // image bottom-right
];
// The head cards are pentagons, and a pentagon only covers ~76% of its own
// bounding box — mapping that box exactly onto the atlas cell clips any petal
// that reaches toward the cell edges. Instead each card's UV window is this
// factor LARGER than the cell, which shrinks the drawn silhouette until it
// fits inside the pentagon. The window then extends past the cell into the
// neighbours (the root cell is solid white!), so the material clamps samples
// to the cell rect carried in the aCell attribute and masks everything
// outside it to transparent.
const CARD_UV_OVERSCAN = 1.3;

// A cap triangle must be roughly horizontal AND non-trivially large. The area
// test keeps the tiny horizontal end-caps of the stem cylinders classified as
// stem — without it the stem tips would join a petal cluster and render as
// small petal-coloured dots at the ground and under the flower heads.
const CAP_NORMAL_MIN_Y = 0.6;
const CAP_MIN_AREA = 1e-3;
// Cap triangles whose XZ centroids are closer than this belong to the same
// flower head. Heads in the source model are ~0.28 wide and ~0.5+ apart.
const CLUSTER_RADIUS = 0.25;

// Prepares the flowers GLB for the atlas materials. The source model is three
// stems, each topped by a flat pentagon card that the alpha map cuts into a
// petal silhouette. The export carries its transform on the NODE (including a
// negative scale that flips the authored down-normals to world up), and its
// UVs are an auto-unwrap that ignores the atlas — so instead of asking the
// artist for a manual unwrap, this:
//  1. bakes the node's world matrix into the geometry (real size, normals up),
//  2. classifies triangles into petal caps vs stems by face orientation,
//  3. clusters cap triangles into flower heads by XZ proximity,
//  4. planar-projects each head from above into its own atlas quadrant and
//     pins every stem vertex to the solid root cell.
// It also bakes one per-vertex vec4 attribute, aCellBase, the material needs
// (one attribute, not two: WebGPU allows only 8 vertex buffers per pipeline
// and the instanced wind attributes already use some of them):
//  - .xy — the atlas cell (min corner) this vertex samples, so the shader can
//    mask the oversized card UV window to its own cell (see CARD_UV_OVERSCAN);
//  - .zw — the XZ of this vertex's own flower's stem base. The model is a
//    CLUSTER of three flowers, so scaling the whole instance about its origin
//    slides each flower's root sideways across the ground — the material
//    instead scales every vertex about its flower's base so roots stay
//    planted and flowers grow in place.
export function prepareFlowerGeometry(scene: Object3D): FlowerGeometryResult {
  let mesh: Mesh | undefined;
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!mesh && (o as Mesh).isMesh) mesh = o as Mesh;
  });
  if (!mesh) return { geometry: undefined, height: 1 };

  // Non-indexed copy so cap and stem triangles never share vertices — each
  // triangle owns its UVs, which is what lets us assign them per-class. (Also
  // leaves the useGLTF-cached source geometry untouched.)
  const geometry = mesh.geometry.index
    ? mesh.geometry.toNonIndexed()
    : mesh.geometry.clone();
  geometry.applyMatrix4(mesh.matrixWorld);

  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  geometry.translate(0, -box.min.y, 0);
  const height = box.max.y - box.min.y;

  const pos = geometry.getAttribute("position") as BufferAttribute;
  const triCount = pos.count / 3;

  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const ab = new Vector3();
  const ac = new Vector3();
  const n = new Vector3();

  // --- Classify triangles and cluster the cap ones into flower heads ---
  type Cluster = { x: number; z: number; count: number; tris: number[] };
  const clusters: Cluster[] = [];
  for (let t = 0; t < triCount; t++) {
    a.fromBufferAttribute(pos, t * 3);
    b.fromBufferAttribute(pos, t * 3 + 1);
    c.fromBufferAttribute(pos, t * 3 + 2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    n.crossVectors(ab, ac);
    const area = n.length() / 2;
    if (area < CAP_MIN_AREA) continue;
    n.divideScalar(area * 2);
    if (Math.abs(n.y) < CAP_NORMAL_MIN_Y) continue;

    const cx = (a.x + b.x + c.x) / 3;
    const cz = (a.z + b.z + c.z) / 3;
    let target = clusters.find(
      (cl) => Math.hypot(cl.x / cl.count - cx, cl.z / cl.count - cz) < CLUSTER_RADIUS
    );
    if (!target) {
      target = { x: 0, z: 0, count: 0, tris: [] };
      clusters.push(target);
    }
    target.x += cx;
    target.z += cz;
    target.count++;
    target.tris.push(t);
  }
  // Deterministic variant assignment regardless of triangle order.
  clusters.sort((p, q) => p.x / p.count - q.x / q.count);

  // --- Rewrite UVs: stems to the root cell, each head to its quadrant ---
  const uv = new Float32Array(pos.count * 2);
  const cellBase = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = STEM_UV[0];
    uv[i * 2 + 1] = STEM_UV[1];
    cellBase[i * 4] = STEM_CELL[0];
    cellBase[i * 4 + 1] = STEM_CELL[1];
  }
  clusters.forEach((cluster, index) => {
    const quad = PETAL_QUADRANTS[index % PETAL_QUADRANTS.length];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const t of cluster.tris) {
      for (let k = 0; k < 3; k++) {
        const x = pos.getX(t * 3 + k);
        const z = pos.getZ(t * 3 + k);
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
      }
    }
    // Project from above through a SQUARE window (the larger XZ span, centred)
    // so a non-square head samples the quadrant without stretching the shape.
    const ext = Math.max(maxX - minX, maxZ - minZ) || 1;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const span = 0.5 * CARD_UV_OVERSCAN;
    for (const t of cluster.tris) {
      for (let k = 0; k < 3; k++) {
        const i = t * 3 + k;
        const nx = (pos.getX(i) - cx) / ext;
        const nz = (pos.getZ(i) - cz) / ext;
        uv[i * 2] = quad.u0 + 0.25 + nx * span;
        uv[i * 2 + 1] = quad.v0 + 0.25 + nz * span;
        cellBase[i * 4] = quad.u0;
        cellBase[i * 4 + 1] = quad.v0;
      }
    }
  });
  geometry.setAttribute("uv", new BufferAttribute(uv, 2));

  // --- Per-vertex flower base (aCellBase.zw) for rooted scaling ---
  // Every vertex joins the nearest head cluster in XZ (heads sit ~0.5+ apart
  // and stems lean well under that), and each cluster's base is the XZ
  // centroid of its lowest vertices — the point of the stem that touches the
  // ground and must not move when the flower is scaled.
  if (clusters.length > 0) {
    const centroids = clusters.map((cl) => ({
      x: cl.x / cl.count,
      z: cl.z / cl.count,
    }));
    const nearest = new Uint8Array(pos.count);
    const lowest = clusters.map(() => ({ minY: Infinity, x: 0, z: 0, n: 0 }));
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      let best = 0;
      let bestDist = Infinity;
      for (let cIdx = 0; cIdx < centroids.length; cIdx++) {
        const d = Math.hypot(centroids[cIdx].x - x, centroids[cIdx].z - z);
        if (d < bestDist) {
          bestDist = d;
          best = cIdx;
        }
      }
      nearest[i] = best;
      lowest[best].minY = Math.min(lowest[best].minY, pos.getY(i));
    }
    const BASE_BAND = 0.05 * height;
    for (let i = 0; i < pos.count; i++) {
      const lo = lowest[nearest[i]];
      if (pos.getY(i) <= lo.minY + BASE_BAND) {
        lo.x += pos.getX(i);
        lo.z += pos.getZ(i);
        lo.n++;
      }
    }
    for (let i = 0; i < pos.count; i++) {
      const lo = lowest[nearest[i]];
      cellBase[i * 4 + 2] = lo.n > 0 ? lo.x / lo.n : centroids[nearest[i]].x;
      cellBase[i * 4 + 3] = lo.n > 0 ? lo.z / lo.n : centroids[nearest[i]].z;
    }
  }
  geometry.setAttribute("aCellBase", new BufferAttribute(cellBase, 4));

  return { geometry, height };
}
