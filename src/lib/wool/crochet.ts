import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { groundAt } from "./world-map";
import type { PieceKey } from "./colors";

/**
 * Crochet in three.js: every piece is a set of parts, and every part is worked
 * like the real thing, in rounds from one end to the other, one "V" stitch
 * after another. Drawing only the first N stitches shows it half made.
 */

/** Point of a closed surface: u goes around (0-1), v from first round to last (0-1). */
export type Surface = (u: number, v: number, out: THREE.Vector3) => void;
type Paint = string | ((p: THREE.Vector3, u: number, v: number) => string);

export type Part = {
  surface: Surface;
  paint: Paint;
  /** Stitch width. */
  size?: number;
  /** The rounds of its pattern, when it has one: each stitch then takes the room it really has. */
  rows?: Row[];
  position?: [number, number, number];
  rotation?: [number, number, number];
};
/** A round: where it is on the surface, its stitches and, if it is known, how wide and tall each one is. */
export type Row = { v: number; n: number; w?: number; h?: number };
export type Bead = { position: [number, number, number]; scale: [number, number, number]; color: string; gloss?: boolean; rotation?: [number, number, number] };
/** Yarn sewn over the finished piece: a mouth, whiskers. */
export type Cord = { points: THREE.Vector3[]; radius: number; color: string };
export type Recipe = { parts: Part[]; beads?: Bead[]; cords?: Cord[]; lift?: number; scale?: number; /** Moved sideways and in depth. */ shift?: [number, number]; /** Height of the table it stands on. */ floor?: number };

export type Piece = {
  group: THREE.Group;
  /** 0 = nothing worked yet, 1 = finished. */
  setProgress: (t: number) => void;
  /** Where the hook is for the current progress, in the group's space. */
  tip: THREE.Vector3;
  floor: number;
  stitches: number;
  /** Shared with the yarn shader: where the pointer presses, the ripple of a tap and the loose stitches by the hook. */
  touch: Touch;
  dispose: () => void;
};

export type Touch = {
  uPoke: { value: THREE.Vector3 };
  uForce: { value: number };
  uWaveAt: { value: THREE.Vector3 };
  uWave: { value: number };
  uWaveAmp: { value: number };
  uTip: { value: THREE.Vector3 };
  uLoose: { value: number };
  uTime: { value: number };
};
const newTouch = (): Touch => ({
  uPoke: { value: new THREE.Vector3(9, 9, 9) }, uForce: { value: 0 },
  uWaveAt: { value: new THREE.Vector3(9, 9, 9) }, uWave: { value: 0 }, uWaveAmp: { value: 0 },
  uTip: { value: new THREE.Vector3(9, 9, 9) }, uLoose: { value: 0 }, uTime: { value: 0 },
});

/** Each stitch lifts on its own: under the pointer, along a ripple, and where the yarn is being pulled out. */
function feelTouch(material: THREE.MeshStandardMaterial, touch: Touch) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, touch);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
uniform vec3 uPoke; uniform float uForce; uniform vec3 uWaveAt; uniform float uWave; uniform float uWaveAmp;
uniform vec3 uTip; uniform float uLoose; uniform float uTime;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 st = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float dp = distance(st, uPoke);
  float ring = distance(st, uWaveAt) - uWave;
  float dt = distance(st, uTip);
  float up = uForce * exp(-dp * dp * 13.0) + uWaveAmp * exp(-ring * ring * 34.0)
    + uLoose * exp(-dt * dt * 42.0) * (0.75 + 0.25 * sin(uTime * 16.0 + st.x * 40.0));
  transformed.xy *= 1.0 + 0.22 * up;
  transformed.z += up * 1.35;
#endif`);
  };
}

const TAU = Math.PI * 2;

// ---------- Surfaces ----------

