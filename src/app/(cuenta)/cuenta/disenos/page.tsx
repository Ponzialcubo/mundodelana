import Link from "next/link";
import { DesignCard } from "@/components/account/DesignCard";
import { prisma } from "@/lib/prisma";
import { getCustomerSession } from "@/lib/session";

export const metadata = { title: "Mis diseños", robots: { index: false } };

export default async function DisenosPage() {
  const customerId = (await getCustomerSession())!;
  const designs = await prisma.design.findMany({
    where: { customerId, state: "LISTO" },
    orderBy: { createdAt: "desc" },
    take: 60,
    select: { id: true, title: true, image: true, saved: true, prompt: true },
  });
  const saved = designs.filter((d) => d.saved);
  const rest = designs.filter((d) => !d.saved).slice(0, 12);

  return (
    <div className="flex flex-col gap-8 pt-6 md:pt-0">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-serif text-[28px] font-normal md:text-[34px]">Mis diseños</h1>
          <p className="text-[14.5px] text-ink/75">Ábrelos para girarlos, cambiarlos o pedirme precio.</p>
        </div>
        {designs.length > 0 && <Link href="/?diseno=nuevo#a-tu-gusto" className="rounded-full bg-ink px-6 py-3.5 text-[14.5px] font-medium text-surface">Hacer otro diseño</Link>}
      </div>

      {designs.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-10 text-center">
          <span className="font-serif text-[20px]">Todavía no tienes diseños</span>
          <span className="max-w-sm text-[14.5px] text-ink/75">Cuéntame qué pieza tienes en la cabeza y mira cómo quedaría en ganchillo.</span>
          <Link href="/?diseno=nuevo#a-tu-gusto" className="mt-1 rounded-full bg-pink px-6 py-3.5 text-[14.5px] font-medium">Crear mi diseño</Link>
        </div>
      )}
      {saved.length > 0 && <Grid designs={saved} />}
      {rest.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-serif text-[21px] font-normal">{saved.length ? "Otros que has probado" : "Los que has probado"}</h2>
          <Grid designs={rest} />
        </section>
      )}
    </div>
  );
}

function Grid({ designs }: { designs: React.ComponentProps<typeof DesignCard>["design"][] }) {
  return <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">{designs.map((d) => <DesignCard key={d.id} design={d} />)}</ul>;
}
