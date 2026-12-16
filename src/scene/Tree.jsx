import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../shared/garden.js';
import { Adult, Chick } from './Bird.jsx';
import { paint, taperedTube } from './flowerGeometry.js';
import { groundHeight, TREE } from './shared.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { lerp } = THREE.MathUtils;

// Branches as [start radius, end radius, ...points]. Nests rest on the first two limbs.
const LIMBS = [
  [0.46, 0.2, [0, -0.3, 0], [0.12, 1.2, 0], [-0.1, 2.5, 0.1], [0.1, 3.7, 0]],
  [0.2, 0.07, [-0.04, 2.1, 0.08], [-0.8, 2.6, 0.6], [-1.7, 2.75, 1.1], [-2.7, 3.15, 1.4]],
  [0.18, 0.06, [0.1, 3.5, 0], [-0.5, 4.3, 0.5], [-1.1, 4.75, 0.9], [-1.9, 5.4, 1]],
  [0.18, 0.05, [0.1, 3.5, 0], [0.8, 4.4, -0.2], [1.3, 5.5, -0.3]],
  [0.17, 0.05, [0.05, 2.9, 0], [1, 3.5, 0.4], [2.1, 4.2, 0.7]],
  [0.14, 0.04, [0.1, 3.6, 0], [0, 4.8, -0.6], [-0.4, 6, -0.9]],
  [0.07, 0.03, [-1.7, 2.75, 1.1], [-1.9, 2.95, 1.7], [-2.1, 3.3, 2]],
  [0.06, 0.03, [-1.1, 4.75, 0.9], [-0.9, 4.95, 1.5], [-0.7, 5.5, 1.8]],
];
const NESTS = [
  {
    at: [-1.78, 2.98, 1.28], size: 1.5,
    adults: [{ place: [0.2, 0.12, -0.08], size: 0.92, turn: -0.45 }],
    chicks: [
      { place: [-0.22, 0.1, 0.06], size: 0.66, turn: 0.45 },
      { place: [0.03, 0.08, 0.24], size: 0.6, turn: 0.05 },
    ],
  },
  {
    at: [-1.05, 4.98, 1.08], size: 1.35,
    adults: [
      { place: [-0.2, 0.12, -0.06], size: 0.82, turn: 0.4 },
      { place: [0.2, 0.12, -0.08], size: 0.82, turn: -0.4 },
    ],
    chicks: [
      { place: [-0.13, 0.08, 0.24], size: 0.6, turn: 0.2 },
      { place: [0.16, 0.08, 0.23], size: 0.62, turn: -0.25 },
    ],
  },
];
// Adults move through the whole garden, so their spots are measured from the tree, not the nest.
const ADULTS = NESTS.flatMap(({ at, size, adults }) =>
  adults.map((bird) => ({ home: bird.place.map((v, i) => at[i] + v * size), size: bird.size * size, turn: bird.turn })),
);
// Leaf clusters as [x, y, z, radius].
const CLUSTERS = [
  [0.1, 5.6, -0.4, 1.9], [1.6, 5.4, -0.2, 1.5], [2.2, 4.4, 0.5, 1.2], [-0.5, 6.5, -0.7, 1.5],
  [-2.1, 5.8, 0.7, 1.15], [-2.9, 3.4, 1.2, 0.75], [0.9, 6.5, -0.4, 1.4], [0.6, 4.4, -1.2, 1.2],
];
const LEAVES = 4200;
const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });

// Keeps a clearing so the nests stay in view.
const hidesNest = (p) =>
  NESTS.some(({ at }) => Math.hypot(p.x - at[0], p.y - at[1] - 0.3) < 1.1 && p.z > at[2] - 0.7);

function Foliage() {
  const ref = useRef();
  const shape = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.5, 0.5, 0.12, 0, 0.45, 0, -0.5, 0.5, 0.12, 0, 1.15, 0.05], 3));
    g.setIndex([0, 1, 2, 2, 1, 4, 0, 2, 3, 3, 2, 4]);
    g.computeVertexNormals();
    return g;
  }, []);
  useLayoutEffect(() => {
    const random = seededRandom(17);
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    const light = new THREE.Color('#a5bd6b');
    const d = V();
    for (let i = 0; i < LEAVES; i++) {
      do {
        const [x, y, z, r] = CLUSTERS[Math.floor(random() * CLUSTERS.length)];
        d.setFromSphericalCoords(r * Math.cbrt(0.2 + random() * 0.8), Math.acos(2 * random() - 1), random() * 6.283);
        d.y *= 0.72;
        dummy.position.set(x, y, z).add(d);
      } while (hidesNest(dummy.position));
      dummy.rotation.set(random() * 6.283, random() * 6.283, random() * 6.283);
      dummy.scale.setScalar(0.16 + random() * 0.13);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
      ref.current.setColorAt(i, c.set('#4f7d4a').lerp(light, random() * 0.7));
    }
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[shape, undefined, LEAVES]} castShadow receiveShadow frustumCulled={false}>
      <meshLambertMaterial side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

// A bowl of mud with a few hundred twigs woven around it.
function nestGeometry(seed) {
  const random = seededRandom(seed);
  const straw = ['#8d6b47', '#a98860', '#6f5236', '#c2a577', '#7d6a4c'];
  const parts = [
    paint(new THREE.SphereGeometry(0.5, 20, 8, 0, 6.283, Math.PI / 2, Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.04, 0), '#5b4330'),
    paint(new THREE.CircleGeometry(0.46, 20).rotateX(-Math.PI / 2).translate(0, -0.03, 0), '#6b5139'),
  ];
  const along = new THREE.Quaternion();
  for (let i = 0; i < 230; i++) {
    const a = random() * 6.283;
    const level = random();
    const r = lerp(0.36, 0.56, level) + (random() - 0.5) * 0.09;
    const twig = new THREE.CylinderGeometry(0.009, 0.013, 0.3 + random() * 0.36, 4);
    along.setFromUnitVectors(V(0, 1, 0), V(-Math.sin(a), (random() - 0.5) * 0.5, Math.cos(a)).normalize());
    twig.applyQuaternion(along);
    twig.translate(Math.cos(a) * r, lerp(-0.2, 0.15, level) + (random() - 0.5) * 0.06, Math.sin(a) * r);
    parts.push(paint(twig, straw[Math.floor(random() * straw.length)]));
  }
  return mergeGeometries(parts);
}

export default function Tree() {
  const trunk = useMemo(() => mergeGeometries(
    LIMBS.map(([r0, r1, ...points]) => paint(taperedTube(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), 20, r0, r1, 10), '#7a6350')),
  ), []);
  const nests = useMemo(() => NESTS.map((_, i) => nestGeometry(i + 3)), []);
  return (
    <group position={[TREE[0], groundHeight(TREE[0], TREE[2]), TREE[2]]}>
      <mesh geometry={trunk} material={wood} castShadow receiveShadow />
      <Foliage />
      {NESTS.map((nest, i) => (
        <group key={i} position={nest.at} scale={nest.size}>
          <mesh geometry={nests[i]} material={wood} castShadow receiveShadow />
          {nest.chicks.map((chick, j) => <Chick key={j} id={i * 2 + j + 1} {...chick} />)}
        </group>
      ))}
      {ADULTS.map((bird, i) => <Adult key={i} index={i} id={i + 5} {...bird} />)}
    </group>
  );
}
