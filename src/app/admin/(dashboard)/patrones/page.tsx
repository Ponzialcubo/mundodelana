import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { NewPattern } from "@/components/admin/patrones/NewPattern";
import { patternView } from "@/lib/patterns/server";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Patrones" };

export default async function PatternsPage() {
  const rows = (await prisma.pattern.findMany({ orderBy: { createdAt: "desc" }, take: 200 })).map(patternView);
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-5 md:p-8">
      <div>
        <h1 className="font-serif text-2xl font-normal">Patrones</h1>
        <p className="max-w-[62ch] text-[15px] text-admin-ink-soft">De una foto o una idea sale la imagen de la pieza y su patrón vuelta a vuelta, listo para tejer o para vender.</p>
      </div>
      <NewPattern />
      {rows.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-serif text-[19px]">Mis patrones</h2>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {rows.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/patrones/${p.id}`} className="flex h-full flex-col overflow-hidden rounded-2xl border border-admin-ink/10 bg-white transition hover:border-admin-ink/35">
                  <span className="relative block aspect-[4/5] bg-[#F3E8E0]">
                    <Image src={p.image ?? p.reference ?? "/lana/ovillo.webp"} alt="" fill sizes="(min-width: 768px) 240px, 50vw" className={p.image || p.reference ? "object-cover" : "object-contain p-8"} />
                  </span>
                  <span className="flex flex-col p-3.5">
                    <span className="text-[15.5px] font-semibold leading-snug">{p.title ?? "Patrón nuevo"}</span>
                    <span className="text-[13.5px] text-admin-ink-soft">{p.state === "GENERANDO" ? "Haciéndose…" : p.state === "FALLO" ? "No ha salido" : `${String(p.options.heightCm).replace(".", ",")} cm`}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
