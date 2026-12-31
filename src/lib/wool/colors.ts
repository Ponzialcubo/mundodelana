/** Yarn shades offered in the 3D pieces. Client and server safe. */
export type Yarn = { key: string; name: string; hex: string; accent: string };

export const YARNS: Yarn[] = [
  { key: "rosa", name: "Rosa", hex: "#F5A0C4", accent: "#B47FE6" },
  { key: "lila", name: "Lila", hex: "#C79BEB", accent: "#F7B3CF" },
  { key: "mostaza", name: "Mostaza", hex: "#EFB040", accent: "#F6DDA6" },
  { key: "menta", name: "Menta", hex: "#8CCDB4", accent: "#F3EDE0" },
  { key: "cielo", name: "Cielo", hex: "#86B8E6", accent: "#F4F1EA" },
  { key: "coral", name: "Coral", hex: "#F07F6B", accent: "#FBD3BE" },
];

export type PieceKey = "globo" | "osito" | "conejo" | "flor" | "corazon" | "estrella" | "calabaza" | "arbol" | "donut" | "ovillo";

/** Sea and meadow of the globe: also the two balls it comes undone into. */
export const WORLD = { main: "#4FA3DB", accent: "#8CC47A" };

/** The piece that represents each block of the shop. */
export const SEGMENT_PIECE: Record<string, PieceKey> = {
  munecos: "osito",
  bebe: "conejo",
  complementos: "donut",
  hogar: "flor",
  regalos: "estrella",
};

/** The piece of a special date, guessed from its address. */
export function campaignPiece(slug: string): PieceKey {
  if (/navidad|reyes/.test(slug)) return "arbol";
  if (/halloween|samain|temporada/.test(slug)) return "calabaza";
  if (/madre/.test(slug)) return "flor";
  if (/valentin/.test(slug)) return "corazon";
  if (/padre/.test(slug)) return "osito";
  return "estrella";
}

/** Piece and yarn used in the header of each shop block. */
export const SEGMENT_LOOK: Record<string, { piece: PieceKey; main: string; accent: string }> = {
  munecos: { piece: "osito", main: "#F5A0C4", accent: "#B47FE6" },
  bebe: { piece: "conejo", main: "#8CCDB4", accent: "#F3EDE0" },
  complementos: { piece: "donut", main: "#C79BEB", accent: "#F7B3CF" },
  hogar: { piece: "flor", main: "#F07F6B", accent: "#86B8E6" },
  regalos: { piece: "estrella", main: "#EFB040", accent: "#F6DDA6" },
};

export function campaignLook(slug: string): { piece: PieceKey; main: string; accent: string } {
  const piece = campaignPiece(slug);
  const main = { corazon: "#E2557A", calabaza: "#F08A3C", arbol: "#E2557A", osito: "#86B8E6", flor: "#F5A0C4" }[piece as string] ?? "#EFB040";
  return { piece, main, accent: "#F6DDA6" };
}

/** Yarn colours to ask for in «Elígelo a tu gusto». A guide, not a stock list: the exact tone is agreed in the chat. */
export const ORDER_COLORS: { key: string; name: string; hex: string }[] = [
  { key: "blanco", name: "Blanco", hex: "#FFFFFF" },
  { key: "crudo", name: "Crudo", hex: "#EFE3CD" },
  { key: "rosa", name: "Rosa", hex: "#F5A0C4" },
  { key: "fucsia", name: "Fucsia", hex: "#D93B82" },
  { key: "rojo", name: "Rojo", hex: "#CF3A3F" },
  { key: "coral", name: "Coral", hex: "#F07F6B" },
  { key: "mostaza", name: "Mostaza", hex: "#EFB040" },
  { key: "menta", name: "Menta", hex: "#8CCDB4" },
  { key: "verde", name: "Verde", hex: "#4F8F5F" },
  { key: "cielo", name: "Azul cielo", hex: "#86B8E6" },
  { key: "marino", name: "Azul marino", hex: "#2F4270" },
  { key: "lila", name: "Lila", hex: "#C79BEB" },
  { key: "marron", name: "Marrón", hex: "#8A5F45" },
  { key: "gris", name: "Gris", hex: "#A7A3AC" },
  { key: "negro", name: "Negro", hex: "#2B2530" },
];
/** «menta, crudo y rosa» from the keys in the address. */
export function colorNames(keys: string[]): string {
  const names = keys.map((k) => ORDER_COLORS.find((c) => c.key === k)?.name.toLowerCase()).filter((n): n is string => Boolean(n));
  return new Intl.ListFormat("es", { type: "conjunction" }).format(names);
}
