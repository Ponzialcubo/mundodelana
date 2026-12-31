/**
 * A crochet piece written down as data: what the server's agent answers with when
 * someone describes a piece in «Otra cosa». Client and server safe (no three.js here).
 * Everything that comes from the agent goes through cleanDesign before it is used.
 */

export type Vec3 = [number, number, number];
/** Longitude (0 = front, 90 = its left side as seen by us on the right) and latitude (90 = top), in degrees. */
export type LonLat = [number, number];

export type DesignShape =
  | { type: "bola"; size: Vec3; cut?: [number, number] }
  | { type: "caja"; size: Vec3 }
  | { type: "torno"; profile: [number, number][]; depth: number }
  | { type: "tubo"; path: Vec3[]; radius: [number, number]; flat: number }
  | { type: "aro"; size: [number, number] }
  | { type: "corazon"; size: Vec3 }
  | { type: "estrella"; size: Vec3 };

export type DesignPart = {
  id: string;
  shape: DesignShape;
  color: string;
  position: Vec3;
  rotation: Vec3;
  mirror: boolean;
  /** Repeated in a circle: petals, legs, a mane. */
  repeat?: { n: number; radius: number; axis: "y" | "z" };
  /** Rounds in another colour, from bottom (0) to top (1). */
  bands: { from: number; to: number; color: string }[];
  /** Patches in another colour. */
  spots: { at: LonLat; r: number; color: string }[];
};

export type DesignDetail = { on: string; type: "ojo" | "nariz" | "mejilla" | "boton"; at: LonLat; size: [number, number]; color: string; mirror: boolean };
export type DesignLine = { on: string; points: LonLat[]; width: number; color: string; mirror: boolean };
/** view: how far it is turned to be seen from its best side, in degrees. */
export type Design = { title: string; note: string; view: number; parts: DesignPart[]; details: DesignDetail[]; lines: DesignLine[] };

const MAX_PARTS = 34;

