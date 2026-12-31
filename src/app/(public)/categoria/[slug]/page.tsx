import { OG_IMAGES } from "@/lib/og";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ProductCard } from "@/components/public/ProductCard";
import { CatalogChip } from "@/components/public/CatalogFilters";
import { segmentOf } from "@/lib/catalog-segments";
import { PageBanner } from "@/components/public/PageBanner";
import { SEGMENT_LOOK } from "@/lib/wool/colors";
import { FooterWithSettings } from "@/components/public/FooterWithSettings";
import { BreadcrumbJsonLd, ProductListJsonLd } from "@/components/JsonLd";
import { categoryMetaFallback, fullDescription } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = await prisma.category.findUnique({
    where: { slug },
    select: { name: true, description: true, metaTitle: true, metaDescription: true, coverImage: true },
  });

  if (!category) return { title: "Categoría no encontrada" };

  const fallback = categoryMetaFallback(category);
  const title = category.metaTitle?.trim() || fallback.metaTitle;
  const description = fullDescription(category.metaDescription?.trim() || fallback.metaDescription);
  const canonical = `/categoria/${slug}`;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, type: "website", images: category.coverImage ? [{ url: category.coverImage }] : OG_IMAGES },
  };
}

export default async function CategoriaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const [category, categories] = await Promise.all([
    prisma.category.findUnique({ where: { slug } }),
    prisma.category.findMany({
      orderBy: { order: "asc" },
      include: { _count: { select: { products: { where: { publicationStatus: "PUBLICADO" } } } } },
    }),
  ]);

  if (!category) notFound();

  const products = await prisma.product.findMany({
    where: { publicationStatus: "PUBLICADO", categories: { some: { slug } } },
    include: { categories: { orderBy: { order: "asc" } } },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
  });

  // Only the categories of the same block (e.g. Pendientes + Complementos), not the whole list.
  const segment = segmentOf(slug);
  const siblings = categories.filter((c) => c._count.products > 0 && segment?.slugs.includes(c.slug));

  return (
    <>
      <BreadcrumbJsonLd trail={[{ name: "Tienda", path: "/catalogo" }, { name: category.name, path: `/categoria/${slug}` }]} />
      <ProductListJsonLd name={category.name} slugs={products.map((p) => p.slug)} />
      <PageBanner
        title={category.name}
        text={category.description || `Piezas de ${category.name}. Todo se teje a mano y por encargo.`}
        {...(slug === "navidad" ? { piece: "arbol" as const } : slug === "temporada" ? { piece: "calabaza" as const, main: "#F08A3C" } : SEGMENT_LOOK[segment?.key ?? "munecos"])}
        tint={segment?.tint}
        back={{ href: segment ? `/catalogo#${segment.key}` : "/catalogo", label: segment ? segment.title : "Tienda" }}
      />

      <nav className={siblings.length > 1 ? "mx-auto flex w-full max-w-[1240px] gap-2 overflow-x-auto px-5 pt-5 [scrollbar-width:none] md:flex-wrap md:px-8" : "hidden"}>
        {siblings.map((c) => (
          <CatalogChip key={c.id} label={c.name} active={c.slug === slug} href={`/categoria/${c.slug}`} />
        ))}
      </nav>

      <section className="mx-auto flex w-full max-w-[1240px] items-center justify-between px-5 pt-5 md:px-8">
        <span className="text-[13px] text-ink/75">
          {products.length} {products.length === 1 ? "pieza" : "piezas"}
        </span>
        <Link href="/catalogo" className="border-b border-ink/25 text-[13px] text-ink/75">
          Ver toda la tienda
        </Link>
      </section>

      <section className="mx-auto w-full max-w-[1240px] px-5 py-6 md:px-8">
        {products.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-x-5 md:gap-y-8 xl:grid-cols-4">
            {products.map((p, i) => (
              <ProductCard
                key={p.id}
                priority={i < 2}
                product={{
                  slug: p.slug,
                  name: p.name,
                  price: p.price.toString(),
                  priceType: p.priceType,
                  pieceStatus: p.pieceStatus,
                  likes: p.likes,
                  mainImage: p.mainImage,
                  mainImageFocalX: p.mainImageFocalX,
                  mainImageFocalY: p.mainImageFocalY, mainImageZoom: p.mainImageZoom,
                }}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-ink/20 bg-white p-14 text-center">
            <span className="font-serif text-2xl">Nada por aquí todavía</span>
            <span className="max-w-md text-[14.5px] font-light text-ink/70">
              No hay piezas publicadas en esta categoría ahora mismo, pero casi todo se puede tejer por encargo.
            </span>
            <Link href="/encargo" className="mt-1.5 rounded-full bg-pink px-5.5 py-3 text-[14px] font-medium">
              Pedir personalizado
            </Link>
          </div>
        )}
      </section>

      <FooterWithSettings />
    </>
  );
}
