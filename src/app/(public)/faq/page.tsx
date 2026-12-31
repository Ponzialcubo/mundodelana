import { BreadcrumbJsonLd, JsonLd } from "@/components/JsonLd";
import { OG_IMAGES } from "@/lib/og";
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { FaqAccordion } from "@/components/public/FaqAccordion";
import { PageBanner } from "@/components/public/PageBanner";
import { FooterWithSettings } from "@/components/public/FooterWithSettings";
import { getSiteSettings, phoneDigits } from "@/lib/seo";

export const dynamic = "force-dynamic";

const title = "Preguntas frecuentes";
const description =
  "Plazos de entrega, materiales, envíos, formas de pago y devoluciones: todo lo que suelen preguntar antes de encargar una pieza a Mundolana.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/faq" },
  openGraph: { title, description, url: "/faq", images: OG_IMAGES },
};

export default async function FaqPage() {
  const [faqs, { phone }] = await Promise.all([
    prisma.faq.findMany({ orderBy: { order: "asc" } }),
    getSiteSettings(),
  ]);

  return (
    <>
      {faqs.length > 0 && <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) }} />}
      <BreadcrumbJsonLd trail={[{ name: "Preguntas frecuentes", path: "/faq" }]} />
      <PageBanner title="Preguntas frecuentes" text="Lo que suelen preguntarme antes de encargar: plazos, materiales, envíos y pagos." piece="conejo" main="#86B8E6" accent="#F4F1EA" tint="#DDEAF7" />

      <section className="mx-auto w-full max-w-[920px] px-5 pb-14 pt-10 md:pb-16">
        <FaqAccordion faqs={faqs} />
      </section>

      <section className="flex flex-col items-center gap-5 px-5 pb-16 pt-2 text-center">
        <h2 className="font-serif text-2xl font-normal md:text-[30px]">¿No encuentras tu respuesta?</h2>
        <p className="max-w-md text-[14.5px] font-light text-ink/75">
          Escríbeme y te contesto yo, no un bot. De lunes a sábado, normalmente el mismo día.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <a
            href={`https://wa.me/${phoneDigits(phone)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-ink px-6 py-3.5 text-[14.5px] font-medium text-surface transition hover:bg-pink-deep"
          >
            Escribir por WhatsApp
          </a>
          <Link href="/como-funciona" className="rounded-full border border-ink/22 bg-white px-6 py-3.5 text-[14.5px] font-medium">
            Ver cómo funciona
          </Link>
        </div>
      </section>

      <FooterWithSettings />
    </>
  );
}