export const ellipsoid = (rx: number, ry: number, rz: number): Surface => (u, v, o) => {
  const phi = v * Math.PI;
  const a = u * TAU;
  const s = Math.sin(phi);
  o.set(Math.sin(a) * s * rx, -Math.cos(phi) * ry, Math.cos(a) * s * rz);
};

export const heart: Surface = (u, v, o) => {
  ellipsoid(1, 0.92, 0.62)(u, v, o);
  const x = Math.abs(o.x);
  o.y = o.y * 0.95 + x * Math.sqrt(Math.max(0, 1.35 - x)) * 0.72 - 0.3;
  o.x *= 1 - 0.12 * Math.max(0, -o.y);
};

export const star: Surface = (u, v, o) => {
  const phi = v * Math.PI;
  const a = u * TAU;
  const s = Math.sin(phi);
  const r = s * (0.78 + 0.3 * Math.cos(5 * a) * s * s);
  // Rounds are worked from the back to the front.
  o.set(-Math.sin(a) * r, Math.cos(a) * r, -Math.cos(phi) * 0.34);
};

const pumpkin: Surface = (u, v, o) => {
  const phi = v * Math.PI;
  const a = u * TAU;
  const s = Math.sin(phi);
  const r = s * (1 - 0.1 * Math.pow(Math.abs(Math.sin(a * 4)), 3.2) * s) * 1.08;
  const dip = 0.2 * Math.exp(-Math.pow(s / 0.36, 2));
  o.set(Math.sin(a) * r, -Math.cos(phi) * (0.8 - dip), Math.cos(a) * r);
};

export const torus = (R: number, r: number): Surface => (u, v, o) => {
  const a = u * TAU;
  // Starts and ends at the inner edge.
  const b = v * TAU + Math.PI;
  o.set(Math.sin(a) * (R + r * Math.cos(b)), r * Math.sin(b), Math.cos(a) * (R + r * Math.cos(b)));
};

/** Body of revolution from [radius, height] points, bottom to top. */
export const turned = (points: [number, number][]): Surface => {
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  const p = new THREE.Vector2();
  return (u, v, o) => {
    curve.getPoint(v, p);
    const r = Math.max(0.0001, p.x);
    o.set(Math.sin(u * TAU) * r, p.y, Math.cos(u * TAU) * r);
  };
};

// ---------- Pieces ----------

export type Colors = { main: string; accent: string };
const CREAM = "#FBF3E8";
const DARK = "#3B2438";
const GREEN = "#7DB58D";

const eye = (x: number, y: number, z: number, s = 0.062): Bead => ({ position: [x, y, z], scale: [s, s, s], color: "#1d1420", gloss: true });

