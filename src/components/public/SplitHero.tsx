import Image from "next/image";
import { frameStyle } from "@/lib/framing";
import { WoolPiece } from "@/components/public/wool/WoolPiece";
import type { PieceKey } from "@/lib/wool/colors";

type Photo = { url: string; focalX: number; focalY: number; zoom?: number } | null | undefined;

/**
 * Page header with the text on one side and the owner's portrait photo (4:5)
 * on the other, in a rounded frame. Without a photo, the page's crocheted 3D
 * piece takes its place.
 */
export function SplitHero({
  title,
  text,
  photo,
  photoAlt = "",
  badge,
  piece = "ovillo",
  main,
  accent,
  tint = "#FCE1EC",
  children,
}: {
  title: React.ReactNode;
  text?: string;
  photo: Photo;
  photoAlt?: string;
  /** Small floating card over the photo's corner. */
  badge?: React.ReactNode;
  /** 3D piece shown while there is no photo. */
  piece?: PieceKey;
  main?: string;
  accent?: string;
  tint?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="scallop-b px-5 pb-10 pt-8 md:px-8 md:pb-14 md:pt-12" style={{ background: tint, "--band": tint } as React.CSSProperties}>
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-9 lg:grid-cols-[1.05fr_.95fr] lg:gap-16">
        <div className="flex flex-col gap-5">
          <h1 className="font-serif text-[36px] font-normal leading-[1.06] tracking-[-.01em] md:text-[54px]">{title}</h1>
          {text && <p className="max-w-xl text-[16px] font-light leading-relaxed text-ink/78 md:text-[17.5px]">{text}</p>}
          {children}
        </div>

        <figure className="relative mx-auto w-full max-w-[480px] lg:mx-0 lg:justify-self-end">
          <div className={photo ? "relative aspect-[4/3] overflow-hidden rounded-[28px] bg-cream shadow-[0_24px_60px_rgba(59,36,56,.14)] sm:aspect-[4/5]" : "relative aspect-square"}>
            {photo ? (
              <Image
                src={photo.url}
                alt={photoAlt}
                fill
                priority
                sizes="(min-width: 1024px) 480px, (min-width: 540px) 480px, 65vw"
                quality={70}
                fetchPriority="high"
                className="object-cover"
                style={frameStyle(photo)}
              />
            ) : (
              <WoolPiece piece={piece} main={main} accent={accent} spin={piece === "ovillo"} scroll priority sizes="(min-width: 768px) 480px, 256px" className="h-full w-full" />
            )}
          </div>
          {badge && <div className="absolute -bottom-5 left-4 right-4 sm:-left-6 sm:right-auto sm:max-w-[290px]">{badge}</div>}
        </figure>
      </div>
    </section>
  );
}
