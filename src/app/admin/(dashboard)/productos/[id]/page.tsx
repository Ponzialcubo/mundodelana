import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ProductEditorForm, type ProductFormData } from "@/components/admin/ProductEditorForm";

export default async function EditarProductoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ia?: string }> }) {
  const [{ id }, { ia }] = await Promise.all([params, searchParams]);

  const [product, categories, brands, relatedOptions] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: {
        categories: true,
        brands: true,
        relatedTo: { select: { id: true } },
        images: { orderBy: { order: "asc" } },
        socialPosts: { where: { status: { not: "PUBLICADA" } }, select: { id: true, status: true, scheduledFor: true }, orderBy: { updatedAt: "desc" } },
      },
    }),
    prisma.category.findMany({ orderBy: { order: "asc" } }),
    prisma.brand.findMany({ orderBy: { order: "asc" } }),
    prisma.product.findMany({ where: { id: { not: id } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  if (!product) notFound();

  const initial: ProductFormData = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription ?? "",
    description: product.description ?? "",
    materials: product.materials ?? "",
    metaTitle: product.metaTitle ?? "",
    metaDescription: product.metaDescription ?? "",
    publicationStatus: product.publicationStatus,
    pieceStatus: product.pieceStatus,
    featured: product.featured,
    priceType: product.priceType,
    price: product.price.toString(),
    instagramUrl: product.instagramUrl ?? "",
    tiktokUrl: product.tiktokUrl ?? "",
    categoryIds: product.categories.map((c) => c.id),
    brandIds: product.brands.map((b) => b.id),
    relatedIds: product.relatedTo.map((r) => r.id),
    mainImage: product.mainImage ?? "",
    mainImageFocalX: product.mainImageFocalX,
    mainImageFocalY: product.mainImageFocalY,
    mainImageZoom: product.mainImageZoom,
    images: product.images.map((i) => ({
      url: i.url,
      mediaType: i.mediaType,
      posterUrl: i.posterUrl,
      focalX: i.focalX,
      focalY: i.focalY,
      zoom: i.zoom,
    })),
  };

  return (
    <ProductEditorForm
      initial={initial}
      categories={categories}
      brands={brands}
      relatedOptions={relatedOptions}
      autoFill={ia === "1"}
      instagram={{
        url: product.instagramUrl,
        posts: product.socialPosts.map((p) => ({ id: p.id, status: p.status, scheduledFor: p.scheduledFor?.toISOString() ?? null })),
      }}
    />
  );
}
