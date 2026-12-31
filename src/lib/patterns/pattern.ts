import * as THREE from "three";
import type { Row, Surface } from "@/lib/wool/crochet";
import type { Design, DesignPart, DesignShape, LonLat, Vec3 } from "@/lib/wool/design";
import { finder, mirrorShape, placesOf, surfaceOf, type WorkedFor } from "@/lib/wool/design-recipe";
import { nameColors, YARN_PRESETS, type PatternOptions } from "./gauge";
import { change, say, tidy, type Group } from "./stitches";

/**
 * From a designed piece to its written pattern. The AI decides the shapes; every round, stitch
 * and measure here is worked out from them, and the picture is drawn with the same rounds:
 * what is seen is what comes out by following the pattern.
 */

export type Step = {
  /** «V4», «V7-V12», «F1»; empty for a plain instruction. */
  label: string;
  text: string;
  /** Stitches at the end of the round. */
  n?: number;
  /** How many rounds it stands for. */
  times?: number;
  color?: string;
  /** How it is worked, to be able to check it. */
  groups?: Group[];
};
export type Technique = "espiral" | "anillo" | "aro" | "cordon" | "caja" | "corazon" | "estrella" | "bordado";
export type PatternPart = {
  id: string;
  name: string;
  count: number;
  technique: Technique;
  colors: string[];
  /** Size once made, in cm. */
  wide: number;
  high: number;
  stitches: number;
  start: string;
  steps: Step[];
  finish: string[];
  /** Rounds for the drawing, in the order they are worked. */
  outline: { n: number; color: string }[];
};
export type Pattern = {
  parts: PatternPart[];
  assembly: string[];
  face: string[];
  materials: { yarn: { hex: string; name: string; metres: number; grams: number }[]; other: string[] };
  names: Record<string, string>;
  stitches: number;
  rounds: number;
  pieces: number;
  hours: number;
  level: "Fácil" | "Intermedio" | "Avanzado";
  widthCm: number;
  /** Height from which no part is too small to be worked. Null when it is already fine. */
  betterCm: number | null;
};

const EYES = [3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 22, 24];
const cm = (mm: number) => Math.max(0.5, Math.round(mm / 5) / 2);
const es = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const partName = (id: string) => capital(id.replace(/[_-]+/g, " ").replace(/\s+\d+$/, "").trim() || "Pieza");

// ---------- Geometry ----------

/** An ellipsoid worked along another axis: a snout starts at its tip, an arm at the hand. */
function ellipsoidAlong([x, y, z]: Vec3, axis: "x" | "z"): Surface {
  return (u, v, o) => {
    const a = u * Math.PI * 2;
    const s = Math.sin(v * Math.PI);
    const c = Math.cos(v * Math.PI);
    if (axis === "z") o.set(Math.sin(a) * s * x, Math.cos(a) * s * y, c * z);
    else o.set(c * x, Math.sin(a) * s * y, Math.cos(a) * s * z);
  };
}

