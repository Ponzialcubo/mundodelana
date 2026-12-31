import * as THREE from "three";
import { ellipsoid, heart, star, torus, turned, type Bead, type Cord, type Part, type Recipe, type Row, type Surface } from "./crochet";
import type { Design, DesignPart, DesignShape, LonLat, Vec3 } from "./design";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/** Rounded block: a ball pushed towards its corners. */
const block = ([x, y, z]: Vec3): Surface => {
  const ball = ellipsoid(1, 1, 1);
  const e = 5;
  return (u, v, o) => {
    ball(u, v, o);
    const k = Math.pow(Math.abs(o.x) ** e + Math.abs(o.y) ** e + Math.abs(o.z) ** e, -1 / e);
    o.set(o.x * k * x, o.y * k * y, o.z * k * z);
  };
};

/** A long piece that follows a path, closed and rounded at both ends. */
function tube(path: Vec3[], [r0, r1]: [number, number], flat: number): Surface {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const N = 48;
  const centers = curve.getSpacedPoints(N);
  const T: THREE.Vector3[] = [];
  const X: THREE.Vector3[] = [];
  for (let i = 0; i <= N; i++) {
    T.push(new THREE.Vector3().subVectors(centers[Math.min(N, i + 1)], centers[Math.max(0, i - 1)]).normalize());
    const x = i ? X[i - 1].clone() : Math.abs(T[0].x) > 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    X.push(x.addScaledVector(T[i], -x.dot(T[i])).normalize());
  }
  const length = curve.getLength() || 0.1;
  const c0 = Math.min(0.45, r0 / length);
  const c1 = Math.min(0.45, r1 / length);
  const c = new THREE.Vector3();
  const x = new THREE.Vector3();
  const t = new THREE.Vector3();
  const z = new THREE.Vector3();
  return (u, v, o) => {
    const f = v * N;
    const i = Math.min(N - 1, Math.floor(f));
    const k = f - i;
    c.lerpVectors(centers[i], centers[i + 1], k);
    x.lerpVectors(X[i], X[i + 1], k).normalize();
    t.lerpVectors(T[i], T[i + 1], k).normalize();
    z.crossVectors(x, t);
    const cap = v < c0 ? Math.sqrt(1 - (1 - v / c0) ** 2) : v > 1 - c1 ? Math.sqrt(1 - (1 - (1 - v) / c1) ** 2) : 1;
    const r = Math.max(0.0005, (r0 + (r1 - r0) * v) * cap);
    const a = u * TAU;
    o.copy(c).addScaledVector(x, Math.sin(a) * r).addScaledVector(z, Math.cos(a) * r * flat);
  };
}

export function surfaceOf(s: DesignShape): Surface {
  switch (s.type) {
    case "bola": {
      const f = ellipsoid(...s.size);
      if (!s.cut) return f;
      const [a, b] = s.cut;
      return (u, v, o) => f(u, a + (b - a) * v, o);
    }
    case "caja":
      return block(s.size);
    case "torno": {
      const f = turned(s.profile);
      return (u, v, o) => { f(u, v, o); o.z *= s.depth; };
    }
    case "tubo":
      return tube(s.path, s.radius, s.flat);
    case "aro":
      return torus(...s.size);
    case "corazon":
      return (u, v, o) => { heart(u, v, o); o.set(o.x * s.size[0], (o.y + 0.05) * s.size[1] / 0.95, o.z * s.size[2] / 0.62); };
    case "estrella":
      return (u, v, o) => { star(u, v, o); o.set(o.x * s.size[0] / 1.05, o.y * s.size[1] / 1.05, o.z * s.size[2] / 0.34); };
  }
}

