import { FromDesignButton } from "@/components/admin/patrones/FromDesignButton";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WoolPiece } from "@/components/public/wool/WoolPiece";
import { paletteOf, type Design } from "@/lib/wool/design";
import { prisma } from "@/lib/prisma";
import { OrderStateChips, OrderNotes } from "@/components/admin/OrderDetailPanel";

export default async function AdminPedidoDetallePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: { budgetLines: true, referenceImages: true, product: true, design: true },
  });
  if (!order) notFound();

  const total = order.budgetLines.reduce((sum, l) => sum + Number(l.price), 0);
  const firstName = order.clientName.split(" ")[0];
  const phoneDigits = order.clientPhone.replace(/\D/g, "");

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-5 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/pedidos" className="text-sm text-admin-ink-soft">← Volver a pedidos</Link>
          <span className="font-mono text-sm font-medium">{order.ref}</span>
        </div>
        <a
          href={`https://wa.me/34${phoneDigits}`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-sage-deep px-4 py-2.5 text-sm font-medium text-white"
        >
          Abrir WhatsApp con {firstName}
        </a>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-3 rounded-xl border border-admin-ink/10 bg-white p-6">
            <span className="font-serif text-base font-medium">Qué pide</span>
            <p className="whitespace-pre-line text-sm leading-relaxed text-admin-ink/85">{order.requestText}</p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-admin-ink-soft">
              <span>Recibido: {order.createdAt.toLocaleString("es-ES", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
              <span>Tipo: {order.type === "PERSONALIZADO" ? "personalizado" : "reserva de stock"}</span>
              {order.targetDate && (
                <span>Fecha objetivo: {order.targetDate.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}</span>
              )}
            </div>
          </div>

          {order.design?.data && (
            <div className="flex flex-col gap-3 rounded-xl border border-admin-ink/10 bg-white p-6">
              <span className="font-serif text-base font-medium">Su diseño: {order.design.title}</span>
              <div className="mx-auto aspect-square w-full max-w-[420px] overflow-hidden rounded-xl bg-[#DDF0E4]">
                <WoolPiece piece="ovillo" design={order.design.data as unknown as Design} picture={order.design.image} className="h-full w-full" />
              </div>
              <span className="text-sm text-admin-ink-soft">Lo ha hecho en la web con la IA. Gíralo para verlo por todos los lados. Es orientativo.</span>
              <p className="whitespace-pre-line text-sm">Lo que pidió: «{order.design.prompt}»</p>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span>Lanas:</span>
                {paletteOf(order.design.data as unknown as Design).slice(0, 8).map((c) => <span key={c} title={c} className="h-6 w-6 rounded-full ring-1 ring-admin-ink/15" style={{ background: c }} />)}
              </div>
              <FromDesignButton designId={order.design.id} />
            </div>
          )}

          <div className="flex flex-col gap-3 rounded-xl border border-admin-ink/10 bg-white p-6">
            <span className="font-serif text-base font-medium">Fotos de referencia</span>
            {order.referenceImages.length > 0 ? (
              <div className="grid grid-cols-3 gap-3">
                {order.referenceImages.map((img) => (
                  <a key={img.id} href={img.url} target="_blank" rel="noopener noreferrer" className="relative block aspect-square overflow-hidden rounded-lg bg-cream">
                    <Image src={img.url} alt="Foto que ha enviado" fill sizes="(min-width: 1024px) 220px, 33vw" className="object-cover" />
                  </a>
                ))}
              </div>
            ) : (
              <span className="text-sm text-admin-faint">No ha enviado fotos.</span>
            )}
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-admin-ink/10 bg-white p-6">
            <span className="font-serif text-base font-medium">Notas internas</span>
            <OrderNotes id={order.id} initialNotes={order.internalNotes ?? ""} />
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 rounded-xl border border-admin-ink/10 bg-white p-6">
            <span className="font-serif text-base font-medium">Estado del pedido</span>
            <OrderStateChips id={order.id} current={order.state} />
            <span className="text-xs text-admin-faint">
              Al cambiar el estado, la clienta lo ve en su cuenta. No se envía email automático.
            </span>
          </div>

          <div className="flex flex-col gap-2 rounded-xl border border-admin-ink/10 bg-white p-6">
            <span className="font-serif text-base font-medium">Contacto</span>
            <span className="text-sm">{order.clientName}</span>
            <a href={`tel:${order.clientPhone}`} className="text-sm text-admin-link">{order.clientPhone}</a>
            {order.clientEmail && <a href={`mailto:${order.clientEmail}`} className="break-all text-sm text-admin-link">{order.clientEmail}</a>}
          </div>

          {order.budgetLines.length > 0 && (
            <div className="flex flex-col gap-2 rounded-xl border border-admin-ink/10 bg-white p-6">
              <span className="font-serif text-base font-medium">Presupuesto</span>
              {order.budgetLines.map((l) => (
                <div key={l.id} className="flex justify-between text-sm">
                  <span className="text-admin-ink-soft">{l.concept}</span>
                  <span>{Number(l.price).toFixed(2)} €</span>
                </div>
              ))}
              <div className="mt-1 flex justify-between border-t border-admin-ink/10 pt-2 text-sm font-medium">
                <span>Total</span>
                <span>{total.toFixed(2)} €</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
