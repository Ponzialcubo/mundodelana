import { redirect } from "next/navigation";
import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";
import { PanelDesignForm } from "@/components/admin/PanelDesignForm";
import { ProfilePasswordForm } from "@/components/admin/ProfilePasswordForm";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { leerDiseno } from "@/lib/panel-diseno";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/session";

// These moved to the page of «Mi web» where they show.
const MOVED: Record<string, string> = { contacto: "contacto#datos", preguntas: "preguntas", opiniones: "inicio#opiniones" };

export default async function AdminAjustesPage({ searchParams }: { searchParams: Promise<{ seccion?: string }> }) {
  const { seccion } = await searchParams;
  if (seccion && MOVED[seccion]) redirect(`/admin/imagenes-web?pagina=${MOVED[seccion]}`);
  const adminId = await getAdminSession();
  const [settings, admin] = await Promise.all([
    prisma.siteSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } }),
    adminId ? prisma.admin.findUnique({ where: { id: adminId }, select: { name: true, email: true } }) : null,
  ]);
  const blocks = [
    { title: "Tu contraseña", hint: admin ? `Entras como ${admin.email}` : "", body: <ProfilePasswordForm /> },
    { title: "Cómo sale la web en Google", hint: "Título y descripción de la portada", body: <SettingsForm tab="google" initialSettings={settings} initialFaqs={[]} initialTestimonials={[]} /> },
    { title: "Pantalla de Inicio", hint: "Qué ves al entrar al panel", body: <PanelDesignForm inicial={leerDiseno(settings.panelDesign)} /> },
  ];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-5 md:p-8">
      <h1 className="font-serif text-2xl font-normal">Ajustes</h1>
      {blocks.map((b) => (
        <details key={b.title} className="group rounded-2xl border border-admin-ink/10 bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 [&::-webkit-details-marker]:hidden">
            <span className="flex flex-col"><span className="text-[16px] font-semibold">{b.title}</span><span className="text-[13.5px] text-admin-ink-soft">{b.hint}</span></span>
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </summary>
          <div className="border-t border-admin-ink/8 p-5">{b.body}</div>
        </details>
      ))}
      <AdminLogoutButton />
    </div>
  );
}
