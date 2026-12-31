"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Swatch } from "@/components/public/Swatch";
import { WoolPiece } from "@/components/public/wool/WoolPiece";
import type { PatternOptions } from "@/lib/patterns/gauge";
import { makePattern, patternText } from "@/lib/patterns/pattern";
import { photoKey } from "@/lib/patterns/photo-key";
import type { PatternView } from "@/lib/patterns/server";
import { ORDER_COLORS } from "@/lib/wool/colors";
import { paletteOf, recolor } from "@/lib/wool/design";
import { Abbreviations, Assembly, Facts, Materials, Parts } from "./PatternSheet";
import { YarnFields } from "./YarnFields";

const STEPS: [number, string][] = [[0, "Mirando tu idea"], [8, "Decidiendo las piezas"], [18, "Calculando formas y proporciones"], [32, "Eligiendo lanas y detalles"], [50, "Repasando que todo se pueda coser"]];
const card = "rounded-2xl border border-admin-ink/10 bg-white p-5 md:p-6";
type Body = Record<string, unknown>;

export function PatternStudio({ start }: { start: PatternView }) {
  const router = useRouter();
  const [p, setP] = useState(start);
  const [error, setError] = useState(start.state === "FALLO" ? start.error ?? "" : "");
  const url = `/api/admin/patrones/${p.id}`;
  const making = p.state === "GENERANDO";

  const send = useCallback(async (body: Body): Promise<PatternView | null> => {
    const r = await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: !("image" in body) }).catch(() => null);
    const d = r && ((await r.json().catch(() => ({}))) as { pattern?: PatternView; error?: string });
    if (!d?.pattern) setError(d?.error ?? "No se ha podido guardar. Comprueba la conexión.");
    return d?.pattern ?? null;
  }, [url]);

  // How the agent is getting on.
  useEffect(() => {
    if (!making) return;
    let stop = false;
    let timer = 0;
    const ask = async () => {
      const d = (await fetch(url).then((r) => r.json()).catch(() => null)) as { pattern?: PatternView } | null;
      if (stop) return;
      if (d?.pattern && d.pattern.state !== "GENERANDO") { setP(d.pattern); setError(d.pattern.error ?? ""); return; }
      timer = window.setTimeout(ask, 2500);
    };
    timer = window.setTimeout(ask, 2000);
    return () => { stop = true; clearTimeout(timer); };
  }, [making, url]);

  // Size, tension and colours: at once on screen, kept a moment later.
  const later = useRef<{ timer: number; body: Body }>({ timer: 0, body: {} });
  const flush = useCallback(() => { const { timer, body } = later.current; clearTimeout(timer); later.current = { timer: 0, body: {} }; if (Object.keys(body).length) void send(body); }, [send]);
  const keep = (body: Body) => { clearTimeout(later.current.timer); later.current = { body: { ...later.current.body, ...body }, timer: window.setTimeout(flush, 600) }; };
  useEffect(() => flush, [flush]);

  const change = async (text: string) => {
    flush();
    setError("");
    const r = await fetch(`${url}/cambiar`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
    const d = r && ((await r.json().catch(() => ({}))) as { pattern?: PatternView; error?: string });
    if (d?.pattern) { setP(d.pattern); return true; }
    setError(d?.error ?? "Parece que no hay conexión. Prueba otra vez.");
    return false;
  };

  const { data, options } = p;
  const pattern = useMemo(() => (data ? makePattern(data, options) : null), [data, options]);
  const key = useMemo(() => (data ? photoKey(data, options) : ""), [data, options]);

  const remove = async () => {
    if (!window.confirm("¿Borrar este patrón? No se puede recuperar.")) return;
    const r = await fetch(url, { method: "DELETE" }).catch(() => null);
    if (r?.ok) { router.push("/admin/patrones"); router.refresh(); } else setError("No se ha podido borrar.");
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-5 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[min(100%,300px)] flex-1">
          <Link href="/admin/patrones" className="text-[14px] font-medium text-admin-link">‹ Patrones</Link>
          {data ? (
            <input key={p.title} aria-label="Nombre del patrón" defaultValue={p.title ?? ""} maxLength={80} onBlur={(e) => { const title = e.target.value.trim(); if (title && title !== p.title) { setP({ ...p, title }); keep({ title }); } }} className="-ml-2 block w-full rounded-lg bg-transparent px-2 py-0.5 !text-[26px] font-[650] outline-none hover:bg-white focus:bg-white md:!text-[30px]" />
          ) : <h1 className="font-serif text-[26px]">Patrón nuevo</h1>}
        </div>
        {data && !making && <Actions p={p} text={() => patternText(p.title ?? data.title, pattern!, options, p.tips, p.notes)} onGo={flush} />}
      </div>

      {error && <p role="alert" className="rounded-xl bg-admin-accent-soft px-4 py-3 text-[15px]">{error}</p>}
      {p.state === "FALLO" && (
        <div className={`${card} flex flex-col items-start gap-4`}>
          <p className="text-[15.5px]">Pediste: «{p.prompt}»</p>
          <button type="button" onClick={() => void change("")} className="rounded-full bg-admin-ink px-6 py-3 text-[15px] font-medium text-white hover:bg-pink-deep">Probar otra vez</button>
        </div>
      )}

      {!data && making && <div className={card}><Waiting seconds={p.seconds} prompt={p.prompt} reference={p.reference} /></div>}

      {data && pattern && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4 no-bar lg:sticky lg:top-5 lg:max-h-[calc(100vh-40px)] lg:overflow-y-auto lg:rounded-2xl">
            <Stage p={p} photoOf={key} worked={pattern.worked} busy={making} onPhoto={async (image) => { const n = await send({ image, imageKey: key }); if (n) setP((now) => ({ ...now, image: n.image, imageKey: n.imageKey })); return Boolean(n); }} />
            {data.note && <p className="text-[15px] leading-relaxed text-admin-ink-soft">{data.note}</p>}
            <Change busy={making} hasReference={Boolean(p.reference)} canUndo={p.canUndo} onAsk={change} onUndo={async () => { flush(); const n = await send({ undo: true }); if (n) { setP(n); setError(""); } }} />
            <Colors key={key} colors={paletteOf(data)} names={pattern.names} onSwap={(a, b) => { const next = recolor(data, a, b); setP({ ...p, data: next }); keep({ data: next }); }} />
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <section className={`${card} flex flex-col gap-6`}>
              <Facts pattern={pattern} options={options} />
              <YarnFields value={options} onChange={(o: PatternOptions) => { setP({ ...p, options: o }); keep({ options: o }); }} />
              {pattern.betterCm && <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-admin-accent-soft px-4 py-3 text-[15px]">A este tamaño alguna pieza sale muy pequeña para tejerla bien. <button type="button" onClick={() => { const o = { ...options, heightCm: pattern.betterCm! }; setP({ ...p, options: o }); keep({ options: o }); }} className="font-semibold text-admin-link underline underline-offset-4">Pasar a {pattern.betterCm} cm</button></p>}
            </section>
            <Block title="Materiales"><Materials pattern={pattern} options={options} /></Block>
            <Block title="Abreviaturas"><Abbreviations pattern={pattern} /></Block>
            <section className="flex flex-col gap-3"><h2 className="font-serif text-[21px]">Piezas</h2><Parts pattern={pattern} /></section>
            <Block title="Montaje"><Assembly pattern={pattern} tips={p.tips} /></Block>
            <Block title="Mis notas">
              <textarea aria-label="Mis notas" defaultValue={p.notes} rows={4} maxLength={5000} onChange={(e) => { setP({ ...p, notes: e.target.value }); keep({ notes: e.target.value }); }} placeholder="Lo que hayas cambiado al tejerla, marcas de hilo, trucos… Sale también en el PDF." className="w-full rounded-xl border border-admin-ink/20 px-4 py-3 text-[16px] leading-relaxed outline-none focus:border-admin-ink" />
            </Block>
            <p className="text-[14px] text-admin-ink-soft">Las vueltas y los puntos salen de un cálculo, así que las cuentas cuadran. Aun así, teje una muestra antes de vender el patrón: cada mano aprieta distinto, y las horas y los gramos son aproximados.</p>
            <button type="button" onClick={remove} className="w-fit py-2 text-[14px] font-medium text-admin-danger">Borrar patrón</button>
          </div>
        </div>
      )}
    </div>
  );
}

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => <section className={`${card} flex flex-col gap-4`}><h2 className="font-serif text-[21px]">{title}</h2>{children}</section>;

