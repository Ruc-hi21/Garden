import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../shared/garden.js';

const { lerp, smoothstep } = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// ---------- helpers ----------

// Bends a grid into a surface. u runs -1..1 across, v runs 0..1 from base to tip.
function surface(nu, nv, place, tint) {
  const positions = [];
  const colors = [];
  const index = [];
  const c = new THREE.Color();
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = (i / nu) * 2 - 1;
      const v = j / nv;
      positions.push(...place(u, v));
      tint(c, u, v);
      colors.push(c.r, c.g, c.b);
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i;
        index.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function paint(geometry, color) {
  const c = new THREE.Color(color);
  const n = geometry.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.deleteAttribute('uv');
  return geometry;
}

// A tube that narrows along its length.
export function taperedTube(curve, segments, r0, r1, sides = 7) {
  const g = new THREE.TubeGeometry(curve, segments, 1, sides, false);
  const p = g.attributes.position;
  const centre = V();
  const v = V();
  for (let i = 0; i <= segments; i++) {
    curve.getPointAt(i / segments, centre);
    const r = lerp(r0, r1, i / segments);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      v.fromBufferAttribute(p, k).sub(centre).multiplyScalar(r).add(centre);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return g;
}

const profile = (points) => {
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  return (v) => curve.getPoint(v);
};

// ---------- petals (each grows out along +X, the bloom opens along +Y) ----------

const c1 = new THREE.Color();

// White lily: long pointed petals that leave the trumpet and curl back at the tip.
const lilyLine = profile([[0.04, 0], [0.15, 0.36], [0.3, 0.72], [0.64, 0.98], [0.98, 0.98], [1.16, 0.78]]);
const lilyPetal = surface(
  8, 18,
  (u, v) => {
    const { x: r, y } = lilyLine(v);
    const width = 0.5 * Math.pow(v + 0.03, 0.55) * Math.pow(Math.max(0, 1 - v), 0.62) + 0.03 * (1 - v);
    const trumpet = 1 - smoothstep(v, 0.3, 0.75);
    const curl = u * u * width * lerp(-0.12, 0.75, trumpet);
    const midrib = 0.025 * Math.exp(-u * u * 30) * Math.sin(Math.PI * v);
    const wave = Math.sin(v * 17 + u) * 0.026 * Math.abs(u) ** 3 * smoothstep(v, 0.3, 0.7);
    return [r - curl * 0.7, y - midrib + wave + curl * 0.15, u * width];
  },
  (c, u, v) => {
    c.set('#fdfcf8').lerp(c1.set('#b9cf86'), (1 - smoothstep(v, 0.02, 0.36)) * 0.85);
    c.lerp(c1.set('#dfe8c4'), Math.exp(-u * u * 40) * 0.55 * (1 - v));
  },
);

// Lisianthus: broad ruffled petals that overlap into a rose-like cup.
const cupLine = profile([[0.03, 0], [0.3, 0.12], [0.56, 0.42], [0.72, 0.76], [0.92, 0.98]]);
const lisianthusPetal = surface(
  10, 12,
  (u, v) => {
    const { x: r, y } = cupLine(v);
    const width = 0.64 * Math.pow(v + 0.02, 0.62) * Math.sqrt(Math.max(0, 1 - Math.pow(v, 7) * 0.93));
    const cup = u * u * width * 0.42;
    const ruffle = Math.sin(u * 8.5 + v * 3) * 0.055 * v ** 4;
    const roundedTip = -0.2 * u * u * v ** 6;
    return [r - cup + ruffle, y + roundedTip + ruffle * 0.7, u * width];
  },
  (c, u, v) => {
    c.set('#e8e6c4').lerp(c1.set('#a873cf'), smoothstep(v, 0.06, 0.4));
    c.lerp(c1.set('#6b2c9e'), smoothstep(v, 0.4, 0.9));
    c.lerp(c1.set('#b98ddb'), smoothstep(v, 0.9, 1) * 0.55); // pale rim so overlapping petals read apart
    c.lerp(c1.set('#4b1c78'), Math.exp(-((Math.abs(u) - 0.45) ** 2) * 60) * 0.25 * v);
  },
);

// ---------- flower centres ----------

function lilyCentre() {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    const at = (r, y) => V(Math.cos(a) * r, y, Math.sin(a) * r);
    parts.push(paint(taperedTube(new THREE.CatmullRomCurve3([at(0.03, 0), at(0.12, 0.6), at(0.34, 1.12)]), 8, 0.014, 0.009, 5), '#dbe6b4'));
    const anther = new THREE.SphereGeometry(1, 8, 6).scale(0.035, 0.028, 0.11);
    anther.rotateY(-a).translate(...at(0.34, 1.13).toArray());
    parts.push(paint(anther, '#b8611f'));
  }
  const pistil = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.02, 0.7, 0), V(0.07, 1.26, 0.02)]);
  parts.push(paint(taperedTube(pistil, 8, 0.022, 0.016, 6), '#c9dc98'));
  parts.push(paint(new THREE.SphereGeometry(0.048, 8, 6).scale(1, 0.7, 1).translate(0.07, 1.27, 0.02), '#8fae5a'));
  return mergeGeometries(parts);
}

