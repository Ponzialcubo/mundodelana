/**
 * Still pictures of the 3D pieces, taken with the same camera, so they can be on screen from the first
 * moment and the live piece takes over without a jump. They are WoolPiece itself photographed with reduced motion, at 320 and 640 px (public/lana/p).
 */
import list from "./posters.json";
import type { PieceKey } from "@/lib/wool/colors";

const known = new Set<string>(list);
export const posterName = (piece: PieceKey, main: string, accent: string, zoom = 1) =>
  `${piece}-${main.slice(1)}-${accent.slice(1)}${zoom === 1 ? "" : `-z${Math.round(zoom * 100)}`}`.toLowerCase();

export function posterFor(piece: PieceKey, main: string, accent: string, zoom = 1): string | null {
  const name = posterName(piece, main, accent, zoom);
  return known.has(name) ? `/lana/p/${name}` : null;
}
