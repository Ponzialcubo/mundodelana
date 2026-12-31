"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { WoolPiece, type WoolHandle } from "@/components/public/wool/WoolPiece";
import { TurnStrip } from "@/components/public/wool/TurnStrip";
import { YarnPicker } from "@/components/public/YarnPicker";
import { STUDIO_PIECES, YARNS } from "@/lib/wool/colors";
import { setHomeYarn, useHomeYarn } from "@/lib/wool/home-yarn";

const hexOf = (key: string) => YARNS.find((y) => y.key === key)!.hex;

/** Pick a piece and its two yarns, see it worked on the spot and ask for it just like that. */
export function WoolStudio() {
  const [piece, setPiece] = useState(STUDIO_PIECES[0]);
  const main = useHomeYarn();
  const [accent, setAccent] = useState("mostaza");
  const [fresh, setFresh] = useState(false);
  const handle = useRef<WoolHandle>(null);
  const strip = useRef<HTMLDivElement>(null);
  const name = (key: string) => YARNS.find((y) => y.key === key)!.name.toLowerCase();

  return (
    <section className="mx-auto w-full max-w-[1304px] px-5 py-12 md:px-8 md:py-16">
      <div className="grid grid-cols-1 overflow-hidden rounded-[28px] bg-[#DDF0E4] md:grid-cols-[1.05fr_1fr]">
        <div className="relative flex flex-col items-center px-4 pb-4 pt-6 md:p-8">
          <WoolPiece
            key={piece.key}
            handle={handle}
            piece={piece.key}
            main={hexOf(main)}
            accent={hexOf(accent)}
            scroll={!fresh}
            knitOnShow={fresh}
            onFrame={(_, turn) => strip.current?.style.setProperty("--turn", `${(turn * 46).toFixed(1)}px`)}
            className="h-[300px] w-full md:h-[440px]"
          />
          <TurnStrip target={handle} strip={strip} color={hexOf(main)} label={`Girar ${piece.the}`} />
        </div>

        <div className="flex flex-col gap-6 bg-white/60 p-6 md:justify-center md:p-10">
          <div className="flex flex-col gap-2">
            <h2 className="font-serif text-[30px] font-normal leading-[1.08] md:text-[42px]">Elígelo a tu gusto</h2>
            <p className="max-w-[44ch] text-[15.5px] leading-relaxed text-ink/80">Prueba formas y colores. Cuando te guste, pídemelo así y lo ajustamos juntas.</p>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[14.5px] font-semibold">La pieza</legend>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7 md:grid-cols-4">
              {STUDIO_PIECES.map((p) => {
                const on = p.key === piece.key;
                return (
                  <button key={p.key} type="button" aria-pressed={on} onClick={() => { setPiece(p); setFresh(true); }} className={`flex flex-col items-center gap-0.5 rounded-2xl px-1 pb-2 pt-1 text-[13px] font-medium transition ${on ? "bg-ink text-surface" : "bg-white hover:-translate-y-0.5"}`}>
                    <Image src={`/lana/${p.key}.webp`} alt="" width={56} height={56} sizes="56px" className="h-14 w-14 object-contain" />
                    {p.name}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-wrap gap-x-8 gap-y-4">
            <div className="flex flex-col gap-1">
              <span className="text-[14.5px] font-semibold">Lana principal</span>
              <YarnPicker value={main} onChange={setHomeYarn} label="Lana principal" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[14.5px] font-semibold">Detalles</span>
              <YarnPicker value={accent} onChange={setAccent} label="Lana de los detalles" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link href={`/encargo?pieza=${piece.key}&color=${main}&detalle=${accent}`} rel="nofollow" className="rounded-full bg-ink px-7 py-4 text-[15.5px] font-medium text-surface transition hover:bg-pink-deep">
              Pedir {piece.the} en {name(main)}
            </Link>
            <button type="button" onClick={() => handle.current?.knit()} className="rounded-full px-4 py-3 text-[14.5px] font-medium underline decoration-pink decoration-2 underline-offset-4 hover:text-pink-deep">
              Ver cómo se teje
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