function animal({ main, accent }: Colors, ears: "round" | "long"): Recipe {
  const headY = 0.62;
  const S = 0.072;
  const earParts: Part[] =
    ears === "round"
      ? [-1, 1].flatMap((s) => [
          { surface: ellipsoid(0.2, 0.2, 0.12), paint: (p: THREE.Vector3) => (p.z > 0.075 ? accent : main), size: 0.06, position: [s * 0.47, headY + 0.47, 0] as [number, number, number], rotation: [0, s * 0.2, -s * 0.5] as [number, number, number] },
        ])
      : [-1, 1].map((s) => ({
          surface: ellipsoid(0.15, 0.48, 0.09),
          paint: (p: THREE.Vector3) => (p.z > 0.05 && Math.abs(p.x) < 0.09 ? accent : main),
          size: 0.06,
          position: [s * 0.24, headY + 0.88, -0.02] as [number, number, number],
          rotation: [-0.08, 0, -s * 0.2] as [number, number, number],
        }));
  return {
    scale: ears === "long" ? 0.82 : 0.97,
    lift: ears === "long" ? -0.24 : -0.01,
    parts: [
      // Feet first, the way it is made.
      ...[-1, 1].map((s) => ({ surface: ellipsoid(0.2, 0.2, 0.3), paint: (p: THREE.Vector3) => (p.z > 0.2 ? accent : main), size: S, position: [s * 0.3, -0.86, 0.26] as [number, number, number], rotation: [-0.25, s * 0.25, 0] as [number, number, number] })),
      { surface: turned([[0, -0.98], [0.34, -0.93], [0.53, -0.68], [0.52, -0.38], [0.38, -0.08], [0.2, 0.12], [0, 0.18]]), paint: (p) => (p.z > 0.2 && Math.hypot(p.x / 0.3, (p.y + 0.55) / 0.33) < 1 ? CREAM : main), size: S },
      ...[-1, 1].map((s) => ({ surface: ellipsoid(0.13, 0.33, 0.14), paint: main, size: S, position: [s * 0.52, -0.3, 0.1] as [number, number, number], rotation: [-0.35, 0, s * 0.42] as [number, number, number] })),
      { surface: ellipsoid(0.62, 0.55, 0.55), paint: main, size: S, position: [0, headY, 0] },
      ...earParts,
      { surface: ellipsoid(0.23, 0.17, 0.15), paint: CREAM, size: 0.056, position: [0, headY - 0.13, 0.49] },
      // Scarf
      { surface: torus(0.33, 0.085), paint: accent, size: 0.06, position: [0, 0.09, 0.02], rotation: [0.08, 0, 0] },
      { surface: ellipsoid(0.09, 0.22, 0.05), paint: accent, size: 0.056, position: [0.2, -0.13, 0.4], rotation: [-0.2, 0.2, 0.18] },
    ],
    beads: [
      eye(-0.245, headY + 0.06, 0.505),
      eye(0.245, headY + 0.06, 0.505),
      { position: [0, headY - 0.065, 0.64], scale: [0.062, 0.043, 0.035], color: DARK },
      { position: [-0.38, headY - 0.1, 0.415], scale: [0.085, 0.055, 0.02], color: "#F58FB0", rotation: [0, -0.7, 0] },
      { position: [0.38, headY - 0.1, 0.415], scale: [0.085, 0.055, 0.02], color: "#F58FB0", rotation: [0, 0.7, 0] },
    ],
  };
}

