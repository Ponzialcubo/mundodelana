/**
 * The panel in five sections. Each one opens on what is used most; the rest of
 * the section is a tab at the top of its pages. «Ajustes» and the assistant sit apart.
 */
export type NavIcon = "home" | "orders" | "messages" | "products" | "categories" | "brands" | "photos" | "pages" | "dates" | "social" | "settings" | "newsletter" | "legal" | "profile" | "ideas" | "assistant" | "patterns";
type Count = "orders" | "messages" | "asistente";
export type NavTab = { href: string; label: string; badge?: Count };
export type NavItem = { href: string; label: string; hint: string; icon: NavIcon; badges?: Count[]; tabs?: NavTab[] };

export const SECTIONS: NavItem[] = [
  { href: "/admin", label: "Inicio", hint: "Lo que hay pendiente hoy", icon: "home" },
  {
    href: "/admin/pedidos", label: "Clientas", hint: "Pedidos y mensajes", icon: "messages", badges: ["orders", "messages"],
    tabs: [
      { href: "/admin/pedidos", label: "Pedidos", badge: "orders" },
      { href: "/admin/mensajes", label: "Mensajes", badge: "messages" },
      { href: "/admin/newsletter", label: "Suscriptoras" },
    ],
  },
  {
    href: "/admin/productos", label: "Productos", hint: "Piezas, precios y patrones", icon: "products",
    tabs: [
      { href: "/admin/productos", label: "Piezas" },
      { href: "/admin/categorias", label: "Categorías" },
      { href: "/admin/marcas", label: "Personajes" },
      { href: "/admin/patrones", label: "Patrones" },
    ],
  },
  {
    href: "/admin/imagenes-web", label: "Mi web", hint: "Textos, fotos y fechas especiales", icon: "pages",
    tabs: [
      { href: "/admin/imagenes-web", label: "Páginas" },
      { href: "/admin/fechas", label: "Fechas especiales" },
    ],
  },
  {
    href: "/admin/redes", label: "Instagram", hint: "Publicar y traer tus fotos", icon: "photos",
    tabs: [
      { href: "/admin/redes", label: "Publicar" },
      { href: "/admin/fotos", label: "Crear productos con mis fotos" },
    ],
  },
];

export const AJUSTES: NavItem = { href: "/admin/ajustes", label: "Ajustes", hint: "Contraseña, Google e Inicio", icon: "settings" };
// The assistant (agente.sergiolab.es): she asks for changes to the web or this panel and they get done.
export const ASISTENTE: NavItem = { href: "/admin/asistente", label: "Asistente", hint: "Pide cambios en la web", icon: "assistant", badges: ["asistente"] };

export const inside = (pathname: string, href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`));
/** Section a page belongs to, also for the pages that are tabs of another. */
export const sectionOf = (pathname: string) => [...SECTIONS, AJUSTES, ASISTENTE].find((s) => inside(pathname, s.href) || s.tabs?.some((t) => inside(pathname, t.href)));
