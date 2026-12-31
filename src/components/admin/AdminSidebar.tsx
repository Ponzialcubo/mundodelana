"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AJUSTES, ASISTENTE, SECTIONS, inside, sectionOf, type NavItem } from "@/components/admin/admin-nav";
import { AdminIcon } from "@/components/admin/AdminIcon";
import { Pildora, useActivas } from "@/components/admin/asistente/Pildora";

export type AdminCounts = { orders: number; messages: number; asistente: number };

/** Pinch zoom is allowed; if the screen stays zoomed in, «Tamaño normal» puts it back. */
function VueltaZoom() {
  const [z, setZ] = useState<{ s: number; x: number; y: number; w: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport; if (!vv) return;
    const f = () => { if (vv.scale > 1.05) setZ({ s: vv.scale, x: vv.offsetLeft, y: vv.offsetTop, w: vv.width }); else { setZ(null); if (window.scrollX) window.scrollTo(0, window.scrollY); } };
    vv.addEventListener("resize", f); vv.addEventListener("scroll", f);
    return () => { vv.removeEventListener("resize", f); vv.removeEventListener("scroll", f); };
  }, []);
  if (!z) return null;
  const volver = () => {
    const m = document.querySelector('meta[name="viewport"]'); if (!m) return; const antes = m.getAttribute("content") || "";
    m.setAttribute("content", `${antes}, maximum-scale=1`); setTimeout(() => { m.setAttribute("content", antes); window.scrollTo(0, window.scrollY); }, 350);
  };
  return (
    <button onClick={volver} style={{ left: z.x + z.w / 2, top: z.y + 10, transform: `translateX(-50%) scale(${1 / z.s})`, transformOrigin: "top center" }}
      className="fixed z-[80] flex items-center gap-1.5 whitespace-nowrap rounded-full bg-admin-ink px-4 py-2 text-sm font-medium text-white shadow-lg">↺ Tamaño normal</button>
  );
}

