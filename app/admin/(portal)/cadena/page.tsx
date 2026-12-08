// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import GymsOverview from "../gimnasios/gyms-overview";
import GymExperienceGuard from "../gimnasios/gym-experience-guard";
import ChainHeader from "./chain-header";

// Toda la cadena: sus sucursales (docs/12 §4.1). Con una sola sucursal redirige a su Inicio.
export default function ChainPage() {
  return (
    <>
      <ChainHeader />
      <GymExperienceGuard />
      <GymsOverview />
    </>
  );
}
