/**
 * Groups the categories into a few shopper-friendly blocks for the shop
 * landing, the mobile menu and the listing breadcrumbs. Categories not listed
 * here still show up under "Más".
 */
export type Segment = { key: string; title: string; subtitle: string; slugs: string[]; tint: string; ink: string };

export const SEGMENTS: Segment[] = [
  { key: "munecos", title: "Muñecos y amigurumis", subtitle: "Personajes, animalitos y muñecas", slugs: ["amigurumis"], tint: "#FCE1EC", ink: "#8C2F60" },
  { key: "bebe", title: "Bebé y ropa", subtitle: "Sonajeros, dudús, vestiditos y conjuntos", slugs: ["bebe", "ropa"], tint: "#DDF0E4", ink: "#2F6B48" },
  { key: "complementos", title: "Complementos", subtitle: "Pendientes, llaveros y detalles", slugs: ["pendientes", "complementos"], tint: "#EEE2FB", ink: "#5E3A86" },
  { key: "hogar", title: "Para casa", subtitle: "Flores que no se marchitan, cojines y decoración", slugs: ["plantas-decorativas", "decoracion"], tint: "#DDEAF7", ink: "#2F5878" },
  { key: "regalos", title: "Regalos y fechas", subtitle: "Packs, Navidad, Samaín y más", slugs: ["packs-regalo", "navidad", "temporada"], tint: "#FDEFD0", ink: "#7A5410" },
];

export function segmentOf(slug: string): Segment | undefined {
  return SEGMENTS.find((s) => s.slugs.includes(slug));
}
