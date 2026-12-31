"use client";

import { YARNS } from "@/lib/wool/colors";

/** Little balls of yarn to choose the colour of a 3D piece. */
export function YarnPicker({ value, onChange, label }: { value: string; onChange: (key: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center justify-center md:gap-2">
      {YARNS.map((y) => {
        const on = y.key === value;
        return (
          <button key={y.key} type="button" role="radio" aria-checked={on} aria-label={y.name} title={y.name} onClick={() => onChange(y.key)} className="flex h-11 w-10 items-center justify-center rounded-full">
            <span className={`block h-8 w-8 rounded-full transition duration-200 ${on ? "scale-110 ring-2 ring-ink ring-offset-2" : "hover:scale-110"}`}>
              <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
                <circle cx="16" cy="16" r="16" fill={y.hex} />
                <path d="M3 12c8 1 17 6 21 17M8 5c8 3 17 10 20 19M16 1c6 3 12 9 15 15M1 20c5 1 11 5 14 11" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
          </button>
        );
      })}
    </div>
  );
}
