"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { WoolPiece } from "@/components/public/wool/WoolPiece";
import { YarnPicker } from "@/components/public/YarnPicker";
import { YARNS } from "@/lib/wool/colors";

const STEPS = [
  { title: "Elige o cuéntame tu idea", text: "Una pieza de la tienda, en tus colores, o algo nuevo a partir de una foto." },
  { title: "Hablamos por WhatsApp", text: "Contesto yo, no un bot. Cerramos colores, tamaño, fecha y precio." },
  { title: "Tejo tu pieza", text: "Punto a punto. Te voy enseñando fotos del avance para que la veas crecer." },
  { title: "Te llega a casa", text: "Envío a toda España con número de seguimiento." },
];

/**
 * How an order works, told by a teddy bear that gets crocheted as the page
 * scrolls: the first stitches with the first step, finished with the last.
 */
export function KnitSteps() {
  const listRef = useRef<HTMLOListElement>(null);
  const [progress, setProgress] = useState(0.04);
  const [yarn, setYarn] = useState("mostaza");
  const { hex, accent } = YARNS.find((y) => y.key === yarn)!;

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      // Phones keep the bear pinned on top, so reading happens lower on the screen.
      const line = window.innerHeight * (window.innerWidth < 768 ? 0.78 : 0.62);
      const t = Math.min(1, Math.max(0, (line - r.top) / r.height));
      setProgress(Math.round((0.04 + 0.96 * Math.min(1, t * 1.3)) * 250) / 250);
    };
    const onScroll = () => { raf ||= requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const active = Math.min(STEPS.length - 1, Math.floor(progress * STEPS.length * 0.999));

  return (
    <section className="scallop-b scallop-t bg-lilac-soft" style={{ "--band": "var(--color-lilac-soft)" } as React.CSSProperties}>
      <div className="mx-auto grid w-full max-w-[1180px] grid-cols-1 px-5 pb-12 pt-10 md:grid-cols-2 md:gap-16 md:px-8 md:py-16">
        <h2 className="font-serif text-[30px] font-normal leading-[1.1] md:col-start-2 md:text-[44px]">Así nace tu encargo</h2>
        <div className="sticky top-[57px] z-10 -mx-5 bg-lilac-soft px-5 md:top-24 md:col-start-1 md:row-span-2 md:row-start-1 md:mx-0 md:self-start md:px-0">
          <WoolPiece piece="osito" main={hex} accent={accent} progress={progress} zoom={1.08} className="h-[270px] md:h-[min(520px,calc(100svh-230px))]" />
          <div className="flex justify-center pb-2">
            <YarnPicker value={yarn} onChange={setYarn} label="Color del osito" />
          </div>
        </div>
        <div className="md:col-start-2 md:row-start-2">
          <ol ref={listRef} className="flex flex-col gap-12 pb-4 pt-6 md:gap-24 md:pb-10 md:pt-10">
            {STEPS.map((s, i) => (
              <li key={s.title} className={`flex gap-4 transition-opacity duration-300 md:gap-6 ${i <= active ? "opacity-100" : "opacity-55"}`}>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-serif text-[19px] transition-colors duration-300 md:h-14 md:w-14 md:text-[24px] ${i <= active ? "bg-ink text-surface" : "bg-white text-ink"}`}>{i + 1}</span>
                <span className="flex flex-col gap-1.5 pt-1.5 md:pt-2.5">
                  <span className="font-serif text-[22px] leading-tight md:text-[28px]">{s.title}</span>
                  <span className="max-w-[42ch] text-[15.5px] leading-relaxed text-ink/80 md:text-[17px]">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <Link href="/como-funciona" className="inline-block rounded-full bg-white px-6 py-3.5 text-[14.5px] font-medium transition hover:text-pink-deep">
            Plazos, envíos y pagos
          </Link>
        </div>
      </div>
    </section>
  );
}
