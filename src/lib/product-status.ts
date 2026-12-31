import { PieceStatus } from "@/generated/prisma";

export const STATUS_LABEL: Record<PieceStatus, string> = {
  DISPONIBLE: "Disponible",
  TRABAJANDO_EN_ELLO: "Trabajando en ello",
  RESERVADO: "Reservado",
  VENDIDO: "Vendido",
  VENDIDO_POR_ENCARGO: "Vendido por encargo",
};

export const STATUS_BADGE: Record<PieceStatus, { label: string; bg: string; fg: string }> = {
  DISPONIBLE: { label: "DISPONIBLE", bg: "#3F7A55", fg: "#ffffff" },
  TRABAJANDO_EN_ELLO: { label: "TRABAJANDO EN ELLO", bg: "#F5A0C4", fg: "#3B2438" },
  RESERVADO: { label: "A MEDIDA", bg: "#F5A0C4", fg: "#3B2438" },
  VENDIDO: { label: "VENDIDO", bg: "#F1E8EE", fg: "#6E5869" },
  VENDIDO_POR_ENCARGO: { label: "VENDIDO POR ENCARGO", bg: "#F1E8EE", fg: "#6E5869" },
};

export const STATUS_DOT: Record<PieceStatus, string> = {
  DISPONIBLE: "#7DB58D",
  TRABAJANDO_EN_ELLO: "#F5A0C4",
  RESERVADO: "#EFB040",
  VENDIDO: "#87798A",
  VENDIDO_POR_ENCARGO: "#86A9C9",
};

export const STATUS_CTA: Record<PieceStatus, { cta: string; note: string }> = {
  DISPONIBLE: {
    cta: "Reservar esto",
    note: "Pieza única ya tejida. Se envía en 24-72 h tras la reserva.",
  },
  TRABAJANDO_EN_ELLO: {
    cta: "Reservar esto",
    note: "En el taller ahora mismo. Te enseño fotos del avance antes de enviar.",
  },
  RESERVADO: {
    cta: "Pedir personalizado",
    note: "Empezamos con una conversación: colores, tamaño y fecha. Plazo habitual, 1-2 semanas.",
  },
  VENDIDO: {
    cta: "Pedir uno igual",
    note: "Esta unidad ya tiene dueño, pero puedo tejer otra igual por encargo.",
  },
  VENDIDO_POR_ENCARGO: {
    cta: "Pedir personalizado",
    note: "Se tejió para una clienta. Puedo hacer una versión adaptada a lo que buscas.",
  },
};

/** schema.org/ItemAvailability for Product JSON-LD. */
export const STATUS_SCHEMA_AVAILABILITY: Record<PieceStatus, string> = {
  DISPONIBLE: "https://schema.org/InStock",
  TRABAJANDO_EN_ELLO: "https://schema.org/LimitedAvailability",
  RESERVADO: "https://schema.org/MadeToOrder",
  VENDIDO: "https://schema.org/OutOfStock",
  VENDIDO_POR_ENCARGO: "https://schema.org/MadeToOrder",
};

export { formatPrice, hasPrice } from "@/lib/format-price";

export type ProductAction = {
  /** Short status shown on the product page. */
  label: string;
  /** Badge for catalog cards; null when there's nothing worth flagging. */
  badge: { label: string; bg: string; fg: string } | null;
  cta: string;
  note: string;
};

/**
 * What the shop says about a piece. Made-to-order pieces (priceType
 * PERSONALIZADO) that are "available" are really "we knit one for you", not
 * a finished item in stock, so they get the order wording instead.
 */
export function productAction(pieceStatus: PieceStatus, priceType: "STOCK" | "PERSONALIZADO"): ProductAction {
  if (pieceStatus === "DISPONIBLE" && priceType === "PERSONALIZADO") {
    return {
      label: "Por encargo",
      badge: null,
      cta: "Encargar esta pieza",
      note: "Se teje para ti por encargo, en tus colores si quieres. Plazo habitual: 1-2 semanas.",
    };
  }
  const showBadge = pieceStatus !== "DISPONIBLE" && pieceStatus !== "RESERVADO";
  return {
    label: pieceStatus === "RESERVADO" ? "A medida" : STATUS_LABEL[pieceStatus],
    badge: showBadge ? STATUS_BADGE[pieceStatus] : null,
    cta: STATUS_CTA[pieceStatus].cta,
    note: STATUS_CTA[pieceStatus].note,
  };
}
