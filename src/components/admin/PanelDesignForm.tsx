"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BLOQUES_INICIO, DISENO_BASE, type Diseno } from "@/lib/panel-diseno";

const CAJA = "flex flex-col gap-3";
const FILA = "flex items-center gap-2 rounded-xl border border-admin-ink/10 px-3 py-1.5";
const MINI = "flex h-9 w-9 items-center justify-center rounded-lg border border-admin-ink/12 text-admin-ink-soft disabled:opacity-35";

/** Inicio blocks: which and in what order. Saved on the server. */
export function PanelDesignForm({ inicial }: { inicial: Diseno }) {
  const router = useRouter();
  const [d, setD] = useState<Diseno>(inicial);
  const [aviso, setAviso] = useState<{ t: string; mal?: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const mover = <T,>(l: T[], i: number, dir: number) => { const n = [...l]; [n[i], n[i + dir]] = [n[i + dir], n[i]]; return n; };
  async function guardar() {
    setOcupado(true);
    try {
      const r = await fetch("/api/admin/diseno", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "No se pudo guardar");
      setAviso({ t: "Guardado" }); router.refresh();
    } catch (e) { setAviso({ t: (e as Error).message, mal: true }); }
    finally { setOcupado(false); }
  }
  const flechas = (i: number, total: number, cambiar: (dir: number) => void) => (
    <span className="flex gap-1">
      <button type="button" className={MINI} disabled={i === 0} onClick={() => cambiar(-1)} aria-label="Subir">↑</button>
      <button type="button" className={MINI} disabled={i === total - 1} onClick={() => cambiar(1)} aria-label="Bajar">↓</button>
    </span>
  );

  return (
    <div className="flex flex-col gap-4">
      <section className={CAJA}>
        <h2 className="font-serif text-lg">Qué ves en Inicio</h2>
        <p className="text-sm text-admin-ink-soft">Cuáles se ven y en qué orden.</p>
        <ul className="flex flex-col gap-1.5">
          {d.bloques.map((b, i) => (
            <li key={b.k} className={`${FILA} ${b.ver ? "" : "opacity-60"}`}>
              <label className="flex min-w-0 flex-1 items-center gap-2.5 text-sm">
                <input type="checkbox" className="h-4 w-4" checked={b.ver} onChange={(e) => setD({ ...d, bloques: d.bloques.map((x) => (x.k === b.k ? { ...x, ver: e.target.checked } : x)) })} />
                {BLOQUES_INICIO.find((x) => x.k === b.k)?.t}
              </label>
              {flechas(i, d.bloques.length, (dir) => setD({ ...d, bloques: mover(d.bloques, i, dir) }))}
            </li>
          ))}
        </ul>
      </section>

      {aviso && <p role="status" className={`text-sm ${aviso.mal ? "text-admin-danger" : "text-[#2F6B48]"}`}>{aviso.t}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={ocupado} onClick={guardar} className="rounded-full bg-admin-ink px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50">Guardar</button>
        <button type="button" onClick={() => setD(DISENO_BASE)} className="text-sm text-admin-link">Volver al orden de siempre</button>
      </div>
    </div>
  );
}
