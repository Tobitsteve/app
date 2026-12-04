import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Inter, Sora } from "next/font/google";
import "./globals.css";
import { BRAND } from "@/constants/brand";
import { PwaRegister } from "@/components/shared/pwa-register";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: {
    default: `${BRAND.name} — ${BRAND.slogan}`,
    template: `%s · ${BRAND.name}`,
  },
  description: BRAND.description,
  applicationName: BRAND.name,
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#11213f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // plein écran sous l'encoche des iPhone
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection(); // rendu dynamique : le nonce CSP change à chaque requête
  return (
    <html
      lang="fr"
      className={`${inter.variable} ${sora.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
