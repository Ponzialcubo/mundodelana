"use client";

import { useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore, type Ref } from "react";
import type { WoolScene } from "./scene";
import { YARNS, type PieceKey } from "@/lib/wool/colors";
import type { Design } from "@/lib/wool/design";
import type { WorkedFor } from "@/lib/wool/design-recipe";
import { posterFor } from "@/lib/wool/posters";

export type WoolHandle = { knit: () => void; turnBy: (radians: number) => void; picture: () => string | null };

type Props = {
  piece: PieceKey;
  /** A piece written by the agent, with the picture taken of it last time. */
  design?: Design;
  /** Rounds of its pattern. Give the piece another key when they change. */
  worked?: WorkedFor;
  picture?: string | null;
  onLive?: () => void;
  main?: string;
  accent?: string;
  spin?: boolean;
  zoom?: number;
  /** 0-1: how much is worked, driven from outside. */
  progress?: number;
  /** Without `progress`: it is knitted as it scrolls into view and comes undone as it leaves by the top. */
  scroll?: boolean;
  /** Balls of yarn that take back what comes undone. */
  ball?: "side" | "center";
  /** In the first screen: its picture is part of the page and loads first. */
  priority?: boolean;
  /** Width it takes on the page, to pick the lightest picture that fits. */
  sizes?: string;
  onFrame?: (stitches: number, turn: number) => void;
  /** Work it from the first stitch as soon as it shows. */
  knitOnShow?: boolean;
  handle?: Ref<WoolHandle>;
  className?: string;
};

const WAKE = ["pointermove", "pointerdown", "touchstart", "wheel", "scroll", "keydown"] as const;
let awake: Promise<void> | null = null;
/** Resolves with the visitor's first move. Until then the picture is enough and the page stays light. */
function firstMove() {
  awake ??= new Promise((resolve) => {
    const go = () => { WAKE.forEach((e) => window.removeEventListener(e, go)); resolve(); };
    WAKE.forEach((e) => window.addEventListener(e, go, { passive: true }));
    // Reloaded or restored halfway down the page.
    if (window.scrollY > 40) go();
  });
  return awake;
}

const QUIET = "(prefers-reduced-motion: reduce)";
const onQuiet = (f: () => void) => { const m = window.matchMedia(QUIET); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };
const useQuiet = () => useSyncExternalStore(onQuiet, () => window.matchMedia(QUIET).matches, () => false);

/** How much of a piece is worked for its place on the screen. */
function progressAt(el: Element) {
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  const top = r.top + window.scrollY;
  // What is already on the first screen starts finished; the rest is worked on its way up.
  const enter = top < vh * 0.9 ? 1 : (vh * 0.98 - r.top) / Math.min(vh * 0.55, r.height + 160);
  const leave = 1 - (70 - r.top) / (r.height * 0.85);
  return Math.round(Math.max(0, Math.min(1, enter, leave)) * 300) / 300;
}

/**
 * A crocheted piece in 3D. A picture of it is on screen from the start; three.js
 * comes with the visitor's first move and only when the piece is near. Without
 * WebGL, saving data or with reduced motion, the picture stays.
 */
export function WoolPiece({ piece, design, worked, picture, onLive, main = YARNS[0].hex, accent = YARNS[0].accent, spin = false, zoom = 1, progress, scroll = false, ball, priority = false, sizes = "320px", onFrame, knitOnShow = false, handle, className = "" }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<WoolScene | null>(null);
  const shown = useRef<Design | undefined>(undefined);
  const latest = useRef({ main, accent, progress, onFrame, knitOnShow, design, worked, onLive });
  useEffect(() => {
    latest.current = { main, accent, progress, onFrame, knitOnShow, design, worked, onLive };
  });
  const [state, setState] = useState<"waiting" | "live" | "still">("waiting");
  const poster = design ? null : posterFor(piece, main, accent, zoom);
  const hasPoster = Boolean(design ? picture : poster);
  // Nothing moves for whoever asked for it: the picture is all there is, unless they pick another colour.
  const quiet = useQuiet();
  const pictureOnly = quiet && hasPoster && !design;
  useImperativeHandle(handle, () => ({ knit: () => sceneRef.current?.knit(), turnBy: (r) => sceneRef.current?.turnBy(r), picture: () => sceneRef.current?.picture() ?? null }), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || pictureOnly) return;
    const still = quiet;
    let cancelled = false;
    const start = async () => {
      if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return setState("still");
      try {
        const { createWoolScene } = await import("./scene");
        if (cancelled) return;
        const { main, accent, progress } = latest.current;
        sceneRef.current = createWoolScene(canvas, {
          piece,
          design: latest.current.design,
          worked: latest.current.worked,
          colors: { main, accent },
          spin,
          zoom,
          ball,
          still,
          start: still ? 1 : progress ?? (scroll ? progressAt(canvas) : 1),
          onReady: () => setState("live"),
          onFrame: (n, turn) => latest.current.onFrame?.(n, turn),
        });
        shown.current = latest.current.design;
        if (latest.current.knitOnShow) sceneRef.current.knit();
        latest.current.onLive?.();
      } catch {
        if (!cancelled) setState("still");
      }
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        void firstMove().then(() => { if (!cancelled) void start(); });
      },
      { rootMargin: "500px" },
    );
    io.observe(canvas);
    return () => {
      cancelled = true;
      io.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [piece, spin, zoom, ball, scroll, quiet, pictureOnly]);

  useEffect(() => sceneRef.current?.setColors({ main, accent }), [main, accent]);
  useEffect(() => {
    if (!design || !sceneRef.current || shown.current === design) return;
    shown.current = design;
    sceneRef.current.setDesign(design);
  }, [design]);
  useEffect(() => {
    if (progress !== undefined) sceneRef.current?.setProgress(progress);
  }, [progress]);

  useEffect(() => {
    const el = hostRef.current;
    if (!scroll || !el || quiet) return;
    let raf = 0;
    const measure = () => { raf = 0; sceneRef.current?.setProgress(progressAt(el)); };
    const onScroll = () => { raf ||= requestAnimationFrame(measure); };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, [scroll, quiet]);

  // Pieces further down are knitted in front of the visitor: a finished picture first would give the end away.
  const showPoster = pictureOnly || state === "still" || (state === "waiting" && (priority || !scroll) && hasPoster);

  return (
    <div ref={hostRef} aria-hidden="true" className={`relative ${className}`}>
      {showPoster && (
        // eslint-disable-next-line @next/next/no-img-element -- ready-made sizes, nothing to optimise
        <img
          src={design ? picture ?? "/lana/ovillo.webp" : poster ? `${poster}-640.webp` : `/lana/${piece}.webp`}
          srcSet={poster ? `${poster}-240.webp 240w, ${poster}-448.webp 448w, ${poster}-640.webp 640w` : undefined}
          sizes={sizes}
          alt=""
          fetchPriority={priority ? "high" : undefined}
          loading={priority ? undefined : "lazy"}
          decoding="async"
          className="absolute inset-0 h-full w-full object-contain"
        />
      )}
      {state !== "still" && !pictureOnly && <canvas ref={canvasRef} className={`absolute inset-0 h-full w-full cursor-grab touch-pan-y ${state === "live" ? "" : "opacity-0"}`} />}
    </div>
  );
}
