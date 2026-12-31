import { NextResponse } from "next/server";
import type { Prisma } from "@/generated/prisma";
import { forClient, myDesign, storePicture, whoAmI } from "@/lib/designs";
import { prisma } from "@/lib/prisma";
import { cleanDesign } from "@/lib/wool/design";

type Ctx = { params: Promise<{ id: string }> };
const missing = () => NextResponse.json({ error: "No encuentro ese diseño." }, { status: 404 });

export async function GET(_req: Request, { params }: Ctx) {
  const d = await myDesign((await params).id, await whoAmI());
  return d ? NextResponse.json({ design: forClient(d) }, { headers: { "Cache-Control": "no-store" } }) : missing();
}

/** Its picture, another yarn colour, or keep it in the account. */
export async function PATCH(req: Request, { params }: Ctx) {
  const who = await whoAmI();
  const d = await myDesign((await params).id, who);
  if (!d || d.state !== "LISTO") return missing();
  const b = (await req.json().catch(() => ({}))) as { data?: unknown; image?: unknown; saved?: unknown };
  const data: Prisma.DesignUpdateInput = {};
  if (typeof b.saved === "boolean") {
    if (!who.customerId) return NextResponse.json({ error: "Para guardarlo, entra en tu cuenta.", needsAccount: true }, { status: 401 });
    data.saved = b.saved;
  }
  if (b.data) {
    const clean = cleanDesign(b.data);
    if (clean) data.data = clean as unknown as Prisma.InputJsonValue;
  }
  if (typeof b.image === "string") {
    const url = await storePicture(b.image);
    if (url) data.image = url;
  }
  return NextResponse.json({ design: forClient(await prisma.design.update({ where: { id: d.id }, data })) });
}
