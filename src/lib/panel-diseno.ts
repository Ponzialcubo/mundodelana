/** Which blocks Inicio shows and in what order, chosen in Ajustes. Safe on client and server (no database here). */
export const BLOQUES_INICIO: { k: string; t: string }[] = [
  { k: "atajos", t: "Subir producto y asistente" }, { k: "mensajes", t: "Mensajes sin leer" }, { k: "pedidos", t: "Pedidos nuevos" },
  { k: "incompletos", t: "Piezas por completar" }, { k: "cifras", t: "Cifras" }, { k: "top", t: "Lo que más gusta" },
];

export type Diseno = { bloques: { k: string; ver: boolean }[] };
export const DISENO_BASE: Diseno = { bloques: BLOQUES_INICIO.map((b) => ({ k: b.k, ver: true })) };

/** Known keys only, no repeats, every block present. */
export function normalizarDiseno(v: unknown): Diseno {
  const o = (v && typeof v === "object" ? v : {}) as Partial<Diseno>;
  const vistos = new Set<string>();
  const bloques = (Array.isArray(o.bloques) ? o.bloques : []).filter((b) => b && BLOQUES_INICIO.some((x) => x.k === b.k) && !vistos.has(b.k) && vistos.add(b.k))
    .map((b) => ({ k: b.k, ver: b.ver !== false }));
  for (const b of BLOQUES_INICIO) if (!vistos.has(b.k)) bloques.push({ k: b.k, ver: true });
  return { bloques };
}
export function leerDiseno(json: string | null | undefined): Diseno {
  try { return normalizarDiseno(JSON.parse(json || "{}")); } catch { return normalizarDiseno({}); }
}
