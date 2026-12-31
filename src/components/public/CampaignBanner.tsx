import Link from "next/link";
import { WoolPiece } from "@/components/public/wool/WoolPiece";
import { campaignLook } from "@/lib/wool/colors";
import { BannerImage } from "@/components/public/BannerImage";

type Campaign = {
  slug: string;
  name: string;
  bannerTitle: string;
  bannerText: string;
  accent: string;
  bannerImage: string | null;
  bannerFocalX: number;
  bannerFocalY: number;
  bannerZoom: number;
  bannerImageMobile: string | null;
  bannerMobileFocalX: number;
  bannerMobileFocalY: number;
  bannerMobileZoom: number;
};

/**
 * Seasonal banner: the date's AI scene (wide on computers, vertical on phones)
 * with the text over its clean side. Until the owner uploads one it shows the
 * campaign colour with its crocheted 3D piece — never cropped product photos.
 */
export function CampaignBanner({ campaign, deadline, compact = false }: { campaign: Campaign; deadline: string | null; compact?: boolean }) {
  const desktop = campaign.bannerImage ? { url: campaign.bannerImage, focalX: campaign.bannerFocalX, focalY: campaign.bannerFocalY, zoom: campaign.bannerZoom } : null;
  const mobile = campaign.bannerImageMobile
    ? { url: campaign.bannerImageMobile, focalX: campaign.bannerMobileFocalX, focalY: campaign.bannerMobileFocalY, zoom: campaign.bannerMobileZoom }
    : undefined;

  return (
    <Link
      href={`/fechas/${campaign.slug}`}
      className={`group relative isolate flex overflow-hidden rounded-3xl ${
        compact ? "aspect-square items-end md:aspect-[4/1] md:items-center" : "aspect-[4/5] items-end md:aspect-[3/1] md:items-center"
      }`}
      style={{ background: campaign.accent }}
    >
      {desktop ? (
        <>
          <span className="absolute inset-0 -z-10 transition duration-700 group-hover:scale-[1.02]">
            <BannerImage desktop={desktop} mobile={mobile} desktopSizes="1240px" />
          </span>
          <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#3B2438]/75 via-[#3B2438]/25 to-transparent md:bg-gradient-to-r md:from-[#3B2438]/65 md:via-[#3B2438]/20" />
        </>
      ) : (
        <span className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[56%] md:inset-y-0 md:left-auto md:right-[4%] md:h-full md:w-[38%]">
          <WoolPiece {...campaignLook(campaign.slug)} scroll className="h-full w-full" />
        </span>
      )}

      <span className={`flex max-w-xl flex-col gap-2 ${compact ? "p-5 md:px-9" : "p-6 md:px-12"} ${desktop ? "text-white" : "text-ink"}`}>
        <span className={`font-serif leading-[1.08] ${compact ? "text-[26px] md:text-[32px]" : "text-[30px] md:text-[44px]"}`}>{campaign.bannerTitle}</span>
        {!compact && <span className="max-w-md text-[14.5px] font-light leading-relaxed opacity-90 md:text-[15.5px]">{campaign.bannerText}</span>}
        <span className="mt-1.5 flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-4 py-2.5 text-[13.5px] font-medium ${desktop ? "bg-white text-ink" : "bg-ink text-surface"}`}>Ver regalos</span>
          {deadline && <span className={`rounded-full px-3.5 py-2 text-[12.5px] font-medium ${desktop ? "bg-white/20 text-white backdrop-blur" : "bg-white/75 text-ink"}`}>Encarga antes del {deadline}</span>}
        </span>
      </span>
    </Link>
  );
}
