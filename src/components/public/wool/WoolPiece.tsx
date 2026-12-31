"use client";

import { useEffect, useRef, useState } from "react";
import type { WoolScene } from "./scene";
import { YARNS, type PieceKey } from "@/lib/wool/colors";

type Props = {
  piece: PieceKey;
  main?: string;
  accent?: string;
  /** Knit it stitch by stitch when it appears. */
  intro?: boolean;
  spin?: boolean;
  zoom?: number;
  /** 0-1: how much is worked, driven from outside. */
  progress?: number;
  className?: string;
};

/**
 * A crocheted piece in 3D. three.js loads only when the piece is about to be
 * seen; without WebGL, or while saving data, a still picture takes its place.
 */
export function WoolPiece({ piece, main = YARNS[0].hex, accent = YARNS[0].accent, intro = false, spin = false, zoom = 1, progress, className = "" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<WoolScene | null>(null);
  const latest = useRef({ main, accent, progress });
  useEffect(() => {
    latest.current = { main, accent, progress };
  });
  const [state, setState] = useState<"loading" | "live" | "still">("loading");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    const start = async () => {
      if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return setState("still");
      try {
        const { createWoolScene } = await import("./scene");
        if (cancelled) return;
        const { main, accent, progress } = latest.current;
        sceneRef.current = createWoolScene(canvas, {
          piece,
          colors: { main, accent },
          intro,
          spin,
          zoom,
          still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onReady: () => setState("live"),
        });
        if (progress !== undefined) sceneRef.current.setProgress(progress);
      } catch {
        if (!cancelled) setState("still");
      }
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        // After the first paint, so text and photos never wait for it.
        if ("requestIdleCallback" in window) window.requestIdleCallback(start, { timeout: 700 });
        else setTimeout(start, 120);
      },
      { rootMargin: "300px" },
    );
    io.observe(canvas);
    return () => {
      cancelled = true;
      io.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [piece, intro, spin, zoom]);

  useEffect(() => sceneRef.current?.setColors({ main, accent }), [main, accent]);
  useEffect(() => {
    if (progress !== undefined) sceneRef.current?.setProgress(progress);
  }, [progress]);

  return (
    <div aria-hidden="true" className={`relative ${className}`}>
      {state === "still" ? (
        // eslint-disable-next-line @next/next/no-img-element -- static fallback, already optimised
        <img src={`/lana/${piece}.webp`} alt="" className="absolute inset-0 h-full w-full object-contain" />
      ) : (
        <canvas ref={canvasRef} className={`absolute inset-0 h-full w-full cursor-grab touch-pan-y transition-opacity duration-500 ${state === "live" ? "opacity-100" : "opacity-0"}`} />
      )}
    </div>
  );
}