function Actions({ p, text, onGo }: { p: PatternView; text: () => string; onGo: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap gap-2.5">
      <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(text()); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { /* the browser does not allow it */ } }} className="rounded-full border border-admin-ink/20 bg-white px-5 py-3 text-[15px] font-medium transition hover:border-admin-ink">{copied ? "Copiado ✓" : "Copiar texto"}</button>
      <Link href={`/admin/patrones/${p.id}/imprimir`} target="_blank" onClick={onGo} className="rounded-full bg-admin-ink px-6 py-3 text-[15px] font-semibold text-white transition hover:bg-pink-deep">Descargar PDF</Link>
    </div>
  );
}

function Waiting({ seconds, prompt, reference }: { seconds: number; prompt?: string; reference?: string | null }) {
  const [start] = useState(() => Date.now() - seconds * 1000);
  const [now, setNow] = useState(seconds);
  useEffect(() => { const t = setInterval(() => setNow((Date.now() - start) / 1000), 500); return () => clearInterval(t); }, [start]);
  return (
    <div className="flex w-full flex-col items-center gap-5 py-6 text-center">
      {reference ? (
        // eslint-disable-next-line @next/next/no-img-element -- her own photo, once
        <img src={reference} alt="Tu foto" className="h-52 rounded-2xl object-contain" />
      ) : <WoolPiece piece="ovillo" main="#F5A0C4" accent="#F5A0C4" spin zoom={1.3} className="h-44 w-44" />}
      <div className="flex w-full max-w-[340px] flex-col gap-3">
        <span role="status" className="text-[20px] font-semibold">{STEPS.findLast(([s]) => now >= s)![1]}</span>
        <span className="h-2.5 overflow-hidden rounded-full bg-admin-accent-soft"><span className="block h-full rounded-full bg-pink-deep transition-[width] duration-500 ease-linear" style={{ width: `${Math.min(96, (1 - Math.exp(-now / 28)) * 100)}%` }} /></span>
        <span className="text-[14.5px] text-admin-ink-soft">{now < 90 ? "Tarda alrededor de un minuto. Puedes salir: el patrón se guarda solo." : "Está costando un poco más de lo normal. Sigo con ello."}</span>
        {prompt && <span className="text-[14.5px]">«{prompt}»</span>}
      </div>
    </div>
  );
}