/** A desk globe in wool: seas, climates and a few things sewn on. The heart is Galicia, where it is all made. */
function world({ main, accent }: Colors): Recipe {
  const paint = { a: main, b: "#8FD0EA", c: "#FDFAF4", d: "#5FA56F", e: accent, f: "#EFCB86", g: "#B98D66" };
  const up = new THREE.Vector3();
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);
  /** Sews something on at a longitude and latitude, standing up (or lying flat, facing out). */
  const at = (lon: number, lat: number, r: number, flat = false) => {
    const a = THREE.MathUtils.degToRad(lon);
    const b = THREE.MathUtils.degToRad(lat);
    up.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
    if (flat) quat.setFromEuler(euler.set(-b, a, 0, "YXZ"));
    else quat.setFromUnitVectors(Y, up);
    euler.setFromQuaternion(quat, "XYZ");
    return { position: up.clone().multiplyScalar(r).toArray() as [number, number, number], rotation: [euler.x, euler.y, euler.z] as [number, number, number] };
  };
  const pine = (lon: number, lat: number, k = 0.8): Part[] => [
    { surface: turned([[0, -0.02], [0.075 * k, 0], [0.08 * k, 0.03 * k], [0.035 * k, 0.12 * k], [0, 0.2 * k]]), paint: "#3F8259", size: 0.03, ...at(lon, lat, 1.03) },
  ];
  const peak = (lon: number, lat: number, k = 0.8): Part => ({
    surface: turned([[0, -0.03], [0.11 * k, -0.01], [0.05 * k, 0.07 * k], [0, 0.13 * k]]), paint: (p) => (p.y > 0.055 * k ? "#FDFAF4" : "#A67C58"), size: 0.032, ...at(lon, lat, 1.0),
  });
  const cloud = (lon: number, lat: number, k = 1): Part[] =>
    [[-6.5, -0.5, 0.075], [0, 0.8, 0.105], [7, -0.6, 0.08]].map(([dx, dy, r]) => ({ surface: ellipsoid(r * 1.25 * k, r * k, r * 0.75 * k), paint: "#FFFFFF", size: 0.036, ...at(lon + dx * k, lat + dy * k, 1.17, true) }));
  const heartAt = at(-7.5, 43, 1.075, true);
  return {
    scale: 1.0,
    lift: 0.02,
    parts: [
      { surface: ellipsoid(1, 1, 1), size: 0.042, paint: (p) => paint[groundAt(p.x, p.y, p.z)] },
      ...pine(-60, -4), ...pine(-54, -9, 0.65), ...pine(22, 1), ...pine(-100, 55), ...pine(-85, 51, 0.65), ...pine(35, 60), ...pine(60, 61, 0.9), ...pine(95, 60), ...pine(120, 62, 0.7), ...pine(113, 1, 0.6),
      peak(85, 30, 0.95), peak(95, 31, 0.7), peak(-71, -18), peak(-70, -32), peak(10, 46.5, 0.5), peak(-114, 46), peak(37, 3, 0.9),
      // A whale crossing the Atlantic, another in the Pacific
      ...[[-34, 16], [-150, 5]].flatMap(([lon, lat]): Part[] => [
        { surface: ellipsoid(0.13, 0.075, 0.07), paint: (p) => (p.y < -0.025 ? "#EAF3F8" : "#3F6FA8"), size: 0.034, ...at(lon, lat, 1.055, true) },
        { surface: ellipsoid(0.045, 0.06, 0.03), paint: "#3F6FA8", size: 0.03, ...at(lon + 8.5, lat + 2.6, 1.07, true) },
      ]),
      ...cloud(-36, 47, 0.9), ...cloud(20, -22, 0.9), ...cloud(75, 5, 1.05), ...cloud(-95, 18), ...cloud(155, 30), ...cloud(-150, -30, 1.1),
      { surface: (u, v, o) => { heart(u, v, o); o.multiplyScalar(0.082); }, paint: "#E8447A", size: 0.034, ...heartAt },
    ],
  };
}

