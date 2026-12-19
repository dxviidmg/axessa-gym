"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowRight } from "lucide-react";

import { branchHref, branchSections, GROUP_TITLE } from "@/lib/navigation";
import { rememberBranch, useBranch, useBranches } from "../../branches";
import { useStaff } from "../../shell";
import SetupGuide, { useGymSetup } from "../../gimnasios/[id]/setup-guide";
import BranchDashboard from "./branch-dashboard";

// Inicio de la sucursal (docs/12 §4.4). En borrador, el owner ve la guía "Prepara tu sucursal".
// El tablero por rol del Inicio activo (§7.4) queda para una entrega posterior.
export default function BranchHome({ gymId }: { gymId: number }) {
  const { staff } = useStaff();
  const { gyms, error, reload } = useBranches();
  const gym = useBranch(gymId);

  useEffect(() => {
    if (gym) rememberBranch(gym.id);
  }, [gym]);

  if (error)
    return (
      <div className="panel grid max-w-2xl gap-4">
        <p role="alert">No pudimos cargar tus sucursales.</p>
        <button className="secondary w-fit" onClick={reload}>Reintentar</button>
      </div>
    );
  if (!gyms) return <p role="status" className="muted">Cargando sucursal…</p>;
  if (!gym) return <p className="notice max-w-3xl">No encontramos esta sucursal entre las que puedes ver.</p>;

  const owner = staff.role === "owner";
  const operate = branchSections(staff.role).filter((s) => s.group === "operate");
  // Sucursal activa: Inicio por rol (docs/12 §7.4). En preparación: la guía (owner) o accesos rápidos.
  const active = gym.setup_state === "active" && staff.role !== "superadmin";

  return (
    <div className="grid max-w-6xl gap-6">
      <header>
        <p className="eyebrow mb-2">Inicio</p>
        <h1 className="title">{gym.name}</h1>
        {gym.setup_state && <p className="caption mt-2">{gym.setup_state === "draft" ? "En preparación: tus socios aún no pueden inscribirse, comprar, reservar ni entrar." : "Activa"}</p>}
      </header>

      {active ? (
        <BranchDashboard gym={gym} role={staff.role} />
      ) : (
      <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Link href={branchHref(gym.id, "socios")} className="panel block">
          <p className="eyebrow">Socios registrados</p>
          <p className="mt-2 text-3xl font-bold tabular-nums">{gym.members}</p>
        </Link>
        <Link href={branchHref(gym.id, "socios", "por-verificar")} className="panel block">
          <p className="eyebrow">Por verificar</p>
          <p className="mt-2 text-3xl font-bold tabular-nums">{gym.pending_verification}</p>
        </Link>
      </div>

      {owner ? (
        <OwnerGuide gymId={gym.id} />
      ) : (
        <section className="grid gap-3" aria-labelledby="quick-title">
          <h2 id="quick-title" className="eyebrow">{GROUP_TITLE.operate}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {operate.map((section) => (
              <li key={section.id}>
                <Link href={branchHref(gym.id, section.id)} className="card flex items-center justify-between gap-3">
                  <span className="font-semibold">{section.title}</span>
                  <ArrowRight size={16} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      </>
      )}
    </div>
  );
}

function OwnerGuide({ gymId }: { gymId: number }) {
  const setup = useGymSetup(gymId);
  // Cada paso enlaza a su sección de la sucursal o de la organización (lib/setup-steps).
  return <SetupGuide {...setup} gymId={gymId} />;
}
