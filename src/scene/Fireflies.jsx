import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { groundHeight, uniforms } from './shared.js';

const COUNT = 260;

export default function Fireflies() {
  const ref = useRef();
  const height = useThree((s) => s.size.height * s.viewport.dpr);
  const geometry = useMemo(() => {
    const position = new Float32Array(COUNT * 3);
    const seed = new Float32Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1 + Math.sqrt(Math.random()) * 11;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 1;
      position.set([x, groundHeight(x, z) + 0.5 + Math.random() ** 1.6 * 3.6, z], i * 3);
      seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    return g;
  }, []);
  const args = useMemo(() => ({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { ...uniforms, uHeight: { value: 800 } },
    vertexShader: /* glsl */ `
      attribute vec4 seed; uniform float uTime, uNight, uHeight; varying float vGlow;
      void main() {
        vec3 p = position; vec4 s = seed * 6.283;
        float t = uTime * (.16 + seed.x * .16);
        p += vec3(sin(t * 1.7 + s.x) + sin(t * .9 + s.y), .45 * sin(t * 2.3 + s.z), cos(t * 1.3 + s.w) + sin(t * .7 + s.x)) * .75;
        // Real fireflies flash: a quick rise, a slower fade, then a dark pause.
        float beat = fract(uTime / (2.6 + seed.y * 3.2) + seed.z);
        float flash = smoothstep(0., .07, beat) * exp(-max(beat - .07, 0.) * 4.5);
        vGlow = (.05 + flash) * smoothstep(.6, 1., uNight);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = min(uHeight * .55 * (.6 + .4 * flash) / -mv.z, 90.);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vGlow;
      void main() {
        float r = length(gl_PointCoord - .5) * 2.;
        float core = exp(-r * r * 170.), halo = exp(-r * r * 12.) * .3 * (1. - smoothstep(.7, 1., r));
        gl_FragColor = vec4(mix(vec3(.72, .9, .22), vec3(1., 1., .72), core), (core + halo) * vGlow);
        #include <colorspace_fragment>
      }`,
  }), []);
  useFrame(() => {
    ref.current.material.uniforms.uHeight.value = height;
    ref.current.visible = uniforms.uNight.value > 0.55;
  });
  return (
    <points ref={ref} geometry={geometry} frustumCulled={false} raycast={() => null}>
      <shaderMaterial args={[args]} />
    </points>
  );
}
