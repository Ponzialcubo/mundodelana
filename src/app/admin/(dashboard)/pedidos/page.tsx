import Link from "next/link";
import { prisma } from "@/lib/prisma";
import type { OrderState } from "@/generated/prisma";

const STATE: Record<OrderState, { label: string; bg: string }> = {
  NUEVO: { label: "Nuevo", bg: "#FBDCEA" },
  COTIZADO: { label: "Precio enviado", bg: "#FDEFD0" },
  CONFIRMADO: { label: "Confirmado", bg: "#DDF0E4" },
  ENVIADO: { label: "Enviado", bg: "#DDEAF7" },
  ENTREGADO: { label: "Entregado", bg: "#EFEBF1" },
};

const FILTERS: { key: string; label: string; states?: OrderState[] }[] = [
  { key: "nuevos", label: "Por responder", states: ["NUEVO"] },
  { key: "marcha", label: "En marcha", states: ["COTIZADO", "CONFIRMADO", "ENVIADO"] },
  { key: "terminados", label: "Terminados", states: ["ENTREGADO"] },
  { key: "todos", label: "Todos" },
];

export default async function AdminPedidosPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams;
  const orders = await prisma.order.findMany({ orderBy: { createdAt: "desc" }, include: { product: { select: { name: true } } } });
  const of = (f: (typeof FILTERS)[number]) => orders.filter((o) => !f.states || f.states.includes(o.state));
  // Opens on what needs an answer; with nothing pending, on everything.
  const filter = FILTERS.find((f) => f.key === ver) ?? (of(FILTERS[0]).length ? FILTERS[0] : FILTERS[3]);
  const shown = of(filter);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-5 md:p-8">
      <h1 className="font-serif text-2xl font-normal">Pedidos</h1>
      <nav aria-label="Filtrar pedidos" className="no-bar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
        {FILTERS.map((f) => (
          <Link key={f.key} href={`/admin/pedidos?ver=${f.key}`} aria-current={f === filter ? "page" : undefined} className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-medium ${f === filter ? "bg-admin-ink text-white" : "border border-admin-ink/14 bg-white"}`}>
            {f.label} <span className={f === filter ? "text-white/75" : "text-admin-ink-soft"}>{of(f).length}</span>
          </Link>
        ))}
      </nav>

      {shown.length ? (
        <ul className="flex flex-col divide-y divide-admin-ink/8 rounded-2xl border border-admin-ink/10 bg-white">
          {shown.map((o) => (
            <li key={o.id}>
              <Link href={`/admin/pedidos/${o.id}`} className="flex items-start justify-between gap-3 px-4 py-3.5">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15.5px] font-semibold">{o.clientName}</span>
                  <span className="line-clamp-2 text-sm text-admin-ink-soft">{o.product ? `${o.product.name}: ` : ""}{o.requestText}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="rounded-full px-2.5 py-1 text-[12.5px] font-medium" style={{ background: STATE[o.state].bg }}>{STATE[o.state].label}</span>
                  <span className="text-[12.5px] text-admin-ink-soft">{o.createdAt.toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "Europe/Madrid" })}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-admin-ink/20 bg-white p-8 text-center text-sm text-admin-ink-soft">
          {orders.length ? "No hay pedidos aquí." : "Todavía no hay pedidos. Cuando alguien rellene el formulario de encargo, saldrá aquí."}
        </p>
      )}
    </div>
  );
}