function recipe(kind: PieceKey, c: Colors): Recipe {
  switch (kind) {
    case "globo":
      return world(c);
    case "osito":
      return animal(c, "round");
    case "conejo":
      return animal(c, "long");
    case "flor": {
      const petals: Part[] = Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * TAU;
        return { surface: ellipsoid(0.2, 0.34, 0.09), paint: c.main, size: 0.062, position: [Math.sin(a) * 0.45, 0.6 + Math.cos(a) * 0.45, 0.02 - (i % 2) * 0.04], rotation: [0, 0, -a] };
      });
      return {
        lift: 0.02,
        parts: [
          { surface: turned([[0, -1.05], [0.3, -1.05], [0.38, -0.85], [0.47, -0.5], [0.49, -0.44], [0.4, -0.42], [0, -0.46]]), paint: (p) => (p.y > -0.58 ? CREAM : c.accent), size: 0.07 },
          { surface: ellipsoid(0.065, 0.5, 0.065), paint: GREEN, size: 0.056, position: [0, -0.05, -0.06] },
          { surface: ellipsoid(0.13, 0.27, 0.05), paint: GREEN, size: 0.056, position: [0.24, -0.14, 0], rotation: [0, 0, -0.95] },
          { surface: ellipsoid(0.13, 0.27, 0.05), paint: GREEN, size: 0.056, position: [-0.23, -0.02, 0], rotation: [0, 0, 0.95] },
          ...petals,
          { surface: ellipsoid(0.24, 0.24, 0.15), paint: "#F2B84B", size: 0.056, position: [0, 0.6, 0.1] },
        ],
      };
    }
    case "corazon":
      return { parts: [{ surface: heart, paint: c.main, size: 0.068 }], lift: 0.06 };
    case "estrella":
      return {
        parts: [{ surface: star, paint: c.main, size: 0.066 }],
        beads: [eye(-0.2, 0.08, 0.36, 0.055), eye(0.2, 0.08, 0.36, 0.055), { position: [-0.36, -0.06, 0.32], scale: [0.075, 0.045, 0.02], color: "#F58FB0" }, { position: [0.36, -0.06, 0.32], scale: [0.075, 0.045, 0.02], color: "#F58FB0" }],
      };
    case "calabaza":
      return {
        lift: -0.05,
        parts: [
          { surface: pumpkin, paint: c.main, size: 0.068 },
          { surface: turned([[0, 0.5], [0.15, 0.52], [0.1, 0.68], [0.09, 0.9], [0.1, 0.96], [0, 0.98]]), paint: GREEN, size: 0.056 },
          { surface: ellipsoid(0.15, 0.3, 0.05), paint: GREEN, size: 0.056, position: [0.3, 0.68, 0.1], rotation: [0.3, 0, -1.25] },
        ],
        beads: [eye(-0.24, 0.05, 1.03, 0.07), eye(0.24, 0.05, 1.03, 0.07)],
      };
    case "arbol":
      return {
        lift: -0.04,
        parts: [
          { surface: turned([[0, -1.08], [0.2, -1.07], [0.2, -0.8], [0, -0.78]]), paint: "#B98A62", size: 0.062 },
          { surface: turned([[0, -0.84], [0.62, -0.8], [0.72, -0.68], [0.42, -0.22], [0, 0.05]]), paint: GREEN, size: 0.07 },
          { surface: turned([[0, -0.3], [0.48, -0.28], [0.56, -0.18], [0.32, 0.22], [0, 0.42]]), paint: GREEN, size: 0.07 },
          { surface: turned([[0, 0.18], [0.34, 0.2], [0.4, 0.29], [0.2, 0.64], [0, 0.86]]), paint: GREEN, size: 0.066 },
          { surface: (u, v, o) => { star(u, v, o); o.multiplyScalar(0.24); }, paint: "#F2B84B", size: 0.05, position: [0, 0.98, 0] },
          ...([[0.36, -0.58, 0.55], [-0.42, -0.52, 0.45], [0.02, -0.42, 0.52], [0.3, -0.08, 0.36], [-0.24, 0, 0.36], [0.06, 0.38, 0.31]] as [number, number, number][]).map((position, i): Part => ({ surface: ellipsoid(0.09, 0.09, 0.09), paint: i % 2 ? c.accent : c.main, size: 0.05, position })),
        ],
      };
    case "donut": {
      const sprinkles: Bead[] = Array.from({ length: 26 }, (_, i) => {
        const a = i * 2.39996;
        const k = ((i * 7) % 11) / 11;
        const b = 0.75 + k * 1.5;
        const R = 0.62 + 0.4 * Math.cos(b);
        return { position: [Math.sin(a) * R, 0.4 * Math.sin(b), Math.cos(a) * R], scale: [0.055, 0.021, 0.021], color: ["#FFFFFF", "#F2B84B", "#8CCDB4", "#86B8E6"][i % 4], rotation: [0, i * 1.7, 0] };
      });
      return {
        parts: [{ surface: torus(0.62, 0.37), size: 0.066, paint: (p, u) => (p.y > 0.02 + Math.sin(u * TAU * 6) * 0.075 ? c.main : "#E2B07A") }],
        beads: sprinkles,
      };
    }
    default:
      return { parts: [] };
  }
}

// ---------- Building ----------

