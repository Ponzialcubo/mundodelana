import Link from "next/link";

function absoluteSocialUrl(url: string) {
  return url.startsWith("http") ? url : `https://${url}`;
}

// Fallback for the static /not-found page, which can't query the DB at build time.
const DEFAULT_SHOP_LINKS = [
  { href: "/catalogo", name: "Toda la tienda" },
  { href: "/categoria/amigurumis", name: "Amigurumis" },
  { href: "/categoria/bebe", name: "Bebé" },
];

export function Footer({
  instagramUrl = "",
  tiktokUrl = "",
  shopLinks = DEFAULT_SHOP_LINKS,
}: {
  instagramUrl?: string;
  tiktokUrl?: string;
  shopLinks?: { href: string; name: string }[];
}) {
  return (
    <footer className="scallop-t bg-ink text-surface" style={{ "--band": "var(--color-ink)" } as React.CSSProperties}>
      <div className="mx-auto flex max-w-[1240px] flex-col gap-8 px-5 pb-24 pt-9 md:flex-row md:items-start md:justify-between md:px-8 md:pb-14 md:pt-10">
      <div className="flex flex-col gap-2.5">
        <span className="flex items-center gap-3 font-serif text-[26px]">
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny static logo */}
          <img loading="lazy" src="/logo-96.webp" alt="" width={44} height={44} className="h-11 w-11" />
          Mundolana
        </span>
        <span className="text-[13.5px] font-light leading-relaxed text-surface/70">
          Taller en Galicia · Envíos a toda España
          <br />
          Escríbeme antes de encargar, sin compromiso.
        </span>
      </div>
      <div className="grid grid-cols-2 gap-8 text-[14.5px] leading-loose md:flex md:gap-14">
        <div className="flex flex-col">
          <span className="mb-1.5 text-[14.5px] font-semibold text-pink">Tienda</span>
          {shopLinks.map((l) => (
            <Link key={l.href} href={l.href} className="text-surface/85 hover:text-white">
              {l.name}
            </Link>
          ))}
        </div>
        <div className="flex flex-col">
          <span className="mb-1.5 text-[14.5px] font-semibold text-pink">Encargos</span>
          <Link href="/como-funciona" className="text-surface/85 hover:text-white">Cómo funciona</Link>
          <Link href="/encargo" className="text-surface/85 hover:text-white">Pedir a medida</Link>
          <Link href="/faq" className="text-surface/85 hover:text-white">Preguntas frecuentes</Link>
          <Link href="/contacto" className="text-surface/85 hover:text-white">Contacto</Link>
        </div>
        {(instagramUrl || tiktokUrl) && (
          <div className="flex flex-col">
            <span className="mb-1.5 text-[14.5px] font-semibold text-pink">Sígueme</span>
            {instagramUrl && (
              <a href={absoluteSocialUrl(instagramUrl)} target="_blank" rel="noopener noreferrer" className="text-surface/85 hover:text-white">
                Instagram
              </a>
            )}
            {tiktokUrl && (
              <a href={absoluteSocialUrl(tiktokUrl)} target="_blank" rel="noopener noreferrer" className="text-surface/85 hover:text-white">
                TikTok
              </a>
            )}
          </div>
        )}
        <div className="flex flex-col">
          <span className="mb-1.5 text-[14.5px] font-semibold text-pink">Legal</span>
          <Link href="/legal/aviso" className="text-surface/85 hover:text-white">Aviso legal</Link>
          <Link href="/legal/privacidad" className="text-surface/85 hover:text-white">Privacidad</Link>
          <Link href="/legal/cookies" className="text-surface/85 hover:text-white">Cookies</Link>
        </div>
      </div>
      </div>
    </footer>
  );
}
