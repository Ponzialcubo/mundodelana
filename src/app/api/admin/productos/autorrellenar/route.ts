import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/session";
import { UPLOADS_DIR } from "@/lib/uploads";
import { BRAND_VOICE } from "@/lib/content-prompt";
import { IAError, generarJson, iaDisponible } from "@/lib/ia";

export const maxDuration = 160;

const MAX_PHOTOS = 4;

const SYSTEM_PROMPT = `Eres quien redacta las fichas del catálogo de Mundolana, una marca gallega de crochet artesanal.

${BRAND_VOICE}

Elvira solo sube lo básico de UNA pieza de crochet (fotos y, a veces, nombre, precio o unas notas) y tú rellenas el resto de la ficha:
- name: nombre corto y claro de la pieza, como lo diría Elvira (por ejemplo "Osito Lucas", "Tortuga marina", "Diadema de flores"). Sin la palabra "amigurumi" salvo que ayude a entender qué es.
- shortDescription: una sola línea (hasta ~90 caracteres) para la tarjeta del catálogo.
- description: 2 a 4 frases para la ficha: qué es, detalles visibles (colores, accesorios, acabado) y para quién o qué ocasión encaja.
- materials: un material por línea. Solo lo que se puede afirmar con seguridad; si no sabes la marca del hilo, pon "Algodón" a secas. Incluye "Relleno antialérgico" solo si es un muñeco relleno.
- brands: si la pieza es un personaje o franquicia de la lista de personajes que te doy, elígela. Solo si estás segura; si no, deja la lista vacía.
- categories: elige de la lista que te doy la categoría o categorías que encajan (normalmente una). Si ninguna encaja, deja la lista vacía.
- metaTitle: título para Google, hasta 60 caracteres.
- metaDescription: descripción para Google, hasta 155 caracteres.

Si Elvira ya le ha puesto nombre, devuélvelo tal cual en name y úsalo en los textos.
Describe solo lo que se ve en las fotos y lo que te indiquen las notas. Si las notas dan un dato (tamaño, para quién es, colores), inclúyelo. No inventes tamaños, plazos ni precios, ni escribas el precio en los textos.`;

function outputSchema(categoryNames: string[], brandNames: string[]) {
  return {
    type: "object",
    properties: {
      name: { type: "string" },
      shortDescription: { type: "string" },
      description: { type: "string" },
      materials: { type: "string" },
      categories: { type: "array", items: { type: "string", enum: categoryNames.length ? categoryNames : ["-"] } },
      brands: { type: "array", items: { type: "string", enum: brandNames.length ? brandNames : ["-"] } },
      metaTitle: { type: "string" },
      metaDescription: { type: "string" },
    },
    required: ["name", "shortDescription", "description", "materials", "categories", "brands", "metaTitle", "metaDescription"],
    additionalProperties: false,
  };
}

/** Loads an already-uploaded photo and shrinks it: 768px is plenty to recognise a piece and costs about half the tokens of 1024px. */
async function loadPhoto(url: string): Promise<string> {
  // basename() keeps the read inside the uploads volume whatever the client sends.
  const file = await readFile(path.join(UPLOADS_DIR, path.basename(url)));
  const jpeg = await sharp(file).rotate().resize({ width: 768, height: 768, fit: "inside" }).jpeg({ quality: 75 }).toBuffer();
  return jpeg.toString("base64");
}

/** Up to 4 published pieces that go well with it: same character first, then same category, most liked first. */
async function relatedTo(categoryIds: string[], brandIds: string[], productId?: string): Promise<string[]> {
  const base = { publicationStatus: "PUBLICADO" as const, mainImage: { not: null }, ...(productId ? { id: { not: productId } } : {}) };
  const query = (where: object) => prisma.product.findMany({ where: { ...base, ...where }, orderBy: [{ likes: "desc" }, { views: "desc" }], take: 4, select: { id: true } });
  const [sameBrand, sameCategory] = await Promise.all([
    brandIds.length ? query({ brands: { some: { id: { in: brandIds } } } }) : [],
    categoryIds.length ? query({ categories: { some: { id: { in: categoryIds } } } }) : [],
  ]);
  return [...new Set([...sameBrand, ...sameCategory].map((p) => p.id))].slice(0, 4);
}

/**
 * Fills a whole product sheet (name, texts, materials, category, SEO) from its
 * photos and the few things the owner typed, so she only has to check it.
 */
export async function POST(req: Request) {
  const adminId = await getAdminSession();
  if (!adminId) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  if (!iaDisponible()) return NextResponse.json({ error: "La IA no está configurada en este servidor." }, { status: 503 });

  const body = (await req.json()) as { imageUrls?: string[]; notes?: string; name?: string; priceType?: string; productId?: string };
  const imageUrls = (body.imageUrls ?? []).filter((u) => typeof u === "string" && u.startsWith("/uploads/")).slice(0, MAX_PHOTOS);
  const name = body.name?.trim().slice(0, 120);
  const notes = body.notes?.trim().slice(0, 1500);
  if (imageUrls.length === 0 && !name) {
    return NextResponse.json({ error: "Sube al menos una foto o escribe el nombre de la pieza." }, { status: 400 });
  }

  const [categories, brands] = await Promise.all([
    prisma.category.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true } }),
    prisma.brand.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true } }),
  ]);

  let photos: string[];
  try {
    photos = await Promise.all(imageUrls.map(loadPhoto));
  } catch {
    return NextResponse.json({ error: "No se han podido leer las fotos." }, { status: 400 });
  }

  const categoryNames = categories.map((c) => c.name);
  const brandNames = brands.map((b) => b.name);

  try {
    const result = await generarJson<{
      name: string;
      shortDescription: string;
      description: string;
      materials: string;
      categories: string[];
      brands: string[];
      metaTitle: string;
      metaDescription: string;
    }>({
      tarea: "ficha-producto",
      // Seeing the piece and writing the whole sheet is where quality shows: sonnet. Everything else uses haiku.
      modelo: "sonnet",
      sistema: SYSTEM_PROMPT,
      esquema: outputSchema(categoryNames, brandNames),
      imagenes: photos,
      texto: [
        `Categorías disponibles: ${categoryNames.join(", ") || "ninguna"}.`,
        `Personajes y franquicias disponibles: ${brandNames.join(", ") || "ninguno"}.`,
        name ? `Nombre que le ha puesto Elvira: ${name}` : "",
        body.priceType === "PERSONALIZADO" ? "Se teje por encargo, se puede pedir en otros colores." : "Es una pieza ya tejida, lista para enviar.",
        imageUrls.length ? "" : "No hay fotos: escribe solo lo que se deduce del nombre y las notas.",
        notes ? `Notas de Elvira: ${notes}` : "",
        "Rellena la ficha de esta pieza.",
      ]
        .filter(Boolean)
        .join("\n"),
    });
    const chosen = Array.isArray(result.categories) ? result.categories : [];
    const chosenBrands = Array.isArray(result.brands) ? result.brands : [];
    const categoryIds = categories.filter((c) => chosen.includes(c.name)).map((c) => c.id);
    const brandIds = brands.filter((b) => chosenBrands.includes(b.name)).map((b) => b.id);
    return NextResponse.json({ ...result, name: name || result.name, categoryIds, brandIds, relatedIds: await relatedTo(categoryIds, brandIds, body.productId) });
  } catch (err) {
    const status = err instanceof IAError ? err.status : 500;
    return NextResponse.json({ error: err instanceof IAError ? err.message : "No se ha podido generar la ficha." }, { status });
  }
}