/** Whether a point (in the part's own space) is inside it. */
function insideOf(s: DesignShape): (p: THREE.Vector3) => boolean {
  switch (s.type) {
    case "bola": {
      if (s.cut) return () => false;
      const [x, y, z] = s.size;
      return (p) => (p.x / x) ** 2 + (p.y / y) ** 2 + (p.z / z) ** 2 < 1;
    }
    case "caja": {
      const [x, y, z] = s.size;
      return (p) => Math.abs(p.x / x) ** 5 + Math.abs(p.y / y) ** 5 + Math.abs(p.z / z) ** 5 < 1;
    }
    case "corazon":
    case "estrella": {
      const [x, y, z] = s.size;
      const k = s.type === "estrella" ? 0.7 : 0.95;
      return (p) => (p.x / (x * k)) ** 2 + (p.y / (y * k)) ** 2 + (p.z / z) ** 2 < 1;
    }
    case "torno": {
      const curve = new THREE.SplineCurve(s.profile.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(80);
      return (p) => {
        const r = Math.hypot(p.x, p.z / s.depth);
        let inside = false;
        for (let i = 0, j = curve.length - 1; i < curve.length; j = i++) {
          const [a, b] = [curve[i], curve[j]];
          if (a.y > p.y !== b.y > p.y && r < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
        }
        return inside;
      };
    }
    case "tubo": {
      const pts = new THREE.CatmullRomCurve3(s.path.map((q) => new THREE.Vector3(...q)), false, "centripetal").getSpacedPoints(32);
      return (p) => pts.some((q, i) => q.distanceTo(p) < s.radius[0] + ((s.radius[1] - s.radius[0]) * i) / 32);
    }
    case "aro":
      return (p) => Math.hypot(Math.hypot(p.x, p.z) - s.size[0], p.y) < s.size[1];
  }
}

/** Points of a surface in rings: rings[j][i]. */
function rings(f: Surface, V = 24, U = 20, matrix?: THREE.Matrix4): THREE.Vector3[][] {
  return Array.from({ length: V + 1 }, (_, j) => Array.from({ length: U }, (_, i) => {
    const p = new THREE.Vector3();
    f(i / U, j / V, p);
    return matrix ? p.applyMatrix4(matrix) : p;
  }));
}

const SAMPLES = 320;
/** How far along the work each v is, averaged over a few meridians, and how much there is around it. */
function measure(f: Surface) {
  const along = [0];
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  const M = 12;
  for (let i = 1; i <= SAMPLES; i++) {
    let d = 0;
    for (let k = 0; k < M; k++) { f(k / M, (i - 1) / SAMPLES, p); f(k / M, i / SAMPLES, q); d += p.distanceTo(q) / M; }
    along.push(along[i - 1] + d);
  }
  const length = along[SAMPLES] || 0.001;
  const vAt = (s: number) => {
    const t = Math.min(length, Math.max(0, s));
    let i = 1;
    while (i < SAMPLES && along[i] < t) i++;
    return (i - 1 + (t - along[i - 1]) / (along[i] - along[i - 1] || 1)) / SAMPLES;
  };
  const around = (v: number) => {
    let d = 0;
    f(0, v, p);
    for (let k = 1; k <= 72; k++) { f(k / 72, v, q); d += p.distanceTo(q); p.copy(q); }
    return d;
  };
  return { length, vAt, around, lengthAt: (v: number) => along[Math.round(v * SAMPLES)] };
}

// ---------- One part ----------

type Work = {
  part: DesignPart;
  index: number;
  technique: Technique;
  surface: Surface;
  mirrored: Surface;
  /** In the order they are worked. */
  rows: (Row & { color: string })[];
  /** Left open to be sewn on. */
  open: boolean;
  /** Rounds where the piece turns a sharp corner. */
  edges: Set<number>;
  host: Host | null;
};
type Host = { index: number; place: number };

const isShell = (s: DesignShape) => s.type === "bola" && !!s.cut;
const volume = (f: Surface, s: DesignShape) => {
  const b = new THREE.Box3().setFromPoints(rings(f, 16, 16).flat()).getSize(new THREE.Vector3());
  return b.x * b.y * b.z * (isShell(s) ? 0.2 : s.type === "aro" ? 0.2 : s.type === "tubo" ? 0.5 : 1);
};

export function makePattern(design: Design, options: PatternOptions): Pattern & { worked: WorkedFor } {
  const shapes = design.parts.map((p) => surfaceOf(p.shape));
  const places = design.parts.map(placesOf);
  const box = new THREE.Box3();
  design.parts.forEach((d, i) => places[i].forEach(({ matrix, mirrored }) => rings(mirrored ? surfaceOf(mirrorShape(d.shape)) : shapes[i], 16, 16, matrix).flat().forEach((p) => box.expandByPoint(p))));
  const size = box.getSize(new THREE.Vector3());
  const mm = (options.heightCm * 10) / Math.max(size.y, 0.05);
  // One stitch, in the units of the design.
  const w = 50 / options.st / mm;
  const h = 50 / options.rows / mm;

  // ---------- What each part is sewn to ----------
  const inside = design.parts.map((p) => insideOf(p.shape));
  const volumes = design.parts.map((p, i) => volume(shapes[i], p.shape));
  const inverse = places.map((ps) => ps.map(({ matrix }) => matrix.clone().invert()));
  const tmp = new THREE.Vector3();
  const buriedIn = (p: THREE.Vector3, j: number, k: number) => inside[j](tmp.copy(p).applyMatrix4(inverse[j][k]));
  const hosts = design.parts.map((_, i): Host | null => {
    const mine = rings(shapes[i], 14, 14, places[i][0].matrix).flat();
    let best: { index: number; place: number; score: number } | null = null;
    design.parts.forEach((_, j) => {
      if (i === j || volumes[j] < volumes[i] || (volumes[j] === volumes[i] && j > i)) return;
      places[j].forEach(({ matrix, mirrored }, k) => {
        const buried = mine.filter((p) => buriedIn(p, j, k)).length / mine.length;
        // Between two it goes into, the big one: a scarf is sewn to the neck, not to a paw.
        let score = buried * Math.cbrt(volumes[j]);
        if (buried < 0.02) {
          const theirs = rings(mirrored ? surfaceOf(mirrorShape(design.parts[j].shape)) : shapes[j], 14, 14, matrix).flat();
          let near = 99;
          for (const p of mine) for (const q of theirs) near = Math.min(near, p.distanceTo(q));
          score = -near;
        }
        if (!best || score > best.score) best = { index: j, place: k, score };
      });
    });
    return best;
  });

  // ---------- Rounds ----------
  const works: Work[] = design.parts.map((part, index) => {
    const s = part.shape;
    const host = hosts[index];
    const { matrix } = places[index][0];
    let surface = shapes[index];
    let mirrored = surfaceOf(mirrorShape(s));
    let technique: Technique = s.type === "caja" || s.type === "corazon" || s.type === "estrella" ? s.type : s.type === "aro" ? "aro" : "espiral";

    // The best way to work a ball: from the end that is far from where it is sewn.
    if (s.type === "bola" && !s.cut && !part.bands.length) {
      const pts = rings(surface, 16, 16, matrix).flat();
      const hidden = host ? pts.filter((p) => buriedIn(p, host.index, host.place)) : [];
      let axis: "x" | "y" | "z" = "y";
      if (hidden.length > pts.length * 0.12) {
        const c = hidden.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(hidden.length).applyMatrix4(matrix.clone().invert());
        const pull = [Math.abs(c.x) / s.size[0], Math.abs(c.y) / s.size[1], Math.abs(c.z) / s.size[2]];
        const flat = Math.min(...s.size) < Math.max(...s.size) * 0.5;
        // A flat piece (an ear) is worked from its tip, never through its thin side unless it lies on the other.
        axis = pull[2] > pull[1] * (flat && s.size[2] < s.size[1] ? 1.6 : 1.1) && pull[2] > pull[0] ? "z" : pull[0] > pull[1] * 1.3 ? "x" : "y";
      } else {
        const long = Math.max(...s.size);
        if (s.size[0] === long && long > s.size[1] * 1.25) axis = "x";
        else if (s.size[2] === long && long > s.size[1] * 1.25) axis = "z";
      }
      if (axis !== "y") surface = mirrored = ellipsoidAlong(s.size, axis);
    }
    if (s.type === "aro") {
      // Worked as a tube and sewn end to end.
      const ring = surfaceOf(s);
      surface = mirrored = (u, v, o) => ring(v, -u, o);
    }

    const m = measure(surface);
    const widest = Math.max(...Array.from({ length: 41 }, (_, i) => m.around(i / 40)));
    if (technique === "espiral" && widest / w < 3.4) technique = "cordon";
    if (technique === "aro" && widest / w < 3.6) technique = "cordon";
    if (technique !== "cordon" && technique !== "caja" && technique !== "aro" && (widest / w < 4.2 || m.length / h < 2.4) && !isShell(s)) technique = "bordado";
    if ((technique === "corazon" || technique === "estrella") && widest / w < 22) technique = "bordado";

    const color = (v: number) => part.bands.find((b) => v >= b.from && v <= b.to)?.color ?? part.color;
    const row = (s0: number, step: number, n: number) => { const v = m.vAt(s0); return { v, n, w: m.around(v) / n, h: step, color: color(v) }; };
    const edges = new Set<number>();

    if (technique === "cordon" || technique === "bordado") {
      const n = 3;
      const step = Math.max(h * 0.8, m.length / 60);
      const count = Math.max(1, Math.round(m.length / step));
      const rows = Array.from({ length: count }, (_, i) => row(((i + 0.5) / count) * m.length, m.length / count, n));
      return { part, index, technique, surface, mirrored, rows, open: false, edges, host };
    }
    if (technique === "aro") {
      const n = Math.max(5, Math.round(widest / w));
      const count = Math.max(6, Math.round(m.length / h));
      return { part, index, technique, surface, mirrored, rows: Array.from({ length: count }, (_, i) => row(((i + 0.5) / count) * m.length, m.length / count, n)), open: true, edges, host };
    }

    // Which end is hidden in the part it is sewn to: that one is left open.
    const V = 60;
    const cut = s.type === "bola" ? s.cut : undefined;
    let [from, to] = [0, m.length];
    let [openLow, openHigh] = [Boolean(cut && cut[0] > 0.02), Boolean(cut && cut[1] < 0.98)];
    // The main part is open at the neck, where the head goes on.
    const into = host ? [host] : hosts.flatMap((x, j) => (x?.index === index && volumes[j] > volumes[index] * 0.25 ? [{ index: j, place: 0 }] : []));
    if (!cut && into.length && technique === "espiral") {
      const hid = rings(surface, V, 16, matrix).map((ring) => ring.filter((p) => into.some((x) => buriedIn(p, x.index, x.place))).length / ring.length);
      const low = hid.findIndex((f) => f < 0.85);
      const high = hid.findLastIndex((f) => f < 0.85);
      if (low >= 0) {
        const a = low > 0 ? m.lengthAt(low / V) - h * 0.6 : 0;
        const b = high < V ? m.lengthAt(high / V) + h * 0.6 : m.length;
        const lowSide = a;
        const highSide = m.length - b;
        // Only one side can be the open one: the other gets closed as usual.
        if (lowSide > highSide && lowSide > h && m.length - a > h * 2.5) { from = a; openLow = true; }
        else if (highSide > h && b > h * 2.5) { to = b; openHigh = true; }
      }
    }
    // Worked from the closed end to the open one; with both closed, the base first.
    const ends = [0, 1].map((v) => { surface(0, v, tmp); return tmp.applyMatrix4(matrix).y; });
    // A head starts at the crown, a body at its base.
    const top = !host && s.type === "bola";
    const backwards = openLow !== openHigh ? openLow : (top ? ends[1] > ends[0] : ends[1] < ends[0] - 0.05);
    const closedStart = backwards ? !openHigh : !openLow;
    const closedEnd = backwards ? !openLow : !openHigh;
    if (!closedStart) technique = "anillo";
    const length = to - from;
    const count = Math.max(2, Math.round(length / h) - (closedStart && closedEnd ? 1 : 0));
    const step = length / (count + (closedStart && closedEnd ? 1 : 0));
    const at = (d: number) => (backwards ? to - d : from + d);
    // Ideal stitches at the far edge of each round.
    const raw = Array.from({ length: count }, (_, i) => m.around(m.vAt(at(Math.min(length, (closedStart ? i + 1 : i + 0.5) * step)))) / w);
    const n = tidy(raw, closedStart, closedEnd);
    const seen = (i: number) => (closedStart && closedEnd ? step * (0.62 + (i * (count - 0.24)) / Math.max(1, count - 1)) : (i + 0.55) * step);
    const rows = n.map((k, i) => row(at(Math.min(length, seen(i))), step, k));
    // Sharp corners: from a flat base to a wall.
    if (s.type === "torno") {
      const dir = (d: number) => { const [a, b] = [new THREE.Vector3(), new THREE.Vector3()]; surface(0.25, m.vAt(at(Math.max(0, d - step * 0.5))), a); surface(0.25, m.vAt(at(Math.min(length, d + step * 0.5))), b); return b.sub(a).normalize(); };
      let last = -9;
      for (let i = 2; i < count - (closedEnd ? 1 : 3); i++) {
        const turn = dir((i - 0.6) * step).angleTo(dir((i + 1.4) * step));
        if (turn > 1.05 && i - last > 3) { edges.add(i); last = i; }
      }
    }
    return { part, index, technique, surface, mirrored, rows, open: !closedEnd, edges, host };
  });

  // ---------- Finding places by round and stitch ----------
  const grids = works.map((k) => k.rows.map((r) => Array.from({ length: 48 }, (_, i) => { const p = new THREE.Vector3(); k.surface(i / 48, r.v, p); return p; })));
  /** Nearest round (from 1) and turn (0-1) to a point in the part's own space. */
  const locate = (i: number, p: THREE.Vector3) => {
    let best = { round: 1, u: 0, far: 99 };
    grids[i].forEach((ring, r) => ring.forEach((q, k) => { const d = q.distanceTo(p); if (d < best.far) best = { round: r + 1, u: k / 48, far: d }; }));
    return best;
  };
  const finders = new Map<number, (at: LonLat) => { p: THREE.Vector3 }>();
  const spotOn = (i: number, at: LonLat) => { if (!finders.has(i)) finders.set(i, finder(shapes[i])); return locate(i, finders.get(i)!(at).p); };
  const gap = (u1: number, u2: number) => { const d = Math.abs(u1 - u2) % 1; return Math.min(d, 1 - d); };
  const between = (r: number, i: number) => { const t = works[i].rows.length; const a = Math.min(Math.max(1, r), Math.max(1, t - 1)); return `las vueltas ${a} y ${a + 1}`; };

  // ---------- Writing each part ----------
  const everyColor = [...new Set(design.parts.flatMap((p) => [p.color, ...p.bands.map((b) => b.color), ...p.spots.map((b) => b.color)]))];
  const names = nameColors([...everyColor, ...new Set(design.lines.map((l) => l.color)), ...design.details.filter((d) => d.type !== "ojo").map((d) => d.color)]);
  const totals = new Map<string, number>();
  const spend = (hex: string, metres: number) => totals.set(hex, (totals.get(hex) ?? 0) + metres);
  const perStitch = ((50 / options.st) * 6) / 1000;
  const seenNames = new Map<string, number>();

  const parts = works.map((k): PatternPart => {
    const { part, rows, technique } = k;
    const count = places[k.index].length;
    const steps: Step[] = [];
    const finish: string[] = [];
    const b = new THREE.Box3().setFromPoints(rings(k.surface, 24, 24).flat()).getSize(new THREE.Vector3()).multiplyScalar(mm).toArray().sort((x, y) => y - x);
    const thin = b[2] < b[1] * 0.62 && !["aro", "cordon", "bordado"].includes(technique);
    const stuffing = isShell(part.shape) ? "" : b[2] < 9 ? "No lleva relleno." : thin ? "Aplánala con la mano. No lleva relleno, o solo una pizca." : b[1] < 22 ? "Rellena poco a poco, ayudándote del mango del ganchillo." : "Rellena con firmeza a medida que avanzas, sin que se abran los puntos.";
    const first = rows[0]?.color ?? part.color;
    let stitches = rows.reduce((n, r) => n + r.n, 0);
    let colors = [...new Set(rows.map((r) => r.color))];
    let outline = rows.map((r) => ({ n: r.n, color: r.color }));
    let start = "";
    const label = (a: number, z: number) => (a === z ? `V${a}` : `V${a}-V${z}`);
    const push = (s: Step) => {
      const last = steps[steps.length - 1];
      const m = last && /^V(\d+)(?:-V(\d+))?$/.exec(last.label);
      if (m && last.text === s.text && last.n === s.n && last.color === s.color && s.groups?.every((g) => !g.op)) { last.label = label(+m[1], +s.label.slice(1)); last.times = (last.times ?? 1) + 1; }
      else steps.push(s);
    };

    if (technique === "espiral" || technique === "anillo" || technique === "aro") {
      let shifted = false;
      rows.forEach((r, i) => {
        const text = (t: string) => (i > 0 && r.color !== rows[i - 1].color ? `Cambia a ${names[r.color].toLowerCase()}. ${t}` : t);
        if (i === 0) {
          if (technique === "anillo") { push({ label: "", text: `Cadeneta de ${r.n} puntos. Ciérrala en anillo con 1 pr, sin que se retuerza.`, color: r.color }); push({ label: "V1", text: "1 pb en cada punto de cadeneta", n: r.n, color: r.color }); }
          else push({ label: "V1", text: `Anillo mágico con ${r.n} pb`, n: r.n, color: r.color });
          return;
        }
        const from = rows[i - 1].n;
        const groups = change(from, r.n, shifted);
        if (from !== r.n) shifted = !shifted;
        const edge = k.edges.has(i);
        push({ label: `V${i + 1}`, text: text(edge ? `Coge solo la hebra de atrás: ${say(groups)}` : say(groups)), n: r.n, color: r.color, groups });
      });
      start = technique === "aro" ? "Tubo recto que luego se cierra en círculo" : technique === "anillo" ? "Por el borde de abajo" : k.open ? "Por la punta" : "Por el centro de un extremo";
      if (technique !== "anillo" && !isShell(part.shape) && stuffing) finish.push(stuffing);
      if (technique === "aro") finish.push("Junta los dos extremos y cóselos punto con punto para cerrar el círculo.");
      else if (k.open) finish.push(isShell(part.shape) ? "Termina con 1 pr y deja una hebra larga para coser." : "No la cierres: 1 pr, corta y deja una hebra larga para coser.");
      else finish.push(`Corta la hebra, pásala por los ${rows[rows.length - 1].n} puntos que quedan, tira para cerrar y esconde el cabo.`);
    } else if (technique === "cordon") {
      const mmLong = measure(k.surface).length * mm;
      const n = Math.max(3, Math.round(mmLong / (50 / options.st)));
      const ring = part.shape.type === "aro";
      steps.push({ label: "", text: `Cadeneta de ${n} puntos (unos ${es(cm(mmLong))} cm).`, color: first });
      steps.push({ label: "F1", text: "Desde la 2ª cadeneta, 1 pr en cada punto", n: n - 1, color: first });
      stitches = n * 2;
      outline = [];
      start = "Cordón fino";
      finish.push(ring ? "Une los extremos para formar el círculo y deja hebra para coser." : "Deja hebra en los dos extremos para coser. Si tiene que aguantar la forma, mete un alambre forrado.");
    } else if (technique === "bordado") {
      stitches = 12;
      outline = [];
      colors = [part.color];
      start = "A mano";
      steps.push({ label: "", text: `Es muy pequeña a este tamaño (unos ${es(cm(b[0]))} cm): bórdala con varias puntadas juntas o usa un botón o un pompón.`, color: part.color });
    } else if (technique === "caja" && part.shape.type === "caja") {
      const [x, y, z] = part.shape.size;
      const a = Math.max(3, Math.round((2 * x) / w));
      const f = Math.max(2, Math.round((2 * z) / h));
      const walls = Math.max(1, Math.round((2 * y) / h));
      const n = 2 * a + 2 * f;
      steps.push({ label: "", text: `Cadeneta de ${a + 1} puntos.`, color: part.color });
      steps.push({ label: "F1", text: `Desde la 2ª cadeneta, ${a} pb. Gira`, n: a, color: part.color });
      steps.push({ label: f > 2 ? `F2-F${f}` : "F2", text: "1 cadeneta, 1 pb en cada punto. Gira", n: a, times: f - 1, color: part.color });
      steps.push({ label: "V1", text: `Rodea la base: ${a} pb en cada lado largo y ${f} pb en cada lateral`, n, color: part.color });
      steps.push({ label: "V2", text: "Coge solo la hebra de atrás: 1 pb en cada punto", n, color: part.color });
      if (walls > 2) steps.push({ label: walls > 3 ? `V3-V${walls}` : "V3", text: "1 pb en cada punto", n, times: walls - 2, color: part.color });
      stitches = 2 * a * f + n * (walls + 1);
      colors = [part.color];
      start = "Por la base, en filas";
      finish.push(`Teje otra base igual (F1-F${f}) para la tapa y deja hebra larga.`, "Mete un cartón o plástico cortado a medida si quieres las caras rectas, rellena y cose la tapa.");
    } else if (technique === "corazon") {
      const top = Math.max(24, Math.round(Math.max(...rows.map((r) => r.n)) / 12) * 12);
      const lobe = top / 2;
      let r = 1;
      steps.push({ label: "V1", text: "Primer lóbulo: anillo mágico con 6 pb", n: 6, color: part.color });
      for (let n = 6; n < lobe; n += 6) steps.push({ label: `V${++r}`, text: say(change(n, n + 6)), n: n + 6, color: part.color, groups: change(n, n + 6) });
      const even = Math.max(1, Math.round(lobe / 10));
      steps.push({ label: label(r + 1, r + even), text: "1 pb en cada punto", n: lobe, times: even, color: part.color });
      r += even;
      steps.push({ label: "", text: "Corta la hebra. Teje otro lóbulo igual, sin cortar.", color: part.color });
      steps.push({ label: `V${++r}`, text: `Une los dos lóbulos: ${lobe} pb alrededor del segundo y ${lobe} pb alrededor del primero`, n: top, color: part.color });
      let n = top;
      const down = Math.max(top / 12, Math.round(rows.length * 0.62));
      for (let i = 1; i <= down; i++) {
        const next = Math.max(6, Math.min(n, Math.max(Math.ceil(n / 2 / 6) * 6, Math.round((top - ((top - 6) * i) / down) / 6) * 6)));
        const groups = change(n, next, i % 2 === 0);
        r++;
        const s: Step = { label: `V${r}`, text: say(groups), n: next, color: part.color, groups };
        push(s);
        n = next;
      }
      stitches = steps.reduce((t, s) => t + (s.n ?? 0) * (s.times ?? 1), 0) + 6 * lobe;
      colors = [part.color];
      start = "Por los dos lóbulos de arriba";
      finish.push("Cose el hueco que queda entre los dos lóbulos.", stuffing, `Corta la hebra, pásala por los ${n} puntos que quedan y tira para cerrar.`);
    } else if (technique === "estrella" && part.shape.type === "estrella") {
      const p = Math.max(3, Math.round((part.shape.size[0] * 0.5) / h));
      steps.push({ label: "V1", text: "Anillo mágico con 5 pb", n: 5, color: part.color });
      for (let i = 2; i <= p; i++) { const groups = change(5 * (i - 1), 5 * i); steps.push({ label: `V${i}`, text: say(groups), n: 5 * i, color: part.color, groups }); }
      steps.push({ label: "F1", text: `Primera punta: ${p} pb. Gira`, n: p, color: part.color });
      steps.push({ label: p > 2 ? `F2-F${p}` : "F2", text: "1 cadeneta, 1 dism, 1 pb en cada punto hasta el final. Gira (queda 1 punto menos en cada fila)", n: 1, times: p - 1, color: part.color });
      steps.push({ label: "", text: "Baja por el borde de la punta con pr y repite F1 en el lado siguiente hasta tener 5 puntas.", color: part.color });
      stitches = 2 * ((5 * p * (p + 1)) / 2 + 5 * ((p * (p + 1)) / 2));
      colors = [part.color];
      start = "Por el centro, dos caras iguales";
      finish.push("Teje otra cara igual.", "Pon las dos caras juntas y únelas con 1 vuelta de pb (3 pb en cada punta). Rellena un poco antes de cerrar.");
    }

    // Patches: a flat circle sewn on, or embroidery when they are tiny.
    for (const s of part.spots) {
      const at = spotOn(k.index, s.at);
      const r = Math.round(s.r / h);
      const where = `centrada en la vuelta ${at.round}`;
      if (r < 1) { finish.push(`Mancha en ${names[s.color].toLowerCase()}: bórdala con unas puntadas, ${where}.`); spend(s.color, 0.3 * count); continue; }
      const k2 = Math.min(r, 12);
      const circle = k2 === 1 ? "anillo mágico con 6 pb" : `anillo mágico con 6 pb y sube 6 puntos por vuelta hasta ${k2 * 6} (${k2} vueltas)`;
      finish.push(`Mancha en ${names[s.color].toLowerCase()}: ${circle}. Cósela plana, ${where}.`);
      spend(s.color, 3 * k2 * (k2 + 1) * perStitch * 1.15 * count + 0.4 * count);
      colors = [...new Set([...colors, s.color])];
    }

    if (["espiral", "anillo", "aro"].includes(technique)) rows.forEach((r) => spend(r.color, r.n * perStitch * 1.12 * count));
    else spend(part.color, stitches * perStitch * 1.12 * count);
    spend(part.color, 0.5 * count);

    const base = partName(part.id);
    const again = (seenNames.get(base) ?? 0) + 1;
    seenNames.set(base, again);
    return { id: part.id, name: again > 1 ? `${base} ${again}` : base, count, technique, colors, wide: cm(b[1]), high: cm(b[0]), stitches, start, steps, finish: finish.filter(Boolean), outline };
  });

  // ---------- Face ----------
  const face: string[] = [];
  const eyes = new Map<number, number>();
  const byId = (id: string) => design.parts.findIndex((p) => p.id === id);
  for (const d of design.details) {
    const i = byId(d.on);
    if (i < 0) continue;
    const at = spotOn(i, d.at);
    const twin = design.parts[i].mirror;
    const pair = d.mirror && !twin;
    const n = works[i].rows[at.round - 1]?.n ?? 6;
    const apart = pair ? Math.max(1, Math.round(gap(at.u, spotOn(i, [-d.at[0], d.at[1]]).u) * n) - 1) : 0;
    const where = `en «${parts[i].name.toLowerCase()}», entre ${between(at.round, i)}${apart ? `, con ${apart} ${apart === 1 ? "punto" : "puntos"} entre ${d.type === "ojo" ? "ellos" : "uno y otro"}` : ""}`;
    const mmWide = d.size[0] * 2 * mm;
    const units = (pair ? 2 : 1) * (d.mirror && twin ? 2 : 1);
    if (d.type === "ojo") {
      if (mmWide < 2.6) { face.push(`${units > 1 ? "Ojos" : "Ojo"}: bórdalos con un nudo en ${names[d.color]?.toLowerCase() ?? "negro"}, ${where}.`); continue; }
      const e = EYES.reduce((a, x) => (Math.abs(x - mmWide) < Math.abs(a - mmWide) ? x : a));
      eyes.set(e, (eyes.get(e) ?? 0) + units);
      face.push(`${units > 1 ? "Ojos" : "Ojo"} de seguridad de ${e} mm: ${where}. Ponlos antes de rellenar y cerrar.`);
    } else {
      const c = (names[d.color] ?? "").toLowerCase();
      const wide = `${es(Math.max(0.3, Math.round(mmWide) / 10))} cm de ancho`;
      face.push(d.type === "nariz" ? `Nariz: bórdala en ${c}, de unos ${wide}, ${where}.` : d.type === "mejilla" ? `${units > 1 ? "Mejillas" : "Mejilla"}: puntadas horizontales en ${c} o un toque de colorete, de unos ${wide}, ${where}.` : `${units > 1 ? "Botones" : "Botón"} de ${Math.max(3, Math.round(mmWide))} mm en ${c}: ${where}.`);
      spend(d.color, d.type === "boton" ? 0 : 0.4 * units);
    }
  }
  for (const l of design.lines) {
    const i = byId(l.on);
    if (i < 0) continue;
    const at = l.points.map((p) => spotOn(i, p));
    const r = at.map((x) => x.round);
    const [a, z] = [Math.min(...r), Math.max(...r)];
    const n = works[i].rows[at[0].round - 1]?.n ?? 6;
    const wide = Math.max(1, Math.round(gap(at[0].u, at[at.length - 1].u) * n));
    const c = (names[l.color] ?? "negro").toLowerCase();
    face.push(`Bordado en ${c} en «${parts[i].name.toLowerCase()}»${l.mirror ? ", igual a los dos lados" : ""}: ${a === z ? `sobre la vuelta ${a}` : `de la vuelta ${at[0].round} a la ${at[at.length - 1].round === at[0].round ? (a === at[0].round ? z : a) : at[at.length - 1].round}`}, ocupando ${wide} ${wide === 1 ? "punto" : "puntos"} de ancho. Mira la foto para la forma.`);
    spend(l.color, 0.5 * (l.mirror ? 2 : 1));
  }

  // ---------- Putting it together ----------
  const assembly: string[] = [];
  const world = (i: number) => rings(works[i].surface, 16, 16, places[i][0].matrix).flat();
  const order = works.map((_, i) => i).filter((i) => works[i].host).sort((a, b) => volumes[b] - volumes[a]);
  for (const i of order) {
    const k = works[i];
    const { index: j, place } = k.host!;
    const inv = inverse[j][place];
    const contactOf = (which: number) => {
      const pts = rings(places[i][which].mirrored ? k.mirrored : k.surface, 20, 16, places[i][which].matrix).flat().map((p) => p.applyMatrix4(inv)).map((p) => locate(j, p));
      const near = pts.filter((p) => p.far < Math.max(h, w) * 0.9);
      return near.length ? near : [pts.reduce((a, p) => (p.far < a.far ? p : a))];
    };
    const mean = (ps: { u: number }[]) => { const [x, y] = ps.reduce(([x, y], p) => [x + Math.cos(p.u * 2 * Math.PI), y + Math.sin(p.u * 2 * Math.PI)], [0, 0]); return { u: (Math.atan2(y, x) / (2 * Math.PI) + 1) % 1, tight: Math.hypot(x, y) / ps.length }; };
    const touch = contactOf(0);
    const rs = touch.map((p) => p.round);
    const [a, z] = [Math.min(...rs), Math.max(...rs)];
    const m = mean(touch);
    const c0 = new THREE.Box3().setFromPoints(world(i)).getCenter(new THREE.Vector3());
    const cj = new THREE.Box3().setFromPoints(rings(works[j].surface, 16, 16, places[j][place].matrix).flat()).getCenter(new THREE.Vector3());
    const d = c0.clone().sub(cj).normalize();
    const count = places[i].length;
    const paired = count === 2 && k.part.mirror;
    const side = Math.abs(d.x) > 0.3 ? (paired ? "a cada lado" : d.x > 0 ? "a la derecha según se mira" : "a la izquierda según se mira") : "";
    const front = d.z > 0.45 ? "por delante" : d.z < -0.45 ? "por detrás" : "";
    const high = d.y > 0.6 ? "arriba" : d.y < -0.6 ? "por debajo" : "";
    const where = [high, front, side].filter(Boolean);
    const total = works[j].rows.length;
    const hostName = parts[j].name.toLowerCase();
    const me = parts[i].name.toLowerCase();
    const rowsText = works[j].technique === "bordado" || total < 3 ? "" : isShell(k.part.shape) ? `con el borde a la altura de la vuelta ${a <= 2 ? z : a}` : k.technique === "aro" ? `alrededor, a la altura de la vuelta ${Math.round((a + z) / 2)}` : m.tight < 0.35 && !paired ? (a <= 2 ? `centrada en el inicio, hasta la vuelta ${z}` : z >= total - 1 ? `centrada en el final, desde la vuelta ${a}` : a === z ? `alrededor de la vuelta ${a}` : `alrededor, entre las vueltas ${a} y ${z}`) : a === z ? `en la vuelta ${a}` : `entre las vueltas ${a} y ${z}`;
    let spacing = "";
    if (paired) {
      const other = contactOf(1);
      const n = Math.max(...touch.map((p) => works[j].rows[p.round - 1].n));
      const reach = Math.max(...touch.map((p) => gap(p.u, m.u)));
      const free = Math.round((gap(m.u, mean(other).u) - reach * 2) * n);
      if (free > 0 && rowsText) spacing = `, dejando ${free} ${free === 1 ? "punto" : "puntos"} entre las dos`;
    }
    const verb = isShell(k.part.shape) ? "Coloca" : k.technique === "aro" ? "Ajusta" : "Cose";
    const what = count > 2 ? `las ${count} piezas de «${me}»` : paired ? `las dos piezas de «${me}»` : `«${me}»`;
    assembly.push(`${verb} ${what} a «${hostName}»${where.length ? ` ${where.join(", ")}` : ""}${rowsText ? `, ${rowsText}` : ""}${spacing}${count > 2 ? ", repartidas por igual en círculo" : ""}.${isShell(k.part.shape) ? " Sujétala con alfileres, comprueba la forma y cose el borde." : ""}`);
  }
  if (assembly.length) assembly.unshift("Sujeta todas las piezas con alfileres antes de coser y compáralas con la foto.");
  assembly.push("Esconde los cabos dentro del relleno y comprueba que cada pieza queda bien firme.");

  // ---------- Materials ----------
  const preset = YARN_PRESETS.find((y) => y.key === options.yarn)!;
  const yarn = [...totals].filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]).map(([hex, m]) => {
    const metres = Math.max(1, Math.ceil(m * 1.1));
    return { hex, name: names[hex], metres, grams: Math.max(1, Math.ceil((metres * 50) / preset.metresPer50g)) };
  });
  const other = [
    `Ganchillo de ${es(options.hook)} mm`,
    ...[...eyes].map(([e, n]) => `${n} ${n === 1 ? "ojo" : "ojos"} de seguridad de ${e} mm`),
    "Relleno de fibra hipoalergénica",
    "Aguja lanera, tijeras, alfileres y marcador de vueltas",
  ];
  const stitches = parts.reduce((n, p) => n + p.stitches * p.count, 0);
  const pieces = parts.reduce((n, p) => n + p.count, 0);
  const rounds = works.reduce((n, k, i) => n + (k.technique === "bordado" ? 0 : k.rows.length) * parts[i].count, 0);
  // A ball needs at least 6 stitches around.
  const tight = works.filter((k) => k.technique !== "cordon" && k.technique !== "aro").map((k) => { const m = measure(k.surface); return Math.max(...Array.from({ length: 21 }, (_, i) => m.around(i / 20))) / w; });
  const smallest = Math.min(99, ...tight);
  const better = Math.ceil((options.heightCm * 6.5) / smallest);
  const betterCm = smallest < 5 && better <= 60 ? better : null;
  const hours = Math.max(1, Math.round((stitches / 850 + pieces * 0.18 + face.length * 0.08) * 2) / 2);
  const score = pieces + everyColor.length + (rounds > 200 ? 6 : 0) + (works.some((k) => ["caja", "corazon", "estrella"].includes(k.technique)) ? 3 : 0);

  return {
    parts, assembly, face, names, betterCm, stitches, rounds, pieces, hours,
    materials: { yarn, other },
    level: score < 11 ? "Fácil" : score < 27 ? "Intermedio" : "Avanzado",
    widthCm: Math.round((size.x * mm) / 5) / 2,
    worked: (index, mirrored) => ({ surface: mirrored ? works[index].mirrored : works[index].surface, rows: [...works[index].rows].sort((a, b) => a.v - b.v) }),
  };
}

