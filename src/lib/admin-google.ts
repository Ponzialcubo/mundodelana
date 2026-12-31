import { prisma } from "@/lib/prisma";

/**
 * The administrator behind a Google account, if there is one. Only for addresses Google
 * says are verified: a shop account with the same email and a password proves nothing.
 */
export async function adminOfGoogle(email: string | null | undefined, verified: unknown) {
  if (!email || verified !== true) return null;
  return prisma.admin.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { id: true } });
}
