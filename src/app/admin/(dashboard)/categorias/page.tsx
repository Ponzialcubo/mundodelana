import Link from "next/link";
import { OrderedList } from "@/components/admin/OrderedList";
import { prisma } from "@/lib/prisma";

export default async function Page() {
  const rows = await prisma.category.findMany({ orderBy: { order: "asc" }, include: { _count: { select: { products: true } } } });

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-5 md:p-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-normal">Categorías</h1>
          <p className="text-sm text-admin-ink-soft">El orden de aquí es el de la tienda. Toca una para cambiar su foto o su texto.</p>
        </div>
        <Link href="/admin/categorias/nuevo" className="shrink-0 rounded-full bg-admin-ink px-5 py-2.5 text-sm font-medium text-white transition hover:bg-pink-deep">+ Nueva</Link>
      </div>
      <OrderedList kind="categorias" one="la categoría" rows={rows.map((r) => ({ id: r.id, name: r.name, count: r._count.products, image: r.coverImage }))} />
    </div>
  );
}
