// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import GymsOverview from "./gyms-overview";
import CreateGymLink from "./create-gym-link";
import GymExperienceGuard from "./gym-experience-guard";

export default function GymsPage() {
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="mb-2 title">Gimnasios</h1>
        <p className="text-neutral-400">Todas las sucursales de tu organización.</p></div>
        <CreateGymLink />
      </div>
      <GymExperienceGuard />
      <GymsOverview />
    </>
  );
}
