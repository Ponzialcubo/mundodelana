"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Row = { id: string; name: string; count: number; image?: string | null };

/** Categories or characters: tap to edit, arrows to move. Only empty ones can be deleted. */
export function OrderedList({ kind, rows, one }: { kind: "categorias" | "marcas"; rows: Row[]; one: string }) {
  const router = useRouter();
  const [list, setList] = useState(rows);
  const [error, setError] = useState("");

  async function send(url: string, init: RequestInit, before: Row[]) {
    setError("");
    const res = await fetch(url, init).catch(() => null);
    if (!res?.ok) {
      setList(before);
      setError("No se ha podido guardar. Prueba otra vez.");
    } else router.refresh();
  }
  function move(i: number, by: number) {
    const next = [...list];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setList(next);
    send("/api/admin/orden", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ids: next.map((r) => r.id) }) }, list);
  }
  function remove(row: Row) {
    if (!confirm(`¿Eliminar «${row.name}»?`)) return;
    setList(list.filter((r) => r.id !== row.id));
    send(`/api/admin/${kind}/${row.id}`, { method: "DELETE" }, list);
  }

  const arrow = "flex h-10 w-10 items-center justify-center rounded-full text-admin-ink-soft hover:bg-admin-bg disabled:opacity-25";
  return (
    <>
      {error && <p role="alert" className="text-sm text-admin-danger">{error}</p>}
      <ul className="flex flex-col divide-y divide-admin-ink/8 rounded-2xl border border-admin-ink/10 bg-white">
        {list.map((r, i) => (
          <li key={r.id} className="flex items-center gap-1 px-3 py-2.5 md:px-4">
            <Link href={`/admin/${kind}/${r.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              {kind === "categorias" && (
                // eslint-disable-next-line @next/next/no-img-element -- tiny thumbnail
                <img src={r.image || "/lana/ovillo.webp"} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg bg-cream object-cover" />
              )}
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[15.5px] font-medium">{r.name}</span>
                <span className="text-[13px] text-admin-ink-soft">{r.count ? `${r.count} ${r.count === 1 ? "pieza" : "piezas"}` : "Vacía: no se ve en la tienda"}</span>
              </span>
            </Link>
            {r.count === 0 && <button type="button" onClick={() => remove(r)} className="px-2 py-2 text-[13.5px] text-admin-danger">Eliminar</button>}
            <button type="button" aria-label={`Subir ${one} ${r.name}`} disabled={i === 0} onClick={() => move(i, -1)} className={arrow}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
            </button>
            <button type="button" aria-label={`Bajar ${one} ${r.name}`} disabled={i === list.length - 1} onClick={() => move(i, 1)} className={arrow}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
