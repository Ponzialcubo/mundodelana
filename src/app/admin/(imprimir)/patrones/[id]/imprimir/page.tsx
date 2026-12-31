import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Abbreviations, Assembly, Facts, Materials, Parts } from "@/components/admin/patrones/PatternSheet";
import { PrintBar } from "@/components/admin/patrones/PrintBar";
import { makePattern } from "@/lib/patterns/pattern";
import { patternView } from "@/lib/patterns/server";
import { prisma } from "@/lib/prisma";

type Props = { params: Promise<{ id: string }> };
const find = async (params: Props["params"]) => prisma.pattern.findUnique({ where: { id: (await params).id } });

/** The browser gives this name to the PDF. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await find(params);
  return { title: { absolute: `Patrón ${p?.title ?? ""} - Mundolana` } };
}

const Heading = ({ children }: { children: React.ReactNode }) => <h2 className="mb-3 border-b-2 border-pink pb-1.5 text-[21px] font-[650] break-after-avoid [print-color-adjust:exact]">{children}</h2>;

export default async function PrintPatternPage({ params }: Props) {
  const row = await find(params);
  const p = row && patternView(row);
  if (!p?.data) notFound();
  const pattern = makePattern(p.data, p.options);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: "@page { size: A4; margin: 14mm 14mm 16mm; @bottom-center { content: 'Mundolana · mundolana.es · Página ' counter(page) ' de ' counter(pages); font: 9pt sans-serif; color: #6B5C6F; } } @media print { .panel { background: #fff !important; } }" }} />
      <PrintBar back={`/admin/patrones/${p.id}`} />
      <article className="mx-auto flex max-w-[820px] flex-col gap-8 bg-white px-5 py-8 text-admin-ink md:px-12 md:py-12 print:max-w-none print:gap-7 print:p-0">
        <header className="flex flex-col gap-6">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- printed as it is */}
            <img src="/logo-96.webp" alt="" className="h-11 w-11" />
            <span className="text-[15px] font-medium">Mundolana, hecho a mano en Galicia</span>
          </div>
          <h1 className="font-[family-name:var(--font-display)] text-[42px] leading-[1.08]">{p.title}</h1>
          {p.image && (
            // eslint-disable-next-line @next/next/no-img-element -- full size for the printer
            <img src={p.image} alt="" className="mx-auto max-h-[150mm] w-full rounded-2xl object-cover object-center" />
          )}
          <Facts pattern={pattern} options={p.options} />
        </header>
        <section className="break-before-page"><Heading>Materiales</Heading><Materials pattern={pattern} options={p.options} /></section>
        <section className="break-inside-avoid"><Heading>Abreviaturas</Heading><Abbreviations pattern={pattern} /></section>
        <section><Heading>Piezas</Heading><Parts pattern={pattern} paper /></section>
        <section><Heading>Montaje</Heading><Assembly pattern={pattern} tips={p.tips} /></section>
        {p.notes.trim() && <section><Heading>Notas</Heading><p className="whitespace-pre-line text-[14px] leading-relaxed">{p.notes}</p></section>}
        <p className="text-[12.5px] text-admin-ink-soft">Los gramos y las horas son orientativos y dependen de cada mano. Para menores de 3 años, borda los ojos en lugar de poner ojos de seguridad. © {new Date().getFullYear()} Mundolana.</p>
      </article>
    </>
  );
}
