import { OG_IMAGES } from "@/lib/og";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ProductCard } from "@/components/public/ProductCard";
import { CatalogChip } from "@/components/public/CatalogFilters";
import { PageBanner } from "@/components/public/PageBanner";
import { FooterWithSettings } from "@/components/public/FooterWithSettings";
import { brandMetaFallback } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const brand = await prisma.brand.findUnique({
    where: { slug },
    select: { name: true, metaTitle: true, metaDescription: true },
  });

  if (!brand) return { title: "Marca no encontrada" };

  const fallback = brandMetaFallback(brand);
  const title = brand.metaTitle?.trim() || fallback.metaTitle;
  const description = brand.metaDescription?.trim() || fallback.metaDescription;
  const canonical = `/marca/${slug}`;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, type: "website", images: OG_IMAGES },
  };
}

export default async function MarcaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const [brand, brands] = await Promise.all([
    prisma.brand.findUnique({ where: { slug } }),
    prisma.brand.findMany({
      orderBy: { order: "asc" },
      include: { _count: { select: { products: { where: { publicationStatus: "PUBLICADO" } } } } },
    }),
  ]);

  if (!brand) notFound();

  const products = await prisma.product.findMany({
    where: { publicationStatus: "PUBLICADO", brands: { some: { slug } } },
    include: { categories: { orderBy: { order: "asc" } } },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
  });

  const availableBrands = brands.filter((b) => b._count.products > 0);

  return (
    <>
      <PageBanner title={brand.name} text={`Amigurumis de ${brand.name}. Todo se teje a mano y por encargo.`} piece="estrella" main="#EFB040" tint="#FDEFD0" back={{ href: "/catalogo", label: "Tienda" }} />

      {availableBrands.length > 1 && (
        <nav className="mx-auto flex w-full max-w-[1240px] gap-2 overflow-x-auto px-5 pt-5 [scrollbar-width:none] md:flex-wrap md:px-8">
          {availableBrands.map((b) => (
            <CatalogChip key={b.id} label={b.name} active={b.slug === slug} href={`/marca/${b.slug}`} />
          ))}
        </nav>
      )}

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
                showCategory
                product={{
                  slug: p.slug,
                  name: p.name,
                  price: p.price.toString(),
                  priceType: p.priceType,
                  pieceStatus: p.pieceStatus,
                  likes: p.likes,
                  categoryName: p.categories[0]?.name,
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
              No hay piezas publicadas de esta marca ahora mismo, pero casi todo se puede tejer por encargo.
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
