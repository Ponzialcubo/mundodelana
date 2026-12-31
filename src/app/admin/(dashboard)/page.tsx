import Link from "next/link";
import { ticketsQueEsperan } from "@/lib/asistente";
import { getAdminSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { AdminIcon } from "@/components/admin/AdminIcon";
import { leerDiseno } from "@/lib/panel-diseno";

function relativeTime(date: Date) {
  const diffMs = Date.now() - date.getTime();
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 1) return "hace unos minutos";
  if (hours < 24) return `hace ${hours} hora${hours === 1 ? "" : "s"}`;
  const days = Math.floor(hours / 24);
  return `hace ${days} día${days === 1 ? "" : "s"}`;
}

export default async function AdminDashboardPage() {
  const now = new Date();
  const adminId = await getAdminSession();
  const admin = adminId ? await prisma.admin.findUnique({ where: { id: adminId }, select: { name: true } }) : null;
  const hour = Number(now.toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Europe/Madrid" }));
  const greeting = hour < 6 || hour >= 21 ? "Buenas noches" : hour < 14 ? "Buenos días" : "Buenas tardes";

  const incompleteWhere = {
    publicationStatus: { not: "ARCHIVADO" as const },
    OR: [{ mainImage: null }, { mainImage: "" }, { price: { lte: 0 } }, { publicationStatus: "BORRADOR" as const }],
  };

  const [pendingOrders, productCounts, activeSubs, likesAgg, incomplete, topProducts, incompleteCount, unreadMessages, waitingTickets] = await Promise.all([
    prisma.order.findMany({ where: { state: "NUEVO" }, orderBy: { createdAt: "asc" }, take: 5 }),
    prisma.product.groupBy({ by: ["publicationStatus"], _count: true }),
    prisma.subscriber.count({ where: { state: "ACTIVO" } }),
    prisma.product.aggregate({ _sum: { likes: true } }),
    // Anything not archived that is missing what a shopper needs to see.
    prisma.product.findMany({ where: incompleteWhere, orderBy: { createdAt: "desc" }, take: 6 }),
    prisma.product.findMany({
      where: { publicationStatus: "PUBLICADO" },
      orderBy: [{ likes: "desc" }, { views: "desc" }],
      take: 5,
    }),
    prisma.product.count({ where: incompleteWhere }),
    prisma.contactMessage.count({ where: { readAt: null, reply: null } }),
    ticketsQueEsperan(),
  ]);
  // Order and visibility of the blocks (chosen in Ajustes), applied with CSS order so the markup stays as it is.
  const bloques = leerDiseno((await prisma.siteSettings.findUnique({ where: { id: 1 }, select: { panelDesign: true } }))?.panelDesign).bloques;
  const o = (k: string) => { const i = bloques.findIndex((b) => b.k === k); return { order: i + 1, display: bloques[i]?.ver === false ? "none" : undefined }; };

  const publishedProducts = productCounts.find((p) => p.publicationStatus === "PUBLICADO")?._count ?? 0;
  const draftProducts = productCounts.find((p) => p.publicationStatus === "BORRADOR")?._count ?? 0;
  const totalLikes = likesAgg._sum.likes ?? 0;

  function missing(p: (typeof incomplete)[number]) {
    const items: string[] = [];
    if (!p.mainImage) items.push("foto");
    if (Number(p.price) <= 0) items.push("precio");
    if (p.publicationStatus === "BORRADOR") items.push("publicar");
    return new Intl.ListFormat("es", { type: "conjunction" }).format(items);
  }

  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-5 p-5 md:p-8 lg:grid-cols-2">
      <div className="flex flex-wrap items-end justify-between gap-3 lg:col-span-2">
        <div>
          <h1 className="font-serif text-[26px] md:text-[30px]">{greeting}{admin ? `, ${admin.name}` : ""}</h1>
          <p className="text-[15px] text-admin-ink-soft first-letter:uppercase">
            {now.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" })}
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link href="/" target="_blank" className="hidden rounded-full border border-admin-ink/16 bg-white px-4 py-2.5 text-sm font-medium md:block">
            Ver la tienda
          </Link>
        </div>
      </div>

      <div style={o("atajos")} className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-2">
        <Link href="/admin/productos/nuevo" className="flex items-center gap-4 rounded-2xl bg-admin-ink p-5 text-white transition hover:bg-pink-deep">
          <AdminIcon name="photos" className="h-7 w-7 shrink-0" />
          <span className="flex flex-col"><span className="text-[17px] font-semibold">Subir un producto</span><span className="text-sm text-white/85">Pon la foto y la IA rellena el resto</span></span>
        </Link>
        <Link href="/admin/patrones" className="flex items-center gap-4 rounded-2xl border border-admin-ink/10 bg-white p-5 transition hover:border-admin-ink/30">
          <AdminIcon name="patterns" className="h-7 w-7 shrink-0" />
          <span className="flex flex-col"><span className="text-[17px] font-semibold">Crear un patrón</span><span className="text-sm text-admin-ink-soft">De una foto o una idea, con su imagen</span></span>
        </Link>
        <Link href="/admin/asistente" className="flex items-center gap-4 rounded-2xl border border-admin-ink/10 bg-white p-5 transition hover:border-admin-ink/30">
          <AdminIcon name="assistant" className="h-7 w-7 shrink-0" />
          <span className="flex flex-col"><span className="text-[17px] font-semibold">Pedir un cambio</span><span className="text-sm text-admin-ink-soft">{waitingTickets ? `${waitingTickets} esperando tu respuesta` : "El asistente lo hace en la web por ti"}</span></span>
        </Link>
      </div>

      {unreadMessages > 0 && (
        <Link href="/admin/mensajes" style={o("mensajes")} className="flex items-center justify-between gap-3 rounded-2xl bg-admin-accent-soft p-5 lg:col-span-2">
          <span className="flex flex-col">
            <span className="font-serif text-lg font-medium">
              {unreadMessages} mensaje{unreadMessages === 1 ? "" : "s"} sin atender
            </span>
            <span className="text-[13px] text-admin-ink-soft">Desde «Contacto» o desde la cuenta de una clienta.</span>
          </span>
          <span className="text-sm font-medium text-admin-link">Ver ›</span>
        </Link>
      )}

      {pendingOrders.length > 0 ? (
        <div style={o("pedidos")} className="flex flex-col gap-3 rounded-2xl bg-admin-accent-soft p-5 md:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-serif text-lg font-medium">
              {pendingOrders.length} encargo{pendingOrders.length === 1 ? "" : "s"} sin responder
            </span>
            <Link href="/admin/pedidos?ver=nuevos" className="text-sm font-medium text-admin-link">Ver todos</Link>
          </div>
          <div className="flex flex-col divide-y divide-admin-ink/8 rounded-lg bg-white">
            {pendingOrders.map((o) => (
              <Link key={o.id} href={`/admin/pedidos/${o.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium">{o.clientName}</span>
                  <span className="truncate text-[13px] text-admin-ink-soft">{o.requestText}</span>
                </span>
                <span className="shrink-0 text-xs text-admin-faint">{relativeTime(o.createdAt)}</span>
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <div style={o("pedidos")} className="rounded-2xl border border-admin-ink/8 bg-white p-5 text-sm text-admin-ink-soft">
          No hay encargos pendientes de responder. 🎉
        </div>
      )}

      {incomplete.length > 0 && (
        <div style={o("incompletos")} className="flex flex-col gap-3 rounded-2xl border border-admin-ink/8 bg-white p-5 md:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col">
              <span className="font-serif text-lg font-medium">Pendiente de revisar ({incompleteCount})</span>
              <span className="text-[13px] text-admin-ink-soft">Sin precio, sin foto o sin publicar. Sin precio se ven como «Consultar precio».</span>
            </div>
            <Link href="/admin/productos?pub=PENDIENTE" className="shrink-0 text-sm font-medium text-admin-link">
              Ver todos
            </Link>
          </div>
          <div className="flex flex-col divide-y divide-admin-ink/8">
            {incomplete.map((p) => (
              <Link key={p.id} href={`/admin/productos/${p.id}`} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex min-w-0 items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element -- tiny thumbnail */}
                  <img src={p.mainImage || "/lana/ovillo.webp"} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-cream object-cover" loading="lazy" />
                  <span className="truncate text-[14.5px] font-medium">{p.name}</span>
                </span>
                <span className="shrink-0 text-[13px] text-admin-link">Falta {missing(p)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div style={o("cifras")} className="grid grid-cols-3 gap-3 lg:col-span-2">
        <Link href="/admin/productos?pub=PUBLICADO" className="flex flex-col gap-1 rounded-2xl border border-admin-ink/8 bg-white p-4">
          <span className="font-serif text-[30px] leading-none">{publishedProducts}</span>
          <span className="text-[13px] text-admin-ink-soft">en la tienda</span>
          {draftProducts > 0 && <span className="text-[11px] text-admin-faint">+{draftProducts} en borrador</span>}
        </Link>
        <Link href="/admin/newsletter" className="flex flex-col gap-1 rounded-2xl border border-admin-ink/8 bg-white p-4">
          <span className="font-serif text-[30px] leading-none">{activeSubs}</span>
          <span className="text-[13px] text-admin-ink-soft">suscriptoras</span>
        </Link>
        <div className="flex flex-col gap-1 rounded-2xl border border-admin-ink/8 bg-white p-4">
          <span className="font-serif text-[30px] leading-none">{totalLikes}</span>
          <span className="text-[13px] text-admin-ink-soft">me gusta</span>
        </div>
      </div>

      {topProducts.length > 0 && (
        <div style={o("top")} className="lg:col-span-2 flex flex-col gap-3 rounded-2xl border border-admin-ink/8 bg-white p-5 md:p-6">
          <span className="font-serif text-lg font-medium">Lo que más gusta</span>
          <div className="flex flex-col divide-y divide-admin-ink/8">
            {topProducts.map((p, i) => (
              <Link key={p.id} href={`/admin/productos/${p.id}`} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{i + 1}. {p.name}</span>
                  <span className="text-[13px] text-admin-ink-soft">{p.views} visitas</span>
                </span>
                <span className="text-sm text-admin-link">♥ {p.likes}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
