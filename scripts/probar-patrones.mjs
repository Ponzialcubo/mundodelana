// Asks the server's agent for a few pieces with the instructions of the owner's patterns, to judge them.
// Inside the container: node --experimental-strip-types probar-patrones.mjs <design-prompt.ts> <out dir> "piece" "piece|/app/uploads/photo.webp"…
import fs from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const [, , file, out, ...asks] = process.argv;
const { PATTERN_SYSTEM: sistema } = await import(pathToFileURL(file).href);
const sharp = createRequire("/app/package.json")("sharp");
fs.mkdirSync(out, { recursive: true });
await Promise.all(asks.map(async (ask, i) => {
  const [texto, photo] = ask.split("|");
  const t = Date.now();
  const imagenes = photo ? [(await sharp(photo).rotate().resize({ width: 900, height: 900, fit: "inside" }).jpeg({ quality: 78 }).toBuffer()).toString("base64")] : [];
  const r = await fetch(`${process.env.AGENTE_URL}/api/v1/herramientas/generar`, { method: "POST", headers: { authorization: `Bearer ${process.env.AGENTE_KEY}`, "content-type": "application/json" }, body: JSON.stringify({ tarea: "patron-prueba", sistema, texto: `Pieza que pide Elvira:\n${texto}`, imagenes, modelo: "sonnet", formato: "json" }) });
  const d = await r.json();
  fs.writeFileSync(`${out}/${i}.json`, JSON.stringify({ texto, ...d }));
  console.log(i, r.status, Math.round((Date.now() - t) / 1000), "s", d.error ?? "", d.meta?.tokens_salida, d.datos?.parts?.length);
}));
