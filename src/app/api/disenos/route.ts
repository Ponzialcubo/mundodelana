import { NextResponse } from "next/server";
import { brief, enqueue, forClient, ipHashOf, myDesign, photoForAgent, refusal, savedPicture, whoAmI } from "@/lib/designs";
import { iaDisponible } from "@/lib/ia";
import { prisma } from "@/lib/prisma";
import { getVisitor } from "@/lib/session";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/** Whether there is an account, and the design that was left on screen. */
export async function GET(req: Request) {
  const who = await whoAmI();
  const id = new URL(req.url).searchParams.get("id");
  let d = id ? await myDesign(id, who) : null;
  // Without account there is only one: it is always shown again.
  if (!d && !who.customerId && who.visitor) d = await prisma.design.findFirst({ where: { visitor: who.visitor, customerId: null, state: { not: "FALLO" } }, orderBy: { createdAt: "desc" } });
  return NextResponse.json({ signedIn: Boolean(who.customerId), design: d && forClient(d) }, { headers: { "Cache-Control": "no-store" } });
}

/** Asks the agent for a piece, new or a change of another. Answers at once: the page asks how it is going. */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const text = String(form?.get("text") ?? "").trim().slice(0, 800);
  const baseId = String(form?.get("baseId") ?? "");
  const photo = form?.get("photo");
  const hasPhoto = photo instanceof File && photo.size > 0;
  if (text.length < 3 && !hasPhoto) return NextResponse.json({ error: "Cuéntame qué pieza quieres, o pon una foto." }, { status: 400 });
  if (!iaDisponible()) return NextResponse.json({ error: "Los diseños no están disponibles ahora mismo." }, { status: 503 });

  const who = await whoAmI();
  const ipHash = ipHashOf(req);
  const no = await refusal(who, ipHash, Boolean(baseId));
  if (no) return NextResponse.json({ error: no.error, needsAccount: no.needsAccount }, { status: no.status });

  const base = baseId ? await myDesign(baseId, who) : null;
  if (baseId && !base?.data) return NextResponse.json({ error: "No encuentro ese diseño." }, { status: 404 });

  let photos: string[] = [];
  if (hasPhoto) {
    if (photo.size > MAX_PHOTO_BYTES) return NextResponse.json({ error: "La foto debe ser de hasta 10 MB." }, { status: 400 });
    try {
      photos = [await photoForAgent(Buffer.from(await photo.arrayBuffer()))];
    } catch {
      return NextResponse.json({ error: "No he podido leer la foto. Prueba con otra." }, { status: 400 });
    }
  } else if (base) photos = await savedPicture(base.image);

  const visitor = who.customerId ? who.visitor : await getVisitor(true);
  const asked = text || "La pieza de la foto";
  const d = await prisma.design.create({
    data: { customerId: who.customerId, visitor, ipHash, parentId: base?.id, prompt: base ? `${base.prompt} · ${asked}`.slice(0, 2000) : asked },
  });
  enqueue({ id: d.id, photos, text: brief(asked, base ?? undefined) });
  return NextResponse.json({ design: forClient(d) });
}
