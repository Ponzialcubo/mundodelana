import Link from "next/link";
import { frameStyle } from "@/lib/framing";
import Image from "next/image";
import { prisma } from "@/lib/prisma";
import { ProductCard, type ProductCardData } from "@/components/public/ProductCard";
import { FooterWithSettings } from "@/components/public/FooterWithSettings";
import { WoolPiece } from "@/components/public/wool/WoolPiece";
import { HomeHero } from "@/components/public/HomeHero";
import { Clothesline } from "@/components/public/Clothesline";
import { YarnRail } from "@/components/public/YarnRail";
import { WoolStudio, type StudioPiece } from "@/components/public/WoolStudio";
import { KnitSteps } from "@/components/public/KnitSteps";
import { IdeaBanner } from "@/components/public/IdeaBanner";
import { CampaignBanner } from "@/components/public/CampaignBanner";
import { SegmentCard } from "@/components/public/SegmentCard";
import { getDefaultMeta, getSiteSettings } from "@/lib/seo";
import { OG_IMAGES } from "@/lib/og";
import type { Metadata } from "next";
import { getSiteTexts } from "@/lib/site-texts-server";
import { SEGMENTS, segmentOf } from "@/lib/catalog-segments";
import { SEGMENT_PIECE } from "@/lib/wool/colors";
import { getSiteImages, heroSlides } from "@/lib/site-images";
import { deadlinePending, formatMD, getActiveCampaign } from "@/lib/campaigns";
import type { Prisma } from "@/generated/prisma";

export const dynamic = "force-dynamic";

const PUBLISHED = { publicationStatus: "PUBLICADO" } as const;
const CARD_INCLUDE = { categories: { orderBy: { order: "asc" as const } } };

type ProductWithCategories = Prisma.ProductGetPayload<{ include: { categories: true } }>;

function toCard(p: ProductWithCategories): ProductCardData {
  return {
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
  };
}


export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = await getDefaultMeta();
  return { title: { absolute: title }, description, alternates: { canonical: "/" }, openGraph: { title, description, url: "/", type: "website", images: OG_IMAGES } };
}

