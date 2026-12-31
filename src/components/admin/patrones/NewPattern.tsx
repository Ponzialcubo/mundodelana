"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AdminIcon } from "@/components/admin/AdminIcon";
import { defaultOptions } from "@/lib/patterns/gauge";
import { YarnFields } from "./YarnFields";

const IDEAS = ["Un zorrito sentado con bufanda verde", "Un cactus en su maceta con una flor rosa", "Una abuelita con moño, gafas y chal", "Un pulpo lila para bebé"];

/** A photo, an idea or both: that is all it takes. */
export function NewPattern() {
  const router = useRouter();
  const [photo, setPhoto] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [options, setOptions] = useState(() => defaultOptions(18));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function create() {
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("text", text);
    if (photo) form.set("photo", photo);
    Object.entries(options).forEach(([k, v]) => form.set(k, String(v)));
    const r = await fetch("/api/admin/patrones", { method: "POST", body: form }).catch(() => null);
    const d = r && ((await r.json().catch(() => ({}))) as { pattern?: { id: string }; error?: string });
    if (d?.pattern) return router.push(`/admin/patrones/${d.pattern.id}`);
    setError(d?.error ?? "Parece que no hay conexión. Prueba otra vez.");
    setBusy(false);
  }
  const take = (f?: File) => { if (f?.type.startsWith("image/")) { setPhoto(f); setError(""); } };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void create(); }} className="grid gap-6 rounded-2xl border border-admin-ink/10 bg-white p-5 md:grid-cols-[260px_1fr] md:p-7">
      <div className="flex flex-col gap-2">
        <label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); take(e.dataTransfer.files[0]); }} className="relative flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed border-admin-ink/20 bg-admin-surface-soft p-5 text-center transition hover:border-pink-deep has-focus-visible:border-pink-deep md:aspect-[4/5]">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- a file of hers, not uploaded yet
            <img src={preview} alt="Tu foto" className="absolute inset-0 h-full w-full object-contain" />
          ) : (
            <>
              <AdminIcon name="photos" className="h-9 w-9 text-pink-deep" />
              <span className="text-[16px] font-semibold">Pon una foto</span>
              <span className="text-[14px] text-admin-ink-soft">Una mascota, un dibujo, un personaje u otro amigurumi</span>
            </>
          )}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => take(e.target.files?.[0])} />
        </label>
        {photo && <button type="button" onClick={() => setPhoto(null)} className="w-fit py-1.5 text-[14px] font-medium text-admin-link">Quitar la foto</button>}
      </div>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label htmlFor="pattern-idea" className="text-[15px] font-semibold">{photo ? "¿Algo que deba saber? (opcional)" : "O cuenta tu idea"}</label>
          <textarea id="pattern-idea" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1500} placeholder={photo ? "Ej: hazlo sentado, con un pañuelo rojo" : "Ej: un conejito dormilón con pijama de rayas azules y orejas largas"} className="rounded-xl border border-admin-ink/20 px-4 py-3 text-[16px] leading-relaxed outline-none focus:border-admin-ink" />
          {!photo && !text && <div className="flex flex-wrap gap-2">{IDEAS.map((i) => <button key={i} type="button" onClick={() => setText(i)} className="rounded-full bg-admin-bg px-3.5 py-2 text-[13.5px] transition hover:bg-admin-accent-soft">{i}</button>)}</div>}
        </div>
        <YarnFields value={options} onChange={setOptions} />
        {error && <p role="alert" className="rounded-xl bg-admin-accent-soft px-4 py-3 text-[15px]">{error}</p>}
        <button type="submit" disabled={busy || (!photo && text.trim().length < 3)} className="rounded-full bg-admin-ink px-7 py-4 text-[16px] font-semibold text-white transition hover:bg-pink-deep disabled:opacity-45">{busy ? "Enviando…" : "Crear el patrón"}</button>
      </div>
    </form>
  );
}
