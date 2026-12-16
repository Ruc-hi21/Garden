import { useEffect, useLayoutEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import Fireflies from './Fireflies.jsx';
import Flower, { FlowerLight } from './Flower.jsx';
import Ground from './Ground.jsx';
import { CHANGEOVER, reducedMotion, uniforms } from './shared.js';
import Sky from './Sky.jsx';
import Tree from './Tree.jsx';

function Clock({ night }) {
  const begun = useRef(false);
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1); // a hidden tab shouldn't make everything jump on return
    uniforms.uTime.value += dt;
    const n = uniforms.uNight;
    const goal = night ? 1 : 0;
    const step = begun.current && !reducedMotion.matches ? dt / CHANGEOVER : 1;
    n.value += THREE.MathUtils.clamp(goal - n.value, -step, step);
    begun.current = true;
    // The page's own colours follow the sky, so text stays readable through the changeover.
    const theme = n.value > 0.5 ? 'night' : 'day';
    if (document.documentElement.dataset.theme !== theme) document.documentElement.dataset.theme = theme;
  }, -1);
  return null;
}

// Starts the wind whenever a new set of flowers is being cleared.
function Gust({ leaving }) {
  useLayoutEffect(() => {
    if (leaving.length) uniforms.uGustAt.value = uniforms.uTime.value;
  }, [leaving]);
  return null;
}

// Narrow screens step back and turn toward the tree so the birds and flowers both fit.
function View() {
  const camera = useThree((s) => s.camera);
  const portrait = useThree((s) => s.size.width < s.size.height);
  useEffect(() => {
    camera.fov = portrait ? 62 : 50;
    camera.position.set(portrait ? 2.5 : 0.4, 2.9, portrait ? 14.5 : 11.6);
    camera.updateProjectionMatrix();
  }, [camera, portrait]);
  return (
    <OrbitControls
      makeDefault target={portrait ? [2.5, 2.7, 0] : [0.4, 2.7, 0]} enablePan={false} enableDamping dampingFactor={0.06} rotateSpeed={0.5}
      minDistance={4} maxDistance={17} minPolarAngle={0.7} maxPolarAngle={1.66}
    />
  );
}

export default function World({ night, flowers, leaving, sprouting, tool, onPlant, onDig }) {
  const digging = tool === 'dig';
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ near: 0.1, far: 400 }}
      gl={{ toneMapping: THREE.NeutralToneMapping }}
      role="img"
      aria-label="A 3D garden of white lilies and purple lisianthus. Drag to look around."
    >
      <Clock night={night} />
      <View />
      <Gust leaving={leaving} />
      <Sky />
      <FlowerLight />
      <Ground planting={!digging && tool !== 'look'} onPlant={onPlant} />
      <Tree />
      <Fireflies />
      {[...leaving, ...flowers].map((f, i) => (
        <Flower key={f.id} flower={f} growDelay={sprouting.get(f.id)} leaving={i < leaving.length} digging={digging} onDig={onDig} />
      ))}
    </Canvas>
  );
}
