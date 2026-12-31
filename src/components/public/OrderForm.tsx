"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { clearDraft, readDraft } from "@/lib/order-draft";

export function OrderForm({
  phone,
  product,
  design,
  inColors,
  customer,
}: {
  phone: string;
  product?: { slug: string; name: string; mainImage: string | null } | null;
  /** Made by the agent in «Otra cosa». */
  design?: { id: string; title: string; image: string | null; prompt: string } | null;
  /** Colours chosen in «Elígelo a tu gusto», in words. */
  inColors?: string;
  /** Signed-in customer: fields prefilled, and the order shows up in their account. */
  customer?: { name: string; phone: string | null } | null;
}) {
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [fileName, setFileName] = useState("");
  const [ref, setRef] = useState("");
  const [preview, setPreview] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  function show(file: File | undefined) {
    setFileName(file?.name ?? "");
    setPreview((old) => { if (old) URL.revokeObjectURL(old); return file ? URL.createObjectURL(file) : ""; });
  }

  // What was described in «Elígelo a tu gusto», with its photo.
  useEffect(() => {
    const draft = readDraft();
    if (!draft || product) return;
    if (draft.text && textRef.current && !textRef.current.value) textRef.current.value = draft.text;
    if (draft.photo && photoRef.current) {
      const box = new DataTransfer();
      box.items.add(draft.photo);
      photoRef.current.files = box.files;
      photoRef.current.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }, [product]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(false);
    // Multipart so the reference photo travels with the text.
    const form = new FormData(e.currentTarget);
    if (product) form.set("productSlug", product.slug);
    if (design) form.set("designId", design.id);
    try {
      const res = await fetch("/api/encargos", { method: "POST", body: form });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setRef(data.ref);
      setSent(true);
      clearDraft();
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <section className="flex flex-col items-center gap-4 px-5 py-16 text-center md:px-8">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sage-deep text-2xl text-white">✓</span>
        <h2 className="max-w-md font-serif text-[26px] font-normal leading-tight md:text-[32px]">
          ¡Recibido! Te escribo por WhatsApp muy pronto
        </h2>
        <p className="max-w-md text-[14.5px] font-light leading-relaxed text-ink/78">
          Ya tengo tu descripción{fileName ? " y tu foto de referencia" : ""}. Te contesto con precio y plazo en
          menos de 24 h laborables. Si tienes prisa, ábreme el chat y me lo dices.
        </p>
        <span className="font-mono text-xs text-ink-soft">Referencia: {ref}</span>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <a
            href={`https://wa.me/${phone}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-sage-deep px-6 py-3.5 text-[14.5px] font-medium text-white"
          >
            Abrir WhatsApp ahora
          </a>
          <Link href="/catalogo" className="rounded-full border border-ink/22 bg-white px-6 py-3.5 text-[14.5px] font-medium">
            Seguir viendo la tienda
          </Link>
        </div>
        <button
          onClick={() => {
            setSent(false);
            show(undefined);
          }}
          className="mt-1 border-b border-ink/30 text-[13px] text-ink/70"
        >
          Enviar otro encargo
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto grid w-full max-w-[1080px] grid-cols-1 gap-10 px-5 py-10 md:grid-cols-[1fr_320px] md:gap-14 md:px-8 md:py-14">
      <div className="flex flex-col gap-5">
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {product?.mainImage && (
            <div className="flex items-center gap-4 rounded-2xl bg-white p-3">
              <Image src={product.mainImage} alt="" width={96} height={96} sizes="96px" quality={60} className="h-24 w-24 shrink-0 rounded-xl object-cover" />
              <span className="flex flex-col gap-0.5">
                <span className="font-serif text-[20px] leading-tight">{product.name}</span>
                <span className="text-[14.5px] text-ink/80">{inColors ? `En ${inColors}` : "Como en la foto, o con los cambios que me digas"}</span>
              </span>
            </div>
          )}
          {design && (
            <div className="flex items-center gap-4 rounded-2xl bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- already small, and private */}
              {design.image && <img src={design.image} alt="Tu diseño" className="h-32 w-32 shrink-0 rounded-xl object-cover" />}
              <span className="flex flex-col gap-0.5">
                <span className="font-serif text-[20px] leading-tight">{design.title}</span>
                <span className="text-[14.5px] text-ink/80">Tu diseño va con el encargo</span>
                <Link href={`/?diseno=${design.id}#a-tu-gusto`} className="mt-1 w-fit text-[14.5px] font-medium underline underline-offset-4">Cambiarlo</Link>
              </span>
            </div>
          )}
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-ink/80">¿Qué te gustaría?</span>
            <textarea
              ref={textRef}
              name="requestText"
              required
              rows={5}
              defaultValue={product ? `Me interesa «${product.name}»${inColors ? `, en ${inColors}` : ""}. ` : design ? `Quiero una pieza como mi diseño «${design.title}»: ${design.prompt.replace(/\s+/g, " ")}. ` : undefined}
              placeholder="Ej: un amigurumi de mi perro, un teckel marrón con collar rojo, de unos 25 cm, para el cumpleaños de mi madre el 14 de octubre."
              className="rounded-lg border border-ink/16 bg-white px-4 py-3 text-sm outline-none"
            />
            <span className="text-xs text-ink/70">Cuanto más concreto, más ajustado será el presupuesto.</span>
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-ink/80">{design ? "¿Alguna foto más? (opcional)" : "Foto de referencia (opcional)"}</span>
            <div className="relative flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-ink/25 bg-white px-4 py-8 text-center">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element -- a file of the visitor, still on their device
                <img src={preview} alt="Tu foto" className="max-h-52 rounded-lg object-contain" />
              ) : <svg viewBox="0 0 24 24" className="h-8 w-8 text-pink-deep" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l1.6-2.4h6.8L17 8h3v11H4V8Z" /><circle cx="12" cy="13" r="3.4" /></svg>}
              <span className="text-sm text-ink/75">{fileName || "Toca para elegir una foto"}</span>
              <span className="text-xs text-ink/70">JPG o PNG, hasta 10 MB.</span>
              <input
                ref={photoRef}
                type="file"
                name="photo"
                accept="image/*"
                className="absolute h-0 w-0 opacity-0"
                onChange={(e) => show(e.target.files?.[0])}
              />
            </div>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-ink/80">Tu nombre</span>
            <input
              name="name"
              defaultValue={customer?.name}
              required
              placeholder="María García"
              className="rounded-lg border border-ink/16 bg-white px-4 py-3 text-sm outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-ink/80">Teléfono (WhatsApp)</span>
            <input
              name="phone"
              type="tel"
              defaultValue={customer?.phone ?? undefined}
              required
              placeholder="600 000 000"
              className="rounded-lg border border-ink/16 bg-white px-4 py-3 text-sm outline-none"
            />
          </label>

          <span className="text-xs text-ink/70">Te escribo por WhatsApp con precio y plazo. Sin compromiso.</span>
          {error && <span className="text-xs text-admin-danger">Algo ha fallado, inténtalo de nuevo.</span>}
          <button
            type="submit"
            disabled={loading}
            className="mt-1 rounded-full bg-ink px-6 py-4 text-[15.5px] font-medium text-surface transition hover:bg-pink-deep disabled:opacity-60"
          >
            {loading ? "Enviando…" : "Enviar encargo"}
          </button>
        </form>
      </div>

      <aside className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 rounded-xl border border-ink/8 bg-white p-6">
          <span className="font-serif text-lg">Qué pasa después</span>
          <div className="flex flex-col gap-2.5 text-sm text-ink/80">
            <p>1 · Te escribo por WhatsApp en menos de 24 h laborables.</p>
            <p>2 · Cerramos colores, tamaño, fecha y precio por el chat.</p>
            <p>3 · Empiezo a tejer y te mando fotos del avance.</p>
          </div>
          <Link href="/como-funciona" className="text-sm font-medium text-pink-deep">
            Ver el proceso completo
          </Link>
        </div>
        <div className="rounded-xl bg-cream p-6">
          <span className="font-serif text-lg font-medium">Plazo habitual: 1-2 semanas</span>
          <p className="mt-1.5 text-sm text-ink/75">
            Depende de la dificultad y de la lista de espera. Si tienes fecha, dímela en el mensaje.
          </p>
        </div>
      </aside>
    </section>
  );
}
