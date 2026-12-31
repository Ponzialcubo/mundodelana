// Checks the arithmetic of the patterns: every round must use the stitches of the one before and leave the ones it says.
// npx tsx scripts/comprobar-patrones.mts [folder with designs in JSON] [--ver]
import fs from "node:fs";
import path from "node:path";
import { cleanDesign, type Design } from "../src/lib/wool/design";
import { DESIGN_SYSTEM } from "../src/lib/design-prompt";
import { defaultOptions, YARN_PRESETS } from "../src/lib/patterns/gauge";
import { makePattern, patternText } from "../src/lib/patterns/pattern";
import { change, makes, uses } from "../src/lib/patterns/stitches";

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith("--"));
const designs: Design[] = [cleanDesign(JSON.parse(DESIGN_SYSTEM.slice(DESIGN_SYSTEM.lastIndexOf('{"title"'))))!];
const shape = (type: string, extra: object) => cleanDesign({ title: type, parts: [{ id: type, type, color: "#F5A0C4", position: [0, 0, 0], rotation: [0, 0, 0], ...extra }] })!;
designs.push(shape("bola", { size: [1, 1, 1] }), shape("caja", { size: [1, 0.6, 0.4] }), shape("corazon", { size: [1, 1, 0.5] }), shape("estrella", { size: [1, 1, 0.3] }), shape("aro", { size: [0.8, 0.3] }), shape("bola", { size: [1, 1, 1], cut: [0.3, 0.7] }));
if (dir) for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) { const d = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); const c = cleanDesign(d.datos ?? d); if (c) designs.push(c); else console.log("sin pieza:", f, d.error ?? ""); }

let bad = 0;
const fail = (...x: unknown[]) => { bad++; console.log("MAL", ...x); };
for (let a = 4; a <= 90; a++) for (let b = Math.ceil(a / 2); b <= a * 2; b++) { const g = change(a, b, a % 2 === 0); if (g.reduce((n, x) => n + uses(x), 0) !== a || g.reduce((n, x) => n + makes(x), 0) !== b) fail("vuelta", a, b, g); }

let checked = 0;
for (const d of designs) for (const y of YARN_PRESETS) for (const height of [8, 16, 30]) {
  const o = defaultOptions(height, y.key);
  const p = makePattern(d, o);
  for (const x of p.parts) {
    let before = 0;
    let next = 1;
    for (const s of x.steps) {
      const v = /^V(\d+)(?:-V(\d+))?$/.exec(s.label);
      if (v && x.technique !== "caja") {
        if (+v[1] !== next) fail(d.title, x.name, s.label, "esperaba V", next);
        next = +(v[2] ?? v[1]) + 1;
        if ((s.times ?? 1) !== next - +v[1]) fail(d.title, x.name, s.label, "veces", s.times);
      }
      if (s.groups) {
        checked++;
        const [u, m] = [s.groups.reduce((n, g) => n + uses(g), 0), s.groups.reduce((n, g) => n + makes(g), 0)];
        if (u !== before || m !== s.n) fail(d.title, y.key, height, x.name, s.label, s.text, { antes: before, usa: u, hace: m, dice: s.n });
      }
      if (s.n) before = s.n;
      if (/undefined|NaN/.test(s.text + s.label)) fail(d.title, x.name, s);
    }
    if (!x.steps.length) fail(d.title, x.name, "sin vueltas");
  }
  if (/undefined|NaN|Infinity/.test(patternText(d.title, p, o, [], ""))) fail(d.title, "texto con huecos");
  if (args.includes("--ver") && y.key === "medio" && height === 16) console.log(`\n${"=".repeat(60)}\n${patternText(d.title, p, o, [], "")}\n${p.stitches} puntos · ${p.hours} h`);
}
console.log(`${designs.length} piezas, ${checked} vueltas comprobadas, ${bad} fallos`);
process.exit(bad ? 1 : 0);
