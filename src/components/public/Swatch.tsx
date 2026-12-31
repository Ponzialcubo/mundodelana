/** A little ball of yarn of one colour. */
export function Swatch({ hex, on = false, small = false }: { hex: string; on?: boolean; small?: boolean }) {
  return (
    <span className={`block rounded-full transition duration-200 ${small ? "h-6 w-6 ring-2 ring-white" : `h-8 w-8 ${on ? "scale-110 ring-2 ring-ink ring-offset-2" : "ring-1 ring-ink/15 hover:scale-110"}`}`}>
      <svg viewBox="0 0 32 32" className="h-full w-full" aria-hidden="true">
        <circle cx="16" cy="16" r="16" fill={hex} />
        <path d="M3 12c8 1 17 6 21 17M8 5c8 3 17 10 20 19M16 1c6 3 12 9 15 15M1 20c5 1 11 5 14 11" fill="none" stroke={hex === "#FFFFFF" || hex === "#EFE3CD" ? "#3B2438" : "#fff"} strokeOpacity={hex === "#FFFFFF" || hex === "#EFE3CD" ? ".22" : ".45"} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </span>
  );
}
