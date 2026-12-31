import { prisma } from "@/lib/prisma";
import { SubscriberRowAction } from "@/components/admin/SubscriberRowAction";

export default async function AdminNewsletterPage() {
  const subs = await prisma.subscriber.findMany({ orderBy: [{ state: "asc" }, { subscribedAt: "desc" }] });
  const active = subs.filter((s) => s.state === "ACTIVO");
  // Opens in Excel or imports into any mailing tool.
  const csv = `data:text/csv;charset=utf-8,${encodeURIComponent(`\uFEFFemail;alta\r\n${active.map((s) => `${s.email};${s.subscribedAt.toISOString().slice(0, 10)}`).join("\r\n")}`)}`;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-5 md:p-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-normal">Suscriptoras</h1>
          <p className="text-sm text-admin-ink-soft">{active.length} quieren recibir tus novedades por email.</p>
        </div>
        {active.length > 0 && <a href={csv} download="suscriptoras-mundolana.csv" className="shrink-0 rounded-full border border-admin-ink/16 bg-white px-4 py-2.5 text-sm font-medium">Descargar lista</a>}
      </div>
      {subs.length ? (
        <ul className="flex flex-col divide-y divide-admin-ink/8 rounded-2xl border border-admin-ink/10 bg-white">
          {subs.map((s) => (
            <li key={s.id} className={`flex items-center justify-between gap-3 px-4 py-3 ${s.state === "ACTIVO" ? "" : "opacity-60"}`}>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[15px] font-medium">{s.email}</span>
                <span className="text-[13px] text-admin-ink-soft">{s.state === "ACTIVO" ? `Desde el ${s.subscribedAt.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}` : "De baja"}</span>
              </span>
              <SubscriberRowAction id={s.id} active={s.state === "ACTIVO"} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-admin-ink/20 bg-white p-8 text-center text-sm text-admin-ink-soft">Todavía no hay nadie. Se apuntan al crear su cuenta en la tienda.</p>
      )}
    </div>
  );
}
