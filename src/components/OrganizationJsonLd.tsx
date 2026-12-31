import { JsonLd } from "@/components/JsonLd";
import { SITE_URL, SITE_NAME, getSiteSettings, phoneDigits } from "@/lib/seo";

function absoluteSocialUrl(url: string) {
  return url.startsWith("http") ? url : `https://${url}`;
}

// Isolated in its own async component (rendered inside a <Suspense> boundary)
// so the DB read doesn't force the whole root layout — including /_not-found —
// out of static prerendering at build time.
export async function OrganizationJsonLd() {
  const { phone, publicEmail, instagramUrl, tiktokUrl } = await getSiteSettings();

  const jsonLd = {
    "@type": "OnlineStore",
    "@id": `${SITE_URL}/#tienda`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/logo-mundolana.png`,
    image: `${SITE_URL}/og.jpg`,
    description: "Amigurumis, ropa de bebé, decoración y regalos de crochet tejidos a mano por encargo.",
    address: { "@type": "PostalAddress", addressRegion: "Galicia", addressCountry: "ES" },
    areaServed: "ES",
    email: publicEmail,
    telephone: `+${phoneDigits(phone)}`,
    sameAs: [instagramUrl, tiktokUrl].filter(Boolean).map(absoluteSocialUrl),
  };

  const site = { "@type": "WebSite", "@id": `${SITE_URL}/#web`, name: SITE_NAME, url: SITE_URL, inLanguage: "es-ES", publisher: { "@id": `${SITE_URL}/#tienda` } };

  return <JsonLd data={{ "@context": "https://schema.org", "@graph": [jsonLd, site] }} />;
}
