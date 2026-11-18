import type { Metadata } from "next";
import { Inter, Oswald } from "next/font/google";
import { Suspense } from "react";
import { connection } from "next/server";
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
  title: "Bellwort · Mi acceso",
  description: "Inscripción y acceso a tu gimnasio Bellwort.",
};

// ClerkProvider lee la fecha al prerenderizar; con cacheComponents debe ir en runtime.
async function Auth({ children }: { children: React.ReactNode }) {
  await connection();
  return <ClerkProvider>{children}</ClerkProvider>;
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
            __html: `try{if(localStorage.getItem("theme")==="light")document.documentElement.dataset.theme="light"}catch(e){}`,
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
