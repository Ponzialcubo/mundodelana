import { NextResponse } from "next/server";
import { iaDisponible } from "@/lib/ia";
import { design, patternView } from "@/lib/patterns/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/session";

/** Asks the agent for a change, or for a second try when the first one did not come out. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const p = await prisma.pattern.findUnique({ where: { id: (await params).id } });
  if (!p) return NextResponse.json({ error: "No encuentro ese patrón." }, { status: 404 });
  if (patternView(p).state === "GENERANDO") return NextResponse.json({ error: "Ya estoy con ello. Espera a que termine." }, { status: 409 });
  if (!iaDisponible()) return NextResponse.json({ error: "La IA no está disponible ahora mismo." }, { status: 503 });
  const text = String(((await req.json().catch(() => ({}))) as { text?: unknown }).text ?? "").trim().slice(0, 1000);
  if (p.data && text.length < 3) return NextResponse.json({ error: "Escribe qué quieres cambiar." }, { status: 400 });
  const row = await prisma.pattern.update({ where: { id: p.id }, data: { state: "GENERANDO", error: null, askedAt: new Date() } });
  void design(row, p.data ? text : undefined);
  return NextResponse.json({ pattern: patternView(row) });
}
