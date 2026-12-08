"use client";

import { useProtectedImage } from "./staff-api";

// `shape`: "card" para identificaciones (1.58:1) y "portrait" para la fotografía (3:4). La imagen
// se muestra completa (object-contain) para no recortar datos del documento.
export default function ProtectedImage({ path, alt, shape = "card" }: { path: string; alt: string; shape?: "card" | "portrait" }) {
  const { url, failed } = useProtectedImage(path);
  const box = `${shape === "portrait" ? "aspect-[3/4]" : "aspect-[1.58]"} w-full rounded-lg border border-neutral-700 bg-neutral-900 object-contain`;
  if (failed)
    return (
      <div className={`${box} grid place-items-center p-2 text-center text-xs text-neutral-400`}>
        No se pudo mostrar el archivo
      </div>
    );
  if (!url) return <div className={box} aria-label={`Cargando ${alt}`} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className={box} />;
}
