import { PieceStatus, PublicationStatus } from "@/generated/prisma";

export const PIECE_STATUS_LABEL: Record<PieceStatus, string> = {
  DISPONIBLE: "Disponible",
  TRABAJANDO_EN_ELLO: "Trabajando en ello",
  RESERVADO: "Reservado",
  VENDIDO: "Vendido",
  VENDIDO_POR_ENCARGO: "Vendido por encargo",
};

export const PIECE_STATUS_DOT: Record<PieceStatus, string> = {
  DISPONIBLE: "#7DB58D",
  TRABAJANDO_EN_ELLO: "#F5A0C4",
  RESERVADO: "#EFB040",
  VENDIDO: "#87798A",
  VENDIDO_POR_ENCARGO: "#86A9C9",
};

export const PUBLICATION_LABEL: Record<PublicationStatus, string> = {
  PUBLICADO: "Publicado",
  BORRADOR: "Borrador",
  ARCHIVADO: "Archivado",
};

export const PUBLICATION_BADGE: Record<PublicationStatus, { bg: string; fg: string }> = {
  PUBLICADO: { bg: "#E4F4EA", fg: "#2F6B48" },
  BORRADOR: { bg: "#F4F1F6", fg: "#6B5C6F" },
  ARCHIVADO: { bg: "#FBE9F2", fg: "#A63A73" },
};
