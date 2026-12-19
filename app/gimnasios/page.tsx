// La sesión se confirma en el cliente: no validar navegación instantánea en este segmento.
export const instant = false;

import GymList from "./gym-list";

export default function DashboardPage() {
  return (
    <GymList />
  );
}