function lisianthusCentre() {
  const parts = [paint(new THREE.CylinderGeometry(0.03, 0.07, 0.42, 7).translate(0, 0.21, 0), '#b9cf83')];
  for (const side of [-1, 1])
    parts.push(paint(new THREE.SphereGeometry(0.085, 9, 7).scale(0.75, 0.6, 1.1).translate(side * 0.055, 0.45, 0), '#d8e07a'));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(paint(new THREE.SphereGeometry(0.045, 7, 5).scale(1, 1.4, 1).translate(Math.cos(a) * 0.16, 0.36, Math.sin(a) * 0.16), '#f0cf52'));
  }
  // Green sepals cupping the back of the bloom.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(paint(new THREE.ConeGeometry(0.06, 0.55, 5).translate(0, 0.27, 0).rotateZ(-0.95).rotateY(a).translate(0, -0.04, 0), '#7f9d72'));
  }
  return mergeGeometries(parts);
}

// Rest pose of every petal in a bloom.
function arrange(rings) {
  return rings.flatMap(({ count, offset, tilt, scale, lift }) =>
    Array.from({ length: count }, (_, i) => ({
      angle: ((i + offset) / count) * Math.PI * 2,
      pose: new THREE.Matrix4().compose(
        V(0, lift, 0),
        new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), tilt),
        V(...scale),
      ),
    })),
  );
}

export const SPECIES = {
  lily: {
    petal: lilyPetal,
    centre: lilyCentre(),
    layout: arrange([
      { count: 3, offset: 0.5, tilt: -0.07, scale: [1.02, 0.98, 0.78], lift: -0.015 },
      { count: 3, offset: 0, tilt: 0, scale: [1, 1, 1.12], lift: 0 },
    ]),
  },
  lisianthus: {
    petal: lisianthusPetal,
    centre: lisianthusCentre(),
    layout: arrange([
      { count: 5, offset: 0, tilt: -0.2, scale: [1.06, 1, 1.08], lift: 0 },
      { count: 5, offset: 0.5, tilt: 0.08, scale: [0.86, 0.95, 0.92], lift: 0.03 },
      { count: 4, offset: 0.2, tilt: 0.3, scale: [0.62, 0.8, 0.72], lift: 0.06 },
    ]),
  },
};

// ---------- stems that shouldn't stand up ----------

const STEMS = {
  corkscrew(t, H, r) {
    const a = t * Math.PI * 2 * r.turns;
    const w = H * 0.1 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.7;
    return V(Math.cos(a) * w, H * t, Math.sin(a) * w);
  },
  loop(t, H, r) {
    const p = smoothstep(t, 0.22, 0.78) * Math.PI * 2;
    const R = H * 0.17;
    return V(R * (1 - Math.cos(p)) * r.side, H * t + R * Math.sin(p) * 1.15, H * 0.12 * (t - 0.5) * r.side);
  },
  staircase(t, H, r) {
    const corners = [[0, 0], [0, 0.27], [0.2, 0.27], [0.2, 0.56], [-0.06, 0.56], [-0.06, 0.8], [0.08, 0.8], [0.08, 1]];
    const s = t * (corners.length - 1);
    const i = Math.min(corners.length - 2, Math.floor(s));
    const f = smoothstep(s - i, 0, 1);
    return V(lerp(corners[i][0], corners[i + 1][0], f) * H * r.side, lerp(corners[i][1], corners[i + 1][1], f) * H, 0);
  },
  missing(t, H, r) {
    return V(Math.sin(t * 3.4) * H * 0.09 * r.side, H * t, Math.sin(t * 2.2) * H * 0.05);
  },
};
const STEM_NAMES = Object.keys(STEMS);

const SIZE = {
  tiny: { height: 0.85, bloom: 0.25, stem: 0.018 },
  tall: { height: 2.3, bloom: 0.52, stem: 0.036 },
  towering: { height: 5.4, bloom: 1.2, stem: 0.085 },
};

