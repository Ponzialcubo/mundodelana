"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DesignView } from "@/lib/designs";

const KEY = "md_diseno";
const store = {
  get: (k: string) => { try { return sessionStorage.getItem(k) ?? ""; } catch { return ""; } },
  set: (k: string, v: string) => { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch {} },
};

/** A design made by the server's agent: asking for it, waiting, changing it and keeping it. */
export function useDesign(active: boolean, account: boolean) {
  const [design, setDesign] = useState<DesignView | null>(null);
  /** Versions before this one, to go back. */
  const [before, setBefore] = useState<DesignView[]>([]);
  const [signedIn, setSignedIn] = useState(account);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [needsAccount, setNeedsAccount] = useState(false);
  const [sending, setSending] = useState(false);
  /** Just made: it is knitted in front of the visitor. */
  const [fresh, setFresh] = useState(false);
  const asked = useRef(false);

  // What was on screen before signing in or leaving.
  useEffect(() => {
    if (!active || asked.current) return;
    asked.current = true;
    const wanted = new URLSearchParams(window.location.search).get("diseno") ?? store.get(KEY);
    fetch(`/api/disenos${wanted && wanted !== "nuevo" ? `?id=${encodeURIComponent(wanted)}` : ""}`)
      .then((r) => r.json())
      .then((d: { signedIn: boolean; design: DesignView | null }) => {
        setSignedIn(d.signedIn);
        if (d.design && wanted !== "nuevo" && d.design.state !== "FALLO") setDesign(d.design);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [active]);

  useEffect(() => { if (ready) store.set(KEY, design?.id ?? ""); }, [design?.id, ready]);

  const id = design?.id;
  const making = design?.state === "GENERANDO";
  useEffect(() => {
    if (!id || !making) return;
    let timer = 0;
    let stop = false;
    let misses = 0;
    const ask = async () => {
      try {
        const r = await fetch(`/api/disenos/${id}`);
        if (stop) return;
        const { design: d } = (await r.json()) as { design?: DesignView };
        if (r.status === 404) misses = 99;
        if (d && d.state !== "GENERANDO") {
          if (d.state === "LISTO") { setFresh(true); setDesign(d); }
          else {
            setError(d.error ?? "No me ha salido el diseño. Prueba otra vez.");
            setBefore((b) => { setDesign(b[b.length - 1] ?? null); return b.slice(0, -1); });
          }
          return;
        }
        if (d) { misses = 0; setDesign(d); }
      } catch { misses++; }
      if (stop) return;
      if (misses > 20) { setError("Se ha perdido la conexión. Vuelve a probar en un momento."); setDesign(null); return; }
      timer = window.setTimeout(ask, 2500);
    };
    timer = window.setTimeout(ask, 2500);
    return () => { stop = true; clearTimeout(timer); };
  }, [id, making]);

  const make = useCallback(async (text: string, photo: File | null, base?: DesignView) => {
    setSending(true);
    setError("");
    setNeedsAccount(false);
    const form = new FormData();
    form.set("text", text);
    if (photo) form.set("photo", photo);
    if (base) form.set("baseId", base.id);
    try {
      const r = await fetch("/api/disenos", { method: "POST", body: form });
      const d = (await r.json().catch(() => ({}))) as { design?: DesignView; error?: string; needsAccount?: boolean };
      if (d.design) {
        if (base) setBefore((b) => [...b, base]);
        else setBefore([]);
        setDesign(d.design);
        return true;
      }
      if (d.needsAccount) setNeedsAccount(true);
      else setError(d.error ?? "Algo ha fallado. Prueba otra vez.");
    } catch {
      setError("Parece que no hay conexión. Prueba otra vez.");
    } finally {
      setSending(false);
    }
    return false;
  }, []);

  const patch = useCallback(async (target: DesignView, body: { data?: unknown; image?: string; saved?: boolean }) => {
    const r = await fetch(`/api/disenos/${target.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const d = r && ((await r.json().catch(() => ({}))) as { design?: DesignView; needsAccount?: boolean });
    if (d?.needsAccount) setNeedsAccount(true);
    // Only what the server decides: the piece on screen may have changed meanwhile.
    if (d?.design) { const { image, saved } = d.design; setDesign((now) => (now?.id === target.id ? { ...now, image, saved } : now)); }
    return Boolean(d?.design);
  }, []);

  const goBack = () => { setFresh(false); setDesign(before[before.length - 1] ?? null); setBefore(before.slice(0, -1)); };
  const startOver = () => { if (!signedIn) return setNeedsAccount(true); setDesign(null); setBefore([]); setFresh(false); setError(""); };

  return { design, setDesign, before, signedIn, ready, error, needsAccount, setNeedsAccount, sending, making, fresh, make, patch, goBack, startOver };
}
export type DesignApi = ReturnType<typeof useDesign>;
export const studioMemory = store;
