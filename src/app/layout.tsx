import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { OG_IMAGES } from "@/lib/og";
import { SITE_URL } from "@/lib/seo";
import "./globals.css";

// Self-hosted (variable, latin subset) so builds never depend on reaching Google Fonts.
const display = localFont({
  variable: "--font-display",
  src: [{ path: "./fonts/YoungSerif.woff2", weight: "400 500", style: "normal" }],
  display: "swap",
});

const text = localFont({
  variable: "--font-text",
  src: [{ path: "./fonts/Figtree.woff2", weight: "300 900", style: "normal" }],
  display: "swap",
});

// Explicit viewport: default width/scale, zoom allowed (accessibility) —
// this alone doesn't fix mobile layout shift, it just stops the browser
// from guessing. The real fix for "misaligned on zoom" is any element wider
// than 100vw, which forces the whole viewport to scale down to fit it.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FCE1EC",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Mundolana · crochet y amigurumis hechos a mano en España",
    template: "%s · Mundolana",
  },
  description:
    "Amigurumis, decoración y piezas de bebé tejidas a mano por encargo, con algodón 100 % de alta calidad. Envíos a toda España desde Galicia.",
  twitter: { card: "summary_large_image" },
  openGraph: {
    type: "website",
    locale: "es_ES",
    siteName: "Mundolana",
    images: OG_IMAGES,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${display.variable} ${text.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
