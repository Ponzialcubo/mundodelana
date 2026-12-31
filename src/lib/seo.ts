import { prisma } from "@/lib/prisma";

/**
 * Public site URL. Comes from NEXTAUTH_URL (already set for auth cookies),
 * falls back to the production domain. Never a trailing slash.
 */
export const SITE_URL = (process.env.NEXTAUTH_URL || "https://mundolana.es").replace(/\/$/, "");

export const SITE_NAME = "Mundolana";

/** Trim a string to `max` chars without cutting a word in half. */
function clamp(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim() + "…";
}

/**
 * Build a template-based meta title/description for a product.
 * Used both as a fallback in metadata and to auto-fill on create.
 */
export function productMetaFallback(p: {
  name: string;
  shortDescription?: string | null;
  description?: string | null;
}): { metaTitle: string; metaDescription: string } {
  const metaTitle = clamp(`${p.name} · ${SITE_NAME}`, 60);
  const source = p.shortDescription?.trim() || p.description?.trim() || "";
  const metaDescription = source
    ? clamp(source, 155)
    : clamp(`${p.name}, tejido a mano en algodón. Envíos a toda España desde Galicia.`, 155);
  return { metaTitle, metaDescription };
}

/** A description too short to say anything in Google gets who makes it and where it ships. */
export function fullDescription(text: string, extra = "Tejido a mano por encargo en Galicia, con envío a toda España."): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length >= 90) return clamp(clean, 155);
  return clamp(`${clean}${/[.!?…]$/.test(clean) ? "" : "."} ${extra}`, 155);
}

/** Build a template-based meta title/description for a category page. */
export function categoryMetaFallback(c: {
  name: string;
  description?: string | null;
}): { metaTitle: string; metaDescription: string } {
  const metaTitle = clamp(`${c.name} · ${SITE_NAME}`, 60);
  const metaDescription = c.description?.trim()
    ? clamp(c.description, 155)
    : clamp(`Piezas de ${c.name} tejidas a mano en algodón por ${SITE_NAME}. Envíos a toda España desde Galicia.`, 155);
  return { metaTitle, metaDescription };
}

/** Build a template-based meta title/description for a brand page. */
export function brandMetaFallback(b: { name: string }): { metaTitle: string; metaDescription: string } {
  const metaTitle = clamp(`Amigurumis de ${b.name} · ${SITE_NAME}`, 60);
  const metaDescription = clamp(
    `Amigurumis de ${b.name} tejidos a mano en algodón por ${SITE_NAME}. Envíos a toda España desde Galicia.`,
    155
  );
  return { metaTitle, metaDescription };
}

/** Title and description of the home page in Google, edited in Ajustes. */
export async function getDefaultMeta() {
  const settings = await prisma.siteSettings.findUnique({ where: { id: 1 } });
  return {
    title:
      settings?.defaultMetaTitle ||
      "Mundolana · crochet y amigurumis hechos a mano en España",
    description:
      settings?.defaultMetaDescription ||
      "Amigurumis, decoración y piezas de bebé tejidas a mano por encargo, con algodón 100 % de alta calidad. Envíos a toda España desde Galicia.",
  };
}

/** Digits-only phone (no spaces, no leading +), ready for a wa.me link. */
export function phoneDigits(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

/**
 * Site-wide contact info from SiteSettings, with a hardcoded safety net.
 * Not cached in memory: it's edited live from the admin panel and must
 * reflect changes without a server restart.
 */
export async function getSiteSettings() {
  const settings = await prisma.siteSettings.findUnique({ where: { id: 1 } });
  return {
    phone: settings?.phone || "+34 600 00 00 00",
    publicEmail: settings?.publicEmail || "infomundolana@gmail.com",
    instagramUrl: settings?.instagramUrl || "instagram.com/mundolana16",
    tiktokUrl: settings?.tiktokUrl || "",
    hours: {
      weekday: settings?.hoursWeekday || "10:00 – 19:00",
      saturday: settings?.hoursSaturday || "10:00 – 14:00",
      sunday: settings?.hoursSunday || "Cerrado",
    },
    heroPhrases: settings?.heroPhrases?.length ? settings.heroPhrases : ["pensado para ti", "para regalar", "con mucho cariño", "a tu medida"],
  };
}
