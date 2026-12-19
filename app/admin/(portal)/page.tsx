// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import AdminHome from './admin-home';

export default function AdminPage() {
  return <AdminHome />;
}
