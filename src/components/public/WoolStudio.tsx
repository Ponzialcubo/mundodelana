"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { FadeImage } from "@/components/public/FadeImage";
import { Swatch } from "@/components/public/Swatch";
import { studioMemory, useDesign } from "@/components/public/useDesign";
import { formatPrice } from "@/lib/format-price";
import { frameStyle } from "@/lib/framing";
import { keepDraft } from "@/lib/order-draft";
import { ORDER_COLORS, colorNames } from "@/lib/wool/colors";
import type { PriceType } from "@/generated/prisma";

// Only for who asks for a design: the home page stays light.
const DesignStage = dynamic(() => import("@/components/public/DesignStudio").then((m) => m.DesignStage), { ssr: false });
const DesignControls = dynamic(() => import("@/components/public/DesignStudio").then((m) => m.DesignControls), { ssr: false });

export type StudioPiece = { slug: string; name: string; group: string; words: string; price: string; priceType: PriceType; image: string; focalX: number; focalY: number; zoom: number };

const MAX_COLORS = 3;
const SKIP = new Set(["para", "con", "una", "uno", "unos", "unas", "que", "del", "los", "las", "mis", "como", "quiero", "quisiera", "gustaria", "crochet", "ganchillo", "amigurumi", "muneco", "muneca", "hecho", "color", "colores", "pequeno", "pequena", "grande", "bonito", "regalo", "sea", "tipo", "estilo", "algo", "bebe", "pack"]);
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Words without plural or gender, so «gatitos» and «gatita» meet. */
const roots = (s: string) => plain(s).split(/[^a-z]+/).filter((w) => w.length > 2 && !SKIP.has(w)).map((w) => w.replace(/(it|cit)?[oae]?s?$/, "")).filter((w) => w.length > 2);

/**
 * Pick any piece really made, with its photo, say in which colours, or describe
 * another one with a photo. All of it lands written in the order form.
 */
