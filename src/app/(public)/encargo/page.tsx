import { OG_IMAGES } from "@/lib/og";
import type { Metadata } from "next";
import { OrderForm } from "@/components/public/OrderForm";
import { PageBanner } from "@/components/public/PageBanner";
import { FooterWithSettings } from "@/components/public/FooterWithSettings";
import { STUDIO_PIECES, YARNS } from "@/lib/wool/colors";
import { getSiteSettings, phoneDigits } from "@/lib/seo";
import { prisma } from "@/lib/prisma";
import { getCustomerSession } from "@/lib/session";

const title = "Pedir a medida";
const description =
  "Cuéntame qué pieza quieres y te respondo con precio y plazo en menos de 24 h laborables. Sin compromiso hasta que confirmes.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/encargo" },
  openGraph: { title, description, url: "/encargo", images: OG_IMAGES },
};

export default async function EncargoPage({ searchParams }: { searchParams: Promise<{ producto?: string; pieza?: string; color?: string; detalle?: string }> }) {
  const { producto, pieza, color, detalle } = await searchParams;
  // Coming from «Elígelo a tu gusto»: the piece and its two yarns.
  const studio = STUDIO_PIECES.find((p) => p.key === pieza);
  const main = YARNS.find((y) => y.key === color) ?? YARNS[0];
  const accent = YARNS.find((y) => y.key === detalle) ?? YARNS[2];
  const [{ phone }, customerId, product] = await Promise.all([
    getSiteSettings(),
    getCustomerSession(),
    producto
      ? prisma.product.findFirst({ where: { slug: producto, publicationStatus: "PUBLICADO" }, select: { slug: true, name: true } })
      : null,
  ]);

  const customer = customerId ? await prisma.customer.findUnique({ where: { id: customerId }, select: { name: true, phone: true } }) : null;

  return (
    <>
      <PageBanner
        title={product ? `Encargar «${product.name}»` : studio ? `Encargar ${studio.a} en ${main.name.toLowerCase()}` : "Cuéntame qué quieres que teja"}
        text="Rellenar esto no compromete a nada. Te contesto con precio y plazo, y tú decides después."
        {...(studio ? { piece: studio.key, main: main.hex, accent: accent.hex } : { piece: "osito" as const, main: "#8CCDB4", accent: "#F07F6B" })}
        tint="#DDF0E4"
      />
      <OrderForm phone={phoneDigits(phone)} product={product} idea={studio && !product ? `Me gustaría ${studio.a} de crochet en color ${main.name.toLowerCase()} con detalles en ${accent.name.toLowerCase()}. ` : undefined} customer={customer} />
      <FooterWithSettings />
    </>
  );
}
