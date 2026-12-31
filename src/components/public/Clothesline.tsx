"use client";

import { Children, useEffect, useRef } from "react";

/**
 * Cards pegged on a line of yarn. They swing with the speed of the scroll (page
 * or sideways) and when the pointer brushes them, like clothes in the wind.
 */
export function Clothesline({ children, columns = "lg:grid-cols-5" }: { children: React.ReactNode; columns?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cards = [...root.querySelectorAll<HTMLElement>(".peg-card")].map((el, i) => ({ el, a: 0, v: 0, k: 46 + ((i * 17) % 23), kick: 0.7 + ((i * 7) % 5) / 8 }));
    let raf = 0;
    let last = 0;
    let shown = false;
    let y = window.scrollY;
    let x = root.scrollLeft;
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - (last || now - 16)) / 1000);
      last = now;
      let alive = false;
      for (const c of cards) {
        c.v += (-c.k * c.a - 2.6 * c.v) * dt;
        c.a = Math.max(-9, Math.min(9, c.a + c.v * dt));
        if (Math.abs(c.a) > 0.03 || Math.abs(c.v) > 0.3) alive = true;
        else c.a = c.v = 0;
        c.el.style.setProperty("--swing", `${c.a.toFixed(2)}deg`);
      }
      raf = alive ? requestAnimationFrame(tick) : 0;
      if (!alive) last = 0;
    };
    const go = () => { raf ||= requestAnimationFrame(tick); };
    const push = (force: number) => { if (!shown) return; cards.forEach((c) => { c.v += Math.max(-26, Math.min(26, force)) * c.kick; }); go(); };
    const onPage = () => { const d = window.scrollY - y; y = window.scrollY; push(d * 0.16); };
    const onSide = () => { const d = root.scrollLeft - x; x = root.scrollLeft; push(d * 0.4); };
    const offs = cards.map((c) => {
      const f = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; const r = c.el.getBoundingClientRect(); c.v += e.clientX < r.left + r.width / 2 ? -20 : 20; go(); };
      c.el.addEventListener("pointerenter", f);
      return () => c.el.removeEventListener("pointerenter", f);
    });
    const io = new IntersectionObserver(([e]) => { shown = e.isIntersecting; y = window.scrollY; });
    io.observe(root);
    window.addEventListener("scroll", onPage, { passive: true });
    root.addEventListener("scroll", onSide, { passive: true });
    return () => { cancelAnimationFrame(raf); io.disconnect(); offs.forEach((f) => f()); window.removeEventListener("scroll", onPage); root.removeEventListener("scroll", onSide); };
  }, []);

  return (
    <div ref={ref} className={`no-bar -mx-5 flex snap-x scroll-px-5 overflow-x-auto px-5 pb-6 md:-mx-8 md:scroll-px-8 md:px-8 lg:mx-0 lg:grid lg:overflow-visible lg:px-0 ${columns}`}>
      {Children.map(children, (child) => (
        <div className="relative w-[62vw] max-w-[250px] shrink-0 snap-start px-2 lg:w-auto lg:max-w-none">
          <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-6 w-full" aria-hidden="true">
            <path d="M0 5 Q50 21 100 5" fill="none" stroke="#A63A73" strokeOpacity=".3" strokeWidth="6" vectorEffect="non-scaling-stroke" />
            <path d="M0 5 Q50 21 100 5" fill="none" stroke="#F5A0C4" strokeWidth="4" vectorEffect="non-scaling-stroke" />
            <path d="M0 5 Q50 21 100 5" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="4" strokeDasharray="2 5" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="peg-card relative pt-[18px]">
            {[24, 76].map((left) => (
              <span key={left} aria-hidden="true" className="absolute top-[3px] z-10 h-7 w-[9px] -translate-x-1/2 rounded-[3px] bg-[#D9A971] shadow-[inset_-2px_0_0_rgba(59,36,56,.16),0_2px_3px_rgba(59,36,56,.2)]" style={{ left: `${left}%` }}>
                <span className="absolute inset-x-0 top-[10px] h-[2.5px] bg-[#8C7A86]" />
              </span>
            ))}
            {child}
          </div>
        </div>
      ))}
    </div>
  );
}