type Spot = { p: THREE.Vector3; n: THREE.Vector3 };
/** The point of a part seen in a direction from its middle, and which way it faces. */
export function finder(surface: Surface): (at: LonLat) => Spot {
  const U = 72;
  const V = 48;
  const grid: THREE.Vector3[] = [];
  const mid = new THREE.Vector3();
  const box = new THREE.Box3();
  for (let j = 0; j <= V; j++) for (let i = 0; i < U; i++) {
    const p = new THREE.Vector3();
    surface(i / U, j / V, p);
    grid.push(p);
    box.expandByPoint(p);
  }
  box.getCenter(mid);
  return ([lon, lat]) => {
    const d = new THREE.Vector3(Math.sin(lon * DEG) * Math.cos(lat * DEG), Math.sin(lat * DEG), Math.cos(lon * DEG) * Math.cos(lat * DEG));
    const q = new THREE.Vector3();
    const score = (p: THREE.Vector3) => { q.subVectors(p, mid); const l = q.length() || 1; return q.dot(d) / l + l * 0.002; };
    let best = 0;
    let top = -9;
    grid.forEach((p, i) => { const s = score(p); if (s > top) { top = s; best = i; } });
    // A finer look around it.
    let u = (best % U) / U;
    let v = Math.floor(best / U) / V;
    const p = new THREE.Vector3();
    for (let step = 0.5; step > 0.03; step /= 2) {
      const [u0, v0] = [u, v];
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
        const uu = u0 + (a * step) / U;
        const vv = Math.min(1, Math.max(0, v0 + (b * step) / V));
        surface(uu, vv, p);
        const s = score(p);
        if (s > top) { top = s; u = uu; v = vv; }
      }
    }
    surface(u, v, p);
    const [a, b, c, e] = [0, 1, 2, 3].map(() => new THREE.Vector3());
    const vv = Math.min(0.99, Math.max(0.01, v));
    surface(u + 0.01, vv, a); surface(u - 0.01, vv, b); surface(u, vv + 0.01, c); surface(u, vv - 0.01, e);
    const n = a.sub(b).cross(c.sub(e)).normalize();
    if (!n.lengthSq()) n.copy(d);
    return { p, n };
  };
}

const flip = <T extends LonLat>([a, b]: T): LonLat => [-a, b];

/** Where a part goes: itself, its twin on the other side, or its copies in a circle. */
export function placesOf(d: DesignPart): { matrix: THREE.Matrix4; mirrored: boolean }[] {
  const place = (pos: Vec3, rot: Vec3, mirrored: boolean) => {
    const s = mirrored ? -1 : 1;
    return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0] * DEG, rot[1] * DEG * s, rot[2] * DEG * s)).setPosition(pos[0] * s, pos[1], pos[2]);
  };
  if (d.repeat) {
    const { n, radius, axis } = d.repeat;
    const own = place([0, 0, 0], d.rotation, false);
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU;
      // Around z: a flower seen from the front. Around y: legs or petals lying on the floor.
      const turn = axis === "z" ? new THREE.Matrix4().makeRotationZ(-a) : new THREE.Matrix4().makeRotationY(a);
      const out = new THREE.Matrix4().makeTranslation(0, axis === "z" ? radius : 0, axis === "z" ? 0 : radius);
      return { matrix: new THREE.Matrix4().makeTranslation(...d.position).multiply(turn).multiply(out).multiply(own), mirrored: false };
    });
  }
  const one = { matrix: place(d.position, d.rotation, false), mirrored: false };
  return d.mirror ? [one, { matrix: place(d.position, d.rotation, true), mirrored: true }] : [one];
}
/** The shape as seen in the glass: only what follows a path is different on the other side. */
export const mirrorShape = (s: DesignShape): DesignShape => (s.type === "tubo" ? { ...s, path: s.path.map(([x, y, z]) => [-x, y, z]) } : s);

/** Rounds worked out by the pattern for a part, instead of the ones the engine makes up. */
export type Worked = { surface: Surface; rows: Row[] };
export type WorkedFor = (index: number, mirrored: boolean) => Worked | null;

