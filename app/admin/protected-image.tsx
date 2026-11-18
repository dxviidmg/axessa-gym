"use client";

import { useProtectedImage } from "./staff-api";

export default function ProtectedImage({ path, alt }: { path: string; alt: string }) {
  const { url, failed } = useProtectedImage(path);
  const box =
    "aspect-[1.58] w-full rounded-lg border border-neutral-700 bg-neutral-900 object-cover";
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