/** The studio photo, taken again by itself when the piece changes, or the piece in 3D. */
function Stage({ p, photoOf, worked, busy, onPhoto }: { p: PatternView; photoOf: string; worked: ReturnType<typeof makePattern>["worked"]; busy: boolean; onPhoto: (image: string) => Promise<boolean> }) {
  const [view, setView] = useState<"foto" | "3d" | "ref">("foto");
  const [done, setDone] = useState<number | null>(null);
  const [failed, setFailed] = useState("");
  const latest = useRef({ data: p.data, worked, onPhoto, plush: p.options.yarn === "chenilla" });
  useEffect(() => { latest.current = { data: p.data, worked, onPhoto, plush: p.options.yarn === "chenilla" }; });
  const fresh = p.imageKey === photoOf && Boolean(p.image);

  useEffect(() => {
    if (fresh || busy || failed === photoOf) return;
    const stop = new AbortController();
    const t = setTimeout(async () => {
      try {
        setDone(0);
        const { data, worked, plush } = latest.current;
        const { takePhoto } = await import("@/lib/patterns/photo");
        const image = await takePhoto(data!, worked, { plush, signal: stop.signal, onProgress: (n) => { if (!stop.signal.aborted) setDone(n); } });
        if (stop.signal.aborted) return;
        if (!(await latest.current.onPhoto(image))) setFailed(photoOf);
      } catch {
        if (!stop.signal.aborted) setFailed(photoOf);
      }
      if (!stop.signal.aborted) setDone(null);
    }, 1200);
    return () => { stop.abort(); clearTimeout(t); setDone(null); };
  }, [fresh, busy, failed, photoOf]);

  const tab = (v: typeof view, label: string) => <button type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`min-h-11 flex-1 rounded-full px-3 text-[14.5px] font-medium transition ${view === v ? "bg-admin-ink text-white" : "text-admin-ink-soft hover:text-admin-ink"}`}>{label}</button>;
  const noPhoto = failed === photoOf && !fresh;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-[#F3E8E0]">
        {view === "ref" && p.reference ? (
          // eslint-disable-next-line @next/next/no-img-element -- her own photo
          <img src={p.reference} alt="Foto de la que sale el patrón" className="h-full w-full object-contain" />
        ) : view === "3d" || (noPhoto && !p.image) ? (
          <WoolPiece key={photoOf} piece="ovillo" design={p.data!} worked={worked} picture={p.image} zoom={1.02} className="h-full w-full" />
        ) : p.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- made for this size
          <img src={p.image} alt={`Cómo queda ${p.title ?? "la pieza"}`} className={`h-full w-full object-cover transition ${fresh ? "" : "opacity-60 blur-[2px]"}`} />
        ) : null}
        {busy ? (
          <div className="absolute inset-0 flex items-center bg-white/88 px-6"><Waiting seconds={p.seconds} /></div>
        ) : !fresh && !noPhoto && view === "foto" ? (
          <div className="absolute inset-x-4 bottom-4 flex flex-col gap-2 rounded-xl bg-white/92 px-4 py-3">
            <span role="status" className="text-[14.5px] font-medium">Haciendo la foto de la pieza</span>
            <span className="h-2 overflow-hidden rounded-full bg-admin-accent-soft"><span className="block h-full rounded-full bg-pink-deep" style={{ width: `${Math.max(4, (done ?? 0) * 100)}%` }} /></span>
          </div>
        ) : null}
      </div>
      <div className="flex gap-1 rounded-full bg-white p-1 ring-1 ring-admin-ink/10">{tab("foto", "Foto")}{tab("3d", "Girar en 3D")}{p.reference && tab("ref", "Mi foto")}</div>
      {noPhoto && <p className="text-[14px] text-admin-ink-soft">Este navegador no ha podido hacer la foto. <button type="button" onClick={() => setFailed("")} className="font-medium text-admin-link underline underline-offset-4">Probar otra vez</button></p>}
      {fresh && view === "foto" && <a href={p.image!} download={`${p.title ?? "patron"}.webp`} className="w-fit py-1 text-[14px] font-medium text-admin-link">Descargar la foto</a>}
    </div>
  );
}

