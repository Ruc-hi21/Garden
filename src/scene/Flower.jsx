import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { growFlower, SPECIES } from './flowerGeometry.js';
import { groundHeight, gustDelay, reducedMotion, uniforms } from './shared.js';

const { lerp, smoothstep } = THREE.MathUtils;
const solid = (options) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, ...options });

// Petals glow a little on their own: sunlit through in the day, moonlit at night.
const petalMaterial = { lily: solid({ roughness: 0.5 }), lisianthus: solid({ roughness: 0.55 }) };
const glow = {
  lily: { day: new THREE.Color('#fff3d6'), night: new THREE.Color('#8ea6f0'), dayPower: 0.13, nightPower: 0.2 },
  lisianthus: { day: new THREE.Color('#8a3fd0'), night: new THREE.Color('#7a3fc0'), dayPower: 0.1, nightPower: 0.09 },
};
const greenMaterial = solid({ roughness: 0.75 });
const hitShape = new THREE.SphereGeometry(1, 10, 8);

export function FlowerLight() {
  useFrame(() => {
    const n = uniforms.uNight.value;
    for (const kind in glow) {
      const g = glow[kind];
      petalMaterial[kind].emissive.lerpColors(g.day, g.night, n);
      petalMaterial[kind].emissiveIntensity = lerp(g.dayPower, g.nightPower, n);
    }
  });
  return null;
}

const TRIP = 7; // seconds a petal spends away from its flower
const STAGGER = 0.16;
const turn = new THREE.Matrix4();
const shift = new THREE.Matrix4();
const tumble = new THREE.Matrix4();
const matrix = new THREE.Matrix4();
const axis = new THREE.Vector3();

// Petals lift off, orbit the bloom once while tumbling, and settle exactly where they began.
function posePetal(target, petal, i, progress) {
  const eased = progress * progress * (3 - 2 * progress);
  const away = Math.sin(Math.PI * progress) ** 2;
  turn.makeRotationY(-petal.angle - eased * Math.PI * 2);
  target.copy(turn);
  if (away > 0.0001) {
    shift.makeTranslation(0.5 + away * (0.75 + (i % 3) * 0.3), 0.6 + away * (0.5 + ((i * 7) % 5) * 0.28), 0);
    axis.set(Math.sin(i * 2.1), 0.4, Math.cos(i * 1.7)).normalize();
    tumble.makeRotationAxis(axis, eased * Math.PI * 2);
    target.multiply(shift).multiply(tumble).multiply(shift.makeTranslation(-0.5, -0.6, 0));
  }
  return target.multiply(petal.pose);
}

const bow = new THREE.Matrix4();
const centre = new THREE.Vector3();
const spin = new THREE.Quaternion();
const size3 = new THREE.Vector3();
const stemBow = (since) => -1.25 * smoothstep(since, 0, 1.1); // radians, leaning downwind

// The gust tears a petal off the bowing stem and carries it away downwind, tumbling.
function blowPetal(target, i, since, bloom, petal) {
  const tornAt = 0.25 + ((i * 7) % 11) * 0.075;
  const t = Math.max(0, since - tornAt);
  posePetal(target, petal, i, 0).premultiply(bloom.matrix).premultiply(bow.makeRotationZ(stemBow(Math.min(since, tornAt))));
  if (t === 0) return target;
  centre.set(0.5, 0.6, 0).applyMatrix4(target);
  target.premultiply(shift.makeTranslation(-centre.x, -centre.y, -centre.z));
  axis.set(Math.sin(i * 2.1), Math.cos(i * 1.3), Math.sin(i * 0.7 + 1)).normalize();
  spin.setFromAxisAngle(axis, t * (3 + (i % 4)));
  centre.x += 1.6 * t + 2.6 * t * t;
  centre.y += 1.1 * t + Math.sin(t * 2.6 + i) * 0.5 * Math.min(1, t);
  centre.z += Math.sin(t * 1.9 + i * 1.7) * 0.9 * Math.min(1, t);
  return target.premultiply(tumble.compose(centre, spin, size3.setScalar(1 - smoothstep(t, 2, 3.2))));
}

