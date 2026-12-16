import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { moonPhase } from '../moonPhase.js';
import { seededRandom } from '../../shared/garden.js';
import { uniforms } from './shared.js';

const { lerp, smoothstep, degToRad } = THREE.MathUtils;

const heading = (azimuth, elevation, out) =>
  out.setFromSphericalCoords(1, degToRad(90 - elevation), degToRad(180 - azimuth));
const sunDir = { value: new THREE.Vector3() };
const moonDir = { value: new THREE.Vector3() };

const HORIZON = { day: new THREE.Color('#e6eee2'), night: new THREE.Color('#1d2a50') };

const noise = /* glsl */ `
  float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.; a *= .5; } return s; }`;

function Dome() {
  const args = useMemo(() => ({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { ...uniforms, sunDir, moonDir, horizonDay: { value: HORIZON.day }, horizonNight: { value: HORIZON.night } },
    vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uNight; uniform vec3 sunDir, moonDir, horizonDay, horizonNight; varying vec3 vDir;
      ${noise}
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.);
        vec3 day = mix(horizonDay, vec3(.36, .62, .80), smoothstep(.0, .28, h));
        day = mix(day, vec3(.12, .34, .60), smoothstep(.22, 1., h));
        vec3 night = mix(horizonNight, vec3(.006, .011, .045), smoothstep(.0, .5, h));

        // Thin, slow day clouds
        vec3 p = vec3(d.xz / (h + .28) * 1.5, uTime * .012); p.x += uTime * .01;
        float cloud = smoothstep(.48, .82, fbm(p)) * smoothstep(.03, .22, h);
        day = mix(day, vec3(.96, .95, .91), cloud * .62);

        // The Milky Way: a patchy band of unresolved stars
        float band = dot(d, normalize(vec3(.62, .45, .64)));
        float milky = exp(-band * band * 26.) * smoothstep(.25, .8, fbm(d * 5.5)) * smoothstep(.02, .35, h);
        night += vec3(.16, .18, .30) * milky * .34;

        // Sun: a soft, pale disc you can look at. The glow fades well before it dazzles.
        float s = max(dot(d, sunDir), 0.);
        day += vec3(1., .80, .46) * (pow(s, 12.) * .16 + pow(s, 90.) * .26);
        day = mix(day, vec3(1., .955, .80), smoothstep(.99785, .99855, s) * (1. - uNight));

        // Dusk warmth while the two change places
        float dusk = 4. * uNight * (1. - uNight);
        vec3 c = mix(day, night, smoothstep(.1, .95, uNight));
        c += vec3(.75, .26, .16) * dusk * exp(-h * 7.) * .4;

        float m = max(dot(d, moonDir), 0.);
        c += vec3(.42, .52, .85) * uNight * (pow(m, 22.) * .07 + pow(m, 260.) * .16);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }), []);
  return (
    <mesh renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[150, 48, 32]} />
      <shaderMaterial args={[args]} />
    </mesh>
  );
}

