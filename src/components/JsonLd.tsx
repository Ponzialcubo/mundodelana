import { SITE_URL } from "@/lib/seo";

/** Structured data for search engines. `<` is escaped so no text can close the script. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** «Inicio › Tienda › …» as Google shows it under the title. */
export function BreadcrumbJsonLd({ trail }: { trail: { name: string; path: string }[] }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [{ name: "Inicio", path: "/" }, ...trail].map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: `${SITE_URL}${t.path}` })),
      }}
    />
  );
}

/** The products a list page shows, in order. */
export function ProductListJsonLd({ name, slugs }: { name: string; slugs: string[] }) {
  if (!slugs.length) return null;
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "ItemList",
        name,
        numberOfItems: slugs.length,
        itemListElement: slugs.map((slug, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/producto/${slug}` })),
      }}
    />
  );
}