/** What each abbreviation means, only the ones this pattern uses. */
export function abbreviations(p: Pattern): [string, string][] {
  const all = p.parts.flatMap((x) => x.steps.map((s) => s.text)).join(" ");
  return ([
    ["pb", "punto bajo", true],
    ["aum", "aumento: 2 pb en el mismo punto", /\baum\b/.test(all)],
    ["dism", "disminución invisible: 1 pb que une 2 puntos, cogiendo solo la hebra de delante", /\bdism\b/.test(all)],
    ["pr", "punto raso o deslizado", true],
    ["V", "vuelta, en espiral y sin cerrar con punto raso. Marca el primer punto de cada una", true],
    ["F", "fila, girando la labor al final", /\bF\d/.test(p.parts.flatMap((x) => x.steps.map((s) => s.label)).join(" "))],
    ["( ) × 6", "repite 6 veces lo que va entre paréntesis", /×/.test(all)],
    ["[18]", "puntos que tienes al terminar la vuelta", true],
  ] as [string, string, boolean][]).filter((x) => x[2]).map(([a, b]) => [a, b]);
}

/** The whole pattern as plain text, to paste in a message or a document. */
export function patternText(title: string, p: Pattern, o: PatternOptions, tips: string[], notes: string): string {
  const out = [title.toUpperCase(), `Mide unos ${es(o.heightCm)} cm de alto · ${p.level} · ${p.pieces} piezas`, "", "MATERIALES", ...p.materials.yarn.map((y) => `- ${y.name}: ${y.grams} g (${y.metres} m)`), ...p.materials.other.map((x) => `- ${x}`), `- Muestra: ${es(o.st)} pb y ${es(o.rows)} vueltas en 5 cm`, "", "ABREVIATURAS", ...abbreviations(p).map(([a, b]) => `- ${a}: ${b}`)];
  for (const x of p.parts) {
    out.push("", `${x.name.toUpperCase()}${x.count > 1 ? ` (haz ${x.count})` : ""} · ${x.colors.map((c) => p.names[c]).join(", ")}`);
    x.steps.forEach((s) => out.push(`${s.label ? `${s.label}: ` : ""}${s.text}${s.n ? ` [${s.n}]` : ""}`));
    out.push(...x.finish);
  }
  if (p.face.length) out.push("", "CARA Y DETALLES", ...p.face.map((x) => `- ${x}`));
  out.push("", "MONTAJE", ...p.assembly.map((x, i) => `${i + 1}. ${x}`));
  if (tips.length) out.push("", "CONSEJOS", ...tips.map((x) => `- ${x}`));
  if (notes.trim()) out.push("", "NOTAS", notes.trim());
  return out.join("\n");
}