function Stars() {
  const ref = useRef();
  const dpr = useThree((s) => s.viewport.dpr);
  const geometry = useMemo(() => {
    const random = seededRandom(88);
    const n = 5200;
    const position = new Float32Array(n * 3);
    const star = new Float32Array(n * 2);
    const color = new Float32Array(n * 3);
    const tints = ['#aabfff', '#dfe6ff', '#ffffff', '#fff4e2', '#ffd9ac', '#ffbf90'].map((c) => new THREE.Color(c));
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.setFromSphericalCoords(140, Math.acos(2 * random() - 1), random() * Math.PI * 2).toArray(position, i * 3);
      // Real skies hold a handful of bright stars and thousands of faint ones.
      star[i * 2] = Math.min(1, 0.1 * Math.pow(random() + 0.004, -0.48));
      star[i * 2 + 1] = random() * 100;
      tints[Math.floor(random() ** 1.3 * tints.length)].toArray(color, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('star', new THREE.BufferAttribute(star, 2));
    g.setAttribute('tint', new THREE.BufferAttribute(color, 3));
    return g;
  }, []);
  const args = useMemo(() => ({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { ...uniforms, uDpr: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec2 star; attribute vec3 tint; uniform float uTime, uNight, uDpr; varying vec3 vColor; varying float vBright;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.);
        float h = normalize(w.xyz).y;
        // Thicker air near the horizon: dimmer stars, stronger twinkle.
        float twinkle = 1. + sin(uTime * (2. + fract(star.y) * 4.) + star.y * 9.) * mix(.5, .12, smoothstep(0., .6, h));
        vBright = star.x * twinkle * smoothstep(.01, .3, h) * smoothstep(.55, 1., uNight);
        vColor = tint;
        gl_PointSize = uDpr * mix(1.7, 6.5, star.x);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vBright;
      void main() {
        float r = length(gl_PointCoord - .5) * 2.;
        float a = exp(-r * r * 5.) * (1. - smoothstep(.8, 1., r));
        gl_FragColor = vec4(vColor, a * min(vBright * 2.6, 1.));
      }`,
  }), []);
  // The whole sky wheels around a tilted pole, as it does over a real night.
  const pole = useMemo(() => new THREE.Vector3(0.1, 0.5, -0.85).normalize(), []);
  useFrame(() => {
    ref.current.quaternion.setFromAxisAngle(pole, uniforms.uTime.value * 0.0016);
    ref.current.material.uniforms.uDpr.value = dpr;
    ref.current.visible = uniforms.uNight.value > 0.5;
  });
  return (
    <points ref={ref} geometry={geometry} renderOrder={-9} frustumCulled={false} raycast={() => null}>
      <shaderMaterial args={[args]} />
    </points>
  );
}

function Moon() {
  const ref = useRef();
  const args = useMemo(() => {
    const a = moonPhase().cycle * Math.PI * 2;
    return {
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: { ...uniforms, uLight: { value: new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)) } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
        uniform float uNight; uniform vec3 uLight; varying vec2 vUv;
        ${noise}
        void main() {
          float r = length(vUv);
          float disc = 1. - smoothstep(.975, 1., r);
          if (disc <= 0.) discard;
          vec3 n = vec3(vUv, sqrt(max(0., 1. - r * r)));
          float seas = smoothstep(.44, .62, fbm(n * 1.9 + 3.1));
          float craters = smoothstep(.66, .74, noise(n * 11.)) * .14;
          vec3 ground = mix(vec3(.93, .91, .85), vec3(.46, .48, .52), seas * .75) * (.82 + fbm(n * 9.) * .32) + craters;
          float lit = smoothstep(-.04, .22, dot(n, uLight));
          // The unlit side still catches a little light reflected from Earth.
          vec3 earthshine = vec3(.035, .045, .085) * (.6 + ground);
          gl_FragColor = vec4(mix(earthshine, ground, lit), disc * smoothstep(.15, .6, uNight));
          #include <colorspace_fragment>
        }`,
    };
  }, []);
  useFrame(({ camera }) => {
    ref.current.position.copy(moonDir.value).multiplyScalar(130);
    ref.current.lookAt(camera.position);
    ref.current.visible = uniforms.uNight.value > 0.1;
  });
  return (
    <mesh ref={ref} renderOrder={-8} raycast={() => null}>
      <planeGeometry args={[11.5, 11.5]} />
      <shaderMaterial args={[args]} />
    </mesh>
  );
}

// Moves the sun and moon and relights everything to match.
export default function Sky() {
  const light = useRef();
  const hemi = useRef();
  const colors = useMemo(() => ({
    sun: new THREE.Color('#fff0d2'), moon: new THREE.Color('#a9bfff'),
    skyDay: new THREE.Color('#e4f0ff'), skyNight: new THREE.Color('#6076c4'),
    earthDay: new THREE.Color('#93a06c'), earthNight: new THREE.Color('#141d38'),
  }), []);

  useFrame(({ scene }) => {
    const n = uniforms.uNight.value;
    heading(-7 - n * 20, lerp(18.5, -14, smoothstep(n, 0, 0.75)), sunDir.value);
    heading(5 + (1 - n) * 14, lerp(-12, 17, smoothstep(n, 0.2, 1)), moonDir.value);

    const isNight = n > 0.5;
    light.current.intensity = isNight ? (n - 0.5) * 2 * 1.25 : (0.5 - n) * 2 * 2.5;
    light.current.color.copy(isNight ? colors.moon : colors.sun);
    // Lit from the side so the blooms facing the visitor aren't in shadow.
    if (isNight) light.current.position.set(7, 19, 9);
    else light.current.position.set(-15, 15, 9);
    hemi.current.color.lerpColors(colors.skyDay, colors.skyNight, n);
    hemi.current.groundColor.lerpColors(colors.earthDay, colors.earthNight, n);
    hemi.current.intensity = lerp(1.5, 0.95, n);
    scene.fog?.color.lerpColors(HORIZON.day, HORIZON.night, smoothstep(n, 0.1, 0.95));
  });

  return (
    <>
      <fog attach="fog" args={['#e6eee2', 17, 78]} />
      <Dome />
      <Stars />
      <Moon />
      <hemisphereLight ref={hemi} />
      <directionalLight position={[3, 4, 14]} color="#cfd6ff" intensity={0.32} />
      <directionalLight
        ref={light} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.04}
        shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-camera-far={55}
      />
    </>
  );
}