export function WoolStudio({ pieces, groups }: { pieces: StudioPiece[]; groups: { key: string; title: string }[] }) {
  const [group, setGroup] = useState("");
  const [query, setQuery] = useState("");
  const [slug, setSlug] = useState(pieces[0]?.slug ?? "");
  const [colors, setColors] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const other = slug === "";
  const piece = pieces.find((p) => p.slug === slug);
  const api = useDesign(other);
  const { design, making } = api;

  // Back from signing in, or from «Mis diseños»: straight to the design.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("diseno")) return;
    const t = setTimeout(() => {
      setSlug("");
      setText(studioMemory.get("md_idea"));
      top.current?.scrollIntoView({ block: "start" });
    });
    return () => clearTimeout(t);
  }, []);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const shown = useMemo(() => {
    const q = plain(query).trim().split(/\s+/).filter(Boolean);
    return pieces.filter((p) => (!group || p.group === group) && q.every((w) => plain(`${p.name} ${p.words}`).includes(w.replace(/s$/, ""))));
  }, [pieces, group, query]);

  /** Pieces already made that look like what is being described. */
  const alike = useMemo(() => {
    const wanted = roots(text);
    if (!wanted.length) return [];
    return pieces
      .map((p) => ({ p, hits: roots(`${p.name} ${p.words}`).filter((r) => wanted.includes(r)).length }))
      .filter((x) => x.hits > 0)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 4)
      .map((x) => x.p);
  }, [text, pieces]);

  function choose(next: string) {
    setSlug(next);
    // Phones: the photo is above the list, so bring it back into view.
    if (window.innerWidth < 768) top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  const toggle = (key: string) => setColors((c) => (c.includes(key) ? c.filter((k) => k !== key) : [...c, key].slice(-MAX_COLORS)));
  const inColors = colors.length ? `en ${colorNames(colors)}` : "";
  const idea = `${text.trim()}${colors.length ? `${text.trim() ? "\n" : ""}Colores: ${colorNames(colors)}.` : ""}`;
  async function makeDesign() {
    // Signing in reloads the page: what was written waits for it.
    studioMemory.set("md_idea", text);
    if (await api.make(idea, photo?.file ?? null)) {
      studioMemory.set("md_idea", "");
      top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
  function another() {
    if (!api.signedIn) return api.setNeedsAccount(true);
    api.startOver();
    setText("");
    setPhoto(null);
    setColors([]);
  }
  const href = other ? "/encargo?otra=1" : `/encargo?producto=${slug}${colors.length ? `&colores=${colors.join(",")}` : ""}`;

  return (
    <section id="a-tu-gusto" className="mx-auto w-full max-w-[1304px] scroll-mt-16 px-5 py-12 md:px-8 md:py-16">
      <div className="mb-6 flex flex-col gap-2 md:mb-8">
        <h2 className="font-serif text-[30px] font-normal leading-[1.08] md:text-[44px]">Elígelo a tu gusto</h2>
        <p className="max-w-[56ch] text-[15.5px] leading-relaxed text-ink/80 md:text-[17px]">Todo lo que ves lo he tejido yo. Elige una pieza y dime tus colores, o cuéntame otra y mira al momento cómo quedaría.</p>
      </div>

      <div ref={top} className="grid scroll-mt-20 grid-cols-1 overflow-hidden rounded-[28px] bg-[#DDF0E4] md:grid-cols-[minmax(0,.82fr)_minmax(0,1fr)]">
        {/* What is being asked for */}
        <div className="flex flex-col gap-4 p-4 md:p-7">
          <div className="relative mx-auto aspect-square w-full overflow-hidden rounded-[22px] bg-white md:aspect-[4/5]">
            {piece && (
              <FadeImage key={piece.slug} src={piece.image} alt={piece.name} fill sizes="(min-width: 768px) 520px, 80vw" quality={70} className="object-cover" style={frameStyle(piece)} />
            )}
            {other && design && <DesignStage key={design.id} api={api} />}
            {other && !design && (photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- a file of the visitor, still on their device
              <img src={photo.url} alt="Tu foto" className="h-full w-full object-contain" />
            ) : (
              <label htmlFor="studio-photo" className="absolute inset-3 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[16px] border-2 border-dashed border-ink/30 p-6 text-center transition hover:border-pink-deep">
                <Image src="/lana/ovillo.webp" alt="" width={120} height={120} className="h-28 w-28 object-contain" />
                <span className="font-serif text-[22px]">Pon aquí tu foto</span>
                <span className="max-w-[30ch] text-[14.5px] text-ink/80">Tu perro, un dibujo, una captura… Con una imagen lo entiendo a la primera.</span>
              </label>
            ))}
            {colors.length > 0 && !(other && design) && (
              <span className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-white py-2 pl-2.5 pr-4 text-[14px] font-medium shadow-[0_6px_18px_rgba(59,36,56,.18)]">
                <span className="flex -space-x-1.5">{colors.map((k) => <Swatch key={k} hex={ORDER_COLORS.find((c) => c.key === k)!.hex} small />)}</span>
                <span>{inColors}</span>
              </span>
            )}
          </div>
          {/* A finished design has its name beside it. */}
          {!(other && design?.data) && <div className="flex items-baseline justify-between gap-4">
            <span className="font-serif text-[22px] leading-tight md:text-[26px]">{piece ? piece.name : (making ? "Tu diseño, en camino" : "Otra pieza")}</span>
            <span className="shrink-0 text-[14.5px] text-ink/80">{piece ? formatPrice(piece.price, piece.priceType) : "Te digo precio"}</span>
          </div>}
        </div>

        <div className="flex min-w-0 flex-col gap-6 bg-white/65 p-5 md:p-8">
          <div className="flex min-w-0 flex-col gap-3">
            <div role="group" aria-label="Tipo de pieza" className="no-bar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0">
              {[{ key: "", title: "Todo" }, { key: "otra", title: "Otra cosa" }, ...groups].map((g) => {
                if (g.key === "otra") return <button key="otra" type="button" aria-pressed={other} onClick={() => setSlug("")} className={CHIP(other)}>{g.title}</button>;
                const on = !other && group === g.key;
                return <button key={g.key} type="button" aria-pressed={on} onClick={() => { setGroup(g.key); if (other) setSlug((pieces.find((p) => !g.key || p.group === g.key) ?? pieces[0]).slug); }} className={CHIP(on)}>{g.title}</button>;
              })}
            </div>

            {other && design?.data ? (
              <DesignControls key={design.id} api={api} photo={photo?.file ?? null} onNew={another} onAsked={() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" })} />
            ) : other && making ? (
              <div className="flex flex-col gap-3 rounded-2xl bg-white p-5 md:p-6">
                <span className="text-[15px] font-semibold">Lo que me has pedido</span>
                <p className="whitespace-pre-line text-[16px] leading-relaxed text-ink/85">«{design!.prompt}»</p>
              </div>
            ) : other ? (
              <div className="flex flex-col gap-4">
                <label className="flex flex-col gap-2">
                  <span className="text-[15px] font-semibold">¿Qué te gustaría que tejiera?</span>
                  <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={800} placeholder="Ej: mi gata blanca con una mancha en el ojo, sentada, de unos 20 cm." className="rounded-2xl border border-ink/20 bg-white px-4 py-3 text-[16px] outline-none focus:border-ink" />
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label htmlFor="studio-photo" className="cursor-pointer rounded-full bg-white px-5 py-3 text-[14.5px] font-medium transition hover:text-pink-deep">{photo ? "Cambiar la foto" : "Añadir una foto"}</label>
                  {photo && <button type="button" onClick={() => setPhoto(null)} className="px-1 py-2 text-[14.5px] font-medium underline underline-offset-4">Quitar</button>}
                  <input
                    id="studio-photo"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setPhoto({ file, url: URL.createObjectURL(file) });
                      e.target.value = "";
                    }}
                  />
                </div>
                {alike.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span className="text-[15px] font-semibold">Algo parecido ya lo he tejido</span>
                    <div className="grid grid-cols-4 gap-2">{alike.map((p) => <Tile key={p.slug} piece={p} on={false} onPick={choose} />)}</div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar una pieza" placeholder="Busca: girasol, Frida, sonajero…" className="w-full rounded-full border border-ink/15 bg-white px-5 py-3 text-[16px] outline-none focus:border-ink" />
                {shown.length > 0 ? (
                  <div key={group} className="max-h-[292px] overflow-y-auto overscroll-contain rounded-2xl md:max-h-[330px]" tabIndex={0} role="group" aria-label="Piezas">
                    <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                      {shown.map((p) => <Tile key={p.slug} piece={p} on={p.slug === slug} onPick={choose} />)}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-start gap-3 rounded-2xl bg-white p-5">
                    <span className="text-[15px]">Eso todavía no lo he tejido. ¿Me lo cuentas y lo estrenamos?</span>
                    <button type="button" onClick={() => { setText(query); setQuery(""); setSlug(""); }} className="rounded-full bg-pink px-5 py-3 text-[14.5px] font-medium">Pedir «{query}»</button>
                  </div>
                )}
              </>
            )}
          </div>

          {!(other && design) && (<>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-[15px] font-semibold">
              Colores <span className="font-normal text-ink/75">{colors.length ? inColors : other ? "si los tienes claros, hasta tres" : "como en la foto, o elige hasta tres"}</span>
            </legend>
            <div className="-ml-1 flex flex-wrap">
              {ORDER_COLORS.map((c) => {
                const on = colors.includes(c.key);
                return (
                  <button key={c.key} type="button" aria-pressed={on} aria-label={c.name} title={c.name} onClick={() => toggle(c.key)} className="flex h-11 w-11 items-center justify-center rounded-full">
                    <Swatch hex={c.hex} on={on} />
                  </button>
                );
              })}
            </div>
          </fieldset>

          {other && api.error && <p role="alert" className="rounded-2xl bg-white px-4 py-3 text-[15px]">{api.error}</p>}
          {other && api.needsAccount && (
            <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl bg-pink/45 p-5">
              <p className="text-[15.5px] leading-relaxed">El primer diseño es sin cuenta. Para hacer más, entra en la tuya: es gratis y ahí se guardan.</p>
              <Link href={`/acceso?volver=${encodeURIComponent("/?diseno=nuevo#a-tu-gusto")}`} rel="nofollow" className="rounded-full bg-ink px-6 py-3 text-[15px] font-medium text-surface">Entrar o crear cuenta</Link>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {other && (
              <button type="button" disabled={api.sending || (idea.length < 3 && !photo)} onClick={makeDesign} className="rounded-full bg-ink px-7 py-4 text-[15.5px] font-medium text-surface transition hover:bg-pink-deep disabled:opacity-55">
                {api.sending ? "Enviando…" : "Ver cómo quedaría"}
              </button>
            )}
            <Link
              href={href}
              rel="nofollow"
              onClick={() => keepDraft({ text: other ? idea : "", photo: other ? photo?.file ?? null : null })}
              className={other ? "py-2 text-[15px] font-medium underline decoration-pink decoration-2 underline-offset-4 hover:text-pink-deep" : "rounded-full bg-ink px-7 py-4 text-[15.5px] font-medium text-surface transition hover:bg-pink-deep"}
            >
              {other ? "Pedir precio sin diseño" : colors.length ? "Pedirlo con estos colores" : "Pedir una igual"}
            </Link>
            {piece && <Link href={`/producto/${piece.slug}`} className="py-2 text-[14.5px] font-medium underline decoration-pink decoration-2 underline-offset-4 hover:text-pink-deep">Ver más fotos</Link>}
          </div>
          {other && <p className="text-[13.5px] text-ink/75">Una inteligencia artificial dibuja tu pieza en ganchillo con lo que me cuentes. La foto solo se usa para eso y no se guarda.</p>}
          </>)}
        </div>
      </div>
    </section>
  );
}

const CHIP = (on: boolean) => `shrink-0 rounded-full px-4 py-2.5 text-[14.5px] font-medium transition ${on ? "bg-ink text-surface" : "bg-white hover:text-pink-deep"}`;

function Tile({ piece, on, onPick }: { piece: StudioPiece; on: boolean; onPick: (slug: string) => void }) {
  return (
    <button type="button" aria-pressed={on} aria-label={piece.name} title={piece.name} onClick={() => onPick(piece.slug)} className={`relative aspect-square overflow-hidden rounded-2xl bg-cream transition ${on ? "ring-[3px] ring-inset ring-ink" : "hover:opacity-85"}`}>
      <Image src={piece.image} alt="" fill sizes="110px" quality={60} className={`object-cover transition ${on ? "scale-90 rounded-xl" : ""}`} style={{ objectPosition: `${piece.focalX * 100}% ${piece.focalY * 100}%` }} />
    </button>
  );
}