const leafColor = { lily: ['#3f7a3f', '#7aa653'], lisianthus: ['#5f8a70', '#9dbb98'] };
function leaf(kind) {
  const [dark, light] = leafColor[kind];
  const slim = kind === 'lily';
  return surface(
    4, 8,
    (u, v) => {
      const w = (slim ? 0.11 : 0.24) * Math.sin(Math.PI * Math.pow(v, slim ? 0.7 : 0.6));
      return [v * 0.95, Math.sin(v * 2.5) * 0.34 + Math.abs(u) * w * 0.5, u * w];
    },
    (c, u, v) => c.set(dark).lerp(c1.set(light), v * 0.6 + Math.exp(-u * u * 20) * 0.3),
  );
}
const LEAVES = { lily: leaf('lily'), lisianthus: leaf('lisianthus') };

// Builds everything unique to one flower from its seed.
export function growFlower({ kind, size, seed }) {
  const random = seededRandom(seed);
  const between = (a, b) => a + (b - a) * random();
  const base = SIZE[size];
  const H = base.height * between(0.8, 1.2);
  // Now and then a bloom is far too big for its stem.
  const bloomScale = base.bloom * between(0.85, 1.15) * (size !== 'towering' && random() < 0.18 ? 1.8 : 1);
  const style = STEM_NAMES[Math.floor(random() * STEM_NAMES.length)];
  const shape = { turns: between(2, 3.2), side: random() < 0.5 ? -1 : 1 };
  const stemColor = kind === 'lily' ? '#5c8f45' : '#7ba283';

  const steps = 72;
  const path = Array.from({ length: steps + 1 }, (_, i) => STEMS[style](i / steps, H, shape));
  const pointAt = (t) => path[Math.round(t * steps)];
  const parts = [];
  const blooms = [];

  const addBloom = (position, lean, yaw, scale) => {
    const direction = V(Math.sin(yaw) * Math.sin(lean), Math.cos(lean), Math.cos(yaw) * Math.sin(lean));
    const matrix = new THREE.Matrix4().compose(
      position,
      new THREE.Quaternion().setFromUnitVectors(UP, direction),
      V(scale, scale, scale),
    );
    blooms.push({ matrix, scale, centre: position.clone().addScaledVector(direction, scale * 0.6) });
    return direction;
  };

  // Main bloom: lilies look outward, lisianthus look up.
  const lean = kind === 'lily' ? between(0.85, 1.3) : between(0.45, 0.85);
  const yaw = between(-0.95, 0.95);
  const tip = path[steps].clone().add(V(Math.sin(yaw) * 0.1 * H * 0.5, H * 0.03, Math.cos(yaw) * 0.1 * H * 0.5));
  addBloom(tip, lean, yaw, bloomScale);
  path.push(tip);

  const runs = style === 'missing' ? [path.slice(0, 33), path.slice(50)] : [path];
  runs.forEach((points, i) => {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const last = i === runs.length - 1;
    parts.push(paint(taperedTube(curve, Math.max(24, points.length * 2), base.stem * (i ? 0.8 : 1), base.stem * (last ? 0.55 : 0.75)), stemColor));
  });

  // Side blooms branch from the upper stem.
  const branches = size === 'tiny' ? 0 : kind === 'lisianthus' ? 2 : random() < 0.5 ? 1 : 0;
  for (let i = 0; i < branches; i++) {
    const from = pointAt(0.72 + i * 0.1);
    const way = yaw + (i % 2 ? -1 : 1) * between(1.1, 1.9);
    const reach = bloomScale * between(1.5, 1.9);
    const end = from.clone().add(V(Math.sin(way) * reach, reach * between(0.25, 0.6), Math.cos(way) * reach * 0.8));
    const bend = from.clone().lerp(end, 0.55).add(V(0, -reach * 0.12, 0));
    parts.push(paint(taperedTube(new THREE.CatmullRomCurve3([from, bend, end]), 12, base.stem * 0.6, base.stem * 0.4, 6), stemColor));
    addBloom(end, lean * 0.8, way * 0.5, bloomScale * between(0.55, 0.72));
  }

  // Leaves: spiralling for lilies, in opposite pairs for lisianthus.
  const pairs = kind === 'lisianthus';
  const rows = size === 'tiny' ? 3 : pairs ? 4 : 9;
  for (let i = 0; i < rows; i++) {
    const t = 0.06 + (i / rows) * 0.62;
    if (style === 'missing' && t > 0.43 && t < 0.7) continue;
    const spin = i * (pairs ? Math.PI / 2 : 2.4) + yaw;
    for (const turn of pairs ? [0, Math.PI] : [0]) {
      const s = (size === 'towering' ? 1.25 : size === 'tall' ? 0.62 : 0.26) * (1 - t * 0.5) * between(0.85, 1.15);
      const p = pointAt(t);
      parts.push(LEAVES[kind].clone().scale(s, s, s).rotateY(spin + turn).translate(p.x, p.y, p.z));
    }
  }

  const stem = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return { stem, blooms, height: H };
}
