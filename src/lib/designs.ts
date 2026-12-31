import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { Design as Row, Prisma } from "@/generated/prisma";
import { DESIGN_SYSTEM } from "@/lib/design-prompt";
import { generarJson, IAError } from "@/lib/ia";
import { randomFilename } from "@/lib/media-processing";
import { prisma } from "@/lib/prisma";
import { getCustomerSession, getVisitor } from "@/lib/session";
import { UPLOADS_DIR } from "@/lib/uploads";
import { asWritten, cleanDesign, type Design } from "@/lib/wool/design";

/** Designs are made by the server's agent, shared with the other shops: these keep it from being abused. */
export const LIMITS = { perAccountDay: 10, freePerIpDay: 3, allDay: 80, waiting: 8 };
/** Longer than this without an answer means the server restarted halfway. */
const LOST_MS = 6 * 60_000;
const DAY = 86_400_000;

const since = (ms: number) => ({ gte: new Date(Date.now() - ms) });
const counts = { not: "FALLO" } as const;

/** Whoever is asking: a customer, or a browser with the design it made before signing in. */
export async function whoAmI() {
  const [id, visitor] = await Promise.all([getCustomerSession(), getVisitor()]);
  const customerId = id && (await prisma.customer.count({ where: { id } })) ? id : null;
  return { customerId, visitor };
}
type Who = Awaited<ReturnType<typeof whoAmI>>;

/** A design only its owner can see. The one made without account joins the account on signing in. */
export async function myDesign(id: string, who: Who): Promise<Row | null> {
  const d = await prisma.design.findUnique({ where: { id } });
  if (!d) return null;
  if (d.customerId) return d.customerId === who.customerId ? d : null;
  if (!d.visitor || d.visitor !== who.visitor) return null;
  return who.customerId ? prisma.design.update({ where: { id }, data: { customerId: who.customerId } }) : d;
}

/** The person's address, only as a hash: enough to count, useless for anything else. */
export function ipHashOf(req: Request) {
  // The proxy adds the real address at the end; what comes before can be made up.
  const ip = req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "local";
  return createHash("sha256").update(`${process.env.NEXTAUTH_SECRET ?? "dev"}:${ip}`).digest("hex").slice(0, 32);
}

/** Why this person cannot ask for a design right now, or null. */
export async function refusal(who: Who, ipHash: string, change: boolean): Promise<{ error: string; needsAccount?: boolean; status: number } | null> {
  if (!who.customerId) {
    const mine = who.visitor ? await prisma.design.count({ where: { visitor: who.visitor, state: counts } }) : 0;
    const near = await prisma.design.count({ where: { ipHash, customerId: null, state: counts, createdAt: since(DAY) } });
    if (change || mine > 0 || near >= LIMITS.freePerIpDay) return { error: "Para hacer otro diseño, entra en tu cuenta. Es gratis.", needsAccount: true, status: 401 };
  } else {
    if (await prisma.design.count({ where: { customerId: who.customerId, state: "GENERANDO", createdAt: since(LOST_MS) } })) return { error: "Ya hay un diseño haciéndose. Espera a que termine.", status: 409 };
    if ((await prisma.design.count({ where: { customerId: who.customerId, state: counts, createdAt: since(DAY) } })) >= LIMITS.perAccountDay)
      return { error: `Hoy ya has hecho ${LIMITS.perAccountDay} diseños. Mañana puedes seguir, o cuéntame lo que quieres y te digo precio.`, status: 429 };
  }
  if ((await prisma.design.count({ where: { state: counts, createdAt: since(DAY) } })) >= LIMITS.allDay || queue.length >= LIMITS.waiting)
    return { error: "Ahora mismo hay muchos diseños en marcha. Prueba en un rato, o pídeme precio con tu descripción.", status: 429 };
  return null;
}

// ---------- One at a time ----------

type Job = { id: string; text: string; photos: string[] };
const queue: Job[] = [];
let working = false;

/** How many are ahead of this one. */
export const ahead = (id: string) => Math.max(0, queue.findIndex((j) => j.id === id));

export function enqueue(job: Job) {
  queue.push(job);
  if (!working) void work();
}

async function work() {
  working = true;
  while (queue.length) {
    const job = queue[0];
    try {
      const raw = await generarJson<{ error?: string }>({ tarea: "diseno-cliente", sistema: DESIGN_SYSTEM, texto: job.text, imagenes: job.photos, modelo: "sonnet" });
      const design = cleanDesign(raw);
      if (!design) throw new IAError(typeof raw.error === "string" && raw.error ? raw.error.slice(0, 200) : "No me ha salido el diseño. Prueba a contarlo de otra forma.");
      await prisma.design.update({ where: { id: job.id }, data: { state: "LISTO", title: design.title, data: design as unknown as Prisma.InputJsonValue } });
    } catch (e) {
      if (!(e instanceof IAError)) console.error("diseño", job.id, e);
      await prisma.design.update({ where: { id: job.id }, data: { state: "FALLO", error: e instanceof IAError ? e.message : "No me ha salido el diseño. Prueba otra vez." } }).catch(() => {});
    }
    queue.shift();
  }
  working = false;
}

/** Text for the agent: a new piece, or a change of one already made. */
export function brief(text: string, before?: { prompt: string; data: unknown }) {
  if (!before) return `Pieza que pide el cliente:\n${text}`;
  return `DISEÑO ACTUAL (hecho por ti a partir de: «${before.prompt}»):\n${JSON.stringify(asWritten(before.data as Design))}\n\nCAMBIO QUE PIDE EL CLIENTE:\n${text}\n\nDevuelve el diseño completo con ese cambio bien visible y lo demás igual. Si va una imagen, es cómo se ve ahora: corrige de paso lo que se vea suelto o mal colocado. En "note" cuenta qué has cambiado.`;
}

/** What the page needs to know of a design. */
export function forClient(d: Row) {
  const lost = d.state === "GENERANDO" && Date.now() - d.createdAt.getTime() > LOST_MS;
  return {
    id: d.id,
    state: lost ? ("FALLO" as const) : d.state,
    error: lost ? "Se ha cortado a medias. Prueba otra vez." : d.error,
    prompt: d.prompt,
    data: d.data as Design | null,
    image: d.image,
    saved: d.saved,
    seconds: Math.round((Date.now() - d.createdAt.getTime()) / 1000),
    ahead: ahead(d.id),
  };
}
export type DesignView = ReturnType<typeof forClient>;

/** Photo for the agent to look at. It is not kept. */
export const photoForAgent = async (input: Buffer) =>
  (await sharp(input).rotate().resize({ width: 900, height: 900, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 78 }).toBuffer()).toString("base64");

export async function savedPicture(url: string | null): Promise<string[]> {
  if (!url) return [];
  try {
    return [await photoForAgent(await readFile(path.join(UPLOADS_DIR, path.basename(url))))];
  } catch {
    return [];
  }
}

export async function storePicture(dataUrl: string): Promise<string | null> {
  const m = /^data:image\/(?:webp|png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m || m[1].length > 3_000_000) return null;
  try {
    const output = await sharp(Buffer.from(m[1], "base64"), { limitInputPixels: 6_000_000 }).resize({ width: 900, height: 900, fit: "inside", withoutEnlargement: true }).flatten({ background: "#DDF0E4" }).webp({ quality: 82 }).toBuffer();
    await mkdir(UPLOADS_DIR, { recursive: true });
    const name = randomFilename("webp");
    await writeFile(path.join(UPLOADS_DIR, name), output);
    return `/uploads/${name}`;
  } catch {
    return null;
  }
}
