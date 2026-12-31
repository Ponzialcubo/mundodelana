/**
 * The arithmetic of a round: how to get from the stitches of one round to those of the next.
 * Kept apart so it can be checked: what a round uses and makes must always add up.
 */

/** «(before pb, 1 aum|dism, after pb) × times» */
export type Group = { times: number; before: number; op: "aum" | "dism" | null; after: number };

/** Stitches of the last round a group uses, and the ones it leaves. */
export const uses = (g: Group) => g.times * (g.before + g.after + (g.op === "dism" ? 2 : g.op === "aum" ? 1 : 0));
export const makes = (g: Group) => g.times * (g.before + g.after + (g.op === "aum" ? 2 : g.op === "dism" ? 1 : 0));

/**
 * From a to b stitches, spread evenly. `shift` puts the increases halfway between those of the
 * round before, so the piece comes out round and not with corners.
 */
export function change(a: number, b: number, shift = false): Group[] {
  if (a === b) return [{ times: 1, before: a, op: null, after: 0 }];
  const op = b > a ? "aum" : "dism";
  const k = Math.abs(b - a);
  const plain = a - k * (op === "aum" ? 1 : 2);
  if (plain < 0) throw new Error(`No se puede pasar de ${a} a ${b} puntos en una vuelta`);
  const m = Math.floor(plain / k);
  const extra = plain % k;
  const split = (n: number) => (shift && n > 1 && !extra ? { before: Math.floor(n / 2), after: n - Math.floor(n / 2) } : { before: n, after: 0 });
  return [
    ...(extra ? [{ times: extra, op, ...split(m + 1) } as Group] : []),
    { times: k - extra, op, ...split(m) } as Group,
  ];
}

const WORD = { aum: "aum", dism: "dism" };
export function say(groups: Group[]): string {
  return groups.map((g) => {
    if (!g.op) return "1 pb en cada punto";
    const inner = [g.before && `${g.before} pb`, `1 ${WORD[g.op]}`, g.after && `${g.after} pb`].filter(Boolean).join(", ");
    if (!g.before && !g.after) return groups.length === 1 ? `${g.times} ${WORD[g.op]}` : `(${inner}) × ${g.times}`;
    return g.times === 1 ? inner : `(${inner}) × ${g.times}`;
  }).join(", ");
}

/**
 * Stitch counts a crocheter can follow, from the ideal ones: multiples of 6 (or 3 in small parts),
 * never growing or shrinking by more than 6 a round.
 */
export function tidy(raw: number[], closedStart: boolean, closedEnd: boolean): number[] {
  const max = Math.max(...raw);
  if (max < 8.5) {
    const n = Math.min(8, Math.max(4, Math.round(max)));
    return raw.map(() => n);
  }
  const small = max < 14.5;
  // Slow slopes (a tail, a pointed ear) go up by 3; the rest by 6.
  const n = raw.map((r, i) => {
    const slope = Math.abs((raw[Math.min(raw.length - 1, i + 1)] - raw[Math.max(0, i - 1)]) / 2);
    const q = small || (r < 17 && slope < 3.6) ? 3 : 6;
    return Math.max(6, Math.round(r / q) * q);
  });
  if (closedStart) n[0] = 6;
  // One round up and straight back down (or the other way) is only noise of the rounding.
  for (let i = 1; i < n.length - 1; i++) if (n[i - 1] === n[i + 1]) n[i] = n[i - 1];
  for (let i = 1; i < n.length; i++) n[i] = Math.min(n[i - 1] + 6, n[i], n[i - 1] * 2);
  // From the end backwards, so it can always be closed.
  if (closedEnd) n[n.length - 1] = Math.min(n[n.length - 1], 12);
  for (let i = n.length - 2; i >= 0; i--) n[i] = Math.min(n[i], n[i + 1] + 6, n[i + 1] * 2);
  // From 9, 15 or 21, a step of 3 leads back to the multiples of 6.
  for (let i = 1; i < n.length; i++) {
    const d = n[i] - n[i - 1];
    const step = n[i - 1] % 6 ? 3 : 6;
    if (Math.abs(d) > step) n[i] = n[i - 1] + Math.sign(d) * step;
  }
  return n;
}
