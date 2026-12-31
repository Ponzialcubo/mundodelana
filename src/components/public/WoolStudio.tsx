"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AccountInvite } from "@/components/public/AccountInvite";
import { Swatch } from "@/components/public/Swatch";
import { studioMemory, useDesign } from "@/components/public/useDesign";
import { keepDraft } from "@/lib/order-draft";
import { ORDER_COLORS, colorNames } from "@/lib/wool/colors";

// Only for who asks for a design: the home page stays light.
const DesignStage = dynamic(() => import("@/components/public/DesignStudio").then((m) => m.DesignStage), { ssr: false });
const DesignControls = dynamic(() => import("@/components/public/DesignStudio").then((m) => m.DesignControls), { ssr: false });

const MAX_COLORS = 3;
/** Designs really made by the agent from these words. */
const EXAMPLES = [
  { image: "gato", name: "Gato", text: "Mi gato naranja atigrado con pajarita" },
  { image: "abuela", name: "Abuela", text: "Una muñeca de mi abuela: pelo blanco en moño, gafas, vestido azul de lunares y un ovillo en la mano" },
  { image: "camper", name: "Furgoneta", text: "Una furgoneta camper amarilla y blanca con una tabla de surf en el techo" },
  { image: "cactus", name: "Cactus", text: "Una maceta con un cactus con flor rosa y cara sonriente" },
];