export function AdminSidebar({ counts, adminName }: { counts: AdminCounts; adminName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const enChat = /^\/admin\/asistente\/\d+/.test(pathname);
  const activas = useActivas();
  // Last screen outside the assistant: folding the chat goes back to it.
  useEffect(() => { if (!pathname.startsWith("/admin/asistente")) { try { sessionStorage.setItem("pantalla", pathname + location.search); } catch { /* no storage */ } } }, [pathname]);
  useEffect(() => {
    if (!menu) return;
    const f = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  }, [menu]);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  const section = sectionOf(pathname);
  const badge = (item: NavItem) => (item.badges ?? []).reduce((n, b) => n + counts[b], 0);
  const sideLink = (item: NavItem) => {
    const active = section?.href === item.href;
    const count = badge(item);
    return (
      <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`flex min-h-12 shrink-0 items-center gap-3 rounded-xl px-3 text-[15.5px] transition ${active ? "bg-white/14 font-semibold text-white" : "font-medium text-white/85 hover:bg-white/8 hover:text-white"}`}>
        <AdminIcon name={item.icon} className={`h-[21px] w-[21px] shrink-0 ${active ? "text-pink" : ""}`} />
        <span className="flex-1 truncate">{item.label}</span>
        {count > 0 && <span className="rounded-full bg-pink px-2 py-0.5 text-[12.5px] font-semibold leading-none text-admin-ink">{count}</span>}
      </Link>
    );
  };
  const titulo = inside(pathname, "/admin/productos/nuevo") ? "Nuevo producto" : section?.label ?? "Mundolana";
  const tab = (item: NavItem) => {
    const active = !menu && section?.href === item.href; const count = badge(item);
    return (
      <Link key={item.href} href={item.href} onClick={() => setMenu(false)} aria-current={active ? "page" : undefined} className={`relative flex min-w-0 flex-col items-center justify-end gap-1 pb-2 pt-2 text-[12px] font-medium ${active ? "text-admin-ink" : "text-admin-ink-soft"}`}>
        <span className={`relative flex h-7 w-12 items-center justify-center rounded-full ${active ? "bg-[#FBE7F1]" : ""}`}>
          <AdminIcon name={item.icon} className="h-[22px] w-[22px]" />
          {count > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-pink px-1.5 text-[11px] font-semibold leading-4 text-admin-ink">{count}</span>}
        </span>
        <span className="max-w-full truncate">{item.label}</span>
      </Link>
    );
  };
  const more = [SECTIONS[3], SECTIONS[4], ASISTENTE, AJUSTES];

  return (
    <>
      {/* Desktop sidebar: five sections, always in view */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col bg-admin-ink text-white md:flex">
        <Link href="/admin" className="flex items-center gap-3 px-5 pb-4 pt-5">
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny static logo */}
          <img src="/logo-96.webp" alt="" width={36} height={36} className="h-9 w-9" />
          <span className="text-[18px] font-semibold">Mundolana</span>
        </Link>
        <div className="px-3 pb-3">
          <Link href="/admin/productos/nuevo" className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-pink text-[14.5px] font-semibold text-admin-ink transition hover:bg-white">
            <span aria-hidden="true" className="text-lg leading-none">+</span> Nuevo producto
          </Link>
        </div>

        <nav aria-label="Panel" className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-3 [scrollbar-width:thin]">
          {SECTIONS.map(sideLink)}
        </nav>

        <div className="flex flex-col gap-2 border-t border-white/12 p-3">
          {sideLink(ASISTENTE)}
          {sideLink(AJUSTES)}
          <div className="flex items-center gap-2.5 px-2 py-1">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-pink text-[14px] font-semibold text-admin-ink">{adminName[0]?.toUpperCase()}</span>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate text-[14px] font-medium">{adminName}</span>
              <button onClick={logout} className="w-fit whitespace-nowrap text-left text-[13px] text-white/70 hover:text-white">Cerrar sesión</button>
            </span>
            <Link href="/" target="_blank" className="rounded-full border border-white/25 px-3 py-1.5 text-[13px] font-medium hover:bg-white/10">Tienda ↗</Link>
          </div>
        </div>
      </aside>

      {/* Phone top bar: where she is and the assistant. Hidden inside an assistant chat. */}
      {!enChat && (
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-admin-ink/10 bg-white/95 px-5 pb-2 pt-[max(.5rem,env(safe-area-inset-top))] backdrop-blur md:hidden">
          <span className="min-w-0 flex-1 truncate font-serif text-lg font-medium text-admin-ink">{titulo}</span>
          <Link href={ASISTENTE.href} aria-label={`Asistente${counts.asistente ? `: ${counts.asistente} esperan tu respuesta` : ""}`}
            className={`relative flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium ${section?.href === ASISTENTE.href ? "bg-admin-ink text-white" : "bg-[#FDF3DC] text-admin-ink"}`}>
            <AdminIcon name="assistant" className="h-[18px] w-[18px]" /> Asistente
            {counts.asistente > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-pink px-1.5 text-[11px] leading-4 text-admin-ink">{counts.asistente}</span>}
          </Link>
        </header>
      )}

      {/* «Más» on phones: the sections that do not fit in the bar */}
      {menu && (
        <div className="fixed inset-0 z-[29] flex items-end bg-admin-ink/45 md:hidden" onClick={() => setMenu(false)}>
          <nav aria-label="Más" className="w-full rounded-t-3xl bg-white px-4 pb-[calc(92px+env(safe-area-inset-bottom))] pt-4 shadow-2xl">
            {more.map((item) => (
              <Link key={item.href} href={item.href} className="flex min-h-16 items-center gap-3.5 border-b border-admin-ink/8 px-1">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-admin-bg"><AdminIcon name={item.icon} className="h-[22px] w-[22px]" /></span>
                <span className="flex min-w-0 flex-1 flex-col"><span className="text-[16px] font-semibold">{item.label}</span><span className="truncate text-[13.5px] text-admin-ink-soft">{item.hint}</span></span>
              </Link>
            ))}
            <div className="flex items-center justify-between px-1 pt-3 text-[15px] font-medium">
              <Link href="/" target="_blank" className="py-2">Ver la tienda ↗</Link>
              <button onClick={logout} className="py-2 text-admin-ink-soft">Cerrar sesión</button>
            </div>
          </nav>
        </div>
      )}

      {/* Phone bottom bar, with «Nuevo producto» in the middle. Hidden inside an assistant chat. */}
      {!enChat && (
        <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-admin-ink/10 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
          {SECTIONS.slice(0, 2).map(tab)}
          <Link href="/admin/productos/nuevo" onClick={() => setMenu(false)} aria-label="Nuevo producto" className="flex flex-col items-center justify-end gap-1 pb-2 text-[12px] font-medium text-admin-ink">
            <span className="-mt-5 flex h-[52px] w-[52px] items-center justify-center rounded-full border-[3px] border-white bg-admin-ink text-white shadow-lg">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            </span>
            Nuevo
          </Link>
          {tab(SECTIONS[2])}
          <button type="button" onClick={() => setMenu(!menu)} aria-expanded={menu} className={`flex flex-col items-center justify-end gap-1 pb-2 pt-2 text-[12px] font-medium ${menu || more.some((m) => m.href === section?.href) ? "text-admin-ink" : "text-admin-ink-soft"}`}>
            <span className={`flex h-7 w-12 items-center justify-center rounded-full ${menu || more.some((m) => m.href === section?.href) ? "bg-[#FBE7F1]" : ""}`}>
              <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            </span>
            Más
          </button>
        </nav>
      )}
      {!pathname.startsWith("/admin/asistente") && <Pildora activas={activas} />}
      <VueltaZoom />
    </>
  );
}
