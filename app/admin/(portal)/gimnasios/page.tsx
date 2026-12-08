// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import LegacyRedirect from "./legacy-redirect";

// Ruta anterior: la lista de sucursales ahora es "Toda la cadena" (docs/12).
export default function GymsPage() {
  return <LegacyRedirect to="/admin/cadena" />;
}
