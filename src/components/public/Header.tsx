"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { SearchOverlay } from "@/components/public/SearchOverlay";

export type MenuSegment = { key: string; title: string; categories: { name: string; slug: string; count: number }[] };

const DESKTOP_LINKS = [
  { href: "/catalogo", label: "Tienda" },
  { href: "/como-funciona", label: "Cómo funciona" },
  { href: "/sobre-mi", label: "Sobre mí" },
  { href: "/contacto", label: "Contacto" },
];

const INFO_LINKS = [
  { href: "/encargo", label: "Pedir a medida" },
  { href: "/como-funciona", label: "Cómo funciona" },
  { href: "/faq", label: "Preguntas frecuentes" },
];

function absoluteUrl(url: string) {
  return url.startsWith("http") ? url : `https://${url}`;
}

export function Header({
  loggedIn = false,
  segments = [],
  campaign = null,
  instagramUrl = "",
  whatsapp = "",
}: {
  loggedIn?: boolean;
  segments?: MenuSegment[];
  campaign?: { name: string; slug: string } | null;
  instagramUrl?: string;
  whatsapp?: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [openSegment, setOpenSegment] = useState<string | null>(null);
  const pathname = usePathname();

  // Lock the page behind the menu while it's open.
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const toggle = (key: string) => setOpenSection((s) => (s === key ? null : key));

  return (
    <>
      <header className="sticky top-0 z-40 bg-surface/95 shadow-[0_1px_0_rgba(59,36,56,.08)] backdrop-blur">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-3 px-4 py-2 md:px-10 md:py-3">
          <Link href="/" className="flex items-center gap-2.5">
            <Image unoptimized src="/logo-96.webp" alt="" width={40} height={40} priority className="h-9 w-9 md:h-10 md:w-10" />
            <span className="font-serif text-[21px] leading-none text-ink md:text-[25px]">Mundolana</span>
          </Link>

          <nav className="hidden items-center gap-7 text-[15px] font-medium text-ink md:flex">
            {DESKTOP_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={pathname.startsWith(link.href) ? "text-pink-deep" : "hover:text-pink-deep"}>
                {link.label}
              </Link>
            ))}
            <Link href="/#a-tu-gusto" className="hidden rounded-full bg-[#DDF0E4] px-3 py-1.5 hover:text-pink-deep xl:block">Personaliza el tuyo</Link>
            {campaign && (
              <Link href={`/fechas/${campaign.slug}`} className="rounded-full bg-pink/40 px-3 py-1.5 font-medium">
                {campaign.name}
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Buscar"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-ink/15 bg-white text-ink"
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </button>
            <Link href={loggedIn ? "/cuenta" : "/acceso"} className="hidden px-2 text-[15px] font-medium text-ink hover:text-pink-deep md:block">
              {loggedIn ? "Mi cuenta" : "Entrar"}
            </Link>
            <Link href="/encargo" className="hidden rounded-full bg-ink px-5 py-2.5 text-[14.5px] font-medium text-surface transition hover:bg-pink-deep lg:block">
              Encargar
            </Link>
            <button
              type="button"
              onClick={() => { setOpenSection(null); setOpenSegment(null); setMenuOpen(true); }}
              aria-label="Abrir menú"
              className="flex h-11 w-11 flex-col items-center justify-center gap-[5px] rounded-full border border-ink/15 bg-white md:hidden"
            >
              <span className="h-[1.5px] w-4 bg-ink" />
              <span className="h-[1.5px] w-4 bg-ink" />
              <span className="h-[1.5px] w-3 self-center bg-ink" />
            </button>
          </div>
        </div>
      </header>

      {/* Full-screen mobile menu */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-surface md:hidden"
          role="dialog"
          aria-label="Menú"
          // Any link inside closes the menu (navigation happens client-side, the menu would stay open).
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) setMenuOpen(false);
          }}
        >
          <div className="flex items-center justify-between border-b border-ink/10 px-4 py-2.5">
            <Link href="/" className="flex items-center gap-2.5">
              <Image unoptimized src="/logo-96.webp" alt="" width={36} height={36} className="h-9 w-9" />
              <span className="font-serif text-[19px] font-medium">Mundolana</span>
            </Link>
            <button type="button" onClick={() => setMenuOpen(false)} aria-label="Cerrar menú" className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-xl text-surface">
              ×
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-6">
            <Link href="/#a-tu-gusto" className="mt-4 flex items-center gap-3 rounded-2xl bg-[#DDF0E4] py-2.5 pl-2.5 pr-4">
              <Image unoptimized src="/lana/disenos/gato.webp" alt="" width={84} height={84} className="h-[84px] w-[84px] shrink-0 rounded-xl object-cover" />
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="font-serif text-[21px] leading-tight">Personaliza tu amigurumi</span>
                <span className="text-[14.5px] leading-snug text-ink/80">Sube una foto y mira cómo quedaría</span>
              </span>
              <span className="text-xl text-ink/75">›</span>
            </Link>
            {campaign && (
              <Link href={`/fechas/${campaign.slug}`} className="mt-3 flex items-center justify-between rounded-2xl bg-pink/45 px-4 py-4">
                <span className="flex flex-col">
                  <span className="text-[11px] uppercase tracking-[.14em] text-ink/70">Ahora</span>
                  <span className="font-serif text-[19px]">{campaign.name}</span>
                </span>
                <span className="text-xl text-ink/75">›</span>
              </Link>
            )}

            <nav className="mt-2 flex flex-col">
              <div className="border-b border-ink/10">
                <button type="button" onClick={() => toggle("tienda")} className="flex w-full items-center justify-between py-4 text-left" aria-expanded={openSection === "tienda"}>
                  <span className="font-serif text-[22px]">Tienda</span>
                  <span className={`text-xl text-ink/70 transition-transform ${openSection === "tienda" ? "rotate-90" : ""}`}>›</span>
                </button>
                {openSection === "tienda" && (
                  <div className="flex flex-col pb-4">
                    <Link href="/catalogo" className="mb-1 rounded-xl bg-white px-4 py-3 text-[15px] font-medium">
                      Ver toda la tienda
                    </Link>
                    {segments.map((seg) => {
                      const on = openSegment === seg.key;
                      return (
                        <div key={seg.key} className="flex flex-col">
                          <button type="button" onClick={() => setOpenSegment(on ? null : seg.key)} aria-expanded={on} className="flex items-center justify-between px-1 py-3 text-left text-[17px] font-medium">
                            {seg.title}
                            <span className={`text-lg text-ink/70 transition-transform ${on ? "rotate-90" : ""}`}>›</span>
                          </button>
                          {on && seg.categories.map((c) => (
                            <Link key={c.slug} href={`/categoria/${c.slug}`} className="flex items-center justify-between py-2.5 pl-4 pr-1 text-[16px]">
                              {c.name}
                              <span className="text-[13px] text-ink/70">{c.count}</span>
                            </Link>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="border-b border-ink/10">
                <button type="button" onClick={() => toggle("encargos")} className="flex w-full items-center justify-between py-4 text-left" aria-expanded={openSection === "encargos"}>
                  <span className="font-serif text-[22px]">Encargos</span>
                  <span className={`text-xl text-ink/70 transition-transform ${openSection === "encargos" ? "rotate-90" : ""}`}>›</span>
                </button>
                {openSection === "encargos" && (
                  <div className="flex flex-col pb-4">
                    {INFO_LINKS.map((l) => (
                      <Link key={l.href} href={l.href} className="px-1 py-2.5 text-[16px]">
                        {l.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <Link href="/sobre-mi" className="border-b border-ink/10 py-4 font-serif text-[22px]">
                Sobre mí
              </Link>
              <Link href="/contacto" className="border-b border-ink/10 py-4 font-serif text-[22px]">
                Contacto
              </Link>
            </nav>
          </div>

          <div className="flex flex-col gap-3 border-t border-ink/10 bg-white px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-4">
            <Link href={loggedIn ? "/cuenta" : "/acceso"} className="rounded-full bg-ink px-5 py-3.5 text-center text-[15px] font-medium text-surface">
              {loggedIn ? "Mi cuenta" : "Entrar o crear cuenta"}
            </Link>
            <div className="flex gap-3">
              {whatsapp && (
                <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="flex-1 rounded-full border border-ink/18 px-4 py-3 text-center text-[14px] font-medium">
                  WhatsApp
                </a>
              )}
              {instagramUrl && (
                <a href={absoluteUrl(instagramUrl)} target="_blank" rel="noopener noreferrer" className="flex-1 rounded-full border border-ink/18 px-4 py-3 text-center text-[14px] font-medium">
                  Instagram
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
    </>
  );
}
