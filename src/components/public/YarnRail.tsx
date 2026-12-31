"use client";

import { Children, useEffect, useRef } from "react";

/**
 * A row to scroll sideways: finger, trackpad, or grabbing it with the mouse.
 * Under it, a ball of yarn rolls along leaving its thread behind; it can be dragged too.
 */
export function YarnRail({ children, label, color = "#F5A0C4" }: { children: React.ReactNode; label: string; color?: string }) {
  const rail = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean; speed: number } | null>(null);
  const glide = useRef(0);

  useEffect(() => {
    const el = rail.current;
    const bar = line.current;
    if (!el || !bar) return;
    const place = () => {
      const max = el.scrollWidth - el.clientWidth;
      const t = max > 0 ? el.scrollLeft / max : 0;
      const run = bar.clientWidth - 40;
      bar.style.setProperty("--x", `${(t * run).toFixed(1)}px`);
      bar.style.setProperty("--roll", `${((t * run) / 20).toFixed(3)}rad`);
      bar.style.visibility = max > 4 ? "visible" : "hidden";
    };
    place();
    el.addEventListener("scroll", place, { passive: true });
    const ro = new ResizeObserver(place);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", place); ro.disconnect(); cancelAnimationFrame(glide.current); };
  }, []);

  function release() {
    const d = drag.current;
    const el = rail.current;
    if (!d || !el) return;
    let v = d.speed;
    const slide = () => {
      if (Math.abs(v) < 0.4) { el.style.scrollSnapType = ""; return; }
      el.scrollLeft -= v;
      v *= 0.94;
      glide.current = requestAnimationFrame(slide);
    };
    slide();
    // The click that ends a drag must not open the product under it.
    setTimeout(() => { drag.current = null; }, 0);
  }

  const toBar = (clientX: number) => {
    const el = rail.current!;
    const r = line.current!.getBoundingClientRect();
    el.scrollLeft = Math.max(0, Math.min(1, (clientX - r.left - 20) / (r.width - 40))) * (el.scrollWidth - el.clientWidth);
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={rail}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="no-bar -mx-5 flex cursor-grab snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 active:cursor-grabbing md:-mx-8 md:scroll-px-8 md:gap-5 md:px-8"
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0) return;
          cancelAnimationFrame(glide.current);
          drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false, speed: 0 };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || e.buttons === 0) return;
          const dx = e.clientX - d.x;
          if (!d.moved && Math.abs(dx) < 6) return;
          if (!d.moved) { d.moved = true; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.style.scrollSnapType = "none"; }
          d.speed = e.movementX;
          e.currentTarget.scrollLeft = d.left - dx;
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onClickCapture={(e) => { if (drag.current?.moved) { e.preventDefault(); e.stopPropagation(); } }}
      >
        {Children.map(children, (c) => <div className="w-[44vw] max-w-[230px] shrink-0 snap-start md:w-[250px] md:max-w-none lg:w-[272px]">{c}</div>)}
      </div>
      <div
        ref={line}
        aria-hidden="true"
        className="relative h-12 cursor-ew-resize touch-pan-y"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); rail.current!.style.scrollSnapType = "none"; toBar(e.clientX); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) toBar(e.clientX); }}
        onPointerUp={() => { rail.current!.style.scrollSnapType = ""; }}
      >
        <span className="absolute inset-x-0 top-[37px] border-t-2 border-dashed border-ink/15" />
        <span className="yarn-strip absolute left-0 top-[35px] h-[5px] rounded-full" style={{ backgroundColor: color, width: "calc(var(--x, 0px) + 20px)" }} />
        <svg viewBox="0 0 40 40" className="absolute left-0 top-0 h-10 w-10 drop-shadow-[0_3px_4px_rgba(59,36,56,.22)]" style={{ transform: "translateX(var(--x, 0px)) rotate(var(--roll, 0rad))" }}>
          <circle cx="20" cy="20" r="19" fill={color} />
          <path d="M3 16c10 1 22 8 27 21M9 6c10 4 22 13 26 24M20 1c8 4 16 12 19 20M1 25c7 1 14 6 18 14M37 12C27 10 12 14 5 27M31 5C21 6 9 12 3 21" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}