export default async function HomePage() {
  const [{ heroPhrases }, texts, images, campaign, featured, categories, gallery, testimonials, catalog] = await Promise.all([
    getSiteSettings(),
    getSiteTexts(),
    getSiteImages(),
    getActiveCampaign(),
    prisma.product.findMany({ where: { ...PUBLISHED, featured: true, mainImage: { not: null } }, include: CARD_INCLUDE, take: 14, orderBy: { updatedAt: "desc" } }),
    prisma.category.findMany({
      orderBy: { order: "asc" },
      select: { slug: true, name: true, coverImage: true, coverFocalX: true, coverFocalY: true, coverZoom: true, _count: { select: { products: { where: PUBLISHED } } } },
    }),
    prisma.libraryMedia.findMany({ where: { showInGallery: true, mediaType: "IMAGE" }, orderBy: { takenAt: "desc" }, take: 6 }),
    prisma.testimonial.findMany({ where: { visible: true }, orderBy: { order: "asc" }, take: 3 }),
    prisma.product.findMany({
      where: { ...PUBLISHED, AND: [{ mainImage: { not: null } }, { mainImage: { not: "" } }] },
      orderBy: [{ featured: "desc" }, { likes: "desc" }, { createdAt: "desc" }],
      select: { slug: true, name: true, price: true, priceType: true, mainImage: true, mainImageFocalX: true, mainImageFocalY: true, mainImageZoom: true, categories: { select: { slug: true, name: true }, orderBy: { order: "asc" } } },
    }),
  ]);

  const campaignProducts = campaign
    ? await prisma.product.findMany({
        where: { ...PUBLISHED, campaigns: { some: { id: campaign.id } }, mainImage: { not: null } },
        include: CARD_INCLUDE,
        orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
        take: 4,
      })
    : [];

  const order = (key: string) => SEGMENTS.findIndex((s) => s.key === key);
  // Every published piece with a photo, dolls first, for «Elígelo a tu gusto».
  const studioPieces: StudioPiece[] = catalog.map((p) => ({
    slug: p.slug, name: p.name, price: p.price.toString(), priceType: p.priceType, image: p.mainImage!, focalX: p.mainImageFocalX, focalY: p.mainImageFocalY, zoom: p.mainImageZoom,
    group: (p.categories.map((c) => segmentOf(c.slug)).find(Boolean) ?? SEGMENTS[0]).key,
    words: p.categories.map((c) => c.name).join(" "),
  })).sort((a, b) => order(a.group) - order(b.group));

  const count = new Map(categories.map((c) => [c.slug, c]));
  const segments = SEGMENTS.filter((s) => s.slugs.some((slug) => (count.get(slug)?._count.products ?? 0) > 0));
  const about = images.about;
  // Segment card photo: the owner's AI background, else the cover of its first category.
  const segmentPhoto = (s: (typeof SEGMENTS)[number]) => {
    const own = images[`seg-${s.key}`];
    if (own) return own;
    const cat = s.slugs.map((slug) => count.get(slug)).find((c) => c?.coverImage);
    return cat ? { url: cat.coverImage!, focalX: cat.coverFocalX, focalY: cat.coverFocalY, zoom: cat.coverZoom } : null;
  };

  return (
    <>
      <HomeHero
        phrases={heroPhrases}
        text={texts["home.heroText"]}
      />

      {/* Trust strip */}
      <section className="mx-auto flex w-full max-w-[1240px] flex-wrap justify-center gap-x-10 gap-y-2 px-5 pt-8 text-[14.5px] text-ink/80 md:gap-x-16 md:px-8 md:pt-10 md:text-[16px]">
        {[
          ["100 %", "algodón"],
          ["+50", "encargos entregados"],
          ["1-2 semanas", "de plazo habitual"],
        ].map(([big, small]) => (
          <span key={small}>
            <strong className="font-serif text-[19px] font-normal text-ink md:text-[23px]">{big}</strong> {small}
          </span>
        ))}
      </section>

      {/* Running special date */}
      {campaign && (
        <section className="mx-auto w-full max-w-[1304px] px-5 py-12 md:px-8 md:py-16">
          <div className="mb-7">
            <CampaignBanner
              campaign={campaign}
              deadline={deadlinePending(campaign) ? formatMD(campaign.deadlineMD!) : null}
            />
          </div>
          {campaignProducts.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-5">
                {campaignProducts.map((p) => (
                  <ProductCard key={p.id} product={toCard(p)} />
                ))}
              </div>
              <Link href={`/fechas/${campaign.slug}`} className="mt-6 block rounded-full border border-ink/20 bg-white py-3.5 text-center text-[14.5px] font-medium md:mx-auto md:w-80">
                Ver todo para {campaign.name}
              </Link>
            </>
          )}
        </section>
      )}

      {/* What are you looking for: one photo card per shop block */}
      <section className="mx-auto w-full max-w-[1304px] px-5 py-12 md:px-8 md:py-16">
        <div className="mb-5 flex items-end justify-between gap-4 md:mb-7">
          <h2 className="font-serif text-[30px] font-normal leading-tight md:text-[42px]">¿Qué estás buscando?</h2>
          <Link href="/catalogo" className="shrink-0 border-b border-pink pb-0.5 text-[13.5px] font-medium">
            Ir a la tienda
          </Link>
        </div>
        <Clothesline>
          {segments.map((s) => (
            <SegmentCard hanging key={s.key} piece={SEGMENT_PIECE[s.key]} href={`/catalogo#${s.key}`} photo={segmentPhoto(s)} title={s.title} subtitle={s.subtitle} tint={s.tint} />
          ))}
        </Clothesline>
      </section>

      {/* Favourites */}
      {featured.length > 0 && (
        <section className="mx-auto w-full max-w-[1304px] px-5 py-12 md:px-8 md:py-16">
          <div className="mb-5 flex items-end justify-between gap-4 md:mb-7">
            <h2 className="font-serif text-[30px] font-normal leading-tight md:text-[42px]">Las favoritas</h2>
            <Link href="/catalogo/todo" className="shrink-0 border-b border-pink pb-0.5 text-[13.5px] font-medium">
              Ver todo
            </Link>
          </div>
          <YarnRail label="Las piezas favoritas">
            {featured.map((p) => (
              <ProductCard key={p.id} product={toCard(p)} />
            ))}
          </YarnRail>
        </section>
      )}

      {studioPieces.length > 0 && <WoolStudio pieces={studioPieces} groups={segments.map((s) => ({ key: s.key, title: s.title })).filter((g) => studioPieces.some((p) => p.group === g.key))} />}

      <KnitSteps />

      {/* Delivered work */}
      {gallery.length > 0 && (
        <section className="mx-auto w-full max-w-[1304px] py-12 md:px-8 md:py-16">
          <div className="mb-5 flex flex-col gap-1 px-5 md:mb-7 md:px-0">
            <h2 className="font-serif text-[30px] font-normal leading-tight md:text-[42px]">Trabajos entregados</h2>
            <p className="text-[14.5px] font-light text-ink/70">Algunos encargos que ya están en su nueva casa.</p>
          </div>
          <div className="flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:grid md:grid-cols-5 md:overflow-visible md:px-0">
            {gallery.slice(0, 5).map((g) => (
              <figure key={g.id} className="flex w-[64vw] max-w-[260px] shrink-0 snap-start flex-col gap-2 md:w-auto md:max-w-none">
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-cream">
                  <Image src={g.url} alt={g.galleryTitle ?? "Trabajo de crochet entregado"} fill sizes="(min-width: 768px) 18vw, 64vw" className="object-cover" />
                </div>
                {g.galleryTitle && <figcaption className="text-[13.5px] text-ink/75">{g.galleryTitle}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* About: the owner's own portrait photo beside the text (never product photos) */}
      <section className="mx-auto w-full max-w-[1304px] px-5 pb-4 pt-12 md:px-8 md:pt-16">
        <div className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-[28px] bg-cream p-4 md:grid-cols-[minmax(0,380px)_1fr] md:gap-12 md:p-6">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl sm:aspect-[4/5]">
            {about ? (
              <Image src={about.url} alt="Elvira tejiendo en su taller" fill sizes="(min-width: 768px) 380px, 100vw" className="object-cover" style={frameStyle(about)} />
            ) : (
              <WoolPiece piece="corazon" scroll className="h-full w-full" />
            )}
          </div>
          <div className="flex max-w-lg flex-col gap-3 px-2 pb-4 md:px-0 md:pb-0">
            <h2 className="font-serif text-[28px] font-normal leading-tight md:text-[38px]">{texts["home.aboutTitle"]}</h2>
            <p className="text-[15.5px] font-light leading-relaxed text-ink/78">
              {texts["home.aboutText"]}
            </p>
            <Link href="/sobre-mi" className="mt-1 w-fit rounded-full bg-ink px-6 py-3 text-[14.5px] font-medium text-surface">
              Conóceme
            </Link>
          </div>
        </div>
      </section>

      {testimonials.length > 0 && (
        <section className="mx-auto w-full max-w-[1304px] px-5 py-12 md:px-8 md:py-16">
          <h2 className="mb-5 font-serif text-[28px] font-normal md:mb-7 md:text-[36px]">Lo que dicen mis clientas</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
            {testimonials.map((t) => (
              <figure key={t.id} className="flex flex-col gap-4 rounded-2xl bg-cream p-6">
                <span className="text-sm tracking-[.14em] text-sage">★★★★★</span>
                <blockquote className="text-[16px] leading-relaxed text-ink">«{t.text}»</blockquote>
                <figcaption className="mt-auto flex flex-col">
                  <span className="text-[13.5px] font-medium">{t.author}</span>
                  {t.origin && <span className="text-xs text-ink/70">{t.origin}</span>}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <IdeaBanner slides={heroSlides(images)} />

      <FooterWithSettings />
    </>
  );
}
