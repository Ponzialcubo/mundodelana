"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Opens the print window once the photo is there: from it the PDF is saved. */
export function PrintBar({ back }: { back: string }) {
  useEffect(() => {
    let gone = false;
    const ready = Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => {}))]);
    void ready.then(() => { if (!gone) setTimeout(() => { if (!gone) window.print(); }, 200); });
    return () => { gone = true; };
  }, []);
  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-admin-ink/10 bg-white px-5 py-3 print:hidden">
      <Link href={back} className="text-[14.5px] font-medium text-admin-link">‹ Volver al patrón</Link>
      <span className="text-[14px] text-admin-ink-soft">En la ventana de imprimir, elige «Guardar como PDF».</span>
      <button type="button" onClick={() => window.print()} className="rounded-full bg-admin-ink px-5 py-2.5 text-[15px] font-medium text-white hover:bg-pink-deep">Guardar PDF</button>
    </div>
  );
}
