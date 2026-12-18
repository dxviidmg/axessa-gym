"use client";

import { useEffect, useState } from "react";

import { API_BASE } from "@/lib/api-base";

// Logo público de la cadena (BE-105), resuelto por el dominio desde el que se abre la app. Sin
// logo, sin API configurada o si falla la consulta, queda el nombre de la cadena como texto.
export default function ChainLogo({ name }: { name: string }) {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!API_BASE) return;
    let current = true;
    fetch(`${API_BASE}/api/public/brand/?domain=${encodeURIComponent(window.location.hostname)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { logo_url?: string | null } | null) => current && setLogoUrl(body?.logo_url ?? null))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);

  if (!logoUrl) return <>{name}</>;
  // eslint-disable-next-line @next/next/no-img-element -- logo público de otro origen, ya acotado por el servidor
  return <img src={logoUrl} alt={name} className="ml-auto max-h-8 max-w-40 object-contain" onError={() => setLogoUrl(null)} />;
}
