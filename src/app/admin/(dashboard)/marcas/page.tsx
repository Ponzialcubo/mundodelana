import Link from "next/link";
import { OrderedList } from "@/components/admin/OrderedList";
import { prisma } from "@/lib/prisma";

export default async function Page() {
  const rows = await prisma.brand.findMany({ orderBy: { order: "asc" }, include: { _count: { select: { products: true } } } });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-5 md:p-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-normal">Personajes</h1>
          <p className="text-sm text-admin-ink-soft">Pokémon, Dragon Ball… Sirven para filtrar en la tienda.</p>
        </div>
        <Link href="/admin/marcas/nuevo" className="shrink-0 rounded-full bg-admin-ink px-5 py-2.5 text-sm font-medium text-white transition hover:bg-pink-deep">+ Nuevo</Link>
      </div>
      <OrderedList kind="marcas" one="el personaje" rows={rows.map((r) => ({ id: r.id, name: r.name, count: r._count.products }))} />
    </div>
  );
}
