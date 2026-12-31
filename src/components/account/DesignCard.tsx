"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** One design of the account: its picture opens it, and it can be kept or let go. */
export function DesignCard({ design: d }: { design: { id: string; title: string | null; image: string | null; saved: boolean; prompt: string } }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    await fetch(`/api/disenos/${d.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ saved: !d.saved }) }).catch(() => {});
    router.refresh();
    setBusy(false);
  }
  const href = `/?diseno=${d.id}#a-tu-gusto`;
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl bg-white">
      <Link href={href} className="relative block aspect-square bg-[#DDF0E4]" aria-label={`Abrir ${d.title ?? "el diseño"}`}>
        {/* Without picture yet, a ball of yarn waits for it. */}
        <Image src={d.image ?? "/lana/ovillo.webp"} alt="" fill sizes="(min-width: 768px) 280px, 50vw" quality={70} className={d.image ? "object-cover" : "object-contain p-10"} />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Link href={href} className="font-serif text-[18px] leading-tight">{d.title}</Link>
        <span className="line-clamp-2 text-[13.5px] text-ink/75">{d.prompt}</span>
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
          <Link href={`/encargo?diseno=${d.id}`} className="py-1.5 text-[14px] font-medium underline decoration-pink decoration-2 underline-offset-4">Pedir precio</Link>
          <button type="button" onClick={toggle} disabled={busy} className="py-1.5 text-[14px] text-ink/75 underline underline-offset-4 disabled:opacity-60">{d.saved ? "Quitar" : "Guardar"}</button>
        </div>
      </div>
    </li>
  );
}
