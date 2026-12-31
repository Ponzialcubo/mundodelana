import type { Design } from "@/lib/wool/design";
import type { PatternOptions } from "./gauge";

/** Goes up when the studio changes, so every photo is taken again. */
const STUDIO = 1;
const steady = (x: unknown): string => (Array.isArray(x) ? `[${x.map(steady).join()}]` : x && typeof x === "object" ? `{${Object.keys(x).sort().filter((k) => (x as Record<string, unknown>)[k] !== undefined).map((k) => `${k}:${steady((x as Record<string, unknown>)[k])}`).join()}}` : JSON.stringify(x));

/** What a studio photo was taken of: another piece, size or tension is another photo. */
export function photoKey(d: Design, o: PatternOptions): string {
  const text = steady([STUDIO, d.view, d.parts, d.details, d.lines, o.heightCm, o.yarn, o.st, o.rows]);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0;
  return `${STUDIO}-${h.toString(36)}-${text.length}`;
}
