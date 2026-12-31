/** Shown while a piece has no photo yet: a ball of yarn on the shop's pink. */
export function ImagePlaceholder({ label, className = "" }: { label: string; className?: string; tone?: "warm" | "gray" }) {
  return (
    <div role="img" aria-label={`${label}: foto pendiente`} className={`flex flex-col items-center justify-center gap-1 bg-cream p-3 text-center text-[12.5px] text-ink/65 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- small static picture */}
      <img src="/lana/ovillo.webp" alt="" className="w-1/2 max-w-[150px]" loading="lazy" />
      Foto en camino
    </div>
  );
}