const num = (x: unknown, min: number, max: number, d: number) => {
  const n = typeof x === "number" ? x : Number(x);
  return Number.isFinite(n) ? Math.round(Math.min(max, Math.max(min, n)) * 1000) / 1000 : d;
};
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const vec = (x: unknown, min: number, max: number, d: number): Vec3 => [0, 1, 2].map((i) => num(list(x)[i], min, max, d)) as Vec3;
const hex = (x: unknown, d = "#F5A0C4") => (typeof x === "string" && /^#[0-9a-f]{6}$/i.test(x.trim()) ? x.trim().toUpperCase() : d);
const words = (x: unknown, max: number) => (typeof x === "string" ? x.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "");
/** Whole sentences up to a length: never cut halfway. */
const sentences = (t: string, max: number) => {
  if (t.length <= max) return t;
  const end = t.slice(0, max).lastIndexOf(". ");
  return end > 40 ? t.slice(0, end + 1) : `${t.slice(0, t.lastIndexOf(" ", max))}…`;
};
const lonlat = (x: unknown): LonLat => [num(list(x)[0], -180, 180, 0), num(list(x)[1], -90, 90, 0)];

function shape(p: Record<string, unknown>): DesignShape | null {
  const size = vec(p.size, 0.03, 1.6, 0.3);
  switch (p.type) {
    case "bola": {
      const c = list(p.cut);
      const a = num(c[0], 0, 0.9, 0);
      const b = num(c[1], 0.1, 1, 1);
      return { type: "bola", size, ...(c.length === 2 && b - a > 0.08 && b - a < 0.99 ? { cut: [a, b] as [number, number] } : {}) };
    }
    case "caja":
    case "corazon":
    case "estrella":
      return { type: p.type, size };
    case "torno": {
      const profile = list(p.profile).slice(0, 14).map((q) => [num(list(q)[0], 0, 1.5, 0), num(list(q)[1], -1.8, 1.8, 0)] as [number, number]);
      return profile.length > 1 ? { type: "torno", profile, depth: num(p.depth, 0.15, 1.5, 1) } : null;
    }
    case "tubo": {
      const path = list(p.path).slice(0, 10).map((q) => vec(q, -2, 2, 0)).filter((q, i, all) => !i || Math.hypot(q[0] - all[i - 1][0], q[1] - all[i - 1][1], q[2] - all[i - 1][2]) > 0.01);
      const r = Array.isArray(p.radius) ? p.radius : [p.radius, p.radius];
      return path.length > 1 ? { type: "tubo", path, radius: [num(r[0], 0.025, 0.7, 0.08), num(r[1], 0.02, 0.7, 0.08)], flat: num(p.flat, 0.25, 1, 1) } : null;
    }
    case "aro":
      return { type: "aro", size: [num(list(p.size)[0], 0.05, 1.3, 0.4), num(list(p.size)[1], 0.025, 0.6, 0.1)] };
    default:
      return null;
  }
}

/** Keeps only what the crochet engine can draw, within limits. Null when there is no piece in it. */
export function cleanDesign(raw: unknown): Design | null {
  const d = obj(raw);
  let pieces = 0;
  const parts: DesignPart[] = [];
  for (const [i, x] of list(d.parts).entries()) {
    const p = obj(x);
    // The agent writes the shape in the part itself; once kept, it is apart.
    const s = shape(p.shape ? obj(p.shape) : p);
    if (!s) continue;
    const rep = obj(p.repeat);
    const n = Math.round(num(rep.n, 0, 16, 0));
    const mirror = p.mirror === true && n < 2;
    pieces += n > 1 ? n : mirror ? 2 : 1;
    if (parts.length >= MAX_PARTS || pieces > 70) break;
    const color = hex(p.color);
    parts.push({
      id: words(p.id, 30) || `p${i}`,
      shape: s,
      color,
      position: vec(p.position, -2.5, 2.5, 0),
      rotation: vec(p.rotation, -360, 360, 0),
      mirror,
      ...(n > 1 ? { repeat: { n, radius: num(rep.radius, 0, 1.6, 0.4), axis: rep.axis === "y" ? ("y" as const) : ("z" as const) } } : {}),
      bands: list(p.bands).slice(0, 12).map(obj).map((b) => ({ from: num(b.from, 0, 1, 0), to: num(b.to, 0, 1, 1), color: hex(b.color, color) })).filter((b) => b.to > b.from),
      spots: list(p.spots).slice(0, 14).map(obj).map((b) => ({ at: lonlat(b.at), r: num(b.r, 0.03, 1.5, 0.15), color: hex(b.color, color) })),
    });
  }
  if (!parts.length) return null;
  const ids = new Set(parts.map((p) => p.id));
  const TYPES = ["ojo", "nariz", "mejilla", "boton"] as const;
  return {
    title: words(d.title, 60) || "Mi diseño",
    note: sentences(words(d.note, 600), 240),
    view: num(d.view, -180, 180, -14),
    parts,
    details: list(d.details).slice(0, 40).map(obj).filter((x) => ids.has(String(x.on)) && TYPES.includes(x.type as never)).map((x) => ({
      on: String(x.on),
      type: x.type as DesignDetail["type"],
      at: lonlat(x.at),
      size: [num(list(x.size)[0], 0.012, 0.3, 0.06), num(list(x.size)[1], 0.012, 0.3, 0.06)],
      color: hex(x.color, x.type === "mejilla" ? "#F58FB0" : "#1D1420"),
      mirror: x.mirror === true,
    })),
    lines: list(d.lines).slice(0, 30).map(obj).filter((x) => ids.has(String(x.on)) && list(x.points).length > 1).map((x) => ({
      on: String(x.on),
      points: list(x.points).slice(0, 14).map(lonlat),
      width: num(x.width, 0.006, 0.05, 0.014),
      color: hex(x.color, "#3B2438"),
      mirror: x.mirror === true,
    })),
  };
}

/** A kept design as the agent writes them, to ask it for a change. */
export const asWritten = (d: Design) => ({ ...d, parts: d.parts.map(({ shape, ...p }) => ({ ...shape, ...p })) });

/** Yarn colours of a design, the most used first (eyes and stitching apart). */
export function paletteOf(d: Design): string[] {
  const n = new Map<string, number>();
  const add = (c: string, k: number) => n.set(c, (n.get(c) ?? 0) + k);
  d.parts.forEach((p) => { add(p.color, 3); [...p.bands, ...p.spots].forEach((b) => add(b.color, 1)); });
  return [...n].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}

/** The same piece with one yarn swapped for another. */
export function recolor(d: Design, from: string, to: string): Design {
  const c = (x: string) => (x === from ? to : x);
  return {
    ...d,
    parts: d.parts.map((p) => ({ ...p, color: c(p.color), bands: p.bands.map((b) => ({ ...b, color: c(b.color) })), spots: p.spots.map((b) => ({ ...b, color: c(b.color) })) })),
  };
}
