import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GARDEN_RADIUS, seededRandom } from '../../shared/garden.js';
import { groundHeight, reducedMotion, uniforms } from './shared.js';

const BLADES = 26000;

function Grass() {
  const ref = useRef();
  const wind = useMemo(() => ({ value: 0 }), []);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.32, 0.5, 0.06, 0.32, 0.5, 0.06, 0, 1, 0.22], 3));
    // Normals point up so blades take the same light as the lawn under them.
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    return g;
  }, []);
  const material = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uWind = wind;
      shader.uniforms.uGustAt = uniforms.uGustAt;
      shader.vertexShader = `uniform float uTime, uWind, uGustAt; varying float vTall;\n${shader.vertexShader}`.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vTall = position.y;
         vec2 root = instanceMatrix[3].xz;
         transformed.z += sin(uTime * 1.3 + root.x * .7 + root.y * .4) * .28 * position.y * position.y * uWind;
         // A passing gust lays the blades over toward +X, whichever way each one faces.
         float since = uTime - uGustAt - max(0., root.x + 11.) * .075;
         float gust = smoothstep(0., .35, since) * (1. - smoothstep(1.4, 3., since)) * (.8 + .2 * sin(uTime * 17. + root.y * 3.)) * uWind;
         vec3 push = vec3(.26, -.07, 0.) * gust * position.y * position.y;
         transformed += vec3(dot(instanceMatrix[0].xyz, push) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz),
                             dot(instanceMatrix[1].xyz, push) / dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz),
                             dot(instanceMatrix[2].xyz, push) / dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz));`,
      );
      shader.fragmentShader = `varying float vTall;\n${shader.fragmentShader}`
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(.62, 1.22, vTall);')
        // Keep both faces of a blade lit from above.
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    return m;
  }, [wind]);

  useLayoutEffect(() => {
    const random = seededRandom(5);
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    const tip = new THREE.Color('#a9ba72');
    for (let i = 0; i < BLADES; i++) {
      const a = random() * Math.PI * 2;
      const r = Math.pow(random(), 0.62) * 24;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const patch = 0.5 + 0.5 * Math.sin(x * 0.9 + Math.sin(z * 0.7) * 2);
      dummy.position.set(x, groundHeight(x, z) - 0.01, z);
      dummy.rotation.set(0, random() * Math.PI * 2, 0);
      dummy.scale.set(0.035 + random() * 0.025, (0.11 + random() * 0.17) * (0.7 + patch * 0.6), 0.3);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
      ref.current.setColorAt(i, c.set('#5f8a4a').lerp(tip, random() * 0.5 + patch * 0.25));
    }
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
  }, []);
  useFrame(() => { wind.value = reducedMotion.matches ? 0 : 1; });
  return <instancedMesh ref={ref} args={[geometry, material, BLADES]} receiveShadow raycast={() => null} frustumCulled={false} />;
}

const within = (p) => Math.hypot(p.x, p.z) <= GARDEN_RADIUS - 0.05;

export default function Ground({ planting, onPlant }) {
  const ring = useRef();
  const land = useMemo(() => {
    const g = new THREE.PlaneGeometry(170, 170, 130, 130).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, groundHeight(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => { if (!planting) ring.current.visible = false; }, [planting]);

  return (
    <>
      <mesh
        geometry={land}
        receiveShadow
        onPointerMove={(e) => {
          const { x, z } = e.point;
          ring.current.visible = planting && e.pointerType === 'mouse' && within(e.point);
          ring.current.position.set(x, groundHeight(x, z) + 0.1, z);
        }}
        onPointerOut={() => { ring.current.visible = false; }}
        onClick={(e) => {
          // A small delta means a click; anything more was the visitor turning the view.
          if (planting && e.delta <= 5 && within(e.point)) onPlant(e.point.x, e.point.z);
        }}
      >
        <meshLambertMaterial color="#6c8f51" />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} visible={false} raycast={() => null}>
        <ringGeometry args={[0.22, 0.27, 40]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.9} depthTest={false} toneMapped={false} />
      </mesh>
      <Grass />
    </>
  );
}
