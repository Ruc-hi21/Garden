import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { chirp } from '../sound.js';
import { CHANGEOVER, reducedMotion, TREE, uniforms } from './shared.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const ball = new THREE.SphereGeometry(1, 20, 14);
const cone = new THREE.ConeGeometry(1, 1, 8).rotateX(Math.PI / 2);
const matte = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...options });
const PLUMAGE = {
  adult: { coat: matte('#4d7fb5'), breast: matte('#eda873'), wing: matte('#365f92') },
  chick: { coat: matte('#9aa9b8'), breast: matte('#efe2c8'), wing: matte('#7f8fa0') },
};
const beak = matte('#e2a13a');
const eye = new THREE.MeshStandardMaterial({ color: '#17131c', roughness: 0.15 });
const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });

// Open wings, drawn flat and reaching out along +X. Front edge faces +Z.
const flat = (points) => {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  shape.splineThru(points.slice(1).map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ShapeGeometry(shape, 6).rotateX(Math.PI / 2);
};
const innerWing = flat([[0, 0.15], [0.2, 0.19], [0.4, 0.17], [0.41, -0.14], [0.2, -0.19], [0, -0.15], [0, 0.15]]);
const outerWing = flat([[0, 0.17], [0.22, 0.13], [0.5, -0.12], [0.36, -0.13], [0.27, -0.19], [0.17, -0.15], [0, -0.14], [0, 0.17]]);
const feathers = matte('#3f6da3', { side: THREE.DoubleSide });
const wingTips = matte('#29486f', { side: THREE.DoubleSide });

// The bird itself, facing +Z. Moving parts are handed back through `parts`.
function Model({ parts, chick }) {
  const part = (name) => (object) => { parts.current[name] = object; };
  const { coat, breast, wing } = PLUMAGE[chick ? 'chick' : 'adult'];
  return (
    <>
      <mesh castShadow geometry={ball} material={coat} scale={[0.2, 0.19, 0.27]} rotation-x={-0.25} />
      <mesh geometry={ball} material={breast} position={[0, 0.005, 0.07]} scale={[0.172, 0.17, 0.215]} />
      <mesh castShadow geometry={ball} material={wing} position={[0, 0.07, -0.36]} rotation-x={0.35} scale={[0.07, 0.02, 0.2]} />
      <group ref={part('folded')}>
        {[-1, 1].map((side) => (
          <mesh key={side} castShadow geometry={ball} material={wing} position={[side * 0.175, 0.03, -0.07]} rotation={[0.2, side * 0.12, 0]} scale={[0.05, 0.115, 0.23]} />
        ))}
      </group>
      {!chick && (
        <group ref={part('open')} position={[0, 0.1, 0.02]}>
          {[-1, 1].map((side) => (
            <group key={side} scale={[side, 1, 1]}>
              <group ref={part(side < 0 ? 'leftWing' : 'rightWing')} position={[0.1, 0, 0]}>
                <mesh castShadow geometry={innerWing} material={feathers} />
                <group ref={part(side < 0 ? 'leftTip' : 'rightTip')} position={[0.4, 0, 0]}>
                  <mesh castShadow geometry={outerWing} material={wingTips} />
                </group>
              </group>
            </group>
          ))}
        </group>
      )}
      <group ref={part('head')} position={[0, 0.2, 0.13]}>
        <mesh castShadow geometry={ball} material={coat} position={[0, 0.06, 0]} scale={0.145} />
        <mesh geometry={ball} material={breast} position={[0, 0.015, 0.052]} scale={[0.105, 0.095, 0.1]} />
        <group ref={part('eyes')} position={[0, 0.085, 0.1]}>
          {[-1, 1].map((side) => (
            <group key={side} position={[side * 0.088, 0, 0]}>
              <mesh geometry={ball} material={eye} scale={0.027} />
            </group>
          ))}
        </group>
        <group ref={part('glints')} position={[0, 0.085, 0.1]}>
          {[-1, 1].map((side) => (
            <mesh key={side} geometry={ball} material={glint} position={[side * 0.094, 0.011, 0.021]} scale={0.007} />
          ))}
        </group>
        <mesh geometry={cone} material={beak} position={[0, 0.052, 0.185]} scale={[0.034, 0.019, 0.1]} />
        <group ref={part('jaw')} position={[0, 0.036, 0.135]}>
          <mesh geometry={cone} material={beak} position={[0, 0, 0.04]} scale={[0.029, 0.012, 0.08]} />
        </group>
      </group>
    </>
  );
}

// Eyes shut, head sunk down and turned back toward the wing, the way birds roost.
function settleHead(p, asleep, look, tilt, t, id) {
  const blinking = (t * 0.31 + id * 0.37) % 1 < 0.03;
  const closed = asleep > 0.5 || blinking;
  p.eyes.scale.y = closed ? 0.1 : 1;
  p.glints.visible = !closed;
  p.head.position.y = 0.2 - asleep * 0.07;
  p.head.rotation.set(tilt + asleep * 0.5, look + asleep * (id % 2 ? 0.75 : -0.75), 0);
}
const breathing = (t, asleep, id) => Math.sin(t * lerp(2.8, 1.3, asleep) + id) * lerp(0.006, 0.014, asleep);

// Chicks never leave the nest: they beg and chirp by day and sleep at night.
export function Chick({ place, size, turn, id }) {
  const body = useRef();
  const parts = useRef({});
  const song = useRef({ start: -10, notes: 3, next: null });

  useFrame(() => {
    const now = uniforms.uTime.value;
    const t = reducedMotion.matches ? 0 : now;
    const n = uniforms.uNight.value;
    const asleep = smoothstep(n, 0.7, 1);
    const s = song.current;

    s.next ??= now + 1 + Math.random() * 5;
    if (now > s.next) {
      s.next = now + 2.5 + Math.random() * 6;
      if (n < 0.5) {
        s.start = now;
        s.notes = 2 + Math.floor(Math.random() * 3);
        chirp(s.notes, id);
      }
    }
    // The beak opens once for every note heard.
    const note = (now - s.start) / 0.16;
    const open = note < s.notes && !reducedMotion.matches ? Math.sin(Math.PI * (note % 1)) : 0;
    const reach = smoothstep(note, -0.5, 0.5) * (1 - smoothstep(note, s.notes, s.notes + 2)) * (t ? 1 : 0);

    const glance = Math.sin(Math.floor(t * 0.7 + id * 3.7) * 12.9 + id) * 0.6;
    const p = parts.current;
    s.look = lerp(s.look ?? 0, glance * (1 - asleep), 0.2);
    settleHead(p, asleep, s.look, -reach * 0.6, t, id);
    p.jaw.rotation.x = open * 1.1;
    body.current.position.y = place[1] + reach * 0.05 - asleep * 0.05;
    body.current.scale.setScalar(size * (1 + breathing(t, asleep, id)));
  });

  return (
    <group ref={body} position={place} scale={size} rotation-y={turn} dispose={null}>
      <Model parts={parts} chick />
    </group>
  );
}

const UP = new THREE.Vector3(0, 1, 0);
const sky = new THREE.Vector3();
const ahead = new THREE.Vector3();
const facing = new THREE.Matrix4();
const flightPose = new THREE.Quaternion();
const roll = new THREE.Quaternion();
const FORWARD = new THREE.Vector3(0, 0, 1);

// Adults circle the sky by day. Dusk brings each one home in turn, and dawn sends them up again.
// `home` is the bird's spot in its nest, measured from the foot of the tree.
export function Adult({ home, size, turn, index, id }) {
  const body = useRef();
  const parts = useRef({});
  const last = useRef({ night: 0, heading: 1 });
  const perch = useMemo(() => ({
    at: new THREE.Vector3(...home),
    // Birds come and go through the open space in front of the nest, clear of the leaves.
    doorway: new THREE.Vector3(...home).add(new THREE.Vector3(-0.5, 1, 3)),
    pose: new THREE.Quaternion().setFromAxisAngle(UP, turn),
  }), [home, turn]);

  const homeward = (n) => smoothstep(n, 0.04 + index * 0.07, 0.74 + index * 0.07);
  const place = (t, n, out) => {
    const a = t * 0.3 + index * 2.1;
    sky.set(
      -2 + Math.cos(a) * (7.4 - index * 0.8) - TREE[0],
      7.3 + index * 0.35 + Math.sin(t * 0.43 + index * 2) * 0.4,
      -6.5 + Math.sin(a) * (3.6 + index * 0.5) - TREE[2],
    );
    const s = homeward(n);
    const k = 1 - s;
    return out.copy(sky).multiplyScalar(k * k).addScaledVector(perch.doorway, 2 * k * s).addScaledVector(perch.at, s * s);
  };

  useFrame(() => {
    const t = reducedMotion.matches ? 0 : uniforms.uTime.value;
    const n = uniforms.uNight.value;
    const p = parts.current;
    const bird = body.current;
    const l = last.current;
    if (n !== l.night) l.heading = n > l.night ? 1 : -1;
    const changing = n > 0 && n < 1;
    l.night = n;

    const s = homeward(n);
    const landed = smoothstep(s, 0.94, 1);
    const asleep = smoothstep(n, 0.9, 1);

    // Face wherever the bird will be a moment from now.
    place(t, n, bird.position);
    const step = 0.06;
    place(t + step, clamp(n + (changing ? (l.heading * step) / CHANGEOVER : 0), 0, 1), ahead);
    if (ahead.distanceToSquared(bird.position) > 1e-7) {
      flightPose.setFromRotationMatrix(facing.lookAt(ahead, bird.position, UP));
      flightPose.multiply(roll.setFromAxisAngle(FORWARD, 0.28 * (1 - s))); // lean into the turn
    }
    bird.quaternion.copy(flightPose).slerp(perch.pose, landed);
    bird.position.y -= asleep * 0.05;
    bird.scale.setScalar(size * lerp(1.55, 1, smoothstep(s, 0.3, 1)) * (1 + breathing(t, asleep, id) * landed));

    // Bursts of flapping between glides; steady beats while coming or going.
    const effort = changing ? 1 : smoothstep(Math.sin(t * 0.75 + id * 2), -0.5, 0.2);
    const beat = t * 10.5 + id;
    const lift = 0.12 + Math.sin(beat) * 0.62 * effort;
    const bend = -0.12 + Math.sin(beat - 0.9) * 0.5 * effort;
    p.leftWing.rotation.z = p.rightWing.rotation.z = lift;
    p.leftTip.rotation.z = p.rightTip.rotation.z = bend;
    p.open.visible = landed < 1;
    p.open.scale.set(Math.max(0.01, 1 - landed), 1, 1);
    p.folded.visible = landed > 0.4;

    settleHead(p, asleep, 0, 0, t, id);
  });

  return (
    <group ref={body} dispose={null}>
      <Model parts={parts} />
    </group>
  );
}
