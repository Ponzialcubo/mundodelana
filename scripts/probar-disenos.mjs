// Asks the server's agent for a few designs, to judge the instructions in src/lib/design-prompt.ts.
// Inside the container: node probar.mjs <instructions.txt> <out dir> "piece" "piece"…
import fs from "node:fs";
const [, , file, out, ...asks] = process.argv;
const sistema = fs.readFileSync(file, "utf8");
await Promise.all(asks.map(async (texto, i) => {
  const t = Date.now();
  const r = await fetch(`${process.env.AGENTE_URL}/api/v1/herramientas/generar`, { method: "POST", headers: { authorization: `Bearer ${process.env.AGENTE_KEY}`, "content-type": "application/json" }, body: JSON.stringify({ tarea: "diseno-prueba", sistema, texto: `Pieza que pide el cliente:\n${texto}`, modelo: "sonnet", formato: "json" }) });
  const d = await r.json();
  fs.writeFileSync(`${out}/${i}.json`, JSON.stringify({ texto, ...d }));
  console.log(i, r.status, Math.round((Date.now() - t) / 1000), "s", d.error ?? "", d.meta?.tokens_salida, d.datos?.parts?.length);
}));
