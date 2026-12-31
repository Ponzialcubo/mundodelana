"use client";

import { defaultOptions, HEIGHT, YARN_PRESETS, type PatternOptions, type YarnKey } from "@/lib/patterns/gauge";

/** A height each yarn looks good at. */
const USUAL: Record<YarnKey, number> = { fino: 13, medio: 18, gordo: 24, chenilla: 32 };
const input = "w-full rounded-xl border border-admin-ink/20 bg-white px-3 py-2.5 text-[16px] outline-none focus:border-admin-ink";

/** Size, yarn and tension. Everything in the pattern hangs from these. */
export function YarnFields({ value: o, onChange }: { value: PatternOptions; onChange: (o: PatternOptions) => void }) {
  const number = (key: "hook" | "st" | "rows", label: string, step: number) => (
    <label className="flex flex-col gap-1 text-[13.5px] text-admin-ink-soft">
      {label}
      <input type="number" inputMode="decimal" step={step} min={0.5} defaultValue={o[key]} key={`${o.yarn}-${key}`} onBlur={(e) => { const n = Number(e.target.value); if (n > 0 && n !== o[key]) onChange({ ...o, [key]: n }); }} className={input} />
    </label>
  );
  return (
    <div className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-2 text-[15px] font-semibold">Hilo</legend>
        <div className="grid grid-cols-2 gap-2">
          {YARN_PRESETS.map((y) => (
            <label key={y.key} className={`flex cursor-pointer flex-col rounded-xl border px-3.5 py-2.5 transition has-focus-visible:outline-2 has-focus-visible:outline-pink-deep ${o.yarn === y.key ? "border-pink-deep bg-admin-accent-soft" : "border-admin-ink/15 bg-white hover:border-admin-ink/40"}`}>
              <input type="radio" name="yarn" checked={o.yarn === y.key} onChange={() => onChange(defaultOptions(USUAL[y.key], y.key))} className="sr-only" />
              <span className="text-[15px] font-medium">{y.name}</span>
              <span className="text-[13px] text-admin-ink-soft">{y.detail}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1.5">
        <span className="flex items-baseline justify-between text-[15px] font-semibold">Altura <span className="tabular-nums">{String(o.heightCm).replace(".", ",")} cm</span></span>
        <input type="range" min={HEIGHT.min} max={HEIGHT.max} step={1} value={o.heightCm} onChange={(e) => onChange({ ...o, heightCm: Number(e.target.value) })} className="h-8 w-full accent-[#A63A73]" />
      </label>
      <details>
        <summary className="cursor-pointer py-1 text-[14.5px] font-medium text-admin-link">Ajustar a mi tensión</summary>
        <p className="mb-3 mt-1 text-[13.5px] text-admin-ink-soft">Teje un cuadradito en punto bajo y cuenta cuántos puntos y vueltas te salen en 5 cm.</p>
        <div className="grid grid-cols-3 gap-2">
          {number("hook", "Ganchillo (mm)", 0.25)}
          {number("st", "Puntos en 5 cm", 0.5)}
          {number("rows", "Vueltas en 5 cm", 0.5)}
        </div>
      </details>
    </div>
  );
}
