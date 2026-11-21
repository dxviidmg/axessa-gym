import type { Metadata } from "next";
import { Inter, Oswald } from "next/font/google";
import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { portalFromHost } from "@/lib/portals";
import { PortalProvider } from "./portal-context";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

const oswald = Oswald({
  variable: "--font-oswald",
  subsets: ["latin"],
  weight: ["500", "600"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Axessa · Acceso",
  description: "Acceso a GymPartner, GymStaff y la consola de Axessa.",
};

// ClerkProvider lee la fecha al prerenderizar; con cacheComponents debe ir en runtime.
async function Auth({ children }: { children: React.ReactNode }) {
  await connection();
  const portal = portalFromHost((await headers()).get("host") ?? "");
  return <ClerkProvider signInUrl="/sign-in"><PortalProvider portal={portal}>{children}</PortalProvider></ClerkProvider>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-MX"
      className={`${oswald.variable} ${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            // theme: GymPartner (oscuro por defecto). admin-theme: portal del personal (claro por defecto).
            __html: `try{if(localStorage.getItem("theme")==="light")document.documentElement.dataset.theme="light";if(localStorage.getItem("admin-theme")==="dark")document.documentElement.dataset.adminTheme="dark"}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <Suspense>
          <Auth>{children}</Auth>
        </Suspense>
      </body>
    </html>
  );
}
