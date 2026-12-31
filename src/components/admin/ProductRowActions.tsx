"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ProductRowActions({ id, publicationStatus }: { id: string; publicationStatus: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function archive() {
    setLoading(true);
    await fetch(`/api/admin/productos/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publicationStatus: "ARCHIVADO" }),
    });
    setLoading(false);
    router.refresh();
  }

  async function remove() {
    if (!confirm("¿Eliminar este producto? No se puede deshacer.")) return;
    setLoading(true);
    await fetch(`/api/admin/productos/${id}`, { method: "DELETE" });
    setLoading(false);
    router.refresh();
  }

  const ITEM = "flex min-h-10 w-full items-center rounded-lg px-3 text-left text-[14px] hover:bg-admin-bg disabled:opacity-50";
  return (
    <details
      className="relative"
      // Closes when the focus leaves it, like any menu.
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
      }}
    >
      <summary aria-label="Más acciones" className="flex h-10 w-8 cursor-pointer list-none items-center justify-center rounded-lg text-admin-ink-soft hover:bg-admin-bg hover:text-admin-ink [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
      </summary>
      <div className="absolute right-0 top-11 z-10 w-44 rounded-xl border border-admin-ink/10 bg-white p-1.5 shadow-[0_12px_32px_rgba(42,27,46,.16)]">
        <Link href={`/admin/productos/${id}`} className={ITEM}>Editar</Link>
        {publicationStatus !== "ARCHIVADO" && (
          <button type="button" onClick={archive} disabled={loading} className={ITEM}>Archivar</button>
        )}
        <button type="button" onClick={remove} disabled={loading} className={`${ITEM} text-admin-danger`}>Eliminar</button>
      </div>
    </details>
  );
}
