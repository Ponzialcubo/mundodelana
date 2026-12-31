import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { Pattern as Row, Prisma } from "@/generated/prisma";
import { PATTERN_SYSTEM } from "@/lib/design-prompt";
import { savedPicture } from "@/lib/designs";
import { generarJson, IAError } from "@/lib/ia";
import { randomFilename } from "@/lib/media-processing";
import { prisma } from "@/lib/prisma";
import { UPLOADS_DIR } from "@/lib/uploads";
import { asWritten, cleanDesign, type Design } from "@/lib/wool/design";
import { cleanOptions } from "./gauge";

/** Longer than this without an answer means the server restarted halfway. */
const LOST_MS = 6 * 60_000;

/** What the panel needs to know of a pattern. */
export function patternView(p: Row) {
  const lost = p.state === "GENERANDO" && Date.now() - p.askedAt.getTime() > LOST_MS;
  const data = p.data as Design | null;
  return {
    id: p.id,
    // A change that failed leaves the piece as it was.
    state: lost ? (data ? ("LISTO" as const) : ("FALLO" as const)) : p.state,
    error: lost ? "Se ha cortado a medias. Prueba otra vez." : p.error,
    prompt: p.prompt,
    reference: p.reference,
    title: p.title,
    data,
    canUndo: Boolean(p.previous),
    options: cleanOptions(p.options),
    tips: p.tips,
    notes: p.notes,
    image: p.image,
    imageKey: p.imageKey,
    seconds: Math.round((Date.now() - p.askedAt.getTime()) / 1000),
  };
}
export type PatternView = ReturnType<typeof patternView>;

const tipsOf = (x: unknown) => (Array.isArray(x) ? x.filter((t): t is string => typeof t === "string").map((t) => t.replace(/\s+/g, " ").trim().slice(0, 220)).filter(Boolean).slice(0, 5) : []);

/** Asks the agent and writes down what it answers. Nobody waits for it: the page asks how it is going. */
export async function design(row: Row, change?: string): Promise<void> {
  try {
    const [reference, now] = await Promise.all([savedPicture(row.reference), change ? savedPicture(row.image) : []]);
    const pictures = [reference.length && "la foto de referencia de Elvira", now.length && "cómo ha quedado la pieza ahora"].filter(Boolean);
    const seen = pictures.length ? `\nImágenes, en este orden: ${pictures.join("; ")}.` : "";
    const texto = change
      ? `DISEÑO ACTUAL (hecho por ti a partir de: «${row.prompt}»):\n${JSON.stringify(asWritten(row.data as unknown as Design))}\n\nCAMBIO QUE PIDE ELVIRA:\n${change}\n${seen}\n\nDevuelve el diseño completo con ese cambio bien visible y lo demás igual. Corrige de paso lo que se vea suelto o mal colocado. En "note" cuenta qué has cambiado.`
      : `Pieza que pide Elvira:\n${row.prompt}${seen}`;
    const raw = await generarJson<{ error?: string; tips?: unknown }>({ tarea: "patron", sistema: PATTERN_SYSTEM, texto, imagenes: [...reference, ...now], modelo: "sonnet" });
    const data = cleanDesign(raw);
    if (!data) throw new IAError(typeof raw.error === "string" && raw.error ? raw.error.slice(0, 200) : "No me ha salido la pieza. Prueba a contarlo de otra forma.");
    await prisma.pattern.update({
      where: { id: row.id },
      data: {
        state: "LISTO", error: null, data: data as unknown as Prisma.InputJsonValue, tips: tipsOf(raw.tips),
        ...(change ? { previous: row.data as Prisma.InputJsonValue } : { title: data.title }),
      },
    });
  } catch (e) {
    if (!(e instanceof IAError)) console.error("patrón", row.id, e);
    const error = e instanceof IAError ? e.message : "No me ha salido la pieza. Prueba otra vez.";
    await prisma.pattern.update({ where: { id: row.id }, data: { state: row.data ? "LISTO" : "FALLO", error } }).catch(() => {});
  }
}

const save = async (output: Buffer) => {
  await mkdir(UPLOADS_DIR, { recursive: true });
  const name = randomFilename("webp");
  await writeFile(path.join(UPLOADS_DIR, name), output);
  return `/uploads/${name}`;
};
/** The photo she starts from: kept, to compare the piece with it later. */
export const storeReference = async (input: Buffer) => save(await sharp(input).rotate().resize({ width: 1400, height: 1400, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).webp({ quality: 84 }).toBuffer());

/** The studio photo the browser has taken. */
export async function storeStudioPhoto(dataUrl: string): Promise<string | null> {
  const m = /^data:image\/(?:webp|png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || m[1].length > 9_000_000) return null;
  try {
    return await save(await sharp(Buffer.from(m[1], "base64"), { limitInputPixels: 8_000_000 }).webp({ quality: 88 }).toBuffer());
  } catch {
    return null;
  }
}
