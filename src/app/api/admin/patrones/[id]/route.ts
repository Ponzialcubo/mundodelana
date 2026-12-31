import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma";
import { cleanOptions } from "@/lib/patterns/gauge";
import { patternView, storeStudioPhoto } from "@/lib/patterns/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/session";
import { cleanDesign } from "@/lib/wool/design";

type Ctx = { params: Promise<{ id: string }> };
const denied = () => NextResponse.json({ error: "No autenticado" }, { status: 401 });
const missing = () => NextResponse.json({ error: "No encuentro ese patrón." }, { status: 404 });

export async function GET(_req: Request, { params }: Ctx) {
  if (!(await getAdminSession())) return denied();
  const p = await prisma.pattern.findUnique({ where: { id: (await params).id } });
  return p ? NextResponse.json({ pattern: patternView(p) }, { headers: { "Cache-Control": "no-store" } }) : missing();
}

/** Size and yarn, a colour, her notes, the name, the studio photo, or undoing the last change. */
export async function PATCH(req: Request, { params }: Ctx) {
  if (!(await getAdminSession())) return denied();
  const p = await prisma.pattern.findUnique({ where: { id: (await params).id } });
  if (!p) return missing();
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const data: Prisma.PatternUpdateInput = {};
  if (b.options) data.options = cleanOptions(b.options) as unknown as Prisma.InputJsonValue;
  if (typeof b.notes === "string") data.notes = b.notes.slice(0, 5000);
  if (typeof b.title === "string" && b.title.trim()) data.title = b.title.trim().slice(0, 80);
  // While the agent is working the piece is its own: nothing of the old one is written over.
  if (p.state === "LISTO") {
    if (b.undo && p.previous) {
      data.data = p.previous as Prisma.InputJsonValue;
      data.previous = Prisma.DbNull;
    } else if (b.data) {
      const clean = cleanDesign(b.data);
      if (clean) data.data = clean as unknown as Prisma.InputJsonValue;
    }
  }
  if (typeof b.image === "string" && typeof b.imageKey === "string") {
    const url = await storeStudioPhoto(b.image);
    if (!url) return NextResponse.json({ error: "No se ha podido guardar la foto." }, { status: 400 });
    data.image = url;
    data.imageKey = b.imageKey.slice(0, 40);
  }
  return NextResponse.json({ pattern: patternView(await prisma.pattern.update({ where: { id: p.id }, data })) });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  if (!(await getAdminSession())) return denied();
  await prisma.pattern.deleteMany({ where: { id: (await params).id } });
  return NextResponse.json({ ok: true });
}