/** One "V": two plump strands leaning together, darker underneath so rows read clearly. */
function stitchGeometry(low: boolean): THREE.BufferGeometry {
  const strand = (side: number) => {
    const g = new THREE.SphereGeometry(1, low ? 6 : 8, low ? 4 : 6);
    g.scale(0.3, 0.74, 0.34);
    g.rotateZ(-side * 0.42);
    g.translate(side * 0.25, 0, 0);
    return g;
  };
  const g = mergeGeometries([strand(-1), strand(1)])!;
  const pos = g.getAttribute("position");
  const shade = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const depth = THREE.MathUtils.smoothstep(pos.getZ(i), -0.12, 0.3);
    const end = 1 - 0.22 * THREE.MathUtils.smoothstep(Math.abs(pos.getY(i)), 0.35, 0.75);
    shade.fill((0.5 + 0.5 * depth) * end, i * 3, i * 3 + 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  return g;
}

let pliesTexture: THREE.CanvasTexture | null = null;
/** Twisted plies of the yarn, as a bump map. */
function plies(): THREE.CanvasTexture {
  if (pliesTexture) return pliesTexture;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  x.fillStyle = "#999";
  x.fillRect(0, 0, 64, 64);
  for (let i = -64; i < 128; i += 16) {
    const grad = x.createLinearGradient(i, 0, i + 16, 0);
    grad.addColorStop(0, "#222");
    grad.addColorStop(0.5, "#fff");
    grad.addColorStop(1, "#222");
    x.fillStyle = grad;
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + 16, 0);
    x.lineTo(i + 80, 64);
    x.lineTo(i + 64, 64);
    x.fill();
  }
  pliesTexture = new THREE.CanvasTexture(c);
  pliesTexture.wrapS = pliesTexture.wrapT = THREE.RepeatWrapping;
  pliesTexture.repeat.set(1, 2);
  return pliesTexture;
}



/** Splits a surface in rounds of equal height and works out the stitches of each. */
function rounds(surface: Surface, size: number): Row[] {
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  const N = 240;
  const acc = [0];
  // Average over a few meridians: pieces like the heart are not symmetric.
  for (let i = 1; i <= N; i++) {
    let d = 0;
    for (const u of [0, 0.25, 0.4, 0.75]) {
      surface(u, (i - 1) / N, p);
      surface(u, i / N, q);
      d += p.distanceTo(q) / 4;
    }
    acc.push(acc[i - 1] + d);
  }
  const height = size * 0.86;
  const count = Math.max(3, Math.round(acc[N] / height));
  const rows: Row[] = [];
  let j = 0;
  for (let r = 0; r < count; r++) {
    const target = ((r + 0.5) / count) * acc[N];
    while (acc[j] < target) j++;
    const v = j / N;
    let around = 0;
    surface(0, v, p);
    for (let k = 1; k <= 60; k++) {
      surface(k / 60, v, q);
      around += p.distanceTo(q);
      p.copy(q);
    }
    rows.push({ v, n: Math.max(4, Math.round(around / size)) });
  }
  return rows;
}

