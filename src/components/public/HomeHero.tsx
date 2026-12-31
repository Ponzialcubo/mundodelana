"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { WoolPiece } from "@/components/public/wool/WoolPiece";
import { YarnPicker } from "@/components/public/YarnPicker";
import { YARNS } from "@/lib/wool/colors";

const PHRASE_MS = 3200;

/** Home banner: the globe of the logo, crocheted stitch by stitch, in the yarn the visitor picks. */
export function HomeHero({ phrases, text }: { phrases: string[]; text: string }) {
  const words = phrases.length > 0 ? phrases : ["pensado para ti"];
  // Short phrases stay on one line, so the text below never sits after a gap.
  const short = words.every((w) => w.length <= 18);
  const [phrase, setPhrase] = useState(0);
  const [yarn, setYarn] = useState("rosa");
  const { hex, accent } = YARNS.find((y) => y.key === yarn)!;

  useEffect(() => {
    if (words.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setPhrase((i) => (i + 1) % words.length), PHRASE_MS);
    return () => clearInterval(id);
  }, [words.length]);

  return (
    <section className="scallop-b overflow-x-clip bg-[#FCE1EC]" style={{ "--band": "#FCE1EC" } as React.CSSProperties}>
      <div className="mx-auto grid w-full max-w-[1320px] grid-cols-1 items-center px-5 md:min-h-[min(680px,calc(100svh-120px))] md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:px-10">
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

        <div className="relative flex flex-col items-center pb-5 md:pb-8">
          <WoolPiece piece="globo" main={hex} accent={accent} intro spin zoom={1.12} className="h-[320px] w-full md:h-[min(580px,calc(100svh-210px))]" />
          <div className="-mt-1 flex flex-col items-center gap-0.5 md:-mt-6">
            <span className="text-[13.5px] text-ink/75">Cámbiale la lana: yo también tejo en el color que quieras</span>
            <YarnPicker value={yarn} onChange={setYarn} label="Color de la lana del globo" />
          </div>
        </div>
      </div>
    </section>
  );
}
