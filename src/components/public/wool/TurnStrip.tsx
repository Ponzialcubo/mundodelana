"use client";

import { useRef, type RefObject } from "react";
import type { WoolHandle } from "./WoolPiece";

/**
 * A length of twisted yarn to slide sideways: it turns the 3D piece above, with
 * finger, mouse or arrow keys. `strip` moves with the piece when it turns by itself.
 */
export function TurnStrip({ target, strip, color, label }: { target: RefObject<WoolHandle | null>; strip: RefObject<HTMLDivElement | null>; color: string; label: string }) {
  const last = useRef<number | null>(null);
  return (
    <div
      ref={strip}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={360}
      aria-valuenow={0}
      onKeyDown={(e) => {
        const d = e.key === "ArrowRight" ? 0.3 : e.key === "ArrowLeft" ? -0.3 : 0;
        if (!d) return;
        e.preventDefault();
        target.current?.turnBy(d);
      }}
      onPointerDown={(e) => { last.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => {
        if (last.current === null) return;
        target.current?.turnBy((e.clientX - last.current) * 0.011);
        last.current = e.clientX;
      }}
      onPointerUp={() => { last.current = null; }}
      onPointerCancel={() => { last.current = null; }}
      className="group flex h-11 w-full max-w-[300px] cursor-ew-resize touch-pan-y items-center gap-2.5 rounded-full"
    >
      <svg viewBox="0 0 12 20" className="h-4 w-2.5 shrink-0 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 2 2 10l8 8" /></svg>
      <span
        className="yarn-strip h-3 flex-1 rounded-full"
        style={{ backgroundColor: color, backgroundPositionX: "var(--turn, 0px)" }}
      />
      <svg viewBox="0 0 12 20" className="h-4 w-2.5 shrink-0 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m2 2 8 8-8 8" /></svg>
    </div>
  );
}