/** Solid filling just under the stitches so nothing shows through, split by round. */
function filling(surface: Surface, paint: Paint, rows: Row[], inset: number): THREE.BufferGeometry {
  const U = 40;
  const vs = [0.001, ...rows.map((r) => r.v), 0.999];
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const n = new THREE.Vector3();
  const color = new THREE.Color();
  vs.forEach((v, i) => {
    for (let k = 0; k <= U; k++) {
      const u = k / U;
      surface(u, v, p);
      surface(u + 0.004, v, a);
      surface(u - 0.004, v, b);
      a.sub(b);
      surface(u, Math.min(1, v + 0.004), n);
      surface(u, Math.max(0, v - 0.004), b);
      n.sub(b).crossVectors(a, n).normalize();
      color.set(typeof paint === "string" ? paint : paint(p, u, v)).multiplyScalar(0.42);
      p.addScaledVector(n, -inset);
      pos.push(p.x, p.y, p.z);
      col.push(color.r, color.g, color.b);
      if (i > 0 && k < U) {
        const c = i * (U + 1) + k;
        idx.push(c - U - 1, c - U, c, c - U, c + 1, c);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A ball of yarn: many crossed windings around a core. */
export function yarnBall(color: string): { geometry: THREE.BufferGeometry; core: THREE.BufferGeometry } {
  const loops: THREE.BufferGeometry[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let set = 0; set < 7; set++) {
    e.set(set * 1.13, set * 2.31, set * 0.77);
    q.setFromEuler(e);
    for (let k = -4; k <= 4; k++) {
      const off = k * 0.105;
      const R = 0.93 + set * 0.012;
      const r = Math.sqrt(R * R - off * off);
      const g = new THREE.TorusGeometry(r, 0.056, 6, 72);
      g.translate(0, 0, off);
      g.applyQuaternion(q);
      loops.push(g);
    }
  }
  const geometry = mergeGeometries(loops)!;
  loops.forEach((l) => l.dispose());
  const c = new THREE.Color(color);
  const pos = geometry.getAttribute("position");
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const d = Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i));
    const k = 0.45 + 0.55 * THREE.MathUtils.smoothstep(d, 0.88, 1.03);
    col[i * 3] = c.r * k;
    col[i * 3 + 1] = c.g * k;
    col[i * 3 + 2] = c.b * k;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return { geometry, core: new THREE.SphereGeometry(0.93, 32, 24) };
}

export function buildPiece(kind: PieceKey, colors: Colors, low = false, made?: Recipe): Piece {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const tip = new THREE.Vector3();
  const yarnMaterial = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, vertexColors: true, bumpMap: plies(), bumpScale: 1.4 });
  disposables.push(yarnMaterial);
  const touch = newTouch();
  feelTouch(yarnMaterial, touch);

  if (kind === "ovillo" && !made) {
    const ball = yarnBall(colors.main);
    const map = plies().clone();
    map.repeat.set(60, 1);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, vertexColors: true, bumpMap: map, bumpScale: 1.4 });
    const coreMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colors.main).multiplyScalar(0.4), roughness: 1 });
    group.add(new THREE.Mesh(ball.geometry, mat), new THREE.Mesh(ball.core, coreMat));
    disposables.push(ball.geometry, ball.core, mat, coreMat, map);
    return { group, tip, touch, floor: -1.2, stitches: 0, setProgress: (t) => group.scale.setScalar(Math.max(0.001, t)), dispose: () => disposables.forEach((d) => d.dispose()) };
  }

  const { parts, beads = [], cords = [], lift = 0, scale = 1, shift = [0, 0], floor = -1.2 } = made ?? recipe(kind, colors);
  // The globe has twice the stitches of the rest, and smaller.
  const stitch = stitchGeometry(low || kind === "globo");
  const fillMaterial = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true });
  disposables.push(stitch, fillMaterial);
  const inner = new THREE.Group();
  inner.position.set(shift[0], lift, shift[1]);
  inner.scale.setScalar(scale);
  group.add(inner);

  type Built = { mesh: THREE.InstancedMesh; fill: THREE.Mesh; rowEnds: number[]; from: number; count: number };
  const built: Built[] = [];
  let total = 0;

  const o = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const s = new THREE.Vector3();
  const color = new THREE.Color();

  for (const part of parts) {
    const size = part.rows ? part.rows[part.rows.length >> 1]?.w ?? 0.07 : (part.size ?? 0.07) * (low ? (kind === "globo" ? 1.1 : 1.22) : 1);
    const rows = part.rows ?? rounds(part.surface, size);
    const count = rows.reduce((n, r) => n + r.n, 0);
    const mesh = new THREE.InstancedMesh(stitch, yarnMaterial, count);
    mesh.frustumCulled = false;
    const rowEnds: number[] = [];
    let i = 0;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
    rows.forEach((row, r) => {
      for (let k = 0; k < row.n; k++, i++) {
        // Worked in a spiral: each round leans half a stitch over the last.
        const u = ((k + (r % 2) * 0.5) / row.n) % 1;
        part.surface(u, row.v, o);
        part.surface(u + 0.003, row.v, a);
        part.surface(u - 0.003, row.v, b);
        tangent.subVectors(a, b).normalize();
        part.surface(u, Math.min(1, row.v + 0.003), a);
        part.surface(u, Math.max(0, row.v - 0.003), b);
        up.subVectors(a, b).normalize();
        normal.crossVectors(tangent, up).normalize();
        up.crossVectors(normal, tangent).normalize();
        color.set(typeof part.paint === "string" ? part.paint : part.paint(o, u, row.v)).multiplyScalar(1 + rnd() * 0.09);
        mesh.setColorAt(i, color);
        o.addScaledVector(normal, rnd() * size * 0.06);
        s.set((row.w ?? size) * 1.02, (row.h ? row.h * 1.14 : size) * 0.98, (row.w ? Math.min(row.w, (row.h ?? row.w) * 1.1) : size) * 0.95);
        m.makeBasis(tangent, up, normal).scale(s).setPosition(o);
        mesh.setMatrixAt(i, m);
      }
      rowEnds.push(i);
    });
    const fillGeometry = filling(part.surface, part.paint, rows, size * 0.1);
    const fill = new THREE.Mesh(fillGeometry, fillMaterial);
    for (const object of [mesh, fill]) {
      if (part.position) object.position.set(...part.position);
      if (part.rotation) object.rotation.set(...part.rotation);
      inner.add(object);
    }
    mesh.updateMatrix();
    built.push({ mesh, fill, rowEnds, from: total, count });
    disposables.push(mesh, fillGeometry);
    total += count;
  }

  const beadGeometry = new THREE.SphereGeometry(1, 20, 14);
  disposables.push(beadGeometry);
  const beadMeshes = beads.map((bead) => {
    const mat = new THREE.MeshStandardMaterial({ color: bead.color, roughness: bead.gloss ? 0.12 : 0.85 });
    const mesh = new THREE.Mesh(beadGeometry, mat);
    mesh.position.set(...bead.position);
    mesh.scale.set(...bead.scale);
    if (bead.rotation) mesh.rotation.set(...bead.rotation);
    inner.add(mesh);
    disposables.push(mat);
    return { mesh, scale: bead.scale };
  });

  const cordMeshes = cords.map((cord) => {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cord.points), cord.points.length * 4, cord.radius, 7);
    const mat = new THREE.MeshStandardMaterial({ color: cord.color, roughness: 0.95 });
    const mesh = new THREE.Mesh(g, mat);
    inner.add(mesh);
    disposables.push(g, mat);
    return mesh;
  });

  const FILL_ROW = 40 * 6;
  function setProgress(t: number) {
    const done = Math.round(THREE.MathUtils.clamp(t, 0, 1) * total);
    for (const p of built) {
      const n = THREE.MathUtils.clamp(done - p.from, 0, p.count);
      p.mesh.count = n;
      p.mesh.visible = n > 0;
      const rowsDone = n === p.count ? p.rowEnds.length + 1 : p.rowEnds.filter((e) => e <= n).length;
      p.fill.visible = rowsDone > 0;
      p.fill.geometry.setDrawRange(0, rowsDone * FILL_ROW);
      if (n > 0 && (n < p.count || done === total)) {
        p.mesh.getMatrixAt(n - 1, m);
        tip.setFromMatrixPosition(m).applyMatrix4(p.mesh.matrix).multiplyScalar(scale);
        tip.y += lift;
        tip.x += shift[0];
        tip.z += shift[1];
      }
    }
    // Eyes and details are sewn on at the very end.
    const sewn = t >= 1 ? 1 : 0;
    beadMeshes.forEach(({ mesh }) => (mesh.visible = sewn === 1));
    cordMeshes.forEach((mesh) => (mesh.visible = sewn === 1));
  }
  setProgress(1);

  return { group, setProgress, tip, touch, floor, stitches: total, dispose: () => disposables.forEach((d) => d.dispose()) };
}
