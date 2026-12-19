import type { Metadata } from "next";
import { Inter, Oswald } from "next/font/google";
import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { portalFromHost } from "@/lib/portals";
import { PortalProvider } from "./portal-context";
import MockProvider from "./mock-provider";
import { ClerkProvider } from "@clerk/nextjs";
import { demoSetup, isDemoRequest } from "@/lib/demo-mode";
import ClerkSession from "./clerk-session";
import DemoSession from "./demo/demo-session";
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
// Demo local (docs/14): el servidor decide con el entorno y el host; entonces no se monta Clerk.
async function Auth({ children }: { children: React.ReactNode }) {
  await connection();
  const host = (await headers()).get("host") ?? "";
  const portal = portalFromHost(host);
  const setup = demoSetup(process.env);
  if (setup.error) return <DemoConfigError message={setup.error} />;
  if (isDemoRequest(process.env, host))
    return <PortalProvider portal={portal}><DemoSession><MockProvider>{children}</MockProvider></DemoSession></PortalProvider>;
  return <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up"><ClerkSession><PortalProvider portal={portal}><MockProvider>{children}</MockProvider></PortalProvider></ClerkSession></ClerkProvider>;
}

// Configuración de demo incompleta o en producción: se detiene con un mensaje, nunca se abre sin sesión.
function DemoConfigError({ message }: { message: string }) {
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="title mb-4">Modo demo mal configurado</h1>
      <p role="alert" className="notice">{message}</p>
    </main>
  );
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
