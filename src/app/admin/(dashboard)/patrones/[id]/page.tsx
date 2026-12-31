import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PatternStudio } from "@/components/admin/patrones/PatternStudio";
import { patternView } from "@/lib/patterns/server";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Patrón" };

export default async function PatternPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await prisma.pattern.findUnique({ where: { id: (await params).id } });
  if (!p) notFound();
  return <PatternStudio key={p.id} start={patternView(p)} />;
}
