import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/session";

/** Saves the order of categories or characters: the ids, top to bottom. */
export async function PUT(req: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const { kind, ids } = await req.json();
  if (!["categorias", "marcas"].includes(kind) || !Array.isArray(ids) || !ids.every((id) => typeof id === "string")) {
    return NextResponse.json({ error: "Datos no válidos" }, { status: 400 });
  }
  await prisma.$transaction(
    ids.map((id: string, i: number) => (kind === "marcas" ? prisma.brand.updateMany({ where: { id }, data: { order: i + 1 } }) : prisma.category.updateMany({ where: { id }, data: { order: i + 1 } }))),
  );
  return NextResponse.json({ ok: true });
}
