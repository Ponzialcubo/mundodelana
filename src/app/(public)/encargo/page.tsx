import { OG_IMAGES } from "@/lib/og";
import type { Metadata } from "next";
import { OrderForm } from "@/components/public/OrderForm";
import { PageBanner } from "@/components/public/PageBanner";
import { FooterWithSettings } from "@/components/public/FooterWithSettings";
import { myDesign, whoAmI } from "@/lib/designs";
import { colorNames } from "@/lib/wool/colors";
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

export default async function EncargoPage({ searchParams }: { searchParams: Promise<{ producto?: string; colores?: string; diseno?: string }> }) {
  const { producto, colores, diseno } = await searchParams;
  // Chosen in «Elígelo a tu gusto».
  const inColors = colorNames((colores ?? "").split(",").slice(0, 3));
  const [{ phone }, customerId, product] = await Promise.all([
    getSiteSettings(),
    getCustomerSession(),
    producto
      ? prisma.product.findFirst({ where: { slug: producto, publicationStatus: "PUBLICADO" }, select: { slug: true, name: true, mainImage: true } })
      : null,
  ]);

  const made = diseno && !product ? await myDesign(diseno, await whoAmI()) : null;
  const design = made?.state === "LISTO" ? { id: made.id, title: made.title ?? "Tu diseño", image: made.image, prompt: made.prompt } : null;

  const customer = customerId ? await prisma.customer.findUnique({ where: { id: customerId }, select: { name: true, phone: true } }) : null;

  return (
    <>
      <PageBanner
        title={product ? `Encargar «${product.name}»` : design ? `Encargar «${design.title}»` : "Cuéntame qué quieres que teja"}
        text="Rellenar esto no compromete a nada. Te contesto con precio y plazo, y tú decides después."
        piece="osito"
        main="#8CCDB4"
        accent="#F07F6B"
        tint="#DDF0E4"
      />
      <OrderForm phone={phoneDigits(phone)} product={product} design={design} inColors={inColors} customer={customer} />
      <FooterWithSettings />
    </>
  );
}
