import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { reducedMotion, uniforms } from './shared.js';

const ball = new THREE.SphereGeometry(1, 20, 14);
const cone = new THREE.ConeGeometry(1, 1, 8).rotateX(Math.PI / 2);
const matte = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
const PLUMAGE = {
  adult: { coat: matte('#4d7fb5'), breast: matte('#eda873'), wing: matte('#365f92') },
  chick: { coat: matte('#9aa9b8'), breast: matte('#efe2c8'), wing: matte('#7f8fa0') },
};
const beak = matte('#e2a13a');
const eye = new THREE.MeshStandardMaterial({ color: '#17131c', roughness: 0.15 });
const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });

// Looks about and sings by day; tucks down with closed eyes at night. Faces +Z.
export default function Bird({ place, size, turn, chick, id }) {
  const body = useRef();
  const head = useRef();
  const jaw = useRef();
  const eyes = useRef();
  const { coat, breast, wing } = PLUMAGE[chick ? 'chick' : 'adult'];

  useFrame(() => {
    const t = reducedMotion.matches ? 0 : uniforms.uTime.value;
    const asleep = THREE.MathUtils.smoothstep(uniforms.uNight.value, 0.3, 0.9);
    const awake = 1 - asleep;
    // Quick glances held for a moment, the way small birds look around.
    const glance = Math.floor(t * 0.7 + id * 3.7);
    const target = Math.sin(glance * 12.9 + id) * 0.6 * awake;
    const singing = Math.max(0, Math.sin(t * 0.55 + id * 2.3) - 0.45) * awake;
    head.current.rotation.set(
      asleep * 0.55 - singing * (chick ? 0.9 : 0.35),
      head.current.rotation.y + (target - head.current.rotation.y) * 0.2,
      Math.sin(glance * 4.1) * 0.16 * awake,
    );
    jaw.current.rotation.x = singing * (0.5 + 0.5 * Math.sin(t * 19)) * 1.1;
    const blinking = (t * 0.31 + id * 0.37) % 1 < 0.03;
    eyes.current.scale.y = asleep > 0.5 || blinking ? 0.12 : 1;
    body.current.position.y = place[1] - asleep * 0.06 + Math.sin(t * (asleep > 0.5 ? 1.2 : 2.6) + id) * 0.006;
  });

  return (
    <group ref={body} position={place} scale={size} rotation-y={turn} dispose={null}>
      <mesh castShadow geometry={ball} material={coat} scale={[0.2, 0.19, 0.27]} rotation-x={-0.25} />
      <mesh geometry={ball} material={breast} position={[0, 0.005, 0.07]} scale={[0.172, 0.17, 0.215]} />
      <mesh castShadow geometry={ball} material={wing} position={[0, 0.07, -0.36]} rotation-x={0.35} scale={[0.07, 0.02, 0.2]} />
      {[-1, 1].map((side) => (
        <mesh key={side} castShadow geometry={ball} material={wing} position={[side * 0.175, 0.03, -0.07]} rotation={[0.2, side * 0.12, 0]} scale={[0.05, 0.115, 0.23]} />
      ))}
      <group ref={head} position={[0, 0.2, 0.13]}>
        <mesh castShadow geometry={ball} material={coat} position={[0, 0.06, 0]} scale={0.145} />
        <mesh geometry={ball} material={breast} position={[0, 0.015, 0.052]} scale={[0.105, 0.095, 0.1]} />
        <group ref={eyes} position={[0, 0.085, 0.1]}>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.088, 0, 0]}>
              <mesh geometry={ball} material={eye} scale={0.027} />
              <mesh geometry={ball} material={glint} position={[side * 0.006, 0.011, 0.021]} scale={0.007} />
            </group>
          ))}
        </group>
        <mesh geometry={cone} material={beak} position={[0, 0.052, 0.185]} scale={[0.034, 0.019, 0.1]} />
        <group ref={jaw} position={[0, 0.036, 0.135]}>
          <mesh geometry={cone} material={beak} position={[0, 0, 0.04]} scale={[0.029, 0.012, 0.08]} />
        </group>
      </group>
    </group>
  );
}