// growDelay: seconds to wait before sprouting; undefined for flowers already grown.
// leaving: the gust is taking this one.
export default function Flower({ flower, growDelay, leaving, digging, onDig }) {
  const { kind, size, seed, x, z } = flower;
  const species = SPECIES[kind];
  const { stem, blooms } = useMemo(() => growFlower({ kind, size, seed }), [kind, size, seed]);
  const perBloom = species.layout.length;

  const group = useRef();
  const petals = useRef();
  const centres = useRef();
  const stalk = useRef();
  const state = useRef({ born: growDelay === undefined ? -100 : null, left: null, next: null });

  const drawPetals = (since) => {
    blooms.forEach((bloom, b) =>
      species.layout.forEach((petal, i) => {
        const progress = since === null ? 0 : THREE.MathUtils.clamp((since - i * STAGGER - b * 0.5) / TRIP, 0, 1);
        posePetal(matrix, petal, i, progress).premultiply(bloom.matrix);
        petals.current.setMatrixAt(b * perBloom + i, matrix);
      }),
    );
    petals.current.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => {
    drawPetals(null);
    blooms.forEach((bloom, b) => centres.current.setMatrixAt(b, bloom.matrix));
    centres.current.instanceMatrix.needsUpdate = true;
  }, [blooms]);
  useEffect(() => () => stem.dispose(), [stem]);

  useFrame(() => {
    const t = uniforms.uTime.value;
    const s = state.current;
    const still = reducedMotion.matches;

    s.born ??= t + growDelay;
    s.next ??= t + 8 + Math.random() * 45;
    const age = still ? 1 : THREE.MathUtils.clamp((t - s.born) / 1.5, 0, 1);
    const k = age - 1;
    group.current.scale.setScalar(Math.max(0.001, 1 + 2.4 * k ** 3 + 1.4 * k ** 2)); // springs slightly past full size

    if (!still) {
      const sway = size === 'towering' ? 0.018 : 0.04;
      group.current.rotation.z = Math.sin(t * 0.8 + x * 0.6) * sway;
      group.current.rotation.x = Math.sin(t * 0.63 + z * 0.5 + 2) * sway * 0.7;
      if (s.left === null && t > s.next) s.left = t;
    }
    if (leaving) {
      const since = Math.max(0, t - uniforms.uGustAt.value - gustDelay(x));
      blooms.forEach((bloom, b) =>
        species.layout.forEach((petal, i) => {
          petals.current.setMatrixAt(b * perBloom + i, blowPetal(matrix, b * perBloom + i, since, bloom, petal));
        }),
      );
      petals.current.instanceMatrix.needsUpdate = true;
      // The bare stem bows to the ground and is gone.
      for (const part of [stalk.current, centres.current]) {
        part.rotation.z = stemBow(since);
        part.scale.setScalar(Math.max(0.001, 1 - smoothstep(since, 0.9, 2)));
      }
      return;
    }
    if (s.left !== null) {
      const since = t - s.left;
      if (since > TRIP + perBloom * STAGGER + blooms.length * 0.5) {
        s.left = null;
        s.next = t + 18 + Math.random() * 40;
      }
      drawPetals(s.left === null ? null : since);
    }
  });

  const touch = (e) => {
    if (leaving || e.delta > 5) return; // the visitor was turning the view
    e.stopPropagation();
    if (digging) onDig(flower);
    else state.current.left ??= uniforms.uTime.value;
  };

  return (
    <group ref={group} position={[x, groundHeight(x, z) - 0.02, z]} dispose={null}>
      <mesh ref={stalk} geometry={stem} material={greenMaterial} castShadow receiveShadow />
      <instancedMesh ref={petals} args={[species.petal, petalMaterial[kind], blooms.length * perBloom]} castShadow receiveShadow frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={centres} args={[species.centre, greenMaterial, blooms.length]} frustumCulled={false} raycast={() => null} />
      {blooms.map((bloom, i) => (
        <mesh
          key={i}
          visible={false}
          geometry={hitShape}
          position={bloom.centre}
          scale={Math.max(0.3, bloom.scale * 0.95)}
          onClick={touch}
          onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
          onPointerOut={() => { document.body.style.cursor = ''; }}
        />
      ))}
    </group>
  );
}