function Change({ busy, hasReference, canUndo, onAsk, onUndo }: { busy: boolean; hasReference: boolean; canUndo: boolean; onAsk: (t: string) => Promise<boolean>; onUndo: () => Promise<void> }) {
  const [text, setText] = useState("");
  const ask = async (t: string) => { if (await onAsk(t)) setText(""); };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void ask(text); }} className={`${card} flex flex-col gap-3`}>
      <label htmlFor="pattern-change" className="text-[15px] font-semibold">¿Le cambio algo?</label>
      <textarea id="pattern-change" value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={1000} placeholder="Ej: las orejas más largas y un gorrito rojo" className="rounded-xl border border-admin-ink/20 px-4 py-3 text-[16px] outline-none focus:border-admin-ink" />
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="submit" disabled={busy || text.trim().length < 3} className="rounded-full bg-admin-ink px-5 py-2.5 text-[15px] font-medium text-white transition hover:bg-pink-deep disabled:opacity-45">Cambiarlo</button>
        {hasReference && <button type="button" disabled={busy} onClick={() => void ask("Compara la pieza con la foto de referencia y corrige lo que más las diferencia: proporciones, forma, colores y detalles.")} className="rounded-full bg-admin-accent-soft px-5 py-2.5 text-[15px] font-medium transition hover:brightness-95 disabled:opacity-45">Que se parezca más a mi foto</button>}
        {canUndo && <button type="button" disabled={busy} onClick={() => void onUndo()} className="py-2 text-[14.5px] font-medium text-admin-link disabled:opacity-45">Deshacer el cambio</button>}
      </div>
    </form>
  );
}

function Colors({ colors, names, onSwap }: { colors: string[]; names: Record<string, string>; onSwap: (from: string, to: string) => void }) {
  const [from, setFrom] = useState<string | null>(null);
  return (
    <div className={`${card} flex flex-col gap-3`}>
      <span className="text-[15px] font-semibold">Lanas <span className="font-normal text-admin-ink-soft">{from ? `cambiar ${names[from]?.toLowerCase()} por…` : "toca una para cambiarla"}</span></span>
      <div className="-ml-1.5 flex flex-wrap">{colors.map((c) => <button key={c} type="button" title={names[c]} aria-label={`Cambiar ${names[c]}`} aria-pressed={from === c} onClick={() => setFrom(from === c ? null : c)} className="flex h-11 w-11 items-center justify-center"><Swatch hex={c} on={from === c} /></button>)}</div>
      {from && (
        <div className="flex flex-wrap items-center rounded-xl bg-admin-bg p-1.5">
          {ORDER_COLORS.filter((c) => !colors.includes(c.hex)).map((c) => <button key={c.key} type="button" title={c.name} aria-label={c.name} onClick={() => onSwap(from, c.hex)} className="flex h-11 w-11 items-center justify-center"><Swatch hex={c.hex} /></button>)}
          <label className="ml-1 flex h-11 items-center gap-2 px-2 text-[14px] font-medium">Otro <input type="color" defaultValue={from} onBlur={(e) => { const v = e.target.value.toUpperCase(); if (v !== from && !colors.includes(v)) onSwap(from, v); }} className="h-8 w-10 rounded" /></label>
        </div>
      )}
    </div>
  );
}
