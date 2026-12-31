import Link from "next/link";
import { WoolPiece } from "@/components/public/wool/WoolPiece";
import type { PieceKey } from "@/lib/wool/colors";

/**
 * Header of every inner page: the page's own colour, its title, and the
 * crocheted 3D piece that stands for it, finished with a scalloped edge.
 */
export function PageBanner({
  title,
  text,
  piece,
  main,
  accent,
  tint = "#FCE1EC",
  back,
  spin = false,
  children,
}: {
  title: React.ReactNode;
  text?: React.ReactNode;
  piece: PieceKey;
  main?: string;
  accent?: string;
  tint?: string;
  back?: { href: string; label: string };
  spin?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <section className="scallop-b" style={{ background: tint, "--band": tint } as React.CSSProperties}>
      <div className="mx-auto grid w-full max-w-[1240px] grid-cols-[minmax(0,1fr)_116px] items-center gap-x-3 md:gap-y-5 px-5 pb-5 pt-6 md:grid-cols-[minmax(0,1fr)_300px] md:gap-x-10 md:px-8 md:py-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className={`flex min-w-0 flex-col gap-2.5 md:gap-3.5 ${children ? "md:self-end" : "md:row-span-2"}`}>
          {back && (
            <Link href={back.href} className="w-fit text-[13.5px] font-medium text-ink/70 hover:text-ink">
              ‹ {back.label}
            </Link>
          )}
          <h1 className="font-serif text-[32px] font-normal leading-[1.08] tracking-[-.01em] md:text-[52px]">{title}</h1>
          {text && <p className="max-w-[52ch] text-[15px] leading-relaxed text-ink/80 md:text-[17px]">{text}</p>}
        </div>
        <WoolPiece piece={piece} main={main} accent={accent} spin={spin} scroll priority sizes="(min-width: 768px) 300px, 116px" className="h-[150px] md:row-span-2 md:h-[270px] lg:h-[300px]" />
        {children && <div className="col-span-2 mt-4 md:col-span-1 md:mt-0 md:self-start">{children}</div>}
      </div>
    </section>
  );
}
