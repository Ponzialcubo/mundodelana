import { abbreviations, type Pattern, type PatternPart } from "@/lib/patterns/pattern";
import { YARN_PRESETS, type PatternOptions } from "@/lib/patterns/gauge";

/** The written pattern. The same on screen and on paper. */

const es = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const Dot = ({ hex, big = false }: { hex: string; big?: boolean }) => <span aria-hidden="true" className={`inline-block shrink-0 rounded-full ring-1 ring-admin-ink/20 [print-color-adjust:exact] ${big ? "h-5 w-5" : "h-3 w-3"}`} style={{ background: hex }} />;

export function Facts({ pattern: p, options: o }: { pattern: Pattern; options: PatternOptions }) {
  const facts: [string, string][] = [["Altura", `${es(o.heightCm)} cm`], ["Ancho", `${es(p.widthCm)} cm`], ["Dificultad", p.level], ["Piezas", String(p.pieces)], ["Puntos", p.stitches.toLocaleString("es-ES", { useGrouping: "always" })], ["Tiempo aprox.", `${es(p.hours)} h`]];
  return (
    <dl className="grid grid-cols-3 gap-x-4 gap-y-4 min-[1400px]:grid-cols-6 print:grid-cols-6">
      {facts.map(([k, v]) => <div key={k} className="flex flex-col"><dt className="text-[13px] text-admin-ink-soft">{k}</dt><dd className="text-[17px] font-semibold tabular-nums">{v}</dd></div>)}
    </dl>
  );
}

export function Materials({ pattern: p, options: o }: { pattern: Pattern; options: PatternOptions }) {
  const yarn = YARN_PRESETS.find((y) => y.key === o.yarn)!;
  return (
    <div className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
      <div className="flex flex-col gap-2.5">
        <h3 className="text-[15px] font-semibold">{yarn.name} <span className="font-normal text-admin-ink-soft">({yarn.detail})</span></h3>
        <ul className="flex flex-col gap-1.5">
          {p.materials.yarn.map((y) => <li key={y.hex} className="flex items-center gap-2.5 text-[15px]"><Dot hex={y.hex} big /><span className="flex-1">{y.name}</span><span className="tabular-nums text-admin-ink-soft">{y.grams} g · {y.metres} m</span></li>)}
        </ul>
      </div>
      <div className="flex flex-col gap-2.5">
        <h3 className="text-[15px] font-semibold">Además</h3>
        <ul className="flex flex-col gap-1.5 text-[15px]">{p.materials.other.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="text-[14px] text-admin-ink-soft">Muestra: {es(o.st)} puntos bajos y {es(o.rows)} vueltas en 5 cm.</p>
      </div>
    </div>
  );
}

export function Abbreviations({ pattern }: { pattern: Pattern }) {
  return (
    <dl className="grid gap-x-8 gap-y-1.5 text-[14.5px] sm:grid-cols-2 print:grid-cols-2">
      {abbreviations(pattern).map(([a, b]) => <div key={a} className="flex gap-3"><dt className="w-16 shrink-0 font-semibold">{a}</dt><dd>{b}</dd></div>)}
    </dl>
  );
}

/** Its silhouette, a line per round, from the first (top) to the last. */
function Outline({ part }: { part: PatternPart }) {
  if (part.outline.length < 3) return null;
  const max = Math.max(...part.outline.map((r) => r.n));
  const h = 3;
  // Seen from the side a round is as wide as its stitches divided by pi.
  const W = Math.max(24, (max / Math.PI) * h);
  const H = part.outline.length * h;
  return (
    <svg viewBox={`-1 -1 ${W + 2} ${H + 2}`} aria-hidden="true" className="max-h-28 w-20 shrink-0 self-start [print-color-adjust:exact]">
      {part.outline.map((r, i) => { const w = (r.n / Math.PI) * h; return <rect key={i} x={(W - w) / 2} y={i * h} width={w} height={h * 0.86} rx={h * 0.4} fill={r.color} stroke="#2A1B2E" strokeOpacity=".28" strokeWidth=".35" />; })}
    </svg>
  );
}

function PartBody({ part, names }: { part: PatternPart; names: Record<string, string> }) {
  const several = part.steps.some((s) => s.color && s.color !== part.steps[0].color);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1 text-[14.5px] text-admin-ink-soft">
          <p>{part.start}. Mide unos {es(part.high)} × {es(part.wide)} cm.</p>
          <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">{part.colors.map((c) => <span key={c} className="inline-flex items-center gap-1.5 text-admin-ink"><Dot hex={c} />{names[c]}</span>)}</p>
        </div>
        <Outline part={part} />
      </div>
      <ol className="flex flex-col">
        {part.steps.map((s, i) => (
          <li key={i} className="flex items-baseline gap-3 border-t border-admin-ink/8 py-2 text-[15.5px] break-inside-avoid print:py-[3px] print:text-[12.5px]">
            {s.label ? <span className="w-[74px] shrink-0 font-semibold tabular-nums print:w-[62px]">{s.label}</span> : null}
            {several && s.color && s.label && <Dot hex={s.color} />}
            <span className="flex-1">{s.text}{(s.times ?? 1) > 1 && <span className="text-admin-ink-soft"> ({s.times} vueltas)</span>}</span>
            {s.n && <span className="shrink-0 font-semibold tabular-nums">[{s.n}]</span>}
          </li>
        ))}
      </ol>
      <ul className="flex flex-col gap-1 rounded-xl bg-admin-surface-soft px-4 py-3 text-[14.5px] print:bg-transparent print:px-0 print:py-0 print:text-[12.5px]">{part.finish.map((f) => <li key={f}>{f}</li>)}</ul>
    </div>
  );
}

