import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/session";
import { slugify } from "@/lib/slugify";
import { productMetaFallback } from "@/lib/seo";

export async function POST(req: Request) {
  const adminId = await getAdminSession();
  if (!adminId) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const body = await req.json();

  // Auto-fill SEO meta from a template when the admin left them empty.
  const fallback = productMetaFallback({
    name: body.name,
    shortDescription: body.shortDescription,
    description: body.description,
  });

  const name = String(body.name ?? "").trim();
  if (!name) return NextResponse.json({ error: "Ponle un nombre al producto antes de guardar." }, { status: 400 });

  // Two pieces can share a name ("Osito"): the address gets a number instead of failing.
  const base = slugify(body.slug || name) || "pieza";
  let slug = base;
  for (let n = 2; await prisma.product.findUnique({ where: { slug }, select: { id: true } }); n++) slug = `${base}-${n}`;

  const product = await prisma.product.create({
    data: {
      name,
      slug,
      shortDescription: body.shortDescription || null,
      description: body.description || null,
      materials: body.materials || null,
      metaTitle: body.metaTitle?.trim() || fallback.metaTitle,
      metaDescription: body.metaDescription?.trim() || fallback.metaDescription,
      publicationStatus: body.publicationStatus,
      pieceStatus: body.pieceStatus,
      featured: Boolean(body.featured),
      priceType: body.priceType,
      price: body.price === "" ? 0 : body.price,
      instagramUrl: body.instagramUrl || null,
      tiktokUrl: body.tiktokUrl || null,
      mainImage: body.mainImage || null,
      mainImageFocalX: body.mainImageFocalX ?? 0.5,
      mainImageFocalY: body.mainImageFocalY ?? 0.5,
      mainImageZoom: body.mainImageZoom ?? 1,
      images: body.images?.length
        ? {
            create: body.images.map(
              (
                img: { url: string; mediaType?: "IMAGE" | "VIDEO"; posterUrl?: string; focalX: number; focalY: number; zoom?: number },
                order: number
              ) => ({
                url: img.url,
                mediaType: img.mediaType ?? "IMAGE",
                posterUrl: img.posterUrl || null,
                focalX: img.focalX ?? 0.5,
                focalY: img.focalY ?? 0.5,
                zoom: img.zoom ?? 1,
                order,
              })
            ),
          }
        : undefined,
      categories: body.categoryIds?.length ? { connect: body.categoryIds.map((id: string) => ({ id })) } : undefined,
      brands: body.brandIds?.length ? { connect: body.brandIds.map((id: string) => ({ id })) } : undefined,
      relatedTo: body.relatedIds?.length ? { connect: body.relatedIds.map((id: string) => ({ id })) } : undefined,
    },
  });

  return NextResponse.json({ ok: true, id: product.id });
}