/** A photo or a few words, and how it would look in crochet. The design can be changed, kept in the account and ordered. */
export function WoolStudio({ signedIn }: { signedIn: boolean }) {
  const [near, setNear] = useState(false);
  const [colors, setColors] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [over, setOver] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const api = useDesign(near, signedIn);
  const { design, making } = api;

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  // The design left on screen last time is only asked for when the section is close.
  useEffect(() => {
    const el = top.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      setText((t) => t || studioMemory.get("md_idea"));
      setNear(true);
    }, { rootMargin: "400px" });
    io.observe(el);
    // Back from signing in, or from «Mis diseños»: straight to it.
    if (new URLSearchParams(window.location.search).has("diseno")) el.scrollIntoView({ block: "start" });
    return () => io.disconnect();
  }, []);

  const toTop = () => top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const choosePhoto = (file: File | undefined) => { if (file?.type.startsWith("image/")) setPhoto({ file, url: URL.createObjectURL(file) }); };
  const toggle = (key: string) => setColors((c) => (c.includes(key) ? c.filter((k) => k !== key) : [...c, key].slice(-MAX_COLORS)));
  const idea = `${text.trim()}${colors.length ? `${text.trim() ? "\n" : ""}Colores: ${colorNames(colors)}.` : ""}`;

  async function makeDesign() {
    // Signing in reloads the page: what was written waits for it.
    studioMemory.set("md_idea", text);
    if (await api.make(idea, photo?.file ?? null)) {
      studioMemory.set("md_idea", "");
      toTop();
    }
  }
  function another() {
    if (!api.signedIn) return api.setNeedsAccount(true);
    api.startOver();
    setText("");
    setPhoto(null);
    setColors([]);
    toTop();
  }

  return (
    <section id="a-tu-gusto" className="mx-auto w-full max-w-[1304px] scroll-mt-16 px-5 py-12 md:px-8 md:py-16">
      <div className="mb-6 flex flex-col gap-2 md:mb-8">
        <h2 className="font-serif text-[30px] font-normal leading-[1.08] md:text-[44px]">Elígelo a tu gusto</h2>
        <p className="max-w-[56ch] text-[15.5px] leading-relaxed text-ink/80 md:text-[17px]">Sube una foto de tu mascota, de alguien a quien quieres o de un dibujo, y mira cómo quedaría en ganchillo. Si te gusta, te lo tejo.</p>
      </div>

      <div ref={top} className="grid scroll-mt-20 grid-cols-1 overflow-hidden rounded-[28px] bg-[#DDF0E4] md:grid-cols-[minmax(0,.82fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4 p-4 md:p-7">
          <div className="relative mx-auto aspect-square w-full overflow-hidden rounded-[22px] bg-white md:aspect-[4/5]">
            {design ? (
              <>
                <DesignStage key={design.id} api={api} />
                {photo && (
                  <figure className="pointer-events-none absolute left-3 top-3 flex w-[64px] flex-col overflow-hidden rounded-2xl bg-white p-1 pb-0.5 text-center shadow-[0_6px_18px_rgba(59,36,56,.18)] md:w-[112px]">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a file of the visitor, still on their device */}
                    <img src={photo.url} alt="Tu foto" className="aspect-square w-full rounded-xl object-cover" />
                    <figcaption className="pt-0.5 text-[12px] font-medium">Tu foto</figcaption>
                  </figure>
                )}
              </>
            ) : (
              <label
                htmlFor="studio-photo"
                onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); choosePhoto(e.dataTransfer.files[0]); }}
                className={`absolute inset-3 flex cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-[16px] text-center transition ${photo ? "" : `border-2 border-dashed p-6 hover:border-pink-deep ${over ? "border-pink-deep bg-pink/20" : "border-ink/30"}`}`}
              >
                {photo ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a file of the visitor, still on their device */}
                    <img src={photo.url} alt="Tu foto" className="h-full w-full object-contain" />
                    <span className="absolute bottom-3 rounded-full bg-white px-5 py-2.5 text-[14.5px] font-medium shadow-[0_6px_18px_rgba(59,36,56,.18)]">Cambiar la foto</span>
                  </>
                ) : (
                  <>
                    <Image src="/lana/ovillo.webp" alt="" width={120} height={120} className="h-24 w-24 object-contain md:h-28 md:w-28" />
                    <span className="font-serif text-[24px] leading-tight">Sube tu foto</span>
                    <span className="max-w-[28ch] text-[15px] text-ink/80">Mejor si se ve entero y con buena luz.</span>
                    <span className="mt-1 rounded-full bg-ink px-6 py-3 text-[15px] font-medium text-surface">Elegir una foto</span>
                  </>
                )}
              </label>
            )}
            <input id="studio-photo" type="file" accept="image/*" className="sr-only" onChange={(e) => { choosePhoto(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-6 bg-white/65 p-5 md:p-8">
          {design?.data ? (
            <DesignControls key={design.id} api={api} photo={photo?.file ?? null} onNew={another} onAsked={toTop} />
          ) : making ? (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-2 rounded-2xl bg-white p-5 md:p-6">
                <span className="text-[15px] font-semibold">Lo que me has pedido</span>
                <p className="whitespace-pre-line text-[16px] leading-relaxed text-ink/85">«{design!.prompt}»</p>
              </div>
              {!api.signedIn && <AccountInvite back={`/?diseno=${design!.id}#a-tu-gusto`} title="Mientras tanto, crea tu cuenta" text="Es gratis. Este diseño se guarda en ella y podrás cambiarlo y hacer más." />}
            </div>
          ) : (
            <>
              <label className="flex flex-col gap-2">
                <span className="text-[16px] font-semibold">{photo ? "¿Cómo lo quieres?" : "O cuéntamelo con palabras"} {photo && <span className="font-normal text-ink/75">(si quieres)</span>}</span>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={800} placeholder={photo ? "Ej: sentado, con su collar rojo y un gorro de Navidad." : "Ej: mi gata blanca con una mancha en el ojo, sentada."} className="rounded-2xl border border-ink/20 bg-white px-4 py-3 text-[16px] outline-none focus:border-ink" />
              </label>

              {!photo && !text && (
                <div className="flex flex-col gap-2">
                  <span className="text-[15px] font-semibold">O prueba con una de estas ideas</span>
                  <div className="grid grid-cols-4 gap-2 md:gap-3">
                    {EXAMPLES.map((x) => (
                      <button key={x.image} type="button" onClick={() => setText(x.text)} className="flex flex-col items-center gap-1 text-[13.5px] font-medium transition hover:text-pink-deep">
                        <Image unoptimized src={`/lana/disenos/${x.image}.webp`} alt="" width={240} height={240} className="aspect-square w-full rounded-2xl object-cover" />
                        {x.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <details className="group">
                <summary className="w-fit cursor-pointer list-none py-1 text-[15px] font-medium underline decoration-pink decoration-2 underline-offset-4 [&::-webkit-details-marker]:hidden">{colors.length ? `Colores: ${colorNames(colors)}` : "Elegir yo los colores"}</summary>
                <div role="group" aria-label="Colores, hasta tres" className="-ml-1 mt-2 flex flex-wrap">
                  {ORDER_COLORS.map((c) => (
                    <button key={c.key} type="button" aria-pressed={colors.includes(c.key)} aria-label={c.name} title={c.name} onClick={() => toggle(c.key)} className="flex h-11 w-11 items-center justify-center rounded-full">
                      <Swatch hex={c.hex} on={colors.includes(c.key)} />
                    </button>
                  ))}
                </div>
              </details>

              {api.error && <p role="alert" className="rounded-2xl bg-white px-4 py-3 text-[15px]">{api.error}</p>}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <button type="button" disabled={api.sending || (idea.length < 3 && !photo)} onClick={makeDesign} className="rounded-full bg-ink px-7 py-4 text-[16px] font-medium text-surface transition hover:bg-pink-deep disabled:opacity-55">
                  {api.sending ? "Enviando…" : "Ver cómo quedaría"}
                </button>
                <Link href="/encargo?otra=1" rel="nofollow" onClick={() => keepDraft({ text: idea, photo: photo?.file ?? null })} className="py-2 text-[15px] font-medium underline decoration-pink decoration-2 underline-offset-4 hover:text-pink-deep">Pedir precio sin diseño</Link>
              </div>
              <p className="text-[13.5px] text-ink/75">Una inteligencia artificial dibuja tu pieza en ganchillo. La foto solo se usa para eso y no se guarda.</p>
              {api.signedIn ? (
                <Link href="/cuenta/disenos" className="w-fit text-[15px] font-medium underline underline-offset-4">Ver mis diseños</Link>
              ) : (
                <AccountInvite
                  back="/?diseno=nuevo#a-tu-gusto"
                  onGo={() => studioMemory.set("md_idea", text)}
                  strong={api.needsAccount}
                  title={api.needsAccount ? "Para hacer otro, entra en tu cuenta" : "Crea tu cuenta gratis"}
                  text={api.needsAccount ? "El primer diseño es sin cuenta. Con ella haces más y se guardan todos." : "El primer diseño lo haces sin cuenta. Con ella los guardas, los cambias y haces más."}
                />
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
