"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { WoolPiece, type WoolHandle } from "@/components/public/wool/WoolPiece";
import { Swatch } from "@/components/public/Swatch";
import { studioMemory, type DesignApi } from "@/components/public/useDesign";
import { keepDraft } from "@/lib/order-draft";
import { ORDER_COLORS } from "@/lib/wool/colors";
import { paletteOf, recolor } from "@/lib/wool/design";

const STEPS: [number, string][] = [
  [0, "Leyendo tu idea"],
  [6, "Eligiendo las lanas"],
  [13, "Dando forma al cuerpo y la cabeza"],
  [24, "Poniéndole sus detalles"],
  [36, "Bordando la cara"],
  [50, "Últimas puntadas"],
];

/** What fills the picture side while the agent works, and the piece once it is there. */
export function DesignStage({ api }: { api: DesignApi }) {
  const { design, making, fresh, patch } = api;
  const wool = useRef<WoolHandle>(null);
  const [live, setLive] = useState(false);
  const data = design?.data ?? undefined;
  const latest = useRef(design);
  useEffect(() => { latest.current = design; });

  // A picture of it for the account, the order and the next change. Again when a colour changes.
  const pictured = useRef<unknown>(null);
  useEffect(() => {
    if (!live || !data) return;
    const d = latest.current;
    if (!d || pictured.current === data || (d.image && pictured.current === null)) { pictured.current = data; return; }
    const first = !d.image;
    const t = setTimeout(() => {
      const image = wool.current?.picture();
      if (!image) return;
      pictured.current = data;
      void patch(d, first ? { image } : { image, data });
    }, first ? 100 : 700);
    return () => clearTimeout(t);
  }, [live, data, patch]);

  if (!design) return null;
  if (making) return <Waiting key={design.id} seconds={design.seconds} ahead={design.ahead} />;
  if (!data) return null;
  return (
    <>
      <WoolPiece key={design.id} handle={wool} piece="ovillo" design={data} picture={design.image} knitOnShow={fresh} zoom={1.02} onLive={() => setLive(true)} className="h-full w-full bg-[#DDF0E4]" />
      <span className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-[13px] text-ink/75">Gírala con el dedo o el ratón</span>
    </>
  );
}

function Waiting({ seconds, ahead }: { seconds: number; ahead: number }) {
  const [start] = useState(() => Date.now() - seconds * 1000);
  const [now, setNow] = useState(seconds);
  useEffect(() => {
    const t = setInterval(() => setNow((Date.now() - start) / 1000), 500);
    return () => clearInterval(t);
  }, [start]);
  const text = ahead > 0 ? `Hay ${ahead === 1 ? "un diseño" : `${ahead} diseños`} antes que el tuyo` : STEPS.findLast(([s]) => now >= s)![1];
  const done = Math.min(0.96, 1 - Math.exp(-now / 26));
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-5 bg-[#DDF0E4] p-6 text-center">
      <WoolPiece piece="ovillo" main="#F5A0C4" accent="#F5A0C4" spin zoom={1.3} className="h-40 w-40 md:h-56 md:w-56" />
      <div className="flex w-full max-w-[300px] flex-col gap-3">
        <span role="status" className="font-serif text-[22px] leading-tight">{text}</span>
        <span className="h-2.5 overflow-hidden rounded-full bg-white">
          <span className="block h-full rounded-full bg-pink-deep transition-[width] duration-500 ease-linear" style={{ width: `${done * 100}%` }} />
        </span>
        <span className="text-[14.5px] text-ink/80">{now < 75 ? "Tarda alrededor de un minuto. Puedes seguir mirando la página, aquí te espera." : "Está costando un poco más de lo normal. Sigo con ello."}</span>
      </div>
    </div>
  );
}

