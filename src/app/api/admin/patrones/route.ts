import { NextResponse } from "next/server";
import type { Prisma } from "@/generated/prisma";
import { iaDisponible } from "@/lib/ia";
import { cleanOptions } from "@/lib/patterns/gauge";
import { design, patternView, storeReference } from "@/lib/patterns/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/session";
import { cleanDesign } from "@/lib/wool/design";

const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

/** A new pattern: from a photo or an idea (the agent designs it), or from the design a customer made in the shop. */
export async function POST(req: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const options = cleanOptions({ heightCm: form?.get("heightCm"), yarn: form?.get("yarn"), hook: form?.get("hook"), st: form?.get("st"), rows: form?.get("rows") }) as unknown as Prisma.InputJsonValue;

  const designId = String(form?.get("designId") ?? "");
  if (designId) {
    const d = await prisma.design.findUnique({ where: { id: designId } });
    const data = cleanDesign(d?.data);
    if (!d || !data) return NextResponse.json({ error: "No encuentro ese diseño." }, { status: 404 });
    const p = await prisma.pattern.create({ data: { prompt: d.prompt, state: "LISTO", title: d.title ?? data.title, data: data as unknown as Prisma.InputJsonValue, options } });
    return NextResponse.json({ pattern: patternView(p) });
  }

  const text = String(form?.get("text") ?? "").trim().slice(0, 1500);
  const photo = form?.get("photo");
  const hasPhoto = photo instanceof File && photo.size > 0;
  if (text.length < 3 && !hasPhoto) return NextResponse.json({ error: "Pon una foto o escribe qué quieres tejer." }, { status: 400 });
  if (!iaDisponible()) return NextResponse.json({ error: "La IA no está disponible ahora mismo." }, { status: 503 });

  let reference: string | null = null;
  if (hasPhoto) {
    if (photo.size > MAX_PHOTO_BYTES) return NextResponse.json({ error: "La foto debe ser de hasta 20 MB." }, { status: 400 });
    try {
      reference = await storeReference(Buffer.from(await photo.arrayBuffer()));
    } catch {
      return NextResponse.json({ error: "No he podido leer la foto. Prueba con otra." }, { status: 400 });
    }
  }
  const p = await prisma.pattern.create({ data: { prompt: text || "La pieza de la foto", reference, options } });
  void design(p);
  return NextResponse.json({ pattern: patternView(p) });
}
