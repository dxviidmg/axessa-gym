import type { Metadata } from "next";

// App instalada por sucursal: al instalar desde esta página, Chrome usa el manifest de la sucursal
// (nombre e ícono que sube el owner en Datos de la sucursal) y abre directo aquí.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return {};
  return {
    manifest: `/gimnasios/${id}/manifest.webmanifest`,
    icons: { apple: `/gimnasios/${id}/app-icon.png` },
    appleWebApp: { capable: true, statusBarStyle: "black" },
  };
}

export default function GymLayout({ children }: { children: React.ReactNode }) {
  return children;
}
