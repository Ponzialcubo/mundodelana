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

/** Pieces that can be tried on in «Elígelo a tu gusto» and asked for from there. */
export const STUDIO_PIECES: { key: PieceKey; name: string; the: string; a: string }[] = [
  { key: "osito", name: "Osito", the: "el osito", a: "un osito" },
  { key: "conejo", name: "Conejo", the: "el conejo", a: "un conejo" },
  { key: "flor", name: "Flor", the: "la flor", a: "una flor en maceta" },
  { key: "corazon", name: "Corazón", the: "el corazón", a: "un corazón" },
  { key: "estrella", name: "Estrella", the: "la estrella", a: "una estrella" },
  { key: "donut", name: "Dónut", the: "el dónut", a: "un dónut" },
  { key: "calabaza", name: "Calabaza", the: "la calabaza", a: "una calabaza" },
  { key: "arbol", name: "Árbol", the: "el árbol", a: "un árbol de Navidad" },
];
