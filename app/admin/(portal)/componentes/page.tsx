// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import { notFound } from "next/navigation";

import Catalog from "./catalog";

// Catálogo vivo de controles del portal (docs/17). Solo fuera de producción.
export default function ComponentsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Catalog />;
}