const Title = ({ part }: { part: PatternPart }) => <>{part.name}{part.count > 1 && <span className="ml-2 rounded-full bg-admin-accent-soft px-2.5 py-0.5 text-[13.5px] font-semibold text-pink-deep [print-color-adjust:exact]">haz {part.count}</span>}</>;

export function Parts({ pattern: p, paper = false }: { pattern: Pattern; paper?: boolean }) {
  if (paper) return <div className="columns-1 gap-8 sm:columns-2 print:columns-2">{p.parts.map((x) => <section key={x.id} className="mb-6 flex flex-col gap-2"><h3 className="text-[17px] font-semibold break-after-avoid"><Title part={x} /></h3><PartBody part={x} names={p.names} /></section>)}</div>;
  return (
    <div className="flex flex-col gap-2.5">
      {p.parts.map((x, i) => (
        <details key={x.id} open={i === 0} className="group rounded-2xl border border-admin-ink/10 bg-white">
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 md:px-5 [&::-webkit-details-marker]:hidden">
            <span className="flex -space-x-1.5">{x.colors.slice(0, 3).map((c) => <Dot key={c} hex={c} big />)}</span>
            <span className="flex-1 text-[16.5px] font-semibold"><Title part={x} /></span>
            <span className="text-[13.5px] tabular-nums text-admin-ink-soft">{x.stitches} puntos</span>
            <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0 transition group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </summary>
          <div className="px-4 pb-4 md:px-5 md:pb-5"><PartBody part={x} names={p.names} /></div>
        </details>
      ))}
    </div>
  );
}

export function Assembly({ pattern: p, tips }: { pattern: Pattern; tips: string[] }) {
  return (
    <div className="flex flex-col gap-6 text-[15.5px] leading-relaxed print:text-[13px]">
      {p.face.length > 0 && <div><h3 className="mb-2 text-[16px] font-semibold">Cara y detalles</h3><ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-pink-deep">{p.face.map((x) => <li key={x} className="break-inside-avoid">{x}</li>)}</ul></div>}
      <div><h3 className="mb-2 text-[16px] font-semibold">Coser las piezas</h3><ol className="flex list-decimal flex-col gap-1.5 pl-6 marker:font-semibold marker:text-pink-deep">{p.assembly.map((x) => <li key={x} className="break-inside-avoid">{x}</li>)}</ol></div>
      {tips.length > 0 && <div><h3 className="mb-2 text-[16px] font-semibold">Consejos para esta pieza</h3><ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-pink-deep">{tips.map((x) => <li key={x} className="break-inside-avoid">{x}</li>)}</ul></div>}
    </div>
  );
}
