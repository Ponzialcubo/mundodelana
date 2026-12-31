import { OG_IMAGES } from "@/lib/og";
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ProductCard } from "@/components/public/ProductCard";
import { Pagination } from "@/components/public/Pagination";
import { SearchLauncher } from "@/components/public/SearchLauncher";
import { PageBanner } from "@/components/public/PageBanner";
import { FooterWithSettings } from "@/components/public/FooterWithSettings";

const PAGE_SIZE = 24;
const PUBLISHED = { publicationStatus: "PUBLICADO" } as const;

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ pagina?: string }> }): Promise<Metadata> {
  const n = Math.max(1, Number((await searchParams).pagina) || 1);
  const title = n > 1 ? `Todas las piezas, página ${n}` : "Todas las piezas";
  const description = "Todas las piezas de crochet de Mundolana: amigurumis, bebé, pendientes, decoración y regalos tejidos a mano por encargo.";
  const url = n > 1 ? `/catalogo/todo?pagina=${n}` : "/catalogo/todo";
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, images: OG_IMAGES } };
}

export default async function TodoPage({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const { pagina } = await searchParams;
  const total = await prisma.product.count({ where: PUBLISHED });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(pagina) || 1));

  const products = await prisma.product.findMany({
    where: PUBLISHED,
    include: { categories: { orderBy: { order: "asc" } } },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }, { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  return (
    <>
      <PageBanner title="Todas las piezas" text={`${total} piezas tejidas a mano, de las más nuevas a las de siempre.`} piece="ovillo" main="#C79BEB" tint="#EFE3FB" spin back={{ href: "/catalogo", label: "Categorías" }}>
        <SearchLauncher />
      </PageBanner>

      <section className="mx-auto w-full max-w-[1240px] px-5 pb-12 pt-6 md:px-8 md:pt-8">
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-x-5 md:gap-y-8 xl:grid-cols-4">
          {products.map((p, i) => (
            <ProductCard
              key={p.id}
              priority={i < 2}
              showCategory
              product={{
                slug: p.slug, name: p.name, price: p.price.toString(), priceType: p.priceType, pieceStatus: p.pieceStatus, likes: p.likes,
                categoryName: p.categories[0]?.name, mainImage: p.mainImage, mainImageFocalX: p.mainImageFocalX, mainImageFocalY: p.mainImageFocalY, mainImageZoom: p.mainImageZoom,
              }}
            />
          ))}
        </div>
        <Pagination page={page} pages={pages} href={(n) => (n === 1 ? "/catalogo/todo" : `/catalogo/todo?pagina=${n}`)} />
      </section>

      <FooterWithSettings />
    </>
  );
}
