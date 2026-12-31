"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BannerImage } from "@/components/public/BannerImage";
import { WoolPiece } from "@/components/public/wool/WoolPiece";

type Value = { url: string; focalX: number; focalY: number; zoom?: number };
type Slide = { desktop: Value; mobile?: Value };

/** Closing call to order, over the owner's own banner photos when she has uploaded them. */
export function IdeaBanner({ slides = [] }: { slides?: Slide[] }) {
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setSlide((i) => (i + 1) % slides.length), 6500);
    return () => clearInterval(id);
  }, [slides.length]);
  const photo = slides.length > 0;

  return (
    <section className="px-5 py-12 md:px-8 md:py-16">
      <div className={`relative isolate mx-auto flex max-w-[1240px] overflow-hidden rounded-[28px] ${photo ? "min-h-[480px] items-end text-white md:min-h-[440px] md:items-center" : "flex-col-reverse items-center bg-[#FDEFD0] md:grid md:grid-cols-[1fr_380px]"}`}>
        {photo && (
          <>
            {slides.map((s, i) => (
              <span key={s.desktop.url} aria-hidden="true" className={`absolute inset-0 -z-20 transition-opacity duration-1000 ${i === slide ? "opacity-100" : "opacity-0"}`}>
                <BannerImage desktop={s.desktop} mobile={s.mobile} desktopSizes="1240px" />
              </span>
            ))}
            <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-ink/90 via-ink/45 to-transparent md:bg-gradient-to-r md:from-ink/85 md:via-ink/45" />
          </>
        )}
        <div className="flex max-w-xl flex-col items-start gap-4 p-7 md:p-14">
          <h2 className="font-serif text-[32px] font-normal leading-[1.08] md:text-[46px]">¿Tienes una idea? La tejemos juntas</h2>
          <p className={`max-w-[44ch] text-[16px] leading-relaxed ${photo ? "text-white/90" : "text-ink/80"}`}>Mándame una foto o descríbeme lo que buscas y te digo precio y plazo, sin compromiso.</p>
          <Link href="/encargo" className={`rounded-full px-7 py-4 text-[15.5px] font-medium transition ${photo ? "bg-white text-ink hover:bg-pink" : "bg-ink text-surface hover:bg-pink-deep"}`}>
            Pedir a medida
          </Link>
        </div>
        {!photo && <WoolPiece piece="ovillo" main="#EFB040" spin scroll className="h-[240px] w-full md:h-[380px]" />}
      </div>
    </section>
  );
}