/** Turns a written design into parts the crochet engine can work, centred and filling the frame. */
export function designRecipe(design: Design, worked?: WorkedFor): Recipe {
  const parts: Part[] = [];
  const beads: Bead[] = [];
  const cords: Cord[] = [];
  const box = new THREE.Box3();
  const placed = new Map<string, { find: (at: LonLat) => Spot; matrix: THREE.Matrix4 }>();

  const add = (d: DesignPart, index: number, matrix: THREE.Matrix4, mirrored: boolean) => {
    const own = worked?.(index, mirrored);
    const surface = own?.surface ?? surfaceOf(mirrored ? mirrorShape(d.shape) : d.shape);
    const find = finder(surface);
    const spots = d.spots.map((s) => ({ ...s, p: find(mirrored ? flip(s.at) : s.at).p }));
    const paint = !spots.length && !d.bands.length ? d.color : (p: THREE.Vector3, _u: number, v: number) => {
      for (let i = spots.length - 1; i >= 0; i--) if (p.distanceTo(spots[i].p) < spots[i].r) return spots[i].color;
      return d.bands.find((b) => v >= b.from && v <= b.to)?.color ?? d.color;
    };
    const e = new THREE.Euler().setFromRotationMatrix(matrix);
    const at = new THREE.Vector3().setFromMatrixPosition(matrix);
    // Small things are worked with finer yarn.
    const around = new THREE.Box3();
    const p = new THREE.Vector3();
    for (let j = 0; j <= 12; j++) for (let i = 0; i < 16; i++) { surface(i / 16, j / 12, p); around.expandByPoint(p); box.expandByPoint(p.applyMatrix4(matrix)); }
    const dims = around.getSize(new THREE.Vector3()).toArray().sort((a, b) => a - b);
    const size = THREE.MathUtils.clamp(0.03 + dims[1] * 0.024, 0.03, 0.054);
    parts.push({ surface, paint, size, rows: own?.rows, position: at.toArray() as Vec3, rotation: [e.x, e.y, e.z] });
    if (!placed.has(d.id)) placed.set(d.id, { find, matrix });
  };

  design.parts.forEach((d, i) => placesOf(d).forEach(({ matrix, mirrored }) => add(d, i, matrix, mirrored)));

  const Z = new THREE.Vector3(0, 0, 1);
  const spin = new THREE.Quaternion();
  const mirrorX = new THREE.Matrix4().makeScale(-1, 1, 1);
  /** On the piece itself: details of a mirrored part go to both sides. */
  const onto = (on: string, at: LonLat, mirrored: boolean): Spot => {
    const { find, matrix } = placed.get(on)!;
    const twin = design.parts.find((p) => p.id === on)?.mirror;
    const { p, n } = find(mirrored && !twin ? flip(at) : at);
    p.applyMatrix4(matrix);
    n.transformDirection(matrix);
    if (mirrored && twin) { p.applyMatrix4(mirrorX); n.x *= -1; }
    return { p, n };
  };
  for (const d of design.details) for (const m of d.mirror ? [false, true] : [false]) {
    const { p, n } = onto(d.on, d.at, m);
    spin.setFromUnitVectors(Z, n);
    const e = new THREE.Euler().setFromQuaternion(spin);
    const [w, h] = d.size;
    const depth = d.type === "mejilla" ? 0.022 : d.type === "boton" ? 0.03 : d.type === "nariz" ? Math.min(w, h) * 0.7 : Math.min(w, h) * 0.72;
    beads.push({ position: p.addScaledVector(n, depth * 0.45 + 0.012).toArray() as Vec3, scale: [w, h, depth], color: d.color, gloss: d.type === "ojo", rotation: [e.x, e.y, e.z] });
    if (d.type === "ojo" && w > 0.03) {
      const g = p.clone().addScaledVector(n, depth * 0.86).add(new THREE.Vector3(-w * 0.3, h * 0.34, 0));
      const k = Math.min(w, h) * 0.2;
      beads.push({ position: g.toArray() as Vec3, scale: [k, k, k * 0.6], color: "#FFFFFF", gloss: true, rotation: [e.x, e.y, e.z] });
    }
  }
  for (const l of design.lines) for (const m of l.mirror ? [false, true] : [false]) {
    // Smoothed and with points in between, so it curves like sewn yarn and follows the piece.
    const curve = new THREE.SplineCurve(l.points.map((q) => new THREE.Vector2(...q)));
    const dense = curve.getPoints((l.points.length - 1) * 4).map((q): LonLat => [q.x, q.y]);
    cords.push({ points: dense.map((q) => { const { p, n } = onto(l.on, q, m); return p.addScaledVector(n, l.width * 0.6 + 0.02); }), radius: l.width, color: l.color });
  }

  // Whatever size it was written in, it fills the frame and stands on the floor.
  const c = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const yaw = design.view * DEG;
  // Seen from its own side, the depth takes up width too.
  const wide = Math.max(Math.abs(Math.cos(yaw)) * size.x + Math.abs(Math.sin(yaw)) * size.z * 0.9, size.z * 0.75);
  const scale = Math.min(2.2 / size.y, 2.35 / wide, 3);
  return { parts, beads, cords, scale, lift: -c.y * scale - 0.02, shift: [-c.x * scale, -c.z * scale], floor: (-size.y * scale) / 2 - 0.05 };
}
