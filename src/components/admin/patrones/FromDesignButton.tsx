"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Turns the design a customer made in the shop into a pattern, without asking the AI again. */
export function FromDesignButton({ designId }: { designId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function go() {
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("designId", designId);
    const r = await fetch("/api/admin/patrones", { method: "POST", body: form }).catch(() => null);
    const d = r && ((await r.json().catch(() => ({}))) as { pattern?: { id: string }; error?: string });
    if (d?.pattern) return router.push(`/admin/patrones/${d.pattern.id}`);
    setError(d?.error ?? "No se ha podido crear. Prueba otra vez.");
    setBusy(false);
  }
  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={go} disabled={busy} className="w-fit rounded-full bg-admin-ink px-5 py-2.5 text-sm font-medium text-white transition hover:bg-pink-deep disabled:opacity-60">{busy ? "Preparando…" : "Sacar el patrón"}</button>
      {error && <p role="alert" className="text-sm text-admin-danger">{error}</p>}
    </div>
  );
}
