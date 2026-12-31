"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { WoolPiece, type WoolHandle } from "@/components/public/wool/WoolPiece";
import { TurnStrip } from "@/components/public/wool/TurnStrip";
import { YarnPicker } from "@/components/public/YarnPicker";
import { YARNS } from "@/lib/wool/colors";
import { setHomeYarn, useHomeYarn } from "@/lib/wool/home-yarn";

const PHRASE_MS = 3200;

/**
 * Home banner: the globe of the logo in crochet. Going down the page pulls the
 * yarn and undoes it stitch by stitch into two balls; going up knits it again.
 */
export function HomeHero({ phrases, text }: { phrases: string[]; text: string }) {
  const words = phrases.length > 0 ? phrases : ["pensado para ti"];
  // Short phrases stay on one line, so the text below never sits after a gap.
  const short = words.every((w) => w.length <= 18);
  const [phrase, setPhrase] = useState(0);
  const yarn = useHomeYarn();
  const { hex, accent } = YARNS.find((y) => y.key === yarn)!;
  const [progress, setProgress] = useState(1);
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const globe = useRef<WoolHandle>(null);
  const strip = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (words.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setPhrase((i) => (i + 1) % words.length), PHRASE_MS);
    return () => clearInterval(id);
  }, [words.length]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const desktop = window.innerWidth >= 768;
      const outer = desktop ? sectionRef.current : trackRef.current;
      const inner = pinRef.current;
      if (!outer || !inner) return;
      // Scroll position where the banner lets go: undone just before it.
      const top = outer.getBoundingClientRect().top + window.scrollY;
      const end = top + outer.offsetHeight - (desktop ? window.innerHeight : inner.offsetHeight + parseFloat(getComputedStyle(inner).top));
      const t = Math.min(1, Math.max(0, window.scrollY / Math.max(1, end * 0.94)));
      setProgress(Math.round((1 - t) * 400) / 400);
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

  const onFrame = (stitches: number, turn: number) => {
    strip.current?.style.setProperty("--turn", `${(turn * 46).toFixed(1)}px`);
    strip.current?.setAttribute("aria-valuenow", String(Math.round((((turn * 180) / Math.PI) % 360 + 360) % 360)));
    if (count.current) count.current.textContent = stitches.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions);
  };

  return (
    <section ref={sectionRef} className="hero-track scallop-b bg-[#FCE1EC]" style={{ "--band": "#FCE1EC" } as React.CSSProperties}>
      <div className="mx-auto grid w-full max-w-[1320px] grid-cols-1 items-center px-5 md:sticky md:top-[72px] md:min-h-[min(700px,calc(100svh-120px))] md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:px-10">
        <div className="relative z-10 flex flex-col gap-4 pb-1 pt-8 md:gap-6 md:py-14">
          <h1 className="font-serif text-[clamp(34px,10.4vw,46px)] font-normal leading-[1.06] tracking-[-.015em] md:text-[clamp(42px,5vw,72px)]">
            Tejido a mano,
            {/* All phrases share one grid cell so the line keeps the height of the longest one: no layout jump. */}
            <span className="grid" aria-live="off">
              {words.map((w, i) => (
                <em key={w} aria-hidden={i !== phrase} className={`col-start-1 row-start-1 text-pink-deep ${short ? "whitespace-nowrap" : ""} transition-[opacity,transform] duration-500 ease-out ${i === phrase ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"}`}>
                  {w}
                </em>
              ))}
            </span>
          </h1>
          <p className="max-w-[46ch] text-[16px] leading-relaxed text-ink/80 md:text-[18.5px]">{text}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/catalogo" className="rounded-full bg-ink px-7 py-4 text-center text-[15.5px] font-medium text-surface transition hover:bg-pink-deep">
              Ver la tienda
            </Link>
            <Link href="/encargo" className="rounded-full bg-white px-7 py-4 text-center text-[15.5px] font-medium text-ink transition hover:text-pink-deep">
              Encargar a medida
            </Link>
          </div>
        </div>

        <div ref={trackRef} className="hero-pin relative">
          <div ref={pinRef} className="sticky top-[max(60px,calc(50svh-215px))] flex flex-col items-center pb-5 md:static md:pb-6">
            <WoolPiece handle={globe} piece="globo" main={hex} accent={accent} spin priority sizes="(min-width: 768px) 560px, 256px" zoom={1.1} progress={progress} ball="center" onFrame={onFrame} className="h-[330px] w-full md:h-[min(560px,calc(100svh-270px))]" />
            <TurnStrip target={globe} strip={strip} color={hex} label="Girar el globo de lana" />
            {/* Room on phones for the WhatsApp button */}
            <p className="min-h-[21px] px-14 text-center text-[13.5px] text-ink/80 md:px-0">
              {progress > 0.02 ? <><span ref={count} className="font-semibold tabular-nums">5.300</span> puntos. Baja y se desteje, sube y lo vuelvo a tejer.</> : "Toda esta lana para un solo globo."}
            </p>
            <div className="px-10 md:px-0"><YarnPicker value={yarn} onChange={setHomeYarn} label="Color de la lana del globo" /></div>
          </div>
        </div>
      </div>
    </section>
  );
}
