/** Yarns, tension and colour names for the patterns. Client and server safe. */

export type YarnKey = "fino" | "medio" | "gordo" | "chenilla";
/** st and rows: how many single crochets and rounds come out in 5 cm, worked tight as amigurumi are. */
export type YarnPreset = { key: YarnKey; name: string; detail: string; hook: number; st: number; rows: number; metresPer50g: number };

export const YARN_PRESETS: YarnPreset[] = [
  { key: "fino", name: "Algodón fino", detail: "50 g · 160-170 m", hook: 2, st: 14, rows: 14.5, metresPer50g: 165 },
  { key: "medio", name: "Algodón medio", detail: "50 g · 105-125 m", hook: 2.5, st: 11, rows: 11.5, metresPer50g: 115 },
  { key: "gordo", name: "Algodón gordo", detail: "50 g · 75-85 m", hook: 3.5, st: 8.5, rows: 9, metresPer50g: 80 },
  { key: "chenilla", name: "Chenilla", detail: "100 g · 110-120 m", hook: 4.5, st: 5.5, rows: 5.5, metresPer50g: 58 },
];

/** What the owner chooses. Changing it works the whole pattern out again, without asking the AI. */
export type PatternOptions = { heightCm: number; yarn: YarnKey; hook: number; st: number; rows: number };
export const HEIGHT = { min: 5, max: 60 };

export const defaultOptions = (heightCm = 16, yarn: YarnKey = "medio"): PatternOptions => {
  const y = YARN_PRESETS.find((p) => p.key === yarn)!;
  return { heightCm, yarn, hook: y.hook, st: y.st, rows: y.rows };
};

export function cleanOptions(raw: unknown): PatternOptions {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const n = (x: unknown, min: number, max: number, d: number) => (Number.isFinite(Number(x)) && x !== null && x !== "" ? Math.min(max, Math.max(min, Math.round(Number(x) * 100) / 100)) : d);
  const yarn = YARN_PRESETS.find((p) => p.key === o.yarn)?.key ?? "medio";
  const d = defaultOptions(16, yarn);
  return { yarn, heightCm: n(o.heightCm, HEIGHT.min, HEIGHT.max, d.heightCm), hook: n(o.hook, 0.75, 12, d.hook), st: n(o.st, 2, 30, d.st), rows: n(o.rows, 2, 32, d.rows) };
}

const NAMES: [string, string][] = [
  ["Blanco", "#FFFFFF"], ["Blanco roto", "#FBF3E8"], ["Crudo", "#EFE3CD"], ["Beige", "#DCC3A1"], ["Camel", "#C1935F"], ["Tostado", "#A67C58"], ["Marrón", "#8A5F45"], ["Marrón oscuro", "#5A3A2A"], ["Chocolate", "#3E2A22"],
  ["Negro", "#2B2530"], ["Gris oscuro", "#5E5A63"], ["Gris", "#A7A3AC"], ["Gris perla", "#D9D7DC"],
  ["Rosa palo", "#F3D3DA"], ["Rosa", "#F5A0C4"], ["Rosa intenso", "#EC6A9C"], ["Fucsia", "#D93B82"], ["Rojo", "#CF3A3F"], ["Granate", "#8C2B3A"], ["Coral", "#F07F6B"], ["Salmón", "#F6B39E"], ["Piel clara", "#F6D3B8"], ["Piel", "#EBB893"], ["Piel morena", "#B97F56"],
  ["Naranja", "#F08A3C"], ["Teja", "#B9572F"], ["Mostaza", "#D9A02E"], ["Amarillo", "#F6CF4B"], ["Amarillo claro", "#FAE7A3"],
  ["Verde menta", "#A5DCC6"], ["Verde agua", "#7CC4B4"], ["Verde claro", "#A9CF82"], ["Verde", "#5FA05F"], ["Verde oscuro", "#35633F"], ["Verde oliva", "#7E8043"], ["Turquesa", "#2FA3A6"],
  ["Azul bebé", "#C5DFF2"], ["Azul cielo", "#86B8E6"], ["Azul", "#3F78C2"], ["Azul marino", "#2F4270"], ["Lila claro", "#DFCBF3"], ["Lila", "#C79BEB"], ["Morado", "#7A4FA8"],
];
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function far(a: string, b: string) {
  const [p, q] = [rgb(a), rgb(b)];
  const m = (p[0] + q[0]) / 2;
  return (2 + m / 256) * (p[0] - q[0]) ** 2 + 4 * (p[1] - q[1]) ** 2 + (2 + (255 - m) / 256) * (p[2] - q[2]) ** 2;
}
export const colorName = (hex: string) => NAMES.reduce((best, n) => (far(hex, n[1]) < far(hex, best[1]) ? n : best))[0];

/** A name for every yarn of the piece, never the same one twice. */
export function nameColors(hexes: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  const used = new Set<string>();
  for (const h of hexes) {
    if (out[h]) continue;
    const sorted = [...NAMES].sort((a, b) => far(h, a[1]) - far(h, b[1]));
    // The second best only when it is nearly as good: two blacks are «Negro» and «Negro 2», not «Chocolate».
    const near = sorted.slice(0, 2).filter((n, i) => !i || far(h, n[1]) < far(h, sorted[0][1]) * 1.6 + 500).map((n) => n[0]);
    let name = near.find((n) => !used.has(n));
    for (let i = 2; !name; i++) if (!used.has(`${near[0]} ${i}`)) name = `${near[0]} ${i}`;
    used.add(name);
    out[h] = name;
  }
  return out;
}