/** What can be done with a finished design. */
export function DesignControls({ api, photo, onNew, onAsked }: { api: DesignApi; photo: File | null; onNew: () => void; /** A change is on its way. */ onAsked: () => void }) {
  const { design, setDesign, before, signedIn, error, needsAccount, setNeedsAccount, sending, make, patch, goBack } = api;
  const [change, setChange] = useState(() => studioMemory.get("md_cambio"));
  const [yarn, setYarn] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!design?.data) return null;
  const data = design.data;

  const ask = async () => {
    if (!signedIn) { studioMemory.set("md_cambio", change); return setNeedsAccount(true); }
    if (await make(change, null, design)) { studioMemory.set("md_cambio", ""); onAsked(); }
  };
  const back = encodeURIComponent(`/?diseno=${design.id}#a-tu-gusto`);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h3 className="font-serif text-[26px] leading-tight md:text-[30px]">{data.title}</h3>
        {data.note && <p className="max-w-[52ch] text-[15.5px] leading-relaxed text-ink/80">{data.note}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[15px] font-semibold">Cambia una lana <span className="font-normal text-ink/75">{yarn ? "por esta otra" : "toca la que quieras cambiar"}</span></span>
        <div className="-ml-1 flex flex-wrap">
          {paletteOf(data).slice(0, 8).map((c) => (
            <button key={c} type="button" aria-pressed={yarn === c} aria-label={`Cambiar la lana ${c}`} onClick={() => setYarn(yarn === c ? null : c)} className="flex h-11 w-11 items-center justify-center rounded-full"><Swatch hex={c} on={yarn === c} /></button>
          ))}
        </div>
        {yarn && (
          <div role="group" aria-label="Lana nueva" className="flex flex-wrap rounded-2xl bg-white p-1.5">
            {ORDER_COLORS.filter((c) => c.hex !== yarn).map((c) => (
              <button key={c.key} type="button" aria-label={c.name} title={c.name} onClick={() => { setDesign({ ...design, data: recolor(data, yarn, c.hex) }); setYarn(null); }} className="flex h-11 w-11 items-center justify-center rounded-full"><Swatch hex={c.hex} /></button>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void ask(); }} className="flex flex-col gap-2">
        <label htmlFor="design-change" className="text-[15px] font-semibold">¿Le cambio algo?</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="design-change" value={change} onChange={(e) => setChange(e.target.value)} required minLength={3} maxLength={400} placeholder="Ej: con un gorro rojo y las orejas más largas" className="min-w-0 flex-1 rounded-full border border-ink/20 bg-white px-5 py-3 text-[16px] outline-none focus:border-ink" />
          <button type="submit" disabled={sending} className="shrink-0 rounded-full bg-pink px-6 py-3 text-[15px] font-medium transition hover:brightness-95 disabled:opacity-60">{sending ? "Enviando…" : "Cambiarlo"}</button>
        </div>
        {before.length > 0 && <button type="button" onClick={goBack} className="w-fit py-1.5 text-[14.5px] font-medium underline underline-offset-4">Volver al anterior</button>}
      </form>

      {error && <p role="alert" className="rounded-2xl bg-white px-4 py-3 text-[15px]">{error}</p>}
      {needsAccount && (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl bg-pink/45 p-5">
          <p className="text-[15.5px] leading-relaxed">Para guardarlo, cambiarlo o hacer otro, entra en tu cuenta. Es gratis y este diseño se queda en ella.</p>
          <Link href={`/acceso?volver=${back}`} rel="nofollow" className="rounded-full bg-ink px-6 py-3 text-[15px] font-medium text-surface">Entrar o crear cuenta</Link>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/encargo?diseno=${design.id}`} rel="nofollow" onClick={() => keepDraft({ text: "", photo })} className="rounded-full bg-ink px-7 py-4 text-[15.5px] font-medium text-surface transition hover:bg-pink-deep">Pedir precio de este</Link>
        <button
          type="button"
          disabled={saving}
          aria-pressed={design.saved}
          onClick={async () => { if (!signedIn) return setNeedsAccount(true); setSaving(true); await patch(design, { saved: !design.saved }); setSaving(false); }}
          className="rounded-full bg-white px-6 py-4 text-[15px] font-medium transition hover:text-pink-deep"
        >
          {design.saved ? "Guardado ✓" : "Guardar"}
        </button>
        <button type="button" onClick={onNew} className="px-2 py-3 text-[15px] font-medium underline decoration-pink decoration-2 underline-offset-4 hover:text-pink-deep">Crear otro</button>
      </div>
      {design.saved && <Link href="/cuenta/disenos" className="w-fit text-[14.5px] font-medium underline underline-offset-4">Ver mis diseños</Link>}
      <p className="text-[13.5px] text-ink/75">Es un dibujo hecho por una inteligencia artificial para hacernos una idea. La pieza de verdad la tejo yo a mano y puede variar.</p>
    </div>
  );
}
