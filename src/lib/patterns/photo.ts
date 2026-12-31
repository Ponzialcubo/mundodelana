import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { yarnBall } from "@/lib/wool/crochet";
import { paletteOf, type Design } from "@/lib/wool/design";
import { designRecipe, type WorkedFor } from "@/lib/wool/design-recipe";

/**
 * A studio photograph of a piece, taken in the browser: the same stitches of its pattern,
 * in twisted yarn with its fluff, lit by a window. It is made of many exposures, each one with
 * the light, the lens and the paper moved a little, so shadows and blur come out as in a camera.
 */

type Options = {
  width?: number;
  height?: number;
  exposures?: number;
  /** Chenille and the like: a coat of fluff all over. */
  plush?: boolean;
  onProgress?: (done: number) => void;
  signal?: AbortSignal;
};

/** Always the same photo for the same piece. */
function dice(seed = 11) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Evenly spread numbers: fewer exposures for the same smoothness. */
const halton = (i: number, base: number) => { let f = 1; let r = 0; for (let n = i + 1; n > 0; n = Math.floor(n / base)) { f /= base; r += f * (n % base); } return r; };

const TWIST = 5.2;
const EXPOSURE = 1.3;
const BUDGET_MS = 40_000;
/** One leg of the V: a strand of three twisted plies that comes out of the stitch below and dives into the next. */
function leg(side: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.05, -0.74, -0.2),
    new THREE.Vector3(side * 0.12, -0.42, 0.1),
    new THREE.Vector3(side * 0.26, 0.02, 0.2),
    new THREE.Vector3(side * 0.34, 0.4, 0.1),
    new THREE.Vector3(side * 0.3, 0.68, -0.2),
  ]);
  const L = 10;
  const A = 12;
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Vector3();
  const t = new THREE.Vector3();
  const x = new THREE.Vector3();
  const y = new THREE.Vector3();
  const Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i <= L; i++) {
    const k = i / L;
    curve.getPoint(k, c);
    curve.getTangent(k, t);
    x.crossVectors(t, Z).normalize();
    y.crossVectors(x, t).normalize();
    const plump = 0.245 * (0.72 + 0.28 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.08)));
    for (let j = 0; j <= A; j++) {
      const a = (j / A) * Math.PI * 2;
      const ply = Math.abs(Math.cos(1.5 * (a + side * TWIST * k)));
      const r = plump * (0.74 + 0.28 * Math.sqrt(ply));
      pos.push(c.x + (x.x * Math.cos(a) + y.x * Math.sin(a)) * r, c.y + (x.y * Math.cos(a) + y.y * Math.sin(a)) * r, c.z + (x.z * Math.cos(a) + y.z * Math.sin(a)) * r);
      const s = 0.7 + 0.3 * Math.pow(ply, 0.6);
      col.push(s, s, s);
      // The fibres run with the twist.
      uv.push((a + side * TWIST * k) / (Math.PI * 2), k);
      if (i && j) { const q = i * (A + 1) + j; idx.push(q - A - 2, q - 1, q - A - 1, q - A - 1, q - 1, q); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The cotton fibres of a strand: fine streaks along it. */
function fibres(rnd: () => number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#d6d6d6";
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const l = Math.round(150 + rnd() * 105);
    x.strokeStyle = `rgba(${l},${l},${l},.55)`;
    x.lineWidth = 0.8 + rnd() * 1.8;
    const [a, b, long] = [rnd() * 256, rnd() * 256, 30 + rnd() * 90];
    for (const dx of [-256, 0, 256]) { x.beginPath(); x.moveTo(a + dx, b); x.quadraticCurveTo(a + dx + rnd() * 10 - 5, b + long / 2, a + dx + rnd() * 14 - 7, b + long); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Loose fibres that stand out of a stitch. */
function fluff(rnd: () => number, hairs: number, plush: boolean): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  for (let i = 0; i < hairs; i++) {
    const side = i % 2 ? 1 : -1;
    const from = new THREE.Vector3(side * (0.1 + rnd() * 0.3), rnd() * 1.1 - 0.5, 0.2 + rnd() * 0.18);
    const dir = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, 0.25 + rnd() * 0.8).normalize();
    const bend = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() - 0.6).multiplyScalar(0.28);
    const across = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(rnd(), rnd(), rnd())).normalize();
    const long = plush ? 0.3 + rnd() * 0.35 : 0.16 + rnd() * rnd() * 0.5;
    const at = (k: number) => from.clone().addScaledVector(dir, long * k).addScaledVector(bend, k * k * long * 1.6);
    const wide = (k: number) => (plush ? 0.02 : 0.011) * (1 - k * 0.7);
    for (let s = 0; s < 3; s++) {
      const [a, b] = [at(s / 3), at((s + 1) / 3)];
      const [wa, wb] = [wide(s / 3), wide((s + 1) / 3)];
      const q = [a.clone().addScaledVector(across, wa), a.clone().addScaledVector(across, -wa), b.clone().addScaledVector(across, wb), b.clone().addScaledVector(across, -wb)];
      for (const v of [0, 1, 2, 2, 1, 3]) { pos.push(q[v].x, q[v].y, q[v].z); nor.push(0, 0, 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Seamless paper: the table bends up into the wall with no line between them. */
function paper(): THREE.BufferGeometry {
  const pts: [number, number][] = [[5, 0], [-1.6, 0]];
  for (let i = 1; i <= 14; i++) { const a = (i / 14) * (Math.PI / 2); pts.push([-1.6 - Math.sin(a) * 2.4, 2.4 - Math.cos(a) * 2.4]); }
  pts.push([-4, 9]);
  const pos: number[] = [];
  const idx: number[] = [];
  pts.forEach(([z, y], i) => { pos.push(-14, y, z, 14, y, z); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const DEVELOP = `
uniform sampler2D film; uniform float weight; varying vec2 vUv;
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 neutral(vec3 c) {
  float start = 0.8 - 0.04; float x = min(c.r, min(c.g, c.b));
  float off = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= off;
  float peak = max(c.r, max(c.g, c.b)); if (peak < start) return c;
  float d = 1.0 - start; float p = 1.0 - d * d / (peak + d - start); c *= p / peak;
  float g = 1.0 - 1.0 / (0.15 * (peak - p) + 1.0); return mix(c, vec3(p), g);
}
void main() {
  vec3 c = texture2D(film, vUv).rgb;
  vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.34;
  c = neutral(c * weight);
  c = mix(12.92 * c, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.16);
  c += (grain(gl_FragCoord.xy) - 0.5) * 0.012;
  gl_FragColor = vec4(c, 1.0);
}`;

export async function takePhoto(design: Design, worked: WorkedFor, { width = 1200, height = 1500, exposures = 72, plush = false, onProgress, signal }: Options = {}): Promise<string> {
  const canvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  const trash: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => { trash.push(x); return x; };
  try {
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.BasicShadowMap;
    renderer.autoClear = false;

    const scene = new THREE.Scene();
    const pmrem = keep(new THREE.PMREMGenerator(renderer));
    const env = keep(pmrem.fromScene(new RoomEnvironment(), 0.03)).texture;
    const rnd = dice();
    const recipe = designRecipe(design, worked);
    const { parts, beads = [], cords = [], lift = 0, scale = 1, shift = [0, 0], floor = -1.2 } = recipe;

    // ---------- The piece ----------
    const turn = new THREE.Group();
    turn.rotation.y = (design.view * Math.PI) / 180;
    const inner = new THREE.Group();
    inner.position.set(shift[0], lift, shift[1]);
    inner.scale.setScalar(scale);
    turn.add(inner);
    scene.add(turn);

    const stitch = keep(mergeGeometries([leg(-1), leg(1)])!);
    const total = parts.reduce((n, p) => n + (p.rows ?? []).reduce((a, r) => a + r.n, 0), 0);
    const hair = keep(fluff(rnd, plush ? 90 : total > 7000 ? 8 : 16, plush));
    const thread = keep(fibres(rnd));
    const yarn = keep(new THREE.MeshPhysicalMaterial({ roughness: 0.95, vertexColors: true, map: thread, bumpMap: thread, bumpScale: 1.6, sheen: 0.2, sheenRoughness: 0.7, sheenColor: new THREE.Color("#ffffff") }));
    const fibre = keep(new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }));
    const [o, a, b, tangent, up, normal, s] = Array.from({ length: 7 }, () => new THREE.Vector3());
    const m = new THREE.Matrix4();
    const wobble = new THREE.Matrix4();
    const color = new THREE.Color();
    const soft = new THREE.Color();

    for (const part of parts) {
      const rows = part.rows ?? [];
      const count = rows.reduce((n, r) => n + r.n, 0);
      if (!count) continue;
      const mesh = keep(new THREE.InstancedMesh(stitch, yarn, count));
      const fur = keep(new THREE.InstancedMesh(hair, fibre, count));
      // Stuffing is never perfectly even.
      const lumps = [0, 1, 2].map(() => ({ k: new THREE.Vector3(rnd() * 5 - 2.5, rnd() * 5 - 2.5, rnd() * 5 - 2.5), p: rnd() * 6 }));
      const swell = (p: THREE.Vector3, w: number) => lumps.reduce((n, l) => n + Math.sin(p.dot(l.k) * 1.7 + l.p), 0) * w * 0.07;
      const coreV: number[] = [];
      let i = 0;
      rows.forEach((row, r) => {
        const h = row.h ?? row.w ?? 0.07;
        // Where it closes the yarn bunches up instead of getting thinner.
        const w = Math.max(row.w ?? 0.07, h * 0.5);
        const next = rows[Math.min(rows.length - 1, r + 1)].v;
        const prev = rows[Math.max(0, r - 1)].v;
        const gap = Math.min(next - row.v || 1, row.v - prev || 1);
        coreV.push(row.v);
        for (let k = 0; k < row.n; k++, i++) {
          // One spiral from the first stitch to the last: every round climbs up to the next.
          const v = THREE.MathUtils.clamp(row.v + gap * (k / row.n - 0.5) * (row.n > 3 ? 1 : 0), 0.0005, 0.9995);
          const u = ((k + 0.5 * (r % 2)) / row.n) % 1;
          part.surface(u, v, o);
          part.surface(u + 0.003, v, a);
          part.surface(u - 0.003, v, b);
          tangent.subVectors(a, b).normalize();
          part.surface(u, Math.min(1, v + 0.004), a);
          part.surface(u, Math.max(0, v - 0.004), b);
          up.subVectors(a, b).normalize();
          normal.crossVectors(tangent, up).normalize();
          up.crossVectors(normal, tangent).normalize();
          color.set(typeof part.paint === "string" ? part.paint : part.paint(o, u, row.v));
          soft.copy(color).lerp(new THREE.Color("#ffffff"), 0.12);
          color.multiplyScalar(1.12 + rnd() * 0.12);
          mesh.setColorAt(i, color);
          fur.setColorAt(i, soft);
          o.addScaledVector(normal, swell(o, w) + (rnd() - 0.5) * w * 0.08 - w * 0.06);
          s.set(w * (1.03 + rnd() * 0.07), h * (1.0 + rnd() * 0.07), Math.min(w, h * 1.1) * (0.92 + rnd() * 0.14));
          m.makeBasis(tangent, up, normal);
          wobble.makeRotationZ((rnd() - 0.5) * 0.16 - 0.05);
          m.multiply(wobble).scale(s).setPosition(o);
          mesh.setMatrixAt(i, m);
          // Fluff is as long on a narrow stitch as on a wide one.
          m.makeBasis(tangent, up, normal).scale(s.setScalar((w + h) / 2)).setPosition(o);
          if (w < h * 0.6) m.scale(s.setScalar(0.5));
          m.multiply(wobble.makeRotationZ((rnd() - 0.5) * 0.9));
          if (rnd() > 0.5) m.multiply(wobble.makeScale(-1, 1, 1));
          fur.setMatrixAt(i, m);
        }
      });
      // The dark inside, seen between the stitches.
      const U = 48;
      const vs = [0.0005, ...coreV, 0.9995];
      const pos: number[] = [];
      const col: number[] = [];
      const idx: number[] = [];
      vs.forEach((v, j) => {
        const row = rows[Math.min(rows.length - 1, Math.max(0, j - 1))];
        for (let k = 0; k <= U; k++) {
          const u = k / U;
          part.surface(u, v, o);
          part.surface(u + 0.004, v, a);
          part.surface(u - 0.004, v, b);
          tangent.subVectors(a, b);
          part.surface(u, Math.min(1, v + 0.004), a);
          part.surface(u, Math.max(0, v - 0.004), b);
          normal.crossVectors(tangent, a.sub(b)).normalize();
          color.set(typeof part.paint === "string" ? part.paint : part.paint(o, u, v)).multiplyScalar(0.5);
          o.addScaledVector(normal, swell(o, row.w ?? 0.07) - (row.w ?? 0.07) * 0.1);
          pos.push(o.x, o.y, o.z);
          col.push(color.r, color.g, color.b);
          if (j && k) { const q = j * (U + 1) + k; idx.push(q - U - 2, q - U - 1, q - 1, q - U - 1, q, q - 1); }
        }
      });
      const inside = keep(new THREE.BufferGeometry());
      inside.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      inside.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      inside.setIndex(idx);
      inside.computeVertexNormals();
      const core = new THREE.Mesh(inside, keep(new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true, side: THREE.DoubleSide })));
      for (const x of [mesh, fur, core]) {
        if (part.position) x.position.set(...part.position);
        if (part.rotation) x.rotation.set(...part.rotation);
        x.castShadow = x !== fur;
        x.receiveShadow = true;
        x.frustumCulled = false;
        inner.add(x);
      }
    }

    // ---------- Eyes, buttons and embroidery ----------
    const ball = keep(new THREE.SphereGeometry(1, 40, 28));
    for (const d of beads) {
      // The spark in the eye is the real reflection of the window here.
      if (d.gloss && d.color === "#FFFFFF") continue;
      const mat = keep(d.gloss
        ? new THREE.MeshPhysicalMaterial({ color: "#0b080c", roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMap: env, envMapIntensity: 0.55 })
        : new THREE.MeshStandardMaterial({ color: d.color, roughness: 0.92 }));
      const mesh = new THREE.Mesh(ball, mat);
      mesh.position.set(...d.position);
      mesh.scale.set(...d.scale);
      if (d.rotation) mesh.rotation.set(...d.rotation);
      mesh.castShadow = mesh.receiveShadow = true;
      inner.add(mesh);
    }
    for (const c of cords) {
      // Embroidery thread: two plies wound round each other.
      const curve = new THREE.CatmullRomCurve3(c.points);
      const n = Math.max(12, Math.round(curve.getLength() / c.radius / 1.2));
      const frames = curve.computeFrenetFrames(n);
      const mat = keep(new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.9 }));
      for (const half of [0, Math.PI]) {
        const pts = Array.from({ length: n + 1 }, (_, i) => { const t = half + i * 0.55; return curve.getPoint(i / n).addScaledVector(frames.normals[i], Math.cos(t) * c.radius * 0.5).addScaledVector(frames.binormals[i], Math.sin(t) * c.radius * 0.5); });
        const mesh = new THREE.Mesh(keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, c.radius * 0.66, 7)), mat);
        mesh.castShadow = mesh.receiveShadow = true;
        inner.add(mesh);
      }
    }

    // ---------- The table ----------
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const point = new THREE.Vector3();
    inner.traverse((x) => {
      if (!(x instanceof THREE.InstancedMesh)) return;
      for (let i = 0; i < x.count; i += 2) { x.getMatrixAt(i, m); box.expandByPoint(point.setFromMatrixPosition(m).applyMatrix4(x.matrixWorld)); }
    });
    if (box.isEmpty()) box.set(new THREE.Vector3(-1, floor, -1), new THREE.Vector3(1, 1, 1));
    const size = box.getSize(new THREE.Vector3());
    const middle = box.getCenter(new THREE.Vector3());
    const ground = box.min.y - 0.012;
    const table = new THREE.Mesh(keep(paper()), keep(new THREE.MeshStandardMaterial({ color: "#f6ece4", roughness: 1 })));
    table.position.y = ground;
    table.receiveShadow = true;
    scene.add(table);

    // Two balls of the yarns it is made of, out of focus behind.
    const colors = paletteOf(design);
    [[0, 0.36, -0.86, -1.5], [1, 0.27, 1.02, -1.15]].forEach(([k, r, x, z]) => {
      const hex = colors[k as number] ?? colors[0];
      const { geometry, core } = yarnBall(hex);
      const mat = keep(new THREE.MeshStandardMaterial({ roughness: 0.95, vertexColors: true }));
      const skein = new THREE.Mesh(keep(geometry), mat);
      const heart = new THREE.Mesh(keep(core), keep(new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).multiplyScalar(0.4), roughness: 1 })));
      const g = new THREE.Group();
      g.add(skein, heart);
      g.scale.setScalar(r);
      g.position.set(middle.x + Math.sign(x) * (size.x / 2 + Math.abs(x) * 0.42), ground + r, box.min.z + z + 0.5);
      g.rotation.set(0.5, k * 1.4, 0.8);
      [skein, heart].forEach((q) => { q.castShadow = q.receiveShadow = true; });
      scene.add(g);
    });

    // ---------- Light and lens ----------
    const reach = Math.max(size.x, size.y, size.z) * 0.95 + 0.5;
    const lamp = (tint: string, power: number, map: number) => {
      const l = new THREE.DirectionalLight(tint, power);
      l.castShadow = true;
      l.shadow.mapSize.setScalar(map);
      l.shadow.bias = -0.0004;
      l.shadow.normalBias = 0.006;
      Object.assign(l.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 16 });
      l.target.position.copy(middle);
      scene.add(l, l.target);
      return l;
    };
    const sun = lamp("#fff1df", 2.35, 2048);
    const sky = lamp("#eef3ff", 1.75, 1536);
    scene.add(new THREE.HemisphereLight("#ffffff", "#f0d8c8", 0.62));
    const camera = new THREE.PerspectiveCamera(22, width / height, 0.5, 40);
    const half = Math.tan(THREE.MathUtils.degToRad(11));
    const distance = Math.max((size.y * 0.5 * 1.36) / half, (size.x * 0.5 * 1.34) / (half * camera.aspect)) + size.z * 0.4;
    const eye = new THREE.Vector3(middle.x, middle.y + distance * 0.13, middle.z + distance);
    const look = new THREE.Vector3(middle.x, middle.y + size.y * 0.02, middle.z);
    // Sharp on the face, soft behind.
    const focus = new THREE.Vector3(look.x, look.y, box.max.z - size.z * 0.22);

    const shot = keep(new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    const film = keep(new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, depthBuffer: false }));
    const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const sheet = keep(new THREE.PlaneGeometry(2, 2));
    const plain = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
    const expose = keep(new THREE.ShaderMaterial({ uniforms: { shot: { value: shot.texture }, part: { value: 1 / exposures } }, vertexShader: plain, fragmentShader: "uniform sampler2D shot; uniform float part; varying vec2 vUv; void main() { gl_FragColor = vec4(min(texture2D(shot, vUv).rgb, 6.0) * part, 1.0); }", blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false }));
    const develop = keep(new THREE.ShaderMaterial({ uniforms: { film: { value: film.texture }, weight: { value: 1 } }, vertexShader: plain, fragmentShader: DEVELOP, depthTest: false, depthWrite: false }));
    const quad = new THREE.Mesh(sheet, expose);
    quad.frustumCulled = false;
    const bench = new THREE.Scene();
    bench.add(quad);
    renderer.setClearColor("#000000", 0);
    renderer.setRenderTarget(film);
    renderer.clear();

    const began = performance.now();
    let taken = 0;
    for (let i = 0; i < exposures; i++) {
      // A slow phone makes do with fewer: a little more grain, the same photo.
      if (i >= 12 && performance.now() - began > BUDGET_MS) break;
      if (signal?.aborted) throw new DOMException("Foto cancelada", "AbortError");
      const [p, q, r2, t, e, f] = [2, 3, 5, 7, 11, 13].map((k) => halton(i, k));
      sun.position.set(-3.6 + (p - 0.5) * 3.4, 5 + (q - 0.5) * 2.8, 4.6 + (r2 - 0.5) * 1.6).add(middle);
      // The rest of the room: light from everywhere above the table.
      const high = Math.sqrt(0.03 + 0.97 * t);
      const flatness = Math.sqrt(1 - high * high);
      sky.position.set(Math.cos(e * Math.PI * 2) * flatness, high, Math.sin(e * Math.PI * 2) * flatness).multiplyScalar(8).add(middle);
      const lens = Math.sqrt(f) * distance * 0.0085;
      const spin = halton(i, 17) * Math.PI * 2;
      camera.position.copy(eye).add(point.set(Math.cos(spin) * lens, Math.sin(spin) * lens, 0));
      // The point in focus stays put while the lens moves around it.
      camera.lookAt(look.clone().add(point.multiplyScalar(-(focus.z - look.z) / Math.max(0.1, eye.z - focus.z))));
      camera.setViewOffset(width, height, halton(i, 19) - 0.5, halton(i, 23) - 0.5, width, height);
      camera.updateProjectionMatrix();
      renderer.setRenderTarget(shot);
      renderer.clear();
      renderer.render(scene, camera);
      quad.material = expose;
      renderer.setRenderTarget(film);
      renderer.render(bench, flat);
      taken = i + 1;
      onProgress?.(Math.max(taken / exposures, Math.min(0.97, (performance.now() - began) / BUDGET_MS)));
      // Leaves room for the page to keep moving.
      await new Promise((ok) => setTimeout(ok, 0));
      if (renderer.getContext().isContextLost()) throw new Error("El navegador ha cortado el 3D");
    }
    develop.uniforms.weight.value = (EXPOSURE * exposures) / taken;
    quad.material = develop;
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(bench, flat);
    return canvas.toDataURL("image/jpeg", 0.92);
  } finally {
    trash.forEach((x) => x.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
  }
}
