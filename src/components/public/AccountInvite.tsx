"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

/** Invites to make an account and come back to the same design. `strong`: it was needed for what was just pressed. */
export function AccountInvite({ back, title, text, strong = false, onGo }: { back: string; title: string; text: string; strong?: boolean; onGo?: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (strong) box.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }, [strong]);
  return (
    <div ref={box} role={strong ? "alert" : undefined} className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl bg-pink/45 p-5 transition ${strong ? "ring-2 ring-ink" : ""}`}>
      <div className="flex min-w-[220px] flex-1 flex-col gap-1">
        <span className="font-serif text-[20px] leading-tight">{title}</span>
        <span className="text-[15px] leading-relaxed text-ink/85">{text}</span>
      </div>
      <Link href={`/acceso?volver=${encodeURIComponent(back)}`} rel="nofollow" onClick={onGo} className="shrink-0 rounded-full bg-ink px-6 py-3.5 text-[15px] font-medium text-surface transition hover:bg-pink-deep">Crear cuenta o entrar</Link>
    </div>
  );
}
